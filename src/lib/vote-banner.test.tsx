// F23 일정 달 배너와 투표 달력 (docs/acceptance.md, #225)
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import VoteBanner from "../components/vote/VoteBanner";
import VoteCalendar from "../components/vote/VoteCalendar";
import type { DateInfo, Retrospective, VotePoll } from "../types";
import { Faces } from "../components/vote/TallyPopup";
import { DEFAULT_AVATAR } from "./avatar";
import { voteFaces } from "./vote-faces";
import { voteLevel } from "./vote-tally";

describe("득표 단계", () => {
  it("F23 득표가 없으면 0, 최다 득표면 4다", () => {
    expect(voteLevel(0, 5)).toBe(0);
    expect(voteLevel(5, 5)).toBe(4);
    expect(voteLevel(1, 1)).toBe(4);
  });

  it("F23 한 표라도 있으면 1 이상이고 득표가 많을수록 단계가 커진다", () => {
    expect(voteLevel(1, 8)).toBe(1);
    expect(voteLevel(2, 8)).toBe(1);
    expect(voteLevel(3, 8)).toBe(2);
    expect(voteLevel(4, 8)).toBe(2);
    expect(voteLevel(5, 8)).toBe(3);
    expect(voteLevel(6, 8)).toBe(3);
    expect(voteLevel(7, 8)).toBe(4);
    const levels = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => voteLevel(n, 8));
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
  });

  it("F23 최다 득표를 모르면(0) 표가 있는 칸을 가장 진하게 한다", () => {
    expect(voteLevel(2, 0)).toBe(4);
    expect(voteLevel(0, 0)).toBe(0);
  });
});

function article(
  id: string,
  memberId: string,
  createdAt: string,
  color: "pink" | "green" | null,
): Retrospective {
  return {
    id,
    member_id: memberId,
    title: id,
    source_url: null,
    source_type: "other",
    content_type: "written",
    parse_status: null,
    content_html: null,
    content_markdown: "",
    session: "2026-11",
    presentation_order: null,
    avatar: color ? { ...DEFAULT_AVATAR, color } : null,
    created_at: createdAt,
    updated_at: createdAt,
    checkin_members: { nickname: memberId, avatar_url: null },
  };
}

describe("배너 얼굴", () => {
  const articles = [
    article("a1", "minji", "2026-10-01T00:00:00Z", "green"),
    article("a2", "minji", "2026-11-01T00:00:00Z", "pink"),
    article("a3", "junho", "2026-11-02T00:00:00Z", null),
  ];

  it("F23 투표한 사람마다 가장 최근 글의 얼굴을 쓴다", () => {
    const faces = voteFaces(["minji", "junho"], articles);
    expect(faces.map((face) => face.memberId)).toEqual(["minji", "junho"]);
    expect(faces[0]?.avatar.color).toBe("pink");
  });

  it("F23 글이 없거나 얼굴을 고르지 않았으면 기본 얼굴(회색)이다", () => {
    const faces = voteFaces(["junho", "서연"], articles);
    expect(faces[0]?.avatar.color).toBe("gray");
    expect(faces[1]?.avatar.color).toBe("gray");
  });

  it("F23 같은 사람은 한 번만 세운다", () => {
    expect(voteFaces(["minji", "minji"], articles)).toHaveLength(1);
  });

  it("F23 프로필 사진이 있는 사람은 사진 주소를 함께 담고, 없는 사람은 null이다", () => {
    const faces = voteFaces(["minji", "junho"], articles, {
      minji: "https://img.test/minji.png",
    });
    expect(faces[0]?.avatarUrl).toBe("https://img.test/minji.png");
    expect(faces[1]?.avatarUrl).toBeNull();
  });
});

describe("프로필 사진 얼굴", () => {
  const PHOTO = "https://img.test/minji.png";

  it("F23 프로필 사진이 있으면 배너에 사진이 서고 감정 얼굴은 없다", () => {
    const html = renderBanner({
      faces: [
        {
          memberId: "minji",
          nickname: "민지",
          avatar: DEFAULT_AVATAR,
          avatarUrl: PHOTO,
        },
      ],
    });
    expect(html).toContain(`src="${PHOTO}"`);
    expect(html).not.toContain("<svg");
  });

  it("F23 프로필 사진이 없으면 배너에 감정 얼굴이 선다", () => {
    const html = renderBanner({
      faces: [
        {
          memberId: "junho",
          nickname: "준호",
          avatar: DEFAULT_AVATAR,
          avatarUrl: null,
        },
      ],
    });
    expect(html).not.toContain("<img");
    expect(html).toContain("<svg");
  });

  it("F23 득표 현황 창의 투표자도 사진이 있으면 사진, 없으면 감정 얼굴이다", () => {
    const html = renderToStaticMarkup(
      <Faces
        item={{
          ...THU,
          time: "22:00",
          count: 2,
          voters: [
            { memberId: "minji", name: "민지", avatarUrl: PHOTO },
            { memberId: "junho", name: "준호", avatarUrl: null },
          ],
        }}
        faces={{
          minji: { avatar: DEFAULT_AVATAR, avatarUrl: PHOTO },
          junho: { avatar: DEFAULT_AVATAR, avatarUrl: null },
        }}
      />,
    );
    expect(html.match(/<img/g)).toHaveLength(1);
    expect(html.match(/<svg/g)).toHaveLength(1);
  });
});

