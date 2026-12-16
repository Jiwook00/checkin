-- 원격 MCP 투표 응답 쓰기 (#348, ADR 0019).
-- 응답 내용 검증은 앱(upsertVoteResponse)에만 있었다. MCP는 아무 값이나 보낼 수 있어
-- 검증과 저장을 SECURITY INVOKER 함수 하나로 묶는다. 저장은 기존 RLS를 그대로 통과한다.

-- 앱의 clockTime(): "21:00", "21:00:00"만 시각으로 본다
CREATE FUNCTION public.checkin_mcp_clock_hour(p_value text)
RETURNS integer
LANGUAGE sql IMMUTABLE SET search_path = ''
AS $$
  SELECT CASE
    WHEN p_value ~ '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9](\.[0-9]+)?)?$'
    THEN left(p_value, 2)::integer
  END;
$$;

-- get_open_poll: 1단계 키는 그대로 두고 키만 더한다 (위젯 호환)
CREATE OR REPLACE FUNCTION public.checkin_mcp_open_poll()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  WITH poll AS (
    SELECT id, year, month, type, vote_deadline, dates, date_from, date_to,
           coalesce(public.checkin_mcp_clock_hour(time_weekday), 22) AS weekday_hour,
           public.checkin_mcp_clock_hour(time_start) AS start_hour,
           public.checkin_mcp_clock_hour(time_end) AS end_hour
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
    SELECT d.date, count(DISTINCT r.member_id) AS count,
           (poll.type = 'offline' OR extract(isodow FROM d.date) >= 6) AS uses_hour_grid
    FROM numbered_dates d
    CROSS JOIN poll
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
    GROUP BY d.date, poll.type
  )
  SELECT jsonb_build_object(
    'title', format('%s년 %s월 일정 투표', poll.year, poll.month),
    'deadline', poll.vote_deadline,
    'votes_by_date', coalesce((SELECT jsonb_agg(to_jsonb(counts) ORDER BY counts.date) FROM counts), '[]'::jsonb),
    'has_responded', EXISTS (SELECT 1 FROM responses WHERE member_id = (SELECT auth.uid())),
    'poll_id', poll.id,
    'type', poll.type,
    'weekday_time', lpad(poll.weekday_hour::text, 2, '0') || ':00',
    'hour_range', CASE WHEN poll.start_hour IS NOT NULL AND poll.end_hour IS NOT NULL
                       THEN jsonb_build_object('start', poll.start_hour, 'end', poll.end_hour) END,
    -- 예전 응답의 숫자 날짜는 앱(normalizeVoteResponses)처럼 그 일이 처음 나오는 후보로 읽는다
    'my_response', (SELECT jsonb_build_object(
                      'selected_dates', coalesce((
                        SELECT jsonb_agg(jsonb_build_object('date', d.date::text, 'hours', s.value->'hours')
                                         ORDER BY s.ordinality)
                        FROM jsonb_array_elements(r.selected_dates) WITH ORDINALITY AS s(value, ordinality)
                        JOIN numbered_dates d
                          ON s.value->'date' = to_jsonb(d.date::text)
                          OR (d.day_rank = 1 AND s.value->'date' = to_jsonb(d.day))
                      ), '[]'::jsonb),
                      'cannot_attend', r.cannot_attend)
                    FROM responses r WHERE r.member_id = (SELECT auth.uid()))
  )
  FROM poll;
$$;

-- 내 응답을 통째로 바꾼다 (앱의 upsertVoteResponse와 같은 저장 모양).
-- 오류 코드: 42501 로그인 없음, P0002 투표 없음(화이트리스트 밖 포함), 55000 열린 투표 아님, 22023 입력 오류
CREATE FUNCTION public.checkin_mcp_submit_vote(
  p_poll_id uuid,
  p_selections jsonb,
  p_cannot_attend boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_poll public.checkin_vote_polls;
  v_candidates date[];
  v_weekday_hour integer;
  v_start_hour integer;
  v_end_hour integer;
  v_selected jsonb := '[]'::jsonb;
  v_selection jsonb;
  v_date date;
  v_label text;
  v_hours integer[];
  v_seen date[] := '{}';
  v_saved public.checkin_vote_responses;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION '로그인이 필요합니다.' USING ERRCODE = '42501';
  END IF;

  -- RLS가 화이트리스트 밖 사용자에게는 투표를 보여 주지 않는다
  SELECT * INTO v_poll FROM public.checkin_vote_polls WHERE id = p_poll_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION '투표를 찾을 수 없습니다.' USING ERRCODE = 'P0002';
  END IF;
  -- 마감일(vote_deadline)은 앱처럼 막지 않는다
  IF v_poll.status <> 'open' THEN
    RAISE EXCEPTION '열린 투표가 아닙니다. 마감되었거나 확정된 투표에는 응답할 수 없습니다.'
      USING ERRCODE = '55000';
  END IF;

  IF NOT coalesce(p_cannot_attend, false) THEN
    IF p_selections IS NULL OR jsonb_typeof(p_selections) <> 'array' THEN
      RAISE EXCEPTION 'selections는 {date, hours} 배열이어야 합니다.' USING ERRCODE = '22023';
    END IF;
    IF jsonb_array_length(p_selections) = 0 THEN
      RAISE EXCEPTION '참석할 수 있는 날짜를 1개 이상 고르거나 불참으로 응답해 주세요.'
        USING ERRCODE = '22023';
    END IF;

    -- 후보 날짜: dates가 있으면 그 목록, 없으면 date_from~date_to (src/lib/vote-dates.ts)
    SELECT array_agg(DISTINCT candidate) INTO v_candidates
    FROM (
      SELECT value::date AS candidate
      FROM jsonb_array_elements_text(
        CASE WHEN jsonb_typeof(v_poll.dates) = 'array' THEN v_poll.dates ELSE '[]'::jsonb END)
      UNION
      SELECT v_poll.date_from + day_offset
      FROM generate_series(0, v_poll.date_to - v_poll.date_from) AS day_offset
      WHERE v_poll.dates IS NULL OR v_poll.dates = '[]'::jsonb
    ) c;
    v_weekday_hour := coalesce(public.checkin_mcp_clock_hour(v_poll.time_weekday), 22);
    v_start_hour := public.checkin_mcp_clock_hour(v_poll.time_start);
    v_end_hour := public.checkin_mcp_clock_hour(v_poll.time_end);

    FOR v_selection IN SELECT value FROM jsonb_array_elements(p_selections) LOOP
      IF jsonb_typeof(v_selection) <> 'object'
         OR jsonb_typeof(v_selection->'date') <> 'string'
         OR NOT (v_selection->>'date') ~ '^\d{4}-\d{2}-\d{2}$' THEN
        RAISE EXCEPTION 'selections는 {date, hours} 배열이어야 합니다.' USING ERRCODE = '22023';
      END IF;
      BEGIN
        v_date := (v_selection->>'date')::date;
      EXCEPTION WHEN others THEN
        RAISE EXCEPTION '후보에 없는 날짜입니다: %', v_selection->>'date' USING ERRCODE = '22023';
      END;
      IF NOT v_date = ANY (v_candidates) THEN
        RAISE EXCEPTION '후보에 없는 날짜입니다: %', v_selection->>'date' USING ERRCODE = '22023';
      END IF;
      IF v_date = ANY (v_seen) THEN
        RAISE EXCEPTION '같은 날짜가 두 번 있습니다: %', v_date USING ERRCODE = '22023';
      END IF;
      v_seen := v_seen || v_date;
      v_label := format('%s월 %s일', extract(month FROM v_date), extract(day FROM v_date));

      IF v_poll.type = 'online' AND extract(isodow FROM v_date) < 6 THEN
        -- 온라인 평일은 보낸 hours와 상관없이 고정 시각
        v_hours := ARRAY[v_weekday_hour];
      ELSE
        IF jsonb_typeof(v_selection->'hours') IS DISTINCT FROM 'array'
           OR jsonb_array_length(v_selection->'hours') = 0 THEN
          RAISE EXCEPTION '%은 시간을 1개 이상 골라 주세요.', v_label USING ERRCODE = '22023';
        END IF;
        IF v_start_hour IS NULL OR v_end_hour IS NULL OR EXISTS (
          SELECT 1 FROM jsonb_array_elements(v_selection->'hours') AS hour
          WHERE jsonb_typeof(hour) <> 'number'
             OR NOT (hour #>> '{}') ~ '^\d+$'
             OR (hour #>> '{}')::numeric NOT BETWEEN v_start_hour AND v_end_hour
        ) THEN
          RAISE EXCEPTION '%은 %시~%시 중에서 골라 주세요.', v_label, v_start_hour, v_end_hour
            USING ERRCODE = '22023';
        END IF;
        SELECT array_agg(DISTINCT (hour #>> '{}')::integer ORDER BY (hour #>> '{}')::integer)
        INTO v_hours
        FROM jsonb_array_elements(v_selection->'hours') AS hour;
      END IF;

      v_selected := v_selected || jsonb_build_object('date', v_date::text, 'hours', to_jsonb(v_hours));
    END LOOP;

    SELECT coalesce(jsonb_agg(s ORDER BY s->>'date'), '[]'::jsonb) INTO v_selected
    FROM jsonb_array_elements(v_selected) AS s;
  END IF;

  -- member_id는 auth.uid()로만 채운다. 기존 RLS(본인 응답 insert/update + 화이트리스트)를 통과한다
  INSERT INTO public.checkin_vote_responses (poll_id, member_id, selected_dates, cannot_attend, updated_at)
  VALUES (p_poll_id, v_uid, v_selected, coalesce(p_cannot_attend, false), now())
  ON CONFLICT (poll_id, member_id) DO UPDATE
    SET selected_dates = excluded.selected_dates,
        cannot_attend = excluded.cannot_attend,
        updated_at = excluded.updated_at
  RETURNING * INTO v_saved;

  RETURN jsonb_build_object(
    'poll_id', v_saved.poll_id,
    'selected_dates', v_saved.selected_dates,
    'cannot_attend', v_saved.cannot_attend,
    'updated_at', v_saved.updated_at,
    -- 앱 요약처럼 후보가 두 달에 걸치면 월을 붙인다
    'spans_months', (
      SELECT to_char(min(d), 'YYYY-MM') <> to_char(max(d), 'YYYY-MM')
      FROM (
        SELECT value::date AS d
        FROM jsonb_array_elements_text(
          CASE WHEN jsonb_typeof(v_poll.dates) = 'array' THEN v_poll.dates ELSE '[]'::jsonb END)
        UNION ALL SELECT v_poll.date_from UNION ALL SELECT v_poll.date_to
      ) c
    )
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.checkin_mcp_clock_hour(text),
  public.checkin_mcp_submit_vote(uuid, jsonb, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.checkin_mcp_clock_hour(text),
  public.checkin_mcp_submit_vote(uuid, jsonb, boolean) TO authenticated;
