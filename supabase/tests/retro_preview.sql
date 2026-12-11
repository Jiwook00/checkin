-- 글 목록 미리보기 칸 (#277). P1~P7
-- 카드 문구(src/lib/record.ts getRecordPreview)와 같은 글자를 DB 가 만든다.
-- 카드는 이 칸의 앞 140자에 "…"을 붙여 쓰므로, 여기서는 300자까지 자른 글자를 본다.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select gen_random_uuid() as owner, gen_random_uuid() as reader,
       gen_random_uuid() as post \gset
insert into auth.users (id, email)
select id, id || '@example.invalid'
from unnest(array[:'owner', :'reader']::uuid[]) as ids(id);
insert into checkin_allowed_members (email, nickname)
select email, '테스트' from auth.users where id in (:'owner', :'reader');
insert into checkin_members (id, email, nickname)
select id, email, '테스트' from auth.users where id in (:'owner', :'reader');

create function pg_temp.login(user_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object(
    'role', 'authenticated', 'sub', user_id, 'email', user_id || '@example.invalid'
  )::text, true);
  set local role authenticated;
end;
$$;

select no_plan();

-- P1 링크 글(마크다운): 서식·코드·이미지·링크 주소·HTML 태그를 걷어내고 글자만 남긴다 (V16과 같은 글)
select is(
  checkin_retro_preview(E'## 잘한 것\n\n- **매일** 30분 [커밋](https://a.dev)\n![이미지](https://a.dev/x.png)\n\n`코드` 끝'),
  '잘한 것 매일 30분 커밋 코드 끝', 'P1 마크다운 서식을 걷어낸다');
select is(
  checkin_retro_preview(E'앞 ```js\nconst a = 1;\n``` 뒤 <b>굵게</b>\n> 인용\n1. 하나\n+ 둘\n* 셋\n####### 일곱'),
  '앞 뒤 굵게 인용 하나 둘 셋 ####### 일곱', 'P1 코드 블록·태그·줄 머리 기호를 걷어낸다 (머리 기호 # 은 6개까지)');
select is(
  checkin_retro_preview(E'  　 \n\n본문　 이어서\n\n'),
  '본문 이어서', 'P1 전각·NBSP 공백도 공백으로 모으고 앞뒤를 자른다');

-- P2 직접 쓴 글(Tiptap JSON): 글자만 뽑는다. 같은 줄의 조각은 붙이고 블록 사이는 공백 하나 (V16과 같은 글)
select is(
  checkin_retro_preview(jsonb_build_object('type', 'doc', 'content', jsonb_build_array(
    jsonb_build_object('type', 'heading', 'content', jsonb_build_array(jsonb_build_object('type', 'text', 'text', '한 일'))),
    jsonb_build_object('type', 'paragraph', 'content', jsonb_build_array(
      jsonb_build_object('type', 'text', 'text', '첫 '),
      jsonb_build_object('type', 'text', 'text', '배포', 'marks', jsonb_build_array(jsonb_build_object('type', 'bold'))),
      jsonb_build_object('type', 'text', 'text', '까지 갔다'))),
    jsonb_build_object('type', 'bulletList', 'content', jsonb_build_array()))
  )::text),
  '한 일 첫 배포까지 갔다', 'P2 Tiptap 글은 글자만 남는다');
select is(
  checkin_retro_preview('{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"줄"},{"type":"hardBreak"},{"type":"text","text":"바꿈"}]},{"type":"bulletList","content":[{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"하나"}]}]},{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"둘"}]}]}]}]}'),
  '줄 바꿈 하나 둘', 'P2 줄 바꿈은 공백, 목록 항목은 공백으로 이어진다');
select is(
  checkin_retro_preview('  {"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"앞 공백 JSON"}]}]}'),
  '앞 공백 JSON', 'P2 JSON 앞의 공백은 무시한다');

-- P3 300자에서 자른다. 줄이지 않은 글자 그대로라 카드가 140자에서 다시 자른다
select is(checkin_retro_preview(repeat('가', 300)), repeat('가', 300), 'P3 300자는 그대로다');
select is(checkin_retro_preview(repeat('가', 301)), repeat('가', 300), 'P3 301자부터 300자로 자른다');
select is(
  checkin_retro_preview('{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"' || repeat('나', 500) || '"}]}]}'),
  repeat('나', 300), 'P3 직접 쓴 글도 300자로 자른다');
select is(length(checkin_retro_preview(repeat('😀', 400))), 300, 'P3 이모지도 한 글자로 센다');

-- P4 비어 있거나 글자가 없으면 빈 문자열이고, JSON 이 아닌 중괄호 글은 평문으로 읽는다
select is(checkin_retro_preview(''), '', 'P4 빈 글은 빈 문자열이다');
select is(checkin_retro_preview(E' \n\t '), '', 'P4 공백뿐인 글도 빈 문자열이다');
select is(checkin_retro_preview('{"type":"doc","content":[]}'), '', 'P4 빈 문서는 빈 문자열이다');
select is(checkin_retro_preview('{중괄호로 시작하는 **평범한** 글'), '{중괄호로 시작하는 평범한 글',
  'P4 JSON 이 아닌 중괄호 글은 마크다운으로 읽는다');
select is(checkin_retro_preview('{"title":"문서가 아니다"}'), '{"title":"문서가 아니다"}',
  'P4 doc 이 아닌 JSON 은 글자 그대로다');
select is(checkin_retro_preview(null), null, 'P4 null 은 null 이다');

-- P5 칸이 본문에서 저절로 만들어진다: 새 글, 본문을 고친 글. 앱이 따로 쓰지 않는다
insert into checkin_retrospectives (id, member_id, title, source_type, content_markdown, session)
values (:'post', :'owner', '제목', 'other', E'## 첫 줄\n\n**둘째** 줄', '2026-10');
select is((select preview from checkin_retrospectives where id = :'post'), '첫 줄 둘째 줄',
  'P5 새 글의 미리보기는 INSERT 때 만들어진다');
update checkin_retrospectives set content_markdown = '고친 본문', content_html = '<p>고친 본문</p>' where id = :'post';
select is((select preview from checkin_retrospectives where id = :'post'), '고친 본문',
  'P5 본문을 고치면 미리보기도 따라 바뀐다');
update checkin_retrospectives set title = '제목만 바꿈' where id = :'post';
select is((select preview from checkin_retrospectives where id = :'post'), '고친 본문',
  'P5 제목만 바꿔도 미리보기는 그대로다');
select is((select count(*) from checkin_retrospectives where preview is null), 0::bigint,
  'P5 기존 글(시드)까지 모든 글에 미리보기가 있다');
select is(
  (select count(*) from checkin_retrospectives where preview is distinct from checkin_retro_preview(content_markdown)),
  0::bigint, 'P5 모든 글의 미리보기가 본문에서 나온 값과 같다');

-- P6 멤버는 읽을 수 있고 쓸 수는 없다 (R3). 칸은 DB 가 만든 값뿐이다
select pg_temp.login(:'reader');
select is((select preview from checkin_retrospectives where id = :'post'), '고친 본문',
  'P6 멤버는 미리보기를 읽는다');
select throws_ok(
  format($q$update checkin_retrospectives set preview = '내 마음대로' where id = %L$q$, :'post'),
  '428C9', null, 'P6 미리보기를 직접 쓸 수 없다');
select throws_ok(
  $q$insert into checkin_retrospectives (member_id, title, source_type, content_markdown, preview, session)
     select id, '제목', 'other', '본문', '직접 넣음', '2026-10' from checkin_members limit 1$q$,
  '428C9', null, 'P6 새 글에 미리보기를 직접 넣을 수 없다');

-- P7 목록은 이 칸만 골라 받는다(#278): 칸 이름과 종류가 계약이다
reset role;
select col_type_is('public', 'checkin_retrospectives', 'preview', 'text', 'P7 preview 칸은 text 다');

select * from finish();
rollback;
