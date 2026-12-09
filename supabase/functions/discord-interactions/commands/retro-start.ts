// /회고시작 (이슈 #217)
//
// 온라인 모임 날, 진행자(연결된 현재 화이트리스트 관리자)가 회고 음성 채널의 채팅에서 실행하면
// 그날 모임의 회고 글 순서와 링크를 채널에 공개로 올린다. 실패·권한 안내는 실행자에게만 보인다.
// 서버·채널·설정은 3초 안에 바로 걸러내고, DB 조회와 게시는 deferred(비공개) 응답 뒤에 이어서 한다.
// 성공하면 원래 비공개 응답을 먼저 고치고 나서 공개 후속 메시지를 만든다. 고치기 전에 후속 메시지를 보내면 첫 deferred 응답의 수정으로 처리돼 공개되지 않는다.
// interaction token 은 후속 메시지 URL 에만 쓰고 로그·DB·응답에 남기지 않는다. 본문·이메일·댓글은 조회하지 않는다

import { requestDiscord } from "../../_shared/discord/webhook.ts";
import {
  deferredEphemeral,
  ephemeral,
  type Interaction,
} from "../interaction.ts";
import {
  buildRetroMessage,
  pickMeeting,
  type RetroArticle,
  type RetroPoll,
  seoulToday,
} from "../retro.ts";
import type { CommandContext } from "./index.ts";

// Supabase Edge Runtime 전역. 응답을 돌려준 뒤에도 이 Promise 가 끝날 때까지 함수를 살려 둔다
declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void };

const API = "https://discord.com/api/v10";
// discord-notify 와 같은 주소. 글 링크는 기존 /articles/:id 경로를 쓴다
const SITE_URL = "https://monthly-checkin.vercel.app";

// 메시지 flags: 4 = SUPPRESS_EMBEDS (링크 미리보기 끔)
const FLAG_SUPPRESS_EMBEDS = 4;

const RETRY_LATER = "지금은 확인할 수 없어요. 잠시 뒤에 다시 시도해 주세요.";

export function handleRetroStart(
  interaction: Interaction,
  ctx: CommandContext,
): Promise<Response> {
  return Promise.resolve(startRetro(interaction, ctx));
}

function startRetro(interaction: Interaction, ctx: CommandContext): Response {
  const guildId = Deno.env.get("DISCORD_GUILD_ID");
  const channelId = Deno.env.get("DISCORD_EVENT_VOICE_CHANNEL_ID");
  if (!guildId || !channelId) {
    return ephemeral("서버 설정이 필요해요. 메인테이너에게 알려 주세요.");
  }
  if (interaction.guild_id !== guildId) {
    return ephemeral("체크인 디스코드 서버에서 실행해 주세요.");
  }
  if (interaction.channel_id !== channelId) {
    return ephemeral("회고 음성 채널의 채팅에서 실행해 주세요.");
  }
  const userId = interaction.member?.user?.id;
  if (!userId || !interaction.application_id || !interaction.token) {
    return ephemeral("실행한 사람을 확인할 수 없어요.");
  }

  const work = finish(interaction, ctx, userId);
  if (typeof EdgeRuntime !== "undefined") EdgeRuntime.waitUntil(work);
  return deferredEphemeral();
}

/** 끝까지 처리하고 어디서 예외가 나도 밖으로 던지지 않는다 */
async function finish(
  interaction: Interaction,
  ctx: CommandContext,
  userId: string,
): Promise<void> {
  const base = `${API}/webhooks/${interaction.application_id}/${interaction.token}`;
  // 예외 메시지에는 URL(token)이 들어갈 수 있어 어느 쪽도 남기지 않는다
  const editOriginal = async (content: string): Promise<boolean> => {
    try {
      const result = await requestDiscord(
        "PATCH",
        `${base}/messages/@original`,
        {},
        JSON.stringify({ content, allowed_mentions: { parse: [] } }),
      );
      return !("error" in result) && result.res.ok;
    } catch {
      return false;
    }
  };

  try {
    const prepared = await prepare(ctx, userId);
    if (prepared.kind === "guide") {
      await editOriginal(prepared.message);
      return;
    }

    await editOriginal("회고 자료를 채널에 올리고 있어요.");
    const posted = await postPublic(base, prepared.content);
    if (!posted) {
      await editOriginal(
        "회고 자료를 채널에 올리지 못했어요. 잠시 뒤에 다시 시도해 주세요.",
      );
    }
  } catch {
    await editOriginal(RETRY_LATER);
  }
}

