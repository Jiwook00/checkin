-- 사람별 체크아웃 데이터 (#328, 에픽 #307)
--   checkin_year_review_people : 해마다 멤버 한 사람 한 줄. data 모양은 src/lib/year-review.ts의 YearReviewPerson
--
-- 저장소가 공개라서 멤버 글에서 뽑은 문장은 코드가 아니라 이 표에 둔다. 추가형이라 지금 화면에는 영향이 없다.
-- 읽기는 화이트리스트 멤버만(다른 멤버의 체크아웃도 볼 수 있다), 쓰기는 service role만 (scripts/year-review/upload.ts --people).

CREATE TABLE checkin_year_review_people (
  year INT NOT NULL CHECK (year BETWEEN 1900 AND 2999),
  member_id UUID NOT NULL REFERENCES checkin_members(id) ON DELETE CASCADE,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (year, member_id)
);

ALTER TABLE checkin_year_review_people ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read year review people" ON checkin_year_review_people
  FOR SELECT TO authenticated USING ((SELECT is_checkin_member()));

-- 읽기 정책이 없는 anon은 0건을 받는다. 쓰기는 권한부터 없앤다
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON checkin_year_review_people FROM anon, authenticated;
