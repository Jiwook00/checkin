-- 화이트리스트에서 빠진 멤버는 바로 접근을 잃는다 (#165)
--   is_checkin_member() : 호출자의 이메일이 checkin_allowed_members 에 있는지
--
-- 그동안 화이트리스트는 앱(useAuth)과 일부 Edge Function만 확인했다. DB 정책은 authenticated 이면 읽기를 열어 두고
-- 쓰기는 auth.uid() = member_id 만 봐서, 화이트리스트에서 빠져도 프로필(checkin_members)이 남은 사람은 계속 읽고 썼다.
--
-- 기존 정책은 그대로 두고 RESTRICTIVE 정책을 더한다. RESTRICTIVE 는 기존(PERMISSIVE) 정책과 AND 로 묶여서
-- 화이트리스트 안 멤버의 권한은 바뀌지 않고, 밖의 사람만 모든 명령에서 막힌다.
-- checkin_allowed_members 는 앱이 로그인 직후 화이트리스트를 확인할 때 읽어야 해서 제외한다.

-- 이메일은 JWT 클레임이 아니라 auth.users 에서 읽는다. 앱(useAuth)이 비교하는 값과 같다.
CREATE FUNCTION is_checkin_member() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM auth.users u
    JOIN checkin_allowed_members a ON a.email = u.email
    WHERE u.id = auth.uid()
  )
$$;

REVOKE EXECUTE ON FUNCTION is_checkin_member() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION is_checkin_member() TO authenticated;

-- (SELECT ...) 로 감싸면 쿼리마다 한 번만 평가한다
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'checkin_members',
    'checkin_retrospectives',
    'checkin_comments',
    'checkin_reactions',
    'checkin_vote_polls',
    'checkin_vote_responses',
    'checkin_announcements',
    'checkin_session_questions'
  ] LOOP
    EXECUTE format(
      'CREATE POLICY "Require whitelist member" ON %I AS RESTRICTIVE FOR ALL TO authenticated
         USING ((SELECT is_checkin_member())) WITH CHECK ((SELECT is_checkin_member()))',
      t
    );
  END LOOP;
END;
$$;

-- 관리자도 화이트리스트에서 빠지면 관리자가 아니다. 관리자 테이블 RLS 와 Edge Function(_shared/admin-auth.ts)이 이 함수를 부른다
CREATE OR REPLACE FUNCTION is_checkin_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((SELECT is_admin FROM checkin_members WHERE id = auth.uid()), false)
     AND is_checkin_member()
$$;
