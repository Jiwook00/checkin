-- 연말 결산 표 checkin_year_reviews (#309): 화이트리스트 멤버만 읽고, 앱에서는 아무도 쓰지 못한다 (service role만).
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select gen_random_uuid() as member, gen_random_uuid() as outsider \gset
insert into auth.users (id, email)
select id, id || '@example.invalid'
from unnest(array[:'member', :'outsider']::uuid[]) as ids(id);

insert into checkin_allowed_members (email, nickname)
select email, '테스트' from auth.users where id = :'member';

-- 화이트리스트에서 빠진 관리자도 프로필이 남을 수 있다
insert into checkin_members (id, email, nickname, is_admin)
select id, email, '테스트', id = :'outsider'
from auth.users where id in (:'member', :'outsider');

create function pg_temp.login(user_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object(
    'role', 'authenticated', 'sub', user_id, 'email', user_id || '@example.invalid'
  )::text, true);
  set local role authenticated;
end;
$$;

insert into checkin_year_reviews (year, data) values (1999, '{"stats": {}}');

select plan(9);

set local role anon;
select is((select count(*) from checkin_year_reviews), 0::bigint, 'R9 비로그인 연말 결산 조회 차단');
select throws_ok($q$ insert into checkin_year_reviews (year, data) values (1998, '{}') $q$,
  '42501', null, 'R9 비로그인 연말 결산 등록 차단');

reset role;
select pg_temp.login(:'outsider');
select is((select count(*) from checkin_year_reviews), 0::bigint, 'R9 화이트리스트 밖 연말 결산 조회 차단');
select throws_ok($q$ insert into checkin_year_reviews (year, data) values (1998, '{}') $q$,
  '42501', null, 'R9 화이트리스트 밖 연말 결산 등록 차단');

reset role;
select pg_temp.login(:'member');
select is((select count(*) from checkin_year_reviews where year = 1999), 1::bigint, 'R9 멤버 연말 결산 조회');
select throws_ok($q$ insert into checkin_year_reviews (year, data) values (1998, '{}') $q$,
  '42501', null, 'R9 멤버 연말 결산 등록 차단');
select throws_ok($q$ update checkin_year_reviews set data = '{}' where year = 1999 $q$,
  '42501', null, 'R9 멤버 연말 결산 수정 차단');
select throws_ok($q$ delete from checkin_year_reviews where year = 1999 $q$,
  '42501', null, 'R9 멤버 연말 결산 삭제 차단');

reset role;
select is((select data from checkin_year_reviews where year = 1999), '{"stats": {}}'::jsonb, 'R9 연말 결산 내용이 그대로 남는다');

select * from finish();
rollback;
