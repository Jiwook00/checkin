-- 링크 글 본문 갱신이 기대는 DB 성질 (#216). E19·E20
-- Edge Function 이 같은 글에 건 UPDATE(소유자·링크 종류·원문 주소·읽었던 updated_at 조건)를 로컬 DB 에서 그대로 실행한다.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select gen_random_uuid() as owner, gen_random_uuid() as other,
       gen_random_uuid() as post, gen_random_uuid() as comment \gset
insert into auth.users (id, email)
select id, id || '@example.invalid'
from unnest(array[:'owner', :'other']::uuid[]) as ids(id);
insert into checkin_allowed_members (email, nickname)
select email, '테스트' from auth.users where id in (:'owner', :'other');
insert into checkin_members (id, email, nickname)
select id, email, '테스트' from auth.users where id in (:'owner', :'other');

create function pg_temp.login(user_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object(
    'role', 'authenticated', 'sub', user_id, 'email', user_id || '@example.invalid'
  )::text, true);
  set local role authenticated;
end;
$$;

insert into checkin_retrospectives
  (id, member_id, title, source_url, source_type, content_html, content_markdown, parse_status,
   session, presentation_order, updated_at)
values (:'post', :'owner', '내가 붙인 제목', 'https://blog.example.com/p', 'other', '<p>옛</p>', '옛', 'failed',
        '2026-10', 7, '2026-11-01 00:00:00.123456+00');
insert into checkin_comments (id, member_id, retrospective_id, body)
values (:'comment', :'owner', :'post', '댓글');

select no_plan();

-- E19 새 글 알림·일정 이벤트 트리거는 UPDATE 에 걸리지 않는다 (tgtype 비트: 4 INSERT, 8 DELETE, 16 UPDATE)
select is(
  (select tgtype & 16 from pg_trigger
   where tgrelid = 'checkin_retrospectives'::regclass and tgname = 'checkin_retrospectives_notify_discord'),
  0, 'E19 새 글 알림은 UPDATE 에 반응하지 않는다');
select is(
  (select tgtype & 4 from pg_trigger
   where tgrelid = 'checkin_retrospectives'::regclass and tgname = 'checkin_retrospectives_notify_discord'),
  4, 'E19 새 글 알림은 INSERT 에 반응한다');
select is(
  (select tgtype & 16 from pg_trigger
   where tgrelid = 'checkin_retrospectives'::regclass and tgname = 'checkin_retrospectives_sync_discord_event'),
  0, 'E19 일정 이벤트 동기화는 UPDATE 에 반응하지 않는다');

-- 타인은 같은 조건으로도 바꿀 수 없다 (R3)
select pg_temp.login(:'other');
with changed as (
  update checkin_retrospectives
  set content_markdown = '남의 손', parse_status = 'ok', updated_at = now()
  where id = :'post' returning 1)
select is(count(*), 0::bigint, 'E18 타인은 본문을 갱신할 수 없다') from changed;

-- E19 소유자의 갱신: 읽었던 버전이 맞으면 같은 행의 본문·상태·갱신 시각만 바뀐다
select pg_temp.login(:'owner');
with changed as (
  update checkin_retrospectives
  set content_html = '<p>새</p>', content_markdown = '새', parse_status = 'ok', updated_at = now()
  where id = :'post' and member_id = :'owner' and content_type = 'url'
    and source_url = 'https://blog.example.com/p'
    and updated_at = '2026-11-01 00:00:00.123456+00' returning 1)
select is(count(*), 1::bigint, 'E19 읽었던 버전이면 본문을 갱신한다') from changed;
select is(
  (select row(title, source_url, source_type, session, presentation_order, member_id, content_type)::text
   from checkin_retrospectives where id = :'post'),
  row('내가 붙인 제목', 'https://blog.example.com/p', 'other', '2026-10', 7, :'owner'::uuid, 'url')::text,
  'E19 제목·주소·회차·발표 순서·글쓴이는 그대로다');
select is(
  (select content_markdown || parse_status from checkin_retrospectives where id = :'post'),
  '새ok', 'E19 본문과 파싱 상태가 바뀐다');
select is((select count(*) from checkin_comments where id = :'comment' and retrospective_id = :'post'),
  1::bigint, 'E19 댓글은 같은 글에 남는다');

-- E20 같은 버전으로 다시 시작한 늦은 갱신은 아무 행도 바꾸지 못한다
with changed as (
  update checkin_retrospectives
  set content_markdown = '늦은 결과', updated_at = now()
  where id = :'post' and updated_at = '2026-11-01 00:00:00.123456+00' returning 1)
select is(count(*), 0::bigint, 'E20 먼저 저장된 뒤에는 옛 버전 조건이 맞지 않는다') from changed;
select is((select content_markdown from checkin_retrospectives where id = :'post'), '새',
  'E20 늦은 결과가 먼저 저장된 본문을 덮지 않는다');

-- E20 갱신 시각이 NULL 인 기존 글은 IS NULL 조건으로만 읽은 버전과 일치한다
reset role;
update checkin_retrospectives set updated_at = null where id = :'post';
select pg_temp.login(:'owner');
with changed as (
  update checkin_retrospectives set content_markdown = '짧은 틈', updated_at = now()
  where id = :'post' and updated_at = '2026-11-01 00:00:00.123456+00' returning 1)
select is(count(*), 0::bigint, 'E20 NULL 은 값 비교로는 일치하지 않는다') from changed;
with changed as (
  update checkin_retrospectives set content_markdown = '복구', updated_at = now()
  where id = :'post' and updated_at is null returning 1)
select is(count(*), 1::bigint, 'E20 NULL 은 IS NULL 조건으로 일치한다') from changed;

reset role;
select * from finish();
rollback;
