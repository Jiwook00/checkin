-- 화이트리스트에서 빠진 사용자는 프로필이 남아 있어도 멤버 데이터에 접근할 수 없다 (#165).
-- 회고·댓글은 permissions.sql의 R2가 검사하고, 여기서는 같은 규칙을 나머지 멤버 테이블과 관리자 판정에 적용한다.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select gen_random_uuid() as member, gen_random_uuid() as outsider,
       gen_random_uuid() as poll, gen_random_uuid() as post \gset
insert into auth.users (id, email)
select id, id || '@example.invalid'
from unnest(array[:'member', :'outsider']::uuid[]) as ids(id);

insert into checkin_allowed_members (email, nickname)
select email, '테스트' from auth.users where id = :'member';

-- 화이트리스트에서 빠진 관리자에게도 프로필과 관리자 표시가 남을 수 있다.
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

insert into checkin_retrospectives (id, member_id, title, source_type, content_markdown, session)
values (:'post', :'member', '테스트', 'other', '본문', 'pgTAP');
insert into checkin_reactions (target_type, target_id, member_id, emoji)
values ('retrospective', :'post', :'member', '👍');
insert into checkin_vote_polls (id, session, year, month, date_from, date_to)
values (:'poll', 'pgTAP', 2026, 12, '2026-12-01', '2026-12-31');
insert into checkin_vote_responses (poll_id, member_id) values (:'poll', :'member');
insert into checkin_announcements (content, created_by) values ('공지', :'member');
insert into checkin_session_questions (session, question, status, approved_at) values ('pgTAP', '질문', 'approved', now());

select plan(17);

select pg_temp.login(:'outsider');
select is((select count(*) from checkin_retrospectives), 0::bigint, 'R2 첫 화면 회고 목록 조회 차단');
select is((select count(*) from checkin_retrospective_engagement), 0::bigint, 'R2 첫 화면 참여 신호 조회 차단');
select is((select count(*) from checkin_members), 0::bigint, 'R2 멤버 목록 조회 차단');
select is((select count(*) from checkin_reactions), 0::bigint, 'R2 반응 조회 차단');
select is((select count(*) from checkin_vote_polls), 0::bigint, 'R2 일정 투표 조회 차단');
select is((select count(*) from checkin_vote_responses), 0::bigint, 'R2 투표 응답 조회 차단');
select is((select count(*) from checkin_announcements), 0::bigint, 'R2 공지 조회 차단');
select is((select count(*) from checkin_session_questions), 0::bigint, 'R2 공통 질문 조회 차단');
select is((select is_checkin_admin()), false, 'R2 화이트리스트 밖 관리자 판정');
select throws_ok(format($q$
  insert into checkin_reactions (target_type, target_id, member_id, emoji) values ('retrospective', %L, %L, '🙂')
$q$, :'post', :'outsider'), '42501', null, 'R2 반응 등록 차단');
select throws_ok(format($q$
  insert into checkin_vote_responses (poll_id, member_id) values (%L, %L)
$q$, :'poll', :'outsider'), '42501', null, 'R2 투표 응답 등록 차단');

-- 화이트리스트 안 멤버는 그대로 읽는다.
select pg_temp.login(:'member');
select is((select count(*) from checkin_retrospectives where id = :'post'), 1::bigint, 'R3 첫 화면 회고 목록 조회');
select is((select count(*) from checkin_retrospective_engagement where retrospective_id = :'post'), 1::bigint, 'R3 첫 화면 참여 신호 조회');
select is((select count(*) from checkin_reactions where member_id = :'member'), 1::bigint, 'R3 멤버 반응 조회');
select is((select count(*) from checkin_vote_responses where member_id = :'member'), 1::bigint, 'R3 멤버 투표 응답 조회');
select is((select count(*) from checkin_announcements where content = '공지'), 1::bigint, 'R3 멤버 공지 조회');
select is((select count(*) from checkin_members where id = :'outsider'), 1::bigint, 'R3 멤버 목록 조회');

reset role;
select * from finish();
rollback;
