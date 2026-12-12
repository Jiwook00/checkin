-- 연말 결산 "체크아웃" 데이터 (#309, 에픽 #307)
--   checkin_year_reviews : 해마다 한 줄. data 모양은 src/lib/year-review.ts의 YearReviewData
--
-- 저장소가 공개라서 멤버 글 발췌·사진 주소는 코드가 아니라 이 표에 둔다.
-- 읽기는 화이트리스트 멤버만, 쓰기는 service role만 (scripts/year-review/upload.ts). 앱에는 쓰기 정책이 없다.

CREATE TABLE checkin_year_reviews (
  year INT PRIMARY KEY CHECK (year BETWEEN 1900 AND 2999),
  data JSONB NOT NULL,
  -- 화면 공개 시각. 비어 있어도 멤버는 읽을 수 있다 (출시 전 개발 모드 화면이 읽는다)
  published_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE checkin_year_reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read year reviews" ON checkin_year_reviews
  FOR SELECT TO authenticated USING ((SELECT is_checkin_member()));

-- 읽기 정책이 없는 anon은 0건을 받는다. 쓰기는 권한부터 없앤다
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON checkin_year_reviews FROM anon, authenticated;
