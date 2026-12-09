-- 새 일정 투표를 만들 때 기존 투표를 닫는 일과 새 투표 삽입은 한 트랜잭션이다 (#170).
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select gen_random_uuid() as member, gen_random_uuid() as outsider,
       gen_random_uuid() as open_poll, gen_random_uuid() as done_poll \gset
insert into auth.users (id, email)
select id, id || '@example.invalid'
from unnest(array[:'member', :'outsider']::uuid[]) as ids(id);

insert into checkin_allowed_members (email, nickname)
select email, '테스트' from auth.users where id = :'member';

insert into checkin_members (id, email, nickname)
select id, email, '테스트' from auth.users where id in (:'member', :'outsider');

create function pg_temp.login(user_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object(
    'role', 'authenticated', 'sub', user_id, 'email', user_id || '@example.invalid'
  )::text, true);
  set local role authenticated;
end;
$$;

-- 시드의 진행 중 투표가 있어도 이 테스트의 기대가 흔들리지 않게 모두 치운다.
delete from checkin_vote_polls;
insert into checkin_vote_polls (id, session, year, month, status, date_from, date_to)
values (:'open_poll', 'pgTAP', 2026, 11, 'open', '2026-11-01', '2026-11-10'),
       (:'done_poll', 'pgTAP', 2026, 10, 'closed', '2026-10-01', '2026-10-10');

select plan(8);

select pg_temp.login(:'member');

-- type 이 CHECK 를 어겨 삽입이 실패한다. 함수가 던져도 기존 투표의 상태는 그대로여야 한다.
select throws_ok(
  $$select checkin_create_vote_poll('bogus', null, '2026-12-01', '2026-12-10', null, '21:00', '10:00', '22:00', null)$$,
  '23514',
  null,
  'R8 삽입이 실패하면 함수도 실패한다'
);
select is((select status from checkin_vote_polls where id = :'open_poll'), 'open',
  'R8 삽입이 실패해도 진행 중이던 투표는 열려 있다');
select is((select count(*) from checkin_vote_polls), 2::bigint,
  'R8 삽입이 실패하면 새 투표가 생기지 않는다');

-- 성공하면 기존 투표는 닫히고 새 투표가 열린다.
select is((select (checkin_create_vote_poll(
  'online', null, '2026-12-01', '2026-12-10', null, '21:00', '10:00', '22:00', '2026-11-30'
)).status), 'open', 'R8 새 투표가 열린 채로 돌아온다');
select is((select status from checkin_vote_polls where id = :'open_poll'), 'closed',
  'R8 새 투표를 만들면 기존 진행 중 투표는 닫힌다');
select is((select count(*) from checkin_vote_polls where status = 'open'), 1::bigint,
  'R8 열린 투표는 하나뿐이다');
select is((select session || ' ' || year || ' ' || month from checkin_vote_polls where status = 'open'),
  '2026-12 2026 12', 'R8 세션·연·월은 시작 날짜에서 정한다');

-- 화이트리스트 밖 사용자는 만들 수 없고, 그때도 기존 투표는 그대로다.
select pg_temp.login(:'outsider');
select throws_ok(
  $$select checkin_create_vote_poll('online', null, '2027-01-01', '2027-01-10', null, '21:00', '10:00', '22:00', null)$$,
  '42501',
  null,
  'R8 화이트리스트 밖 사용자는 투표를 만들 수 없다'
);

select * from finish();
rollback;
