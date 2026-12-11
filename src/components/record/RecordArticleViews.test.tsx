// V13 카드와 읽기 화면에는 작성일 문구를 보여 주지 않는다 (docs/acceptance.md V13)
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { getRecordMeeting } from "../../lib/record";
import type { Retrospective, RetrospectiveBody } from "../../types";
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
  preview: "본문",
  session: "2026-10",
  presentation_order: null,
  avatar: null,
  created_at: "2026-11-10T23:00:00+09:00",
  updated_at: "2026-11-10T23:00:00+09:00",
  checkin_members: { nickname: "피터", avatar_url: null },
};

const body: RetrospectiveBody = {
  id: "a1",
  content_html: "<p>본문</p>",
  content_markdown: "본문",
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
          canAdd={false}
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
          body={body}
          onRetryBody={() => {}}
          articles={[article]}
          meeting={meeting}
          memberId="m2"
          keyboardEnabled={false}
          onEdit={() => {}}
          onDelete={async () => {}}
          refreshStatus={undefined}
          onRefresh={async () => {}}
        />
      </MemoryRouter>,
    );
    expect(html).toContain("한 해 돌아보기");
    expect(html).toContain("피터");
    expect(html).not.toMatch(WORDING);
  });
});

// V21 읽기 화면 머리는 제목 아래 한 줄(닉네임 · 원문 열기)이고 얼굴이 없다 (docs/acceptance.md V21)
function renderReader(
  overrides: Partial<Retrospective>,
  memberId = "m2",
  articleBody: RetrospectiveBody | "error" | "loading" = body,
) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <RecordReader
        article={{ ...article, ...overrides }}
        body={articleBody === "loading" ? undefined : articleBody}
        onRetryBody={() => {}}
        articles={[article]}
        meeting={meeting}
        memberId={memberId}
        keyboardEnabled={false}
        onEdit={() => {}}
        onDelete={async () => {}}
        refreshStatus={undefined}
        onRefresh={async () => {}}
      />
    </MemoryRouter>,
  );
}

describe("F21 원문 다시 가져오기", () => {
  it.each(["ok", "failed", "degraded"] as const)(
    "F21 내 링크 글에는 파싱 상태가 %s여도 원문 다시 가져오기가 있다",
    (parse_status) => {
      const html = renderReader(
        {
          content_type: "url",
          source_url: "https://example.com/post",
          parse_status,
        },
        article.member_id,
      );
      expect(html).toContain("원문 다시 가져오기");
    },
  );

  it("F21 내가 직접 쓴 글, 주소 없는 글, 다른 사람의 글에서는 숨긴다", () => {
    const link = { source_url: "https://example.com/post" };
    expect(renderReader(link, article.member_id)).not.toContain(
      "원문 다시 가져오기",
    );
    expect(
      renderReader({ content_type: "url" }, article.member_id),
    ).not.toContain("원문 다시 가져오기");
    expect(renderReader({ content_type: "url", ...link })).not.toContain(
      "원문 다시 가져오기",
    );
  });
});

function bylineOf(html: string) {
  const match = html.match(
    /<p[^>]*data-testid="reader-byline"[^>]*>(.*?)<\/p>/,
  );
  return match?.[1] ?? null;
}

const originalLinks = (html: string) =>
  html.match(/<a [^>]*>원문 열기 ↗<\/a>/g) ?? [];

describe("V21 읽기 화면 머리", () => {
  const source = "https://example.com/post";

  it("V21 본문을 다 가져온 글: 닉네임과 새 탭 원문 링크가 제목 아래 한 줄에 있고 얼굴이 없다", () => {
    const html = renderReader({ source_url: source, parse_status: "ok" });
    const byline = bylineOf(html);
    expect(byline).toContain("피터");
    expect(byline).toContain(`href="${source}"`);
    expect(byline).toContain('target="_blank"');
    expect(byline).toContain('rel="noopener noreferrer"');
    expect(html.indexOf("<h1")).toBeLessThan(
      html.indexOf('data-testid="reader-byline"'),
    );
    // 목록 옆 칸의 얼굴은 article 밖에 있다
    const articleHtml = html.slice(html.indexOf("<article"));
    expect(articleHtml).not.toContain("<svg");
    expect(articleHtml).not.toMatch(/\d+월 회고/);
    expect(originalLinks(html)).toHaveLength(1);
  });

  it("V21 일부만 가져온 글: 머리 줄에는 닉네임만 있고 원문 링크는 안내 줄에만 있다", () => {
    const html = renderReader({ source_url: source, parse_status: "degraded" });
    const byline = bylineOf(html);
    expect(byline).toContain("피터");
    expect(byline).not.toContain("원문 열기");
    expect(html).toContain("본문을 일부만 가져왔어요.");
    expect(originalLinks(html)).toHaveLength(1);
  });

  it("V21 본문을 못 가져온 글: 머리 줄에는 닉네임만 있고 원문 링크는 카드에만 있다", () => {
    const html = renderReader({ source_url: source, parse_status: "failed" });
    const byline = bylineOf(html);
    expect(byline).toContain("피터");
    expect(byline).not.toContain("원문 열기");
    expect(html).toContain("본문을 가져오지 못했어요.");
    expect(originalLinks(html)).toHaveLength(1);
  });

  it("V21 원문 주소가 없으면 머리 줄에 닉네임만 있다", () => {
    const html = renderReader({ source_url: null, parse_status: null });
    expect(bylineOf(html)).not.toContain("원문 열기");
  });
});

// 본문은 글을 열 때 따로 받는다 (docs/acceptance.md P9, #278)
describe("P9 읽기 화면 본문 받기", () => {
  it("P9 본문을 받는 동안 제목·닉네임은 보이고 본문 자리에 불러오는 중이 보인다", () => {
    const html = renderReader({}, "m2", "loading");
    expect(html).toContain("한 해 돌아보기");
    expect(html).toContain("피터");
    expect(html).toContain("본문을 불러오는 중이에요");
    expect(html).not.toContain("<p>본문</p>");
  });

  it("P9 본문을 받지 못하면 오류와 다시 시도가 보인다", () => {
    const html = renderReader({}, "m2", "error");
    expect(html).toContain("본문을 불러오지 못했어요.");
    expect(html).toContain("다시 시도");
  });

  it("P9 받은 본문을 보여 준다", () => {
    const html = renderReader({});
    expect(html).toContain("<p>본문</p>");
  });

  it("P9 다른 글의 본문은 보여 주지 않는다", () => {
    const html = renderReader({}, "m2", { ...body, id: "other" });
    expect(html).not.toContain("<p>본문</p>");
    expect(html).toContain("본문을 불러오는 중이에요");
  });

  it("F5 본문을 못 가져온 글은 본문을 기다리지 않고 원문 열기 카드를 보여 준다", () => {
    const html = renderReader(
      { parse_status: "failed", source_url: "https://example.com/post" },
      "m2",
      "loading",
    );
    expect(html).toContain("본문을 가져오지 못했어요.");
    expect(html).not.toContain("본문을 불러오는 중이에요");
  });
});

describe("P10 카드 미리보기", () => {
  it("P10 카드는 미리보기 칸의 앞 140자에 …을 붙인다", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RecordCardGrid
          articles={[{ ...article, preview: "가".repeat(300) }]}
          engagement={{}}
          meeting={meeting}
          highlightedAuthor={null}
          onHighlight={() => {}}
          canAdd={false}
          onAddClick={() => {}}
        />
      </MemoryRouter>,
    );
    expect(html).toContain("가".repeat(140) + "…");
    expect(html).not.toContain("가".repeat(141));
  });
});
