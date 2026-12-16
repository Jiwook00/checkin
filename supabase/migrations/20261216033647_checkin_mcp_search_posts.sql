-- 회고와 멤버 후보 모두 호출자의 JWT와 기존 RLS 범위에서 조회한다 (#345).
CREATE FUNCTION public.checkin_mcp_search_posts(
  p_member text, p_from text, p_to text, p_query text, p_limit integer
)
RETURNS TABLE (
  id uuid, title text, session text, nickname text, avatar_url text,
  preview text, matched_in text, available_nicknames text[]
)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  WITH filters AS (
    SELECT lower(nullif(btrim(p_member), '')) AS member,
           '%' || replace(replace(replace(nullif(btrim(p_query), ''),
                                          '!', '!!'), '%', '!%'), '_', '!_') || '%' AS pattern
  ), roster AS (
    SELECT m.id, btrim(m.nickname) AS nickname, m.avatar_url
    FROM public.checkin_members m
  ), candidates AS (
    SELECT p.id, p.title, p.session, p.created_at, m.nickname, m.avatar_url,
           p.preview AS card_preview,
           CASE
             WHEN p.content_type = 'url' THEN p.content_markdown
             WHEN p.content_html IS NOT NULL THEN
               replace(replace(replace(replace(replace(regexp_replace(
                 regexp_replace(p.content_html, '</(p|h[1-6]|li|blockquote|pre|div)>|<br\s*/?>', ' ', 'gi'),
                 '<[^>]+>', '', 'g'),
                 '&nbsp;', ' '), '&lt;', '<'), '&gt;', '>'), '&quot;', '"'), '&amp;', '&')
             -- HTML이 없는 예전 글의 구조화된 본문도 글자만 검색한다.
             WHEN pg_input_is_valid(p.content_markdown, 'jsonb') THEN
               CASE WHEN p.content_markdown::jsonb->>'type' = 'doc'
                    THEN public.checkin_tiptap_text(p.content_markdown::jsonb)
                    ELSE p.content_markdown END
             ELSE p.content_markdown
           END AS body,
           p.content_type
    FROM public.checkin_retrospectives p
    LEFT JOIN roster m ON p.member_id = m.id
    CROSS JOIN filters f
    WHERE (f.member IS NULL OR lower(m.nickname) = f.member)
      AND (p_from IS NULL OR p.session >= p_from)
      AND (p_to IS NULL OR p.session <= p_to)
  ), matched AS (
    SELECT c.id, c.title, c.session, c.nickname, c.avatar_url,
           CASE WHEN c.content_type = 'url' THEN c.card_preview
                ELSE btrim(regexp_replace(c.body, '\s+', ' ', 'g')) END AS body_preview,
           CASE WHEN c.title ILIKE f.pattern ESCAPE '!' THEN 'title'
                WHEN c.body ILIKE f.pattern ESCAPE '!' THEN 'body' END AS matched_in,
           c.created_at
    FROM candidates c CROSS JOIN filters f
    WHERE f.pattern IS NULL
       OR c.title ILIKE f.pattern ESCAPE '!'
       OR c.body ILIKE f.pattern ESCAPE '!'
  ), results AS (
    SELECT m.id, m.title, m.session, m.nickname, m.avatar_url,
           CASE WHEN char_length(m.body_preview) > 140 THEN left(m.body_preview, 139) || '…'
                ELSE coalesce(m.body_preview, '') END AS preview,
           m.matched_in, NULL::text[] AS available_nicknames, m.created_at
    FROM matched m
    UNION ALL
    -- 멤버에게만 닉네임 후보를 돌려준다. 일치하는 멤버의 글이 없어도 빈 결과다.
    SELECT NULL, NULL, NULL, NULL, NULL, NULL, NULL,
           ARRAY(SELECT DISTINCT r.nickname FROM roster r WHERE r.nickname <> '' ORDER BY r.nickname),
           NULL
    FROM filters f
    WHERE f.member IS NOT NULL AND (SELECT public.is_checkin_member())
      AND NOT EXISTS (SELECT 1 FROM roster r WHERE lower(r.nickname) = f.member)
  )
  SELECT r.id, r.title, r.session, r.nickname, r.avatar_url, r.preview, r.matched_in, r.available_nicknames
  FROM results r
  ORDER BY r.session DESC, r.created_at DESC NULLS LAST, r.id
  LIMIT least(50, greatest(1, coalesce(p_limit, 20)));
$$;

REVOKE EXECUTE ON FUNCTION public.checkin_mcp_search_posts(text, text, text, text, integer) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.checkin_mcp_search_posts(text, text, text, text, integer) TO authenticated;
