-- MCP 도구는 호출자의 JWT와 기존 테이블 RLS에서 읽는다 (#336).
CREATE FUNCTION public.checkin_mcp_comments(p_limit integer DEFAULT 20)
RETURNS TABLE (
  id uuid, post_id uuid, post_title text, author_name text,
  author_avatar_url text, body_preview text, created_at timestamptz
)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT c.id, p.id, p.title, m.nickname, m.avatar_url,
         CASE WHEN char_length(c.body) > 80 THEN left(c.body, 79) || '…' ELSE c.body END,
         c.created_at
  FROM public.checkin_comments c
  JOIN public.checkin_retrospectives p ON p.id = c.retrospective_id
  LEFT JOIN public.checkin_members m ON m.id = c.member_id
  WHERE p.member_id = (SELECT auth.uid()) AND c.member_id <> (SELECT auth.uid())
  ORDER BY c.created_at DESC, c.id
  LIMIT least(50, greatest(1, coalesce(p_limit, 20)));
$$;

CREATE FUNCTION public.checkin_mcp_open_poll()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  WITH poll AS (
    SELECT id, year, month, type, vote_deadline, dates, date_from, date_to
    FROM public.checkin_vote_polls
    WHERE status = 'open'
    ORDER BY created_at DESC, id
    LIMIT 1
  ), candidates AS (
    SELECT DISTINCT candidate::date AS date
    FROM poll, LATERAL jsonb_array_elements_text(poll.dates) AS candidate
    UNION
    SELECT poll.date_from + day_offset
    FROM poll, LATERAL generate_series(0, poll.date_to - poll.date_from) AS day_offset
    WHERE poll.dates IS NULL OR poll.dates = '[]'::jsonb
  ), numbered_dates AS (
    SELECT date, extract(day FROM date)::integer AS day,
           row_number() OVER (PARTITION BY extract(day FROM date) ORDER BY date) AS day_rank
    FROM candidates
  ), responses AS (
    SELECT r.member_id, r.selected_dates, r.cannot_attend, poll.type
    FROM public.checkin_vote_responses r JOIN poll ON poll.id = r.poll_id
  ), counts AS (
    SELECT d.date, count(DISTINCT r.member_id) AS count
    FROM numbered_dates d
    LEFT JOIN responses r ON NOT r.cannot_attend AND EXISTS (
      SELECT 1
      FROM jsonb_array_elements(r.selected_dates) AS selection
      WHERE (selection->'date' = to_jsonb(d.date::text)
             OR (d.day_rank = 1 AND selection->'date' = to_jsonb(d.day)))
        AND (
          (r.type = 'online' AND extract(isodow FROM d.date) < 6)
          OR EXISTS (
            SELECT 1 FROM jsonb_array_elements(
              CASE WHEN jsonb_typeof(selection->'hours') = 'array'
                   THEN selection->'hours' ELSE '[]'::jsonb END
            ) AS hour
            WHERE jsonb_typeof(hour) = 'number' AND (hour #>> '{}') ~ '^([0-9]|1[0-9]|2[0-3])$'
          )
        )
    )
    GROUP BY d.date
  )
  SELECT jsonb_build_object(
    'title', format('%s년 %s월 일정 투표', poll.year, poll.month),
    'deadline', poll.vote_deadline,
    'votes_by_date', coalesce((SELECT jsonb_agg(to_jsonb(counts) ORDER BY counts.date) FROM counts), '[]'::jsonb),
    'has_responded', EXISTS (SELECT 1 FROM responses WHERE member_id = (SELECT auth.uid()))
  )
  FROM poll;
$$;

REVOKE EXECUTE ON FUNCTION public.checkin_mcp_comments(integer), public.checkin_mcp_open_poll() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.checkin_mcp_comments(integer), public.checkin_mcp_open_poll() TO authenticated;
