-- MCP get_schedule_status (#346): 확정 일정 → 열린 투표 → 마감 후 확정 전 → 없음.
-- 호출자의 JWT와 기존 RLS로 읽는다. meeting_url·meeting_password는 돌려주지 않는다.
CREATE FUNCTION public.checkin_mcp_schedule_status()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  WITH confirmed AS (
    SELECT p.session, p.confirmed_date, p.confirmed_time, p.type, p.location
    FROM public.checkin_vote_polls p
    WHERE p.status = 'confirmed' AND p.confirmed_date IS NOT NULL
      AND (
        CASE WHEN p.confirmed_time ~ '^([01]?[0-9]|2[0-3]):[0-5][0-9]$'
             THEN (p.confirmed_date + p.confirmed_time::time)
             ELSE (p.confirmed_date + 1)::timestamp
        END
      ) AT TIME ZONE 'Asia/Seoul' > now()
    ORDER BY p.confirmed_date, p.confirmed_time NULLS LAST, p.id
    LIMIT 1
  ), latest AS (
    -- 지난 달에 마감만 되고 확정되지 않은 투표가 계속 남지 않도록 가장 최근 투표만 본다
    SELECT status, year, month FROM public.checkin_vote_polls
    ORDER BY created_at DESC, id LIMIT 1
  ), announcement AS (
    SELECT to_jsonb(a.content) AS content
    FROM public.checkin_announcements a
    WHERE a.is_active
    ORDER BY a.created_at DESC, a.id
    LIMIT 1
  )
  SELECT jsonb_build_object('announcement', (SELECT content FROM announcement)) || CASE
    WHEN EXISTS (SELECT 1 FROM confirmed) THEN (
      SELECT jsonb_build_object(
        'state', 'confirmed',
        'date', c.confirmed_date,
        'time', c.confirmed_time,
        'weekday', (ARRAY['일','월','화','수','목','금','토'])[extract(dow FROM c.confirmed_date)::integer + 1],
        'type', c.type,
        'location', c.location,
        'session', c.session
      ) FROM confirmed c
    )
    WHEN public.checkin_mcp_open_poll() IS NOT NULL THEN
      jsonb_build_object('state', 'voting') || public.checkin_mcp_open_poll()
    WHEN (SELECT status FROM latest) = 'closed' THEN (
      SELECT jsonb_build_object(
        'state', 'closed',
        'title', format('%s년 %s월 일정 투표', l.year, l.month)
      ) FROM latest l
    )
    ELSE jsonb_build_object('state', 'none')
  END;
$$;

REVOKE EXECUTE ON FUNCTION public.checkin_mcp_schedule_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.checkin_mcp_schedule_status() TO authenticated;
