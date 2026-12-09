-- 새 일정 투표 만들기를 한 트랜잭션으로 (#170)
--
-- 앱이 "기존 투표 닫기" update 와 "새 투표 삽입" insert 를 따로 보내서, 삽입이 실패하면
-- 기존 투표가 닫힌 채 남았다. 두 일을 한 함수에 넣어 삽입이 실패하면 닫기도 함께 되돌린다.
--
-- SECURITY INVOKER: 호출한 사용자의 RLS 가 그대로 걸린다. 화이트리스트 밖 사용자는
-- RESTRICTIVE "Require whitelist member" 정책(#167)에 막혀 update 가 0행이고 insert 는 실패한다.
-- 세션·연·월은 앱의 createPoll 이 계산하던 대로 date_from 에서 정한다.
-- 추가형 변경이라 앱을 먼저 배포해도, 함수를 먼저 올려도 깨지지 않는다.

CREATE OR REPLACE FUNCTION public.checkin_create_vote_poll(
  p_type text,
  p_location text,
  p_date_from date,
  p_date_to date,
  p_dates jsonb,
  p_time_weekday text,
  p_time_start text,
  p_time_end text,
  p_vote_deadline date
)
RETURNS public.checkin_vote_polls
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_poll public.checkin_vote_polls;
  v_year int := EXTRACT(YEAR FROM p_date_from)::int;
  v_month int := EXTRACT(MONTH FROM p_date_from)::int;
BEGIN
  UPDATE public.checkin_vote_polls
    SET status = 'closed', updated_at = now()
    WHERE status IN ('open', 'confirmed');

  INSERT INTO public.checkin_vote_polls (
    type, location, date_from, date_to, dates, time_weekday,
    time_start, time_end, vote_deadline, session, year, month
  ) VALUES (
    p_type, p_location, p_date_from, p_date_to, p_dates, p_time_weekday,
    p_time_start, p_time_end, p_vote_deadline,
    v_year || '-' || lpad(v_month::text, 2, '0'), v_year, v_month
  )
  RETURNING * INTO v_poll;

  RETURN v_poll;
END;
$$;

REVOKE ALL ON FUNCTION public.checkin_create_vote_poll(text, text, date, date, jsonb, text, text, text, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.checkin_create_vote_poll(text, text, date, date, jsonb, text, text, text, date) TO authenticated;
