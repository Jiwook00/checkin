CREATE FUNCTION public.checkin_mcp_get_session_board(p_session text)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = ''
AS $$
  WITH posts AS (
    SELECT r.id, r.member_id, r.title, r.presentation_order, r.created_at, m.nickname
    FROM public.checkin_retrospectives r
    LEFT JOIN public.checkin_members m ON m.id = r.member_id
    WHERE r.session = p_session
  )
  SELECT jsonb_build_object(
    'posts', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object('id', p.id, 'author', p.nickname, 'title', p.title,
                           'presentation_order', p.presentation_order)
        -- /회고시작과 같은 순서
        ORDER BY p.presentation_order DESC NULLS LAST, p.created_at, p.id
      )
      FROM posts p
    ), '[]'::jsonb),
    'not_yet', COALESCE((
      SELECT jsonb_agg(m.nickname ORDER BY m.nickname, m.id)
      FROM public.checkin_members m
      JOIN public.checkin_allowed_members a ON a.email = m.email
      WHERE NOT EXISTS (SELECT 1 FROM posts p WHERE p.member_id = m.id)
    ), '[]'::jsonb)
  )
  WHERE (SELECT public.is_checkin_member());
$$;

REVOKE EXECUTE ON FUNCTION public.checkin_mcp_get_session_board(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.checkin_mcp_get_session_board(text) TO authenticated;
