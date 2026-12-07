begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select gen_random_uuid() as owner, gen_random_uuid() as admin,
       gen_random_uuid() as outsider, gen_random_uuid() as newcomer,
       gen_random_uuid() as post, gen_random_uuid() as comment,
       gen_random_uuid() as draft \gset
insert into auth.users (id, email)
select id, id || '@example.invalid'
from unnest(array[:'owner', :'admin', :'outsider', :'newcomer']::uuid[]) as ids(id);

insert into checkin_allowed_members (email, nickname)
select email, '테스트' from auth.users where id in (:'owner', :'admin', :'newcomer');

-- 화이트리스트에서 제외된 사용자에게도 기존 프로필이 남을 수 있다.
insert into checkin_members (id, email, nickname, is_admin)
select id, email, '테스트', id = :'admin'
from auth.users where id in (:'owner', :'admin', :'outsider');

create function pg_temp.login(user_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object(
    'role', 'authenticated', 'sub', user_id, 'email', user_id || '@example.invalid'
  )::text, true);
  set local role authenticated;
end;
$$;

insert into checkin_retrospectives (id, member_id, title, source_type, content_markdown, session)
values (:'post', :'owner', '테스트', 'other', '본문', 'pgTAP');
insert into checkin_comments (id, member_id, retrospective_id, body)
values (:'comment', :'owner', :'post', '댓글');
insert into checkin_reminder_drafts
  (id, member_id, session, input, model, prompt_sha256, tokens_in, tokens_out, latency_ms, rule_scores)
values (:'draft', :'owner', 'pgTAP', '{}', 'test', 'test', 0, 0, 0, '{}');

select no_plan();
set local role anon;
select is((select count(*) from checkin_retrospectives where id = :'post'), 0::bigint, 'R1 글 조회 차단');
select is((select count(*) from checkin_comments where id = :'comment'), 0::bigint, 'R1 댓글 조회 차단');
select throws_ok(format($q$
  insert into checkin_retrospectives (member_id, title, source_type, content_markdown, session)
  values (%L, '글', 'other', '본문', 'pgTAP')
$q$, :'owner'), '42501', null, 'R1 글 등록 차단');
select throws_ok(format($q$
  insert into checkin_comments (member_id, retrospective_id, body) values (%L, %L, '댓글')
$q$, :'owner', :'post'), '42501', null, 'R1 댓글 등록 차단');

reset role;
select pg_temp.login(:'outsider');
select is((select count(*) from checkin_retrospectives where id = :'post'), 0::bigint, 'R2 글 조회 차단');
select is((select count(*) from checkin_comments where id = :'comment'), 0::bigint, 'R2 댓글 조회 차단');
select throws_ok(format($q$
  insert into checkin_retrospectives (member_id, title, source_type, content_markdown, session)
  values (%L, '글', 'other', '본문', 'pgTAP')
$q$, :'outsider'), '42501', null, 'R2 글 등록 차단');
select throws_ok(format($q$
  insert into checkin_comments (member_id, retrospective_id, body) values (%L, %L, '댓글')
$q$, :'outsider', :'post'), '42501', null, 'R2 댓글 등록 차단');

select pg_temp.login(:'newcomer');
select throws_ok(format($q$
  insert into checkin_members (id, email, nickname, is_admin) values (auth.uid(), %L, '테스트', true)
$q$, :'newcomer' || '@example.invalid'), '42501', null, 'R4 프로필 생성 시 is_admin 지정 차단');
select throws_ok(format($q$
  insert into checkin_members (id, email, nickname, discord_user_id) values (auth.uid(), %L, '테스트', '12345678901234567')
$q$, :'newcomer' || '@example.invalid'), '42501', null, 'R6 프로필 생성 시 discord_user_id 지정 차단');

select pg_temp.login(:'owner');
select throws_ok(format($q$
  update checkin_members set is_admin = true where id = %L
$q$, :'owner'), '42501', null, 'R4 본인 프로필 is_admin 변경 차단');
select throws_ok(format($q$
  update checkin_members set discord_user_id = '12345678901234567' where id = %L
$q$, :'owner'), '42501', null, 'R6 본인 프로필 discord_user_id 변경 차단');
select is((select is_checkin_admin()), false, 'R5 일반 멤버 판정');
select is((select count(*) from checkin_reminder_drafts where id = :'draft'), 0::bigint, 'R5 일반 멤버 초안 조회');
with changed as (update checkin_reminder_drafts set review_note = '검토' where id = :'draft' returning 1)
select is(count(*), 0::bigint, 'R5 일반 멤버 초안 검토') from changed;
select throws_ok(format($q$
  insert into checkin_session_questions (session, question) values (%L, '질문')
$q$, :'draft'), '42501', null, 'R5 일반 멤버 공통 질문 등록 차단');

select pg_temp.login(:'admin');
select is((select is_checkin_admin()), true, 'R5 관리자 판정');
select is((select count(*) from checkin_reminder_drafts where id = :'draft'), 1::bigint, 'R5 관리자 초안 조회');
with changed as (update checkin_reminder_drafts set review_note = '검토' where id = :'draft' returning 1)
select is(count(*), 1::bigint, 'R5 관리자 초안 검토') from changed;
with changed as (insert into checkin_session_questions (session, question) values (:'draft', '질문') returning 1)
select is(count(*), 1::bigint, 'R5 관리자 공통 질문 등록') from changed;
select is((select count(*) from checkin_comments where id = :'comment'), 1::bigint, 'R3 다른 멤버 댓글 조회');
with changed as (update checkin_comments set body = '수정' where id = :'comment' returning 1)
select is(count(*), 0::bigint, 'R3 타인 댓글 수정') from changed;
with changed as (delete from checkin_comments where id = :'comment' returning 1)
select is(count(*), 0::bigint, 'R3 타인 댓글 삭제') from changed;
select is((select count(*) from checkin_retrospectives where id = :'post'), 1::bigint, 'R3 다른 멤버 글 조회');
with changed as (update checkin_retrospectives set title = '수정' where id = :'post' returning 1)
select is(count(*), 0::bigint, 'R3 타인 글 수정') from changed;
with changed as (delete from checkin_retrospectives where id = :'post' returning 1)
select is(count(*), 0::bigint, 'R3 타인 글 삭제') from changed;

select pg_temp.login(:'owner');
with changed as (update checkin_comments set body = '수정' where id = :'comment' returning 1)
select is(count(*), 1::bigint, 'R3 본인 댓글 수정') from changed;
with changed as (delete from checkin_comments where id = :'comment' returning 1)
select is(count(*), 1::bigint, 'R3 본인 댓글 삭제') from changed;
with changed as (update checkin_retrospectives set title = '수정' where id = :'post' returning 1)
select is(count(*), 1::bigint, 'R3 본인 글 수정') from changed;
with changed as (delete from checkin_retrospectives where id = :'post' returning 1)
select is(count(*), 1::bigint, 'R3 본인 글 삭제') from changed;

reset role;
select * from finish();
rollback;
