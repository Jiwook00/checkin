-- 로그인 확인과 신규 멤버 생성을 한 요청으로 처리한다 (#279).
CREATE FUNCTION public.checkin_me()
RETURNS TABLE (
  id uuid,
  email text,
  nickname text,
  avatar_url text,
  is_admin boolean,
  discord_linked boolean,
  notify_comment_dm boolean,
  notify_comment_participant_dm boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  member_id uuid := auth.uid();
  allowed_email text;
  allowed_nickname text;
BEGIN
  -- is_checkin_member()와 같은 기준을 쓴다. 실제 auth.users 이메일로
  -- 호출자만 확인하며, 화이트리스트 밖에는 남은 프로필도 반환하지 않는다.
  SELECT u.email, a.nickname INTO allowed_email, allowed_nickname
  FROM auth.users u
  JOIN public.checkin_allowed_members a ON a.email = u.email
  WHERE u.id = member_id;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.checkin_members m WHERE m.id = member_id) THEN
    INSERT INTO public.checkin_members (id, email, nickname)
    VALUES (member_id, allowed_email, allowed_nickname)
    ON CONFLICT ON CONSTRAINT checkin_members_pkey DO NOTHING;
  END IF;

  RETURN QUERY
  SELECT m.id, allowed_email, allowed_nickname, m.avatar_url, m.is_admin,
    m.discord_user_id IS NOT NULL, m.notify_comment_dm, m.notify_comment_participant_dm
  FROM public.checkin_members m
  WHERE m.id = member_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.checkin_me() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.checkin_me() TO authenticated;