async function postPublic(base: string, content: string): Promise<boolean> {
  try {
    const result = await requestDiscord(
      "POST",
      base,
      {},
      JSON.stringify({
        content,
        flags: FLAG_SUPPRESS_EMBEDS,
        allowed_mentions: { parse: [] },
      }),
    );
    return !("error" in result) && result.res.ok;
  } catch {
    return false;
  }
}

type Prepared =
  | { kind: "guide"; message: string }
  | { kind: "post"; content: string };

const guide = (message: string): Prepared => ({ kind: "guide", message });

/** 권한 확인 → 오늘 모임 → 글·질문 조회 → 메시지 조립. 올릴 수 없으면 실행자에게 보일 안내를 돌려준다 */
async function prepare(ctx: CommandContext, userId: string): Promise<Prepared> {
  const { admin } = ctx;

  const { data: member, error: memberError } = await admin
    .from("checkin_members")
    .select("id, is_admin")
    .eq("discord_user_id", userId)
    .maybeSingle();
  if (memberError) return guide(RETRY_LATER);
  if (!member) {
    return guide(
      "아직 체크인 멤버와 디스코드 계정이 연결되지 않았어요. 메인테이너에게 연결을 부탁해 주세요.",
    );
  }
  const notAdmin = guide("관리자만 실행할 수 있어요.");
  if (member.is_admin !== true) return notAdmin;

  // 관리자도 화이트리스트에서 빠지면 관리자가 아니다 (is_checkin_admin 과 같은 기준). 이메일은 Auth 에 저장된 현재 값을 쓴다
  const { data: authUser, error: authError } =
    await admin.auth.admin.getUserById(String(member.id));
  if (authError || !authUser?.user) return guide(RETRY_LATER);
  const email = authUser.user.email;
  if (!email) return notAdmin;
  const { data: allowed, error: allowedError } = await admin
    .from("checkin_allowed_members")
    .select("email")
    .eq("email", email)
    .maybeSingle();
  if (allowedError) return guide(RETRY_LATER);
  if (!allowed) return notAdmin;

  const today = seoulToday(new Date());
  const { data: polls, error: pollsError } = await admin
    .from("checkin_vote_polls")
    .select("id, type, status, session, confirmed_date")
    .eq("status", "confirmed")
    .eq("confirmed_date", today)
    .overrideTypes<RetroPoll[], { merge: false }>();
  if (pollsError || !polls) return guide(RETRY_LATER);

  const picked = pickMeeting(polls, today);
  switch (picked.kind) {
    case "none":
      return guide("오늘 확정된 온라인 모임이 없어요.");
    case "offline":
      return guide(
        "오늘 모임은 오프라인이라 이 명령을 쓰지 않아요. 온라인 모임에서만 쓸 수 있어요.",
      );
    case "duplicate":
      return guide(
        "오늘 확정된 모임이 둘 이상이라 어느 회고인지 정할 수 없어요. 일정을 확인해 주세요.",
      );
    case "bad_session":
      return guide(
        "모임의 회차를 읽을 수 없어요. 일정의 회차를 확인해 주세요.",
      );
  }

  // 본문(content_*)·이메일·댓글은 읽지 않는다. 공유하는 건 제목·닉네임·링크뿐이다
  const { data: rows, error: articlesError } = await admin
    .from("checkin_retrospectives")
    .select(
      "id, title, member_id, presentation_order, created_at, checkin_members(nickname)",
    )
    .eq("session", picked.retroSession)
    .overrideTypes<ArticleRow[], { merge: false }>();
  if (articlesError || !rows) return guide(RETRY_LATER);

  const { data: question, error: questionError } = await admin
    .from("checkin_session_questions")
    .select("question")
    .eq("session", picked.retroSession)
    .eq("status", "approved")
    .maybeSingle();
  if (questionError) return guide(RETRY_LATER);

  const articles: RetroArticle[] = rows.map((row) => ({
    id: row.id,
    title: row.title,
    member_id: row.member_id,
    nickname: row.checkin_members?.nickname ?? null,
    presentation_order: row.presentation_order,
    created_at: row.created_at,
  }));
  const { content } = buildRetroMessage({
    meetingSession: picked.meetingSession,
    meetingDate: picked.meetingDate,
    retroSession: picked.retroSession,
    articles,
    question: typeof question?.question === "string" ? question.question : null,
    siteUrl: SITE_URL,
  });
  return { kind: "post", content };
}

interface ArticleRow {
  id: string;
  title: string;
  member_id: string;
  presentation_order: number | null;
  created_at: string;
  checkin_members: { nickname: string } | null;
}
