begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(26);

select gen_random_uuid() as owner, gen_random_uuid() as peer,
       gen_random_uuid() as outsider, gen_random_uuid() as poll,
       gen_random_uuid() as offline_poll \gset
insert into auth.users (id, email)
select id, id || '@example.invalid'
from unnest(array[:'owner', :'peer', :'outsider']::uuid[]) ids(id);
insert into checkin_allowed_members (email, nickname)
select email, '테스트' from auth.users where id in (:'owner', :'peer');
insert into checkin_members (id, email, nickname)
select id, email, '테스트' from auth.users where id in (:'owner', :'peer', :'outsider');

-- 온라인 투표: 12/18(금)·12/21(월)은 평일 고정 21시, 12/19(토)는 10~22시 그리드
update checkin_vote_polls set status = 'closed' where status = 'open';
insert into checkin_vote_polls (id, session, year, month, type, date_from, date_to, dates,
                                time_weekday, time_start, time_end, status)
values (:'poll', '2026-12', 2026, 12, 'online', '2026-12-18', '2026-12-21',
        '["2026-12-18","2026-12-19","2026-12-21"]', '21:00', '10:00', '22:00', 'open'),
       (:'offline_poll', '2026-11', 2026, 11, 'offline', '2026-11-20', '2026-11-21',
        null, null, '10:00', '18:00', 'closed');
-- 앱(upsertVoteResponse)이 저장한 모양의 다른 멤버 응답
insert into checkin_vote_responses (poll_id, member_id, selected_dates, cannot_attend)
values (:'poll', :'peer', '[{"date":"2026-12-18","hours":[21]},{"date":"2026-12-19","hours":[14]}]', false);

create function pg_temp.login(user_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object(
    'role', 'authenticated', 'sub', user_id, 'email', user_id || '@example.invalid'
  )::text, true);
  set local role authenticated;
end;
$$;

select pg_temp.login(:'owner');

-- 새 필드
select is(checkin_mcp_open_poll() - array['title', 'deadline', 'votes_by_date', 'has_responded'],
  jsonb_build_object('poll_id', :'poll'::uuid, 'type', 'online', 'weekday_time', '21:00',
                     'hour_range', '{"start":10,"end":22}'::jsonb, 'my_response', null),
  '#348 get_open_poll에 poll_id·type·weekday_time·hour_range·my_response가 더해진다');
select is(jsonb_path_query_array(checkin_mcp_open_poll(), '$.votes_by_date[*].uses_hour_grid'),
  '[false, true, false]'::jsonb, '#348 날짜마다 시간 그리드 여부 (온라인은 주말만)');

-- 예전 응답(숫자 날짜)은 앱처럼 그 일이 처음 나오는 후보 날짜로 읽는다
reset role;
insert into checkin_vote_responses (poll_id, member_id, selected_dates)
values (:'poll', :'owner', '[{"date":19,"hours":[11]},{"date":30,"hours":[10]}]');
select pg_temp.login(:'owner');
select is(checkin_mcp_open_poll()->'my_response',
  '{"selected_dates":[{"date":"2026-12-19","hours":[11]}],"cannot_attend":false}'::jsonb,
  '#348 my_response의 예전 숫자 날짜는 후보 날짜로 풀고 없는 날은 뺀다');

-- 저장과 덮어쓰기
select is(checkin_mcp_submit_vote(:'poll',
  '[{"date":"2026-12-19","hours":[15,14,14]},{"date":"2026-12-18","hours":[9]}]', false)
  - 'updated_at',
  jsonb_build_object('poll_id', :'poll'::uuid,
    'selected_dates', '[{"date":"2026-12-18","hours":[21]},{"date":"2026-12-19","hours":[14,15]}]'::jsonb,
    'cannot_attend', false, 'spans_months', false),
  '#348 후보 날짜로 응답하면 저장되고, 온라인 평일은 보낸 hours와 상관없이 time_weekday 시각');
select is(checkin_mcp_open_poll()->'my_response',
  '{"selected_dates":[{"date":"2026-12-18","hours":[21]},{"date":"2026-12-19","hours":[14,15]}],"cannot_attend":false}'::jsonb,
  '#348 get_open_poll의 my_response가 저장한 응답을 돌려준다');
select is(jsonb_path_query_array(checkin_mcp_open_poll(), '$.votes_by_date[*].count'),
  '[2, 2, 0]'::jsonb, '#348 MCP로 저장한 응답이 앱에서 저장한 응답과 같게 집계된다');
select lives_ok($$select checkin_mcp_submit_vote(
  (select id from checkin_vote_polls where status = 'open'),
  '[{"date":"2026-12-21"}]', false)$$, '#348 다시 부르면 덮어쓴다');
select results_eq(
  format($$select selected_dates from checkin_vote_responses where poll_id = %L and member_id = %L$$,
         :'poll', :'owner'),
  $$values ('[{"date":"2026-12-21","hours":[21]}]'::jsonb)$$,
  '#348 응답 행은 하나이고 새 선택으로 바뀐다');

