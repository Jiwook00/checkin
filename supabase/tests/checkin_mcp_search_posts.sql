begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(11);

select gen_random_uuid() as reader, gen_random_uuid() as peer, gen_random_uuid() as outsider \gset
insert into auth.users (id, email)
select id, id || '@example.invalid'
from unnest(array[:'reader', :'peer', :'outsider']::uuid[]) ids(id);
insert into checkin_allowed_members (email, nickname)
select email, '검색 테스트' from auth.users where id in (:'reader', :'peer');
insert into checkin_members (id, email, nickname)
select id, email, case when id = :'peer' then '  Iris345  ' else 'Reader345' end
from auth.users where id in (:'reader', :'peer');

insert into checkin_retrospectives
  (member_id, title, source_url, source_type, content_type, content_html, content_markdown, session, created_at)
values
  (:'peer', '커피 제목 100%', 'https://example.invalid/345', 'other', 'url', null, 'URL 본문', '2080-09', '2080-09-01'),
  (:'peer', '직접 쓴 글', null, 'other', 'written', '<p>커<strong>피</strong> A_B &amp; 차</p>',
   '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"커피 A_B & 차"}]}]}', '2080-09', '2080-09-02'),
  (:'peer', '이전 회차', null, 'other', 'written', '<p>커피</p>', '', '2080-08', '2080-09-03'),
  (:'reader', '내 글', 'https://example.invalid/self', 'other', 'url', '<p>검색 대상 아님</p>', '커피 ACB', '2080-09', '2080-09-03');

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
  $$select title, matched_in from checkin_mcp_search_posts(' iRIS345 ', '2080-09', '2080-09', '커피', 20)$$,
  $$values ('직접 쓴 글', 'body'), ('커피 제목 100%', 'title')$$,
  '#345 닉네임 앞뒤 공백·대소문자 무시, 기간·멤버·키워드 AND');
select results_eq(
  $$select available_nicknames @> array['Iris345', 'Reader345'] from checkin_mcp_search_posts('Iris', null, null, null, 20)$$,
  $$values (true)$$,
  '#345 닉네임 부분 일치 금지 및 후보 닉네임 제공');
select is_empty(
  $$select * from checkin_mcp_search_posts('Iris345', '2080-09', '2080-09', 'paragraph', 20)$$,
  '#345 Tiptap JSON 키 검색 제외');
select is_empty(
  $$select * from checkin_mcp_search_posts('Iris345', '2080-09', '2080-09', 'type', 20)$$,
  '#345 Tiptap 구조 필드 검색 제외');
select results_eq(
  $$select title from checkin_mcp_search_posts(null, '2080-09', '2080-09', '%', 20)$$,
  $$values ('커피 제목 100%')$$,
  '#345 퍼센트 기호 그대로 검색');
select results_eq(
  $$select title from checkin_mcp_search_posts(null, '2080-09', '2080-09', 'a_b', 20)$$,
  $$values ('직접 쓴 글')$$,
  '#345 밑줄 기호 그대로 검색');
select results_eq(
  $$select title, matched_in from checkin_mcp_search_posts(null, '2080-09', '2080-09', '커피', 1)$$,
  $$values ('내 글', 'body')$$,
  '#345 URL 글은 마크다운에서 검색하고 내 글도 포함');
select results_eq(
  $$select title, matched_in from checkin_mcp_search_posts(null, '2080-08', '2080-09', null, 4)$$,
  $$values ('내 글', null::text), ('직접 쓴 글', null), ('커피 제목 100%', null), ('이전 회차', null)$$,
  '#345 회차 우선, 회차 내 최신순 정렬');
select results_eq(
  $$select title from checkin_mcp_search_posts(null, '2080-09', '2080-09', 'b & 차', 20)$$,
  $$values ('직접 쓴 글')$$,
  '#345 직접 쓴 글의 HTML 엔티티를 표시 글자로 검색');

select pg_temp.login(:'outsider');
select is_empty(
  $$select * from checkin_mcp_search_posts('unknown', null, null, null, 20)$$,
  '#345 화이트리스트 밖은 글과 닉네임 후보를 조회할 수 없음');
set local role anon;
select throws_ok(
  $$select * from checkin_mcp_search_posts(null, null, null, null, 20)$$,
  '42501', null, '#345 anon 실행 권한 없음');

select * from finish();
rollback;
