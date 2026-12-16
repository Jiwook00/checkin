begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(3);

select gen_random_uuid() as reader, gen_random_uuid() as outsider \gset
insert into auth.users (id, email)
select id, id || '@example.invalid'
from unnest(array[:'reader', :'outsider']::uuid[]) ids(id);
insert into checkin_allowed_members (email, nickname)
select email, '질문 테스트' from auth.users where id = :'reader';
insert into checkin_members (id, email, nickname)
select id, email, '질문 테스트' from auth.users where id in (:'reader', :'outsider');

insert into checkin_session_questions (session, question, status, approved_at) values
  ('2080-01', '승인된 질문', 'approved', now()),
  ('2080-02', '후보 질문', 'proposed', null);

create function pg_temp.login(user_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object(
    'role', 'authenticated', 'sub', user_id, 'email', user_id || '@example.invalid'
  )::text, true);
  set local role authenticated;
end;
$$;

select pg_temp.login(:'reader');
select results_eq(
  $$select session from checkin_session_questions where session in ('2080-01', '2080-02')$$,
  $$values ('2080-01')$$,
  '#347 멤버는 approved 공통 질문만 읽고 proposed는 못 읽는다');

reset role;
select pg_temp.login(:'outsider');
select is_empty(
  $$select * from checkin_session_questions where session in ('2080-01', '2080-02')$$,
  '#347 화이트리스트 밖은 공통 질문을 못 읽는다');

reset role;
set local role anon;
select is_empty(
  $$select * from checkin_session_questions where session in ('2080-01', '2080-02')$$,
  '#347 로그인하지 않으면 공통 질문을 못 읽는다');

reset role;
select * from finish();
rollback;
