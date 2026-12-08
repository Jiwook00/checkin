begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select gen_random_uuid() as admin, gen_random_uuid() as member,
       gen_random_uuid() as notice \gset

insert into auth.users (id, email)
select id, id || '@example.invalid'
from unnest(array[:'admin', :'member']::uuid[]) as u(id);

insert into checkin_allowed_members (email, nickname)
select email, '테스트' from auth.users where id in (:'admin', :'member');

insert into checkin_members (id, email, nickname, is_admin)
select id, email, '테스트', id = :'admin'
from auth.users where id in (:'admin', :'member');

create function pg_temp.login(user_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object(
    'role', 'authenticated', 'sub', user_id
  )::text, true);
  set local role authenticated;
end;
$$;

insert into checkin_announcements (id, content, created_by)
values (:'notice', '기존 공지', :'admin');

select plan(7);

select pg_temp.login(:'member');
select is((select content from checkin_announcements where id = :'notice'),
  '기존 공지', '#194 멤버는 공지 읽기 가능');
select throws_ok(format(
  'insert into checkin_announcements (content, created_by) values (%L, %L)', '새 공지', :'member'
), '42501', null, '#194 멤버의 공지 등록 차단');
with updated as (
    update checkin_announcements set is_active = false where id = :'notice' returning id
) select is((select count(*) from updated),
  0::bigint, '#194 멤버의 공지 내리기 차단');

select pg_temp.login(:'admin');
select lives_ok(format(
  'insert into checkin_announcements (content, created_by) values (%L, %L)', '관리자 공지', :'admin'
), '#194 관리자는 기존 공지를 교체하고 등록할 수 있다');
select is((select is_active from checkin_announcements where id = :'notice'),
  false, '#194 기존 공지는 새 공지를 등록하면 내려간다');
with updated as (
    update checkin_announcements set content = '수정한 공지'
    where is_active and content = '관리자 공지' returning content
) select is((select content from updated),
  '수정한 공지', '#194 관리자는 게시 중인 공지를 수정할 수 있다');
with updated as (
    update checkin_announcements set is_active = false
    where is_active and content = '수정한 공지' returning is_active
) select is((select is_active from updated),
  false, '#194 관리자는 공지를 내릴 수 있다');

reset role;
select * from finish();
rollback;
