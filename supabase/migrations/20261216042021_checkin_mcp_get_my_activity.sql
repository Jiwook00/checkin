CREATE FUNCTION public.checkin_mcp_get_my_activity(p_year integer)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = ''
AS $$
  WITH posts AS (
    SELECT r.id, r.title, r.session, r.created_at
    FROM public.checkin_retrospectives r
    WHERE r.member_id = (SELECT auth.uid())
      AND r.session BETWEEN p_year::text || '-01' AND p_year::text || '-12'
      AND r.session ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'
      -- 체크아웃의 isNoticePost와 같은 제목 규칙
      AND r.title !~ $notice$^\s*[<\[(][^>\])]*공지[^>\])]*[>\])]$notice$
  ), engagement AS (
    SELECT p.id, p.title, p.created_at, e.comment_count,
      e.reaction_count + (
        -- 체크아웃처럼 내 글에 달린 댓글의 반응도 글에 합산한다.
        SELECT count(*)
        FROM public.checkin_comments c
        JOIN public.checkin_reactions x ON x.target_type = 'comment' AND x.target_id = c.id
        WHERE c.retrospective_id = p.id
      ) AS reaction_count
    FROM posts p
    JOIN public.checkin_retrospective_engagement e ON e.retrospective_id = p.id
  ), months AS (
    SELECT DISTINCT right(session, 2)::integer AS month FROM posts
  ), runs AS (
    -- 달 번호에서 행 번호를 빼면 연속된 달끼리 같은 값이 된다.
    SELECT month - row_number() OVER (ORDER BY month) AS run FROM months
  ), top_posts AS (
    SELECT * FROM engagement
    ORDER BY reaction_count DESC, comment_count DESC, created_at DESC, id
    LIMIT 3
  )
  SELECT jsonb_build_object(
    'posts', (SELECT count(*) FROM posts),
    'sessions_written', (SELECT count(*) FROM months),
    'streak', COALESCE((SELECT count(*) FROM runs GROUP BY run ORDER BY count(*) DESC LIMIT 1), 0),
    'comments_received', COALESCE((SELECT sum(comment_count) FROM engagement), 0),
    'reactions_received', COALESCE((SELECT sum(reaction_count) FROM engagement), 0),
    'top_posts', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object('id', id, 'title', title, 'comment_count', comment_count, 'reaction_count', reaction_count)
        ORDER BY reaction_count DESC, comment_count DESC, created_at DESC, id
      )
      FROM top_posts
    ), '[]'::jsonb)
  )
  WHERE (SELECT public.is_checkin_member());
$$;

REVOKE EXECUTE ON FUNCTION public.checkin_mcp_get_my_activity(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.checkin_mcp_get_my_activity(integer) TO authenticated;
