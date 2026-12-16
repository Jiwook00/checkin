begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(5);

select gen_random_uuid() as reader, gen_random_uuid() as peer, gen_random_uuid() as outsider,
       gen_random_uuid() as top, gen_random_uuid() as comment \gset
insert into auth.users (id, email)
select id, id || '@example.invalid'
from unnest(array[:'reader', :'peer', :'outsider']::uuid[]) ids(id);
insert into checkin_allowed_members (email, nickname)
select email, '활동 테스트' from auth.users where id in (:'reader', :'peer');
insert into checkin_members (id, email, nickname)
select id, email, '활동 테스트' from auth.users where id in (:'reader', :'peer', :'outsider');

insert into checkin_retrospectives (id, member_id, title, source_type, content_type, content_markdown, session, created_at)
values
  (:'top', :'reader', '상위 글', 'other', 'written', '', '2080-01', '2081-01-01'),
  (gen_random_uuid(), :'reader', '같은 달', 'other', 'written', '', '2080-01', '2080-02-02'),
  (gen_random_uuid(), :'reader', '이어 쓴 달', 'other', 'written', '', '2080-02', '2080-03-01'),
  (gen_random_uuid(), :'reader', '쉬고 쓴 달', 'other', 'written', '', '2080-05', '2080-06-01'),
  (gen_random_uuid(), :'reader', ' [임시 공지글] 제외', 'other', 'written', '', '2080-03', '2080-03-01'),
  (gen_random_uuid(), :'reader', '지난해 글', 'other', 'written', '', '2079-12', '2080-01-01'),
  (gen_random_uuid(), :'peer', '다른 멤버 글', 'other', 'written', '', '2080-03', '2080-04-01');

insert into checkin_comments (id, retrospective_id, member_id, body)
values (:'comment', :'top', :'peer', '댓글');
insert into checkin_reactions (target_type, target_id, member_id, emoji)
values ('retrospective', :'top', :'peer', '👍'), ('comment', :'comment', :'reader', '🎉');

set local role authenticated;
select set_config('request.jwt.claims', jsonb_build_object('sub', :'reader')::text, true);
select is(
  checkin_mcp_get_my_activity(2080) - 'top_posts',
  '{"posts":4,"sessions_written":3,"streak":2,"comments_received":1,"reactions_received":2}'::jsonb,
  '#350 내 글만 회차 연도로 세고 공지·중복 회차와 댓글 반응을 결산 규칙대로 처리한다');
select is(
  (select jsonb_build_object('first', (board->'top_posts'->0) - 'id', 'size', jsonb_array_length(board->'top_posts'))
    from checkin_mcp_get_my_activity(2080) as board),
  '{"first":{"title":"상위 글","comment_count":1,"reaction_count":2},"size":3}'::jsonb,
  '#350 반응이 많은 글부터 최대 세 편을 조회한다');
select is(
  checkin_mcp_get_my_activity(2082),
  '{"posts":0,"sessions_written":0,"streak":0,"comments_received":0,"reactions_received":0,"top_posts":[]}'::jsonb,
  '#350 글이 없는 해의 활동은 0과 빈 목록이다');

select set_config('request.jwt.claims', jsonb_build_object('sub', :'outsider')::text, true);
select is(checkin_mcp_get_my_activity(2080), null::jsonb, '#350 화이트리스트 밖은 활동을 조회할 수 없다');
set local role anon;
select throws_ok($$select checkin_mcp_get_my_activity(2080)$$,
  '42501', null, '#350 anon은 활동 RPC를 실행할 수 없다');
select * from finish();
rollback;