const NOOP = () => {};

function renderBanner(
  props: Partial<React.ComponentProps<typeof VoteBanner>> = {},
) {
  return renderToStaticMarkup(
    <VoteBanner
      year={2026}
      month={12}
      status="open"
      deadline="12월 3일(목)"
      responded={2}
      total={4}
      faces={[
        {
          memberId: "minji",
          nickname: "민지",
          avatar: DEFAULT_AVATAR,
          avatarUrl: null,
        },
        {
          memberId: "junho",
          nickname: "준호",
          avatar: DEFAULT_AVATAR,
          avatarUrl: null,
        },
      ]}
      onTally={NOOP}
      onEdit={NOOP}
      {...props}
    />,
  );
}

describe("일정 배너", () => {
  it("F23 투표 달의 색과 문구, 마감 날짜, 응답 수/멤버 수가 보인다", () => {
    const html = renderBanner();
    expect(html).toContain("--color-month-12)");
    expect(html).toContain("--color-month-12-ink)");
    expect(html).toContain("12월 모임 날을 고르고 있어요");
    expect(html).toContain("2026년 11월 회고");
    expect(html).toContain("12월 3일(목)까지");
    expect(html).toContain("2/4명 투표");
    expect(html.match(/data-testid="vote-face"/g)).toHaveLength(2);
  });

  it("F23 1월 모임은 12월 회고이고 1월 색을 쓴다", () => {
    const html = renderBanner({ year: 2027, month: 1 });
    expect(html).toContain("2026년 12월 회고");
    expect(html).toContain("--color-month-1)");
  });

  it("F23 관리자에게만 삭제가 있고 수정과 함께 ⋯ 메뉴에 둔다", () => {
    const member = renderBanner();
    expect(member).toContain('aria-label="일정 더 보기"');
    expect(member).not.toContain("삭제");
    const admin = renderBanner({ onDelete: NOOP });
    expect(admin).toContain('aria-label="일정 더 보기"');
  });

  it("F23 마감 날짜가 없으면 마감 문구가 없다", () => {
    expect(renderBanner({ deadline: null })).not.toContain("까지");
  });
});

const THU: DateInfo = {
  date: "2026-03-05",
  month: 3,
  day: 5,
  dayName: "목",
  isWeekend: false,
};
const FRI: DateInfo = { ...THU, date: "2026-03-06", day: 6, dayName: "금" };
const poll: VotePoll = {
  id: "poll",
  type: "online",
  location: null,
  date_from: "2026-03-05",
  date_to: "2026-03-06",
  dates: null,
  time_weekday: "22:00",
  time_start: "10:00",
  time_end: "22:00",
  vote_deadline: null,
  session: "2026-03",
  year: 2026,
  month: 3,
  status: "open",
  confirmed_date: null,
  confirmed_time: null,
  meeting_url: null,
  meeting_password: null,
  discord_event_id: null,
  discord_event_error: null,
  discord_event_synced_at: null,
  created_at: "2026-03-01T00:00:00Z",
  updated_at: "2026-03-01T00:00:00Z",
};

describe("투표 달력", () => {
  function render(counts: Record<string, number>, max: number) {
    return renderToStaticMarkup(
      <VoteCalendar
        poll={poll}
        dates={[THU, FRI]}
        selectedDates={new Set([FRI.date])}
        activeDate={null}
        allWeekdayVotes={counts}
        allHourGridVotes={{}}
        maxVoteCount={max}
        onPickDate={NOOP}
      />,
    );
  }

  it("F23 칸마다 득표 단계를 data-level로 단다", () => {
    const html = render({ [THU.date]: 1, [FRI.date]: 4 }, 4);
    expect(html).toMatch(/data-date="2026-03-05"[^>]*data-level="1"/);
    expect(html).toMatch(/data-date="2026-03-06"[^>]*data-level="4"/);
  });

  it("F23 표가 없는 후보 칸은 단계 0이다", () => {
    const html = render({ [FRI.date]: 4 }, 4);
    expect(html).toMatch(/data-date="2026-03-05"[^>]*data-level="0"/);
  });

  it("F23 내가 고른 칸을 표시하고 요일에 빨강·파랑을 쓰지 않는다", () => {
    const html = render({ [FRI.date]: 4 }, 4);
    expect(html).toMatch(/data-date="2026-03-06"[^>]*data-mine="true"/);
    expect(html).not.toMatch(/text-red-|text-blue-/);
    expect(html).not.toContain("bg-primary");
  });
});