-- 불참
select is(checkin_mcp_submit_vote(:'poll', '[{"date":"2026-12-18"}]', true)->'selected_dates',
  '[]'::jsonb, '#348 cannot_attend면 selected_dates는 빈 배열로 저장된다');
select is((select cannot_attend from checkin_vote_responses where poll_id = :'poll' and member_id = :'owner'),
  true, '#348 불참 응답이 저장된다');

-- 검증 실패
select throws_ok(format($$select checkin_mcp_submit_vote(%L, '[{"date":"2026-12-20"}]', false)$$, :'poll'),
  '22023', '후보에 없는 날짜입니다: 2026-12-20', '#348 후보에 없는 날짜는 거절');
select throws_ok(format($$select checkin_mcp_submit_vote(%L, '[{"date":"2026-12-19","hours":[23]}]', false)$$, :'poll'),
  '22023', '12월 19일은 10시~22시 중에서 골라 주세요.', '#348 범위 밖 시간은 거절');
select throws_ok(format($$select checkin_mcp_submit_vote(%L, '[{"date":"2026-12-19","hours":[9]}]', false)$$, :'poll'),
  '22023', '12월 19일은 10시~22시 중에서 골라 주세요.', '#348 범위보다 이른 시간도 거절');
select throws_ok(format($$select checkin_mcp_submit_vote(%L, '[{"date":"2026-12-19","hours":[14.5]}]', false)$$, :'poll'),
  '22023', '12월 19일은 10시~22시 중에서 골라 주세요.', '#348 정수가 아닌 시간은 거절');
select throws_ok(format($$select checkin_mcp_submit_vote(%L, '[{"date":"2026-12-19"}]', false)$$, :'poll'),
  '22023', '12월 19일은 시간을 1개 이상 골라 주세요.', '#348 시간 그리드 날에 시간이 없으면 거절');
select throws_ok(format($$select checkin_mcp_submit_vote(%L, '[{"date":"2026-12-19","hours":[]}]', false)$$, :'poll'),
  '22023', '12월 19일은 시간을 1개 이상 골라 주세요.', '#348 빈 시간 배열도 거절');
select throws_ok(format($$select checkin_mcp_submit_vote(%L, '[]', false)$$, :'poll'),
  '22023', '참석할 수 있는 날짜를 1개 이상 고르거나 불참으로 응답해 주세요.', '#348 날짜 없이 참석 응답은 거절');
select throws_ok(format($$select checkin_mcp_submit_vote(%L, '[{"date":"2026-12-18"},{"date":"2026-12-18"}]', false)$$, :'poll'),
  '22023', '같은 날짜가 두 번 있습니다: 2026-12-18', '#348 같은 날짜 두 번은 거절');
select throws_ok(format($$select checkin_mcp_submit_vote(%L, '{"date":"2026-12-18"}', false)$$, :'poll'),
  '22023', 'selections는 {date, hours} 배열이어야 합니다.', '#348 배열이 아닌 선택은 거절');
select is((select selected_dates from checkin_vote_responses where poll_id = :'poll' and member_id = :'owner'),
  '[]'::jsonb, '#348 거절된 호출은 저장된 응답을 바꾸지 않는다');

-- 열린 투표가 아니면 거절
select throws_ok(format($$select checkin_mcp_submit_vote(%L, '[{"date":"2026-11-20","hours":[10]}]', false)$$, :'offline_poll'),
  '55000', '열린 투표가 아닙니다. 마감되었거나 확정된 투표에는 응답할 수 없습니다.', '#348 closed 투표는 거절');
reset role;
update checkin_vote_polls set status = 'confirmed' where id = :'poll';
select pg_temp.login(:'owner');
select throws_ok(format($$select checkin_mcp_submit_vote(%L, '[{"date":"2026-12-18"}]', false)$$, :'poll'),
  '55000', '열린 투표가 아닙니다. 마감되었거나 확정된 투표에는 응답할 수 없습니다.', '#348 confirmed 투표는 거절');
reset role;
update checkin_vote_polls set status = 'open' where id = :'poll';

-- 다른 멤버·화이트리스트 밖·비로그인
select is((select selected_dates from checkin_vote_responses where poll_id = :'poll' and member_id = :'peer'),
  '[{"date":"2026-12-18","hours":[21]},{"date":"2026-12-19","hours":[14]}]'::jsonb,
  '#348 다른 멤버 응답은 바뀌지 않는다');
select pg_temp.login(:'outsider');
select throws_ok(format($$select checkin_mcp_submit_vote(%L, '[{"date":"2026-12-18"}]', false)$$, :'poll'),
  'P0002', '투표를 찾을 수 없습니다.', '#348 화이트리스트 밖 사용자는 거절');
reset role;
select is((select count(*)::integer from checkin_vote_responses where member_id = :'outsider'),
  0, '#348 화이트리스트 밖 사용자의 응답은 저장되지 않는다');
set local role anon;
select throws_ok(format($$select checkin_mcp_submit_vote(%L, '[]', true)$$, :'poll'),
  '42501', null, '#348 비로그인은 실행 권한 없음');

select * from finish();
rollback;
