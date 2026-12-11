-- 글 목록 미리보기 칸 (#277, 에픽 #276).
-- 목록이 글마다 본문(markdown + html)을 통째로 받던 것을 줄이려면, 카드에 쓰는 앞부분을 서버가 줘야 한다.
-- 칸은 content_markdown 에서 저절로 만들어지는 생성 칸이다. 글을 쓰는 곳(앱·parse-content·본문 갱신)이 따로 채울 필요가 없고,
-- 기존 글도 이 칸을 더하는 순간 채워진다. 추가형이라 옛 앱은 이 칸을 모르고 그대로 돈다.
--
-- 글자 만드는 규칙은 src/lib/record.ts 의 getRecordPreview(plainText)와 같다.
-- 카드는 이 칸의 앞 140자에 "…"을 붙여 쓴다. 300자까지 둬서 카드 크기를 바꿔도 다시 채우지 않는다.

-- Tiptap 문서 노드에서 글자만 뽑는다 (record.ts tiptapText).
-- 자식이 모두 글자·줄 바꿈이면 이어 붙이고, 블록이 섞여 있으면 공백으로 잇는다.
create function checkin_tiptap_text(node jsonb) returns text
language plpgsql immutable
set search_path = ''
as $$
declare
  child jsonb;
  parts text[] := '{}';
  inline boolean := true;
begin
  if jsonb_typeof(node) is distinct from 'object' then return ''; end if;
  if node->>'type' = 'hardBreak' then return ' '; end if;
  if jsonb_typeof(node->'text') = 'string' then return node->>'text'; end if;
  if jsonb_typeof(node->'content') is distinct from 'array' then return ''; end if;

  for child in select value from jsonb_array_elements(node->'content') loop
    if coalesce(child->>'type', '') not in ('text', 'hardBreak') then
      inline := false;
    end if;
    parts := parts || public.checkin_tiptap_text(child);
  end loop;
  return array_to_string(parts, case when inline then '' else ' ' end);
end;
$$;

-- 글 본문(markdown 또는 Tiptap JSON 문자열)에서 카드 미리보기 글자를 만든다.
-- JS 의 \s 와 trim() 이 다루는 공백(전각·NBSP 포함)을 같은 모양으로 맞췄다.
-- 결과는 공백을 하나로 모으고 앞뒤를 자른 글자 300자까지다.
create function checkin_retro_preview(content text) returns text
language plpgsql immutable
set search_path = ''
as $$
declare
  ws constant text := '[\s   -     　﻿]';
  doc jsonb;
  t text;
begin
  if content is null then return null; end if;

  -- 중괄호로 시작해도 JSON 문서(type=doc)가 아니면 평범한 글이다.
  if left(regexp_replace(content, '^' || ws || '+', ''), 1) = '{' then
    begin
      doc := content::jsonb;
    exception when others then
      doc := null;
    end;
    if doc->>'type' = 'doc' then
      t := public.checkin_tiptap_text(doc);
    end if;
  end if;

  if t is null then
    -- JS 의 줄 머리(^, m 플래그)는 \r·\u2028·\u2029 뒤에서도 시작한다. 모두 \n 으로 맞춰 둔다. 이어지는 단계에서 어차피 공백이 된다.
    t := regexp_replace(content, '[\r\u2028\u2029]', E'\n', 'g');
    t := regexp_replace(t, '```.*?```', ' ', 'g');
    t := regexp_replace(t, '!\[[^]]*\]\([^)]*\)', ' ', 'g');
    t := regexp_replace(t, '\[([^]]*)\]\([^)]*\)', '\1', 'g');
    t := regexp_replace(t, '<[^>]+>', ' ', 'g');
    t := regexp_replace(t, '^' || ws || '{0,3}(#{1,6}|[-*+>]|\d+\.)' || ws || '+', '', 'gw');
    t := regexp_replace(t, '[*_`~]', '', 'g');
  end if;

  t := regexp_replace(t, ws || '+', ' ', 'g');
  t := regexp_replace(t, '^ | $', '', 'g');
  return left(t, 300);
end;
$$;

alter table public.checkin_retrospectives
  add column preview text
  generated always as (public.checkin_retro_preview(content_markdown)) stored;

comment on column public.checkin_retrospectives.preview is
  '카드 미리보기용 본문 앞부분(글자만, 300자). content_markdown 에서 DB 가 만든다. 직접 쓰지 않는다 (#277)';
