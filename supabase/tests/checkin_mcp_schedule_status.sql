begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(15);

select gen_random_uuid() as owner, gen_random_uuid() as outsider,
       gen_random_uuid() as p_closed, gen_random_uuid() as p_open,
       gen_random_uuid() as p_conf1, gen_random_uuid() as p_conf2,
       gen_random_uuid() as p_past,
       (now() at time zone 'Asia/Seoul')::date as kst_today \gset
insert into auth.users (id, email)
select id, id || '@example.invalid' from unnest(array[:'owner', :'outsider']::uuid[]) ids(id);
insert into checkin_allowed_members (email, nickname)
select email, '테스트' from auth.users where id = :'owner';
insert into checkin_members (id, email, nickname)
select id, email, '테스트' from auth.users where id in (:'owner', :'outsider');

-- 시드의 투표·공지가 있어도 기대가 흔들리지 않게 모두 치운다.
delete from checkin_vote_polls;
delete from checkin_announcements;

create function pg_temp.login(user_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object(
    'role', 'authenticated', 'sub', user_id, 'email', user_id || '@example.invalid'
  )::text, true);
  set local role authenticated;
end;
$$;

-- none
select pg_temp.login(:'owner');
select is(checkin_mcp_schedule_status(), '{"state":"none","announcement":null}'::jsonb,
  '#346 투표가 하나도 없으면 none');

-- closed: 가장 최근 투표가 마감됐고 확정 전
reset role;
insert into checkin_vote_polls (id, session, year, month, status, date_from, date_to, created_at)
values (:'p_closed', 'pgTAP-closed', 2026, 11, 'closed', '2026-11-01', '2026-11-10', '2026-11-01');
select pg_temp.login(:'owner');
select is(checkin_mcp_schedule_status(), '{"state":"closed","title":"2026년 11월 일정 투표","announcement":null}'::jsonb,
  '#346 마감 후 확정 전이면 closed와 제목');

-- 더 새 투표가 열리면 지난 closed는 보이지 않고 voting
reset role;
insert into checkin_vote_polls (id, session, year, month, status, date_from, date_to, dates, vote_deadline, created_at)
values (:'p_open', 'pgTAP-open', 2026, 12, 'open', '2026-12-20', '2026-12-26', '["2026-12-20"]', '2026-12-19', '2026-12-01');
select pg_temp.login(:'owner');
select is(checkin_mcp_schedule_status()->>'state', 'voting', '#346 열린 투표가 있으면 voting');
select is(checkin_mcp_schedule_status() - 'state',
  checkin_mcp_open_poll() || '{"announcement":null}'::jsonb,
  '#346 voting 값은 checkin_mcp_open_poll과 같다');

-- confirmed가 있으면 열린 투표보다 우선, 지나지 않은 것 중 가장 이른 것
reset role;
insert into checkin_vote_polls (id, session, year, month, status, type, location, confirmed_date, confirmed_time,
                                meeting_url, meeting_password, date_from, date_to, created_at)
values (:'p_conf1', 'pgTAP-c1', 2027, 1, 'confirmed', 'offline', '성수', '2099-01-10', '21:00',
        'https://secret.example/room', 'pw1234', '2099-01-01', '2099-01-31', '2026-12-02'),
       (:'p_conf2', 'pgTAP-c2', 2027, 2, 'confirmed', 'online', null, '2099-02-10', '21:00',
        'https://secret.example/room2', 'pw5678', '2099-02-01', '2099-02-28', '2026-12-03');
select pg_temp.login(:'owner');
select is(checkin_mcp_schedule_status(),
  '{"state":"confirmed","date":"2099-01-10","time":"21:00","weekday":"토","type":"offline","location":"성수","session":"pgTAP-c1","announcement":null}'::jsonb,
  '#346 확정 일정이 열린 투표보다 우선하고 가장 이른 것을 고른다');
select ok(checkin_mcp_schedule_status()::text not like '%secret.example%' and checkin_mcp_schedule_status()::text not like '%pw1234%',
  '#346 meeting_url과 meeting_password는 결과에 없다');
select ok(checkin_mcp_schedule_status()::text not like '%meeting_%', '#346 meeting_ 키가 없다');

-- KST 경계: 오늘(KST) 00:00은 지났고, 시각이 없으면 그날 끝까지 유효
reset role;
delete from checkin_vote_polls where id in (:'p_conf1', :'p_conf2');
insert into checkin_vote_polls (id, session, year, month, status, type, confirmed_date, confirmed_time, date_from, date_to, created_at)
values (:'p_past', 'pgTAP-past', 2026, 12, 'confirmed', 'online', :'kst_today', '00:00', :'kst_today', :'kst_today', '2026-12-04');
select pg_temp.login(:'owner');
select is(checkin_mcp_schedule_status()->>'state', 'voting', '#346 확정 일시(KST)가 지났으면 다음 우선순위(voting)로');
reset role;
update checkin_vote_polls set confirmed_time = null where id = :'p_past';
select pg_temp.login(:'owner');
select is(checkin_mcp_schedule_status()->>'state', 'confirmed', '#346 시각이 없으면 그날(KST) 끝까지 confirmed');
reset role;
update checkin_vote_polls set confirmed_time = '23:59', confirmed_date = :'kst_today' where id = :'p_past';
select pg_temp.login(:'owner');
select is(checkin_mcp_schedule_status()->>'state', 'confirmed', '#346 KST 오늘 23:59는 UTC 날짜와 무관하게 아직 confirmed');

-- 확정과 투표가 없어지면 closed로, 공지는 활성 하나만
reset role;
delete from checkin_vote_polls where id in (:'p_past', :'p_open');
insert into checkin_announcements (content, created_by) values ('이전 공지', :'owner'), ('장소가 바뀝니다', :'owner');
select pg_temp.login(:'owner');
select is(checkin_mcp_schedule_status(),
  '{"state":"closed","title":"2026년 11월 일정 투표","announcement":"장소가 바뀝니다"}'::jsonb,
  '#346 활성 공지 하나만 announcement로');

-- 화이트리스트 밖·anon
select pg_temp.login(:'outsider');
select is(checkin_mcp_schedule_status(), '{"state":"none","announcement":null}'::jsonb,
  '#346 화이트리스트 밖 사용자는 none');
select is(checkin_mcp_schedule_status()->>'announcement', null, '#346 화이트리스트 밖 사용자는 공지도 못 본다');
set local role anon;
select throws_ok($$select checkin_mcp_schedule_status()$$, '42501', null, '#346 anon은 실행 권한 없음');
select is(has_function_privilege('authenticated', 'public.checkin_mcp_schedule_status()', 'execute'), true,
  '#346 authenticated만 실행');

select * from finish();
rollback;
