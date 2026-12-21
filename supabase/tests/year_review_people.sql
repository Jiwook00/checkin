-- 사람별 체크아웃 표 checkin_year_review_people (#328): 화이트리스트 멤버만 읽고(남의 줄도), 앱에서는 아무도 쓰지 못한다 (service role만).
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select gen_random_uuid() as member, gen_random_uuid() as other, gen_random_uuid() as outsider \gset
insert into auth.users (id, email)
select id, id || '@example.invalid'
from unnest(array[:'member', :'other', :'outsider']::uuid[]) as ids(id);

insert into checkin_allowed_members (email, nickname)
select email, '테스트' from auth.users where id in (:'member', :'other');

-- 화이트리스트에서 빠진 관리자도 프로필이 남을 수 있다
insert into checkin_members (id, email, nickname, is_admin)
select id, email, '테스트', id = :'outsider'
from auth.users where id in (:'member', :'other', :'outsider');

create function pg_temp.login(user_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object(
    'role', 'authenticated', 'sub', user_id, 'email', user_id || '@example.invalid'
  )::text, true);
  set local role authenticated;
end;
$$;

insert into checkin_year_review_people (year, member_id, data)
values (1999, :'member', '{"who": "나"}'), (1999, :'other', '{"who": "남"}');

select plan(11);

set local role anon;
select is((select count(*) from checkin_year_review_people), 0::bigint, 'R10 비로그인 사람별 체크아웃 조회 차단');
select throws_ok($q$ insert into checkin_year_review_people (year, member_id, data) values (1998, gen_random_uuid(), '{}') $q$,
  '42501', null, 'R10 비로그인 사람별 체크아웃 등록 차단');

reset role;
select pg_temp.login(:'outsider');
select is((select count(*) from checkin_year_review_people), 0::bigint, 'R10 화이트리스트 밖 사람별 체크아웃 조회 차단');
select throws_ok(format($q$ insert into checkin_year_review_people (year, member_id, data) values (1998, %L, '{}') $q$, :'outsider'),
  '42501', null, 'R10 화이트리스트 밖 사람별 체크아웃 등록 차단');

reset role;
select pg_temp.login(:'member');
select is((select count(*) from checkin_year_review_people where year = 1999 and member_id = :'member'), 1::bigint, 'R10 멤버 내 체크아웃 조회');
select is((select count(*) from checkin_year_review_people where year = 1999 and member_id = :'other'), 1::bigint, 'R10 멤버 다른 멤버의 체크아웃 조회');
select throws_ok(format($q$ insert into checkin_year_review_people (year, member_id, data) values (1998, %L, '{}') $q$, :'member'),
  '42501', null, 'R10 멤버 사람별 체크아웃 등록 차단');
select throws_ok($q$ update checkin_year_review_people set data = '{}' where year = 1999 $q$,
  '42501', null, 'R10 멤버 사람별 체크아웃 수정 차단');
select throws_ok($q$ delete from checkin_year_review_people where year = 1999 $q$,
  '42501', null, 'R10 멤버 사람별 체크아웃 삭제 차단');

reset role;
select is((select data from checkin_year_review_people where year = 1999 and member_id = :'member'), '{"who": "나"}'::jsonb, 'R10 사람별 체크아웃 내용이 그대로 남는다');
select throws_ok(format($q$ insert into checkin_year_review_people (year, member_id, data) values (1999, %L, '{}') $q$, :'member'),
  '23505', null, 'R10 한 해에 한 사람은 한 줄이다');

select * from finish();
rollback;
