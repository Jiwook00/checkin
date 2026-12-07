-- 일정 투표는 관리자만 삭제하고, 삭제하면 그 투표의 응답도 함께 지워진다 (#115).
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select gen_random_uuid() as member, gen_random_uuid() as admin,
       gen_random_uuid() as outsider, gen_random_uuid() as poll \gset
insert into auth.users (id, email)
select id, id || '@example.invalid'
from unnest(array[:'member', :'admin', :'outsider']::uuid[]) as ids(id);

insert into checkin_allowed_members (email, nickname)
select email, '테스트' from auth.users where id in (:'member', :'admin');

-- outsider 는 화이트리스트에서 빠졌지만 관리자 표시가 남은 사람이다.
insert into checkin_members (id, email, nickname, is_admin)
select id, email, '테스트', id in (:'admin', :'outsider')
from auth.users where id in (:'member', :'admin', :'outsider');

create function pg_temp.login(user_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object(
    'role', 'authenticated', 'sub', user_id, 'email', user_id || '@example.invalid'
  )::text, true);
  set local role authenticated;
end;
$$;

-- discord_event_id 가 있어서 삭제할 때 이벤트 삭제 트리거(#103)도 함께 돈다.
insert into checkin_vote_polls (id, session, year, month, status, date_from, date_to, discord_event_id)
values (:'poll', 'pgTAP', 2026, 12, 'confirmed', '2026-12-01', '2026-12-31', '12345678901234567');
insert into checkin_vote_responses (poll_id, member_id)
values (:'poll', :'member'), (:'poll', :'admin');

select plan(6);

set local role anon;
with changed as (delete from checkin_vote_polls where id = :'poll' returning 1)
select is(count(*), 0::bigint, 'R7 비로그인 삭제 차단') from changed;

reset role;
select pg_temp.login(:'outsider');
with changed as (delete from checkin_vote_polls where id = :'poll' returning 1)
select is(count(*), 0::bigint, 'R7 화이트리스트 밖 관리자 삭제 차단') from changed;

select pg_temp.login(:'member');
with changed as (delete from checkin_vote_polls where id = :'poll' returning 1)
select is(count(*), 0::bigint, 'R7 일반 멤버 삭제 차단') from changed;

select pg_temp.login(:'admin');
with changed as (delete from checkin_vote_polls where id = :'poll' returning 1)
select is(count(*), 1::bigint, 'R7 관리자 삭제') from changed;

reset role;
select is((select count(*) from checkin_vote_polls where id = :'poll'), 0::bigint, 'R7 삭제한 투표가 남지 않음');
select is((select count(*) from checkin_vote_responses where poll_id = :'poll'), 0::bigint, 'R7 다른 멤버의 응답까지 함께 삭제');

select * from finish();
rollback;
