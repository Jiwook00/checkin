begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(4);

select gen_random_uuid() as reader, gen_random_uuid() as peer, gen_random_uuid() as outsider \gset
insert into auth.users (id, email)
select id, id || '@example.invalid'
from unnest(array[:'reader', :'peer', :'outsider']::uuid[]) ids(id);
insert into checkin_allowed_members (email, nickname)
select email, '현황판 테스트' from auth.users where id in (:'reader', :'peer');
insert into checkin_members (id, email, nickname)
select id, email, case id when :'reader' then 'Reader350' when :'peer' then 'Peer350' else 'Outsider350' end
from auth.users where id in (:'reader', :'peer', :'outsider');

insert into checkin_retrospectives
  (member_id, title, source_type, content_type, content_markdown, session, presentation_order, created_at)
values
  (:'reader', '같은 번호 늦은 글', 'other', 'written', '', '2080-09', 8, '2080-09-02'),
  (:'reader', '같은 번호 빠른 글', 'other', 'written', '', '2080-09', 8, '2080-09-01'),
  (:'reader', '낮은 번호', 'other', 'written', '', '2080-09', 4, '2080-09-01'),
  (:'reader', '번호 없음', 'other', 'written', '', '2080-09', null, '2080-09-01'),
  (:'peer', '다른 회차', 'other', 'written', '', '2080-08', 100, '2080-09-01');

set local role authenticated;
select set_config('request.jwt.claims', jsonb_build_object('sub', :'reader')::text, true);
select is(
  (select jsonb_agg(post->'title' order by idx)
   from jsonb_array_elements(checkin_mcp_get_session_board('2080-09')->'posts') with ordinality as p(post, idx)),
  '["같은 번호 빠른 글","같은 번호 늦은 글","낮은 번호","번호 없음"]'::jsonb,
  '#350 해당 회차 글을 디스코드 발표 순서대로 조회한다');
select ok(
  (checkin_mcp_get_session_board('2080-09')->'not_yet') ? 'Peer350'
    and not ((checkin_mcp_get_session_board('2080-09')->'not_yet') ?| array['Reader350', 'Outsider350']),
  '#350 미작성 명단은 프로필이 있는 화이트리스트 멤버로 한정한다');

select set_config('request.jwt.claims', jsonb_build_object('sub', :'outsider')::text, true);
select is(checkin_mcp_get_session_board('2080-09'), null::jsonb, '#350 화이트리스트 밖은 현황판을 조회할 수 없다');
set local role anon;
select throws_ok($$select checkin_mcp_get_session_board('2080-09')$$,
  '42501', null, '#350 anon은 현황판 RPC를 실행할 수 없다');
select * from finish();
rollback;
