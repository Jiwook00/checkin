import { expect, it, vi } from "vitest";
import { DEMO_POLLS } from "../../demo/polls";
import { refreshArticle } from "../article-refresh";
import { saveUploadedImages } from "../article-images";
import { addComment, deleteComment } from "../comments";
import { toggleReaction } from "../reactions";
import { deleteRetrospective } from "../retrospectives";
import { supabase } from "../supabase";
import { upsertVoteResponse } from "../vote";
import { DemoBlockedError } from "./errors";

vi.mock("./mode", () => ({ IS_DEMO: true }));
vi.mock("../supabase", () => ({
  supabase: { from: vi.fn(), functions: { invoke: vi.fn() } },
}));

const id = "demo";
const actions = {
  "원문 다시 가져오기": () => refreshArticle(id),
  "글 이미지 저장": () =>
    saveUploadedImages(
      { id, content_html: null, content_markdown: "", updated_at: null },
      new Map(),
    ),
  "글 삭제": () => deleteRetrospective(id),
  "댓글 추가": () => addComment(id, id, "댓글"),
  "댓글 삭제": () => deleteComment(id),
  "반응 추가": () => toggleReaction("retrospective", id, "👍", id, false),
  "반응 삭제": () => toggleReaction("comment", id, "👍", id, true),
  "투표 저장": () =>
    upsertVoteResponse(id, id, new Set(), {}, [], DEMO_POLLS[0]!),
};

it.each(Object.entries(actions))(
  "D3 둘러보기에서 %s 거절",
  async (_, write) => {
    vi.clearAllMocks();
    await expect(write()).rejects.toBeInstanceOf(DemoBlockedError);
    expect(supabase.from).not.toHaveBeenCalled();
    expect(supabase.functions.invoke).not.toHaveBeenCalled();
  },
);
