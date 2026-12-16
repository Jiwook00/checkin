begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(9);

select gen_random_uuid() as owner, gen_random_uuid() as peer,
       gen_random_uuid() as outsider, gen_random_uuid() as owner_post,
       gen_random_uuid() as peer_post, gen_random_uuid() as poll \gset
insert into auth.users (id, email)
select id, id || '@example.invalid'
from unnest(array[:'owner', :'peer', :'outsider']::uuid[]) ids(id);
insert into checkin_allowed_members (email, nickname)
select email, '테스트' from auth.users where id in (:'owner', :'peer');
insert into checkin_members (id, email, nickname)
select id, email, '테스트' from auth.users where id in (:'owner', :'peer', :'outsider');

insert into checkin_retrospectives (id, member_id, title, source_type, content_markdown, session)
values (:'owner_post', :'owner', '내 글', 'other', '본문', '2026-12'),
       (:'peer_post', :'peer', '다른 글', 'other', '본문', '2026-12');
insert into checkin_comments (retrospective_id, member_id, body, created_at)
values (:'owner_post', :'peer', '이전 댓글', '2026-12-14'),
       (:'owner_post', :'peer', repeat('가', 90), '2026-12-15'),
       (:'owner_post', :'owner', '본인 댓글', '2026-12-16'),
       (:'peer_post', :'owner', '다른 글에 달린 댓글', '2026-12-16');

update checkin_vote_polls set status = 'closed' where status = 'open';
insert into checkin_vote_polls (id, session, year, month, date_from, date_to, dates, vote_deadline)
values (:'poll', '2026-12', 2026, 12, '2026-12-20', '2027-01-20',
        '["2027-01-20","2026-12-20","2026-12-26"]', '2026-12-19');
insert into checkin_vote_responses (poll_id, member_id, selected_dates, cannot_attend)
values (:'poll', :'owner', '[{"date":20,"hours":[12,13]},{"date":"2026-12-20","hours":[14]},{"date":"2026-12-26","hours":[]}]', false),
       (:'poll', :'peer', '[{"date":"2026-12-20","hours":[12]}]', true);

create function pg_temp.login(user_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object(
    'role', 'authenticated', 'sub', user_id, 'email', user_id || '@example.invalid'
  )::text, true);
  set local role authenticated;
end;
$$;

select pg_temp.login(:'owner');
select results_eq($$select post_title, body_preview from checkin_mcp_comments(1)$$,
                  $$select '내 글', repeat('가', 79) || '…'$$,
                  '#336 내 글의 타인 댓글만 최신순으로 제한하고 미리보기는 80자');
select results_eq($$select body_preview from checkin_mcp_comments()$$,
                  $$values (repeat('가', 79) || '…'), ('이전 댓글')$$,
                  '#336 호출자 본인과 다른 글의 댓글 제외');
-- #348에서 더한 키(poll_id 등, 날짜마다 uses_hour_grid)는 checkin_mcp_submit_vote.sql이 본다
select is(checkin_mcp_open_poll() - array['poll_id', 'type', 'weekday_time', 'hour_range', 'my_response'],
  '{"title":"2026년 12월 일정 투표","deadline":"2026-12-19","votes_by_date":[{"date":"2026-12-20","count":1,"uses_hour_grid":true},{"date":"2026-12-26","count":0,"uses_hour_grid":true},{"date":"2027-01-20","count":0,"uses_hour_grid":false}],"has_responded":true}'::jsonb,
  '#336 날짜별 멤버 중복과 불참을 빼고 예전 숫자 날짜는 첫 후보로 해석');
select pg_temp.login(:'peer');
select results_eq($$select post_title, body_preview from checkin_mcp_comments()$$,
                  $$values ('다른 글', '다른 글에 달린 댓글')$$,
                  '#336 다른 멤버 JWT로 호출하면 그 멤버의 글만 집계');
select is(checkin_mcp_open_poll()->'has_responded', 'true'::jsonb, '#336 불참 응답도 응답한 것으로 표시');
select pg_temp.login(:'outsider');
select is_empty($$select * from checkin_mcp_comments()$$, '#336 화이트리스트 밖 댓글 조회 차단');
select is(checkin_mcp_open_poll(), null::jsonb, '#336 화이트리스트 밖 투표 조회 차단');
reset role;
update checkin_vote_polls set status = 'closed' where id = :'poll';
select pg_temp.login(:'owner');
select is(checkin_mcp_open_poll(), null::jsonb, '#336 열린 투표가 없으면 null');
set local role anon;
select throws_ok($$select checkin_mcp_open_poll()$$, '42501', null, '#336 비로그인 투표 도구 실행 차단');

select * from finish();
rollback;
