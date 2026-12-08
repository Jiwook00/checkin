// V13 카드와 읽기 화면에는 작성일 문구를 보여 주지 않는다 (docs/acceptance.md V13)
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { getRecordMeeting } from "../../lib/record";
import type { Retrospective } from "../../types";
import RecordCardGrid from "./RecordCardGrid";
import RecordReader from "./RecordReader";

// 댓글 시간("N일 전")은 댓글 영역의 문구라 이 테스트의 대상이 아니다
vi.mock("../CommentSection", () => ({ default: () => null }));

const WORDING = /\d+일 전|전날|모임 당일/;

// 2026-11-14 모임 4일 전에 쓴 글: 예전 문구라면 "4일 전"이 나온다
const article: Retrospective = {
  id: "a1",
  member_id: "m1",
  title: "한 해 돌아보기",
  source_url: null,
  source_type: "other",
  content_type: "written",
  parse_status: null,
  content_html: "<p>본문</p>",
  content_markdown: "본문",
  session: "2026-10",
  presentation_order: null,
  avatar: null,
  created_at: "2026-11-10T23:00:00+09:00",
  updated_at: "2026-11-10T23:00:00+09:00",
  checkin_members: { nickname: "피터", avatar_url: null },
};

const meeting = getRecordMeeting("2026-11", []);

describe("V13 카드와 읽기 화면의 작성일 문구", () => {
  it("V13 카드 묶음에는 N일 전·전날·모임 당일 문구가 없다", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RecordCardGrid
          articles={[article]}
          engagement={{}}
          meeting={meeting}
          highlightedAuthor={null}
          onHighlight={() => {}}
          upcoming={false}
          onAddClick={() => {}}
        />
      </MemoryRouter>,
    );
    expect(html).toContain("한 해 돌아보기");
    expect(html).not.toMatch(WORDING);
  });

  it("V13 읽기 화면에는 N일 전·전날·모임 당일 문구가 없다", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RecordReader
          article={article}
          articles={[article]}
          meeting={meeting}
          memberId="m2"
          keyboardEnabled={false}
          onEdit={() => {}}
          onDelete={async () => {}}
        />
      </MemoryRouter>,
    );
    expect(html).toContain("한 해 돌아보기");
    expect(html).toContain("피터");
    expect(html).not.toMatch(WORDING);
  });
});
