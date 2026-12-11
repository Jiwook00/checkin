begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select gen_random_uuid() as newcomer, gen_random_uuid() as outsider \gset
insert into auth.users (id, email)
values (:'newcomer', :'newcomer' || '@example.invalid'),
       (:'outsider', :'outsider' || '@example.invalid');
insert into checkin_allowed_members (email, nickname)
values (:'newcomer' || '@example.invalid', '신규 멤버');
insert into checkin_members (id, email, nickname, is_admin)
values (:'outsider', :'outsider' || '@example.invalid', '탈퇴 멤버', true);

select plan(6);
set local role anon;
select throws_ok('select * from checkin_me()', '42501', null, 'R1 비로그인 사용자는 로그인 확인 RPC를 실행할 수 없다');

set local role authenticated;
select set_config('request.jwt.claims', jsonb_build_object(
  'sub', :'outsider', 'email', :'newcomer' || '@example.invalid'
)::text, true);
select is_empty('select * from checkin_me()', 'R2 화이트리스트 밖 계정은 로그인 확인에서 0건을 받는다');

select set_config('request.jwt.claims', jsonb_build_object('sub', :'newcomer')::text, true);
select results_eq('select nickname, is_admin from checkin_me()', $$ values ('신규 멤버'::text, false) $$,
  '#279 첫 로그인 확인이 프로필을 만들고 반환한다');
select is((select count(*) from checkin_members where id = :'newcomer'), 1::bigint,
  '#279 본인 프로필을 한 행 생성한다');
select ctid::text as first_profile_version from checkin_members where id = :'newcomer' \gset
select results_eq('select nickname, is_admin from checkin_me()', $$ values ('신규 멤버'::text, false) $$,
  '#279 다시 로그인 확인을 해도 프로필을 반환한다');
select is((select ctid::text from checkin_members where id = :'newcomer'), :'first_profile_version',
  '#279 다시 방문할 때 프로필을 쓰지 않는다');

reset role;
select * from finish();
rollback;
