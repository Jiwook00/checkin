-- 일정 투표 삭제를 관리자에게 연다 (#115)
--
-- checkin_vote_polls 에는 DELETE 정책이 없어서 앱의 삭제가 에러 없이 0행으로 끝났다.
-- 만든 사람 컬럼이 없어서 "만든 사람"은 가릴 수 없다. is_checkin_admin() 은 화이트리스트도 함께 보고,
-- RESTRICTIVE "Require whitelist member" 정책(#167)도 그대로 AND 로 걸린다.
--
-- checkin_vote_responses 에는 정책을 더하지 않는다. poll_id 의 ON DELETE CASCADE 는 RLS 를 거치지 않는다.
-- 삭제하면 AFTER DELETE 트리거(#103)가 디스코드 서버 이벤트를 지운다.

CREATE POLICY "admin delete polls" ON checkin_vote_polls
  FOR DELETE TO authenticated USING ((SELECT is_checkin_admin()));
