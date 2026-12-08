alter policy "members can insert announcements" on public.checkin_announcements
  rename to "admins can insert announcements";
alter policy "admins can insert announcements" on public.checkin_announcements
  with check ((select public.is_checkin_admin()) and created_by = (select auth.uid()));

alter policy "members can deactivate announcements" on public.checkin_announcements
  rename to "admins can update announcements";
alter policy "admins can update announcements" on public.checkin_announcements
  using ((select public.is_checkin_admin()))
  with check ((select public.is_checkin_admin()));

-- 기존 트리거의 동시 등록으로 활성 공지가 중복됐다면 화면에 보이던 최신 공지를 남긴다.
with ranked as (
  select id, row_number() over (order by created_at desc, id desc) as position
  from public.checkin_announcements where is_active
)
update public.checkin_announcements as notice
set is_active = false
from ranked
where notice.id = ranked.id and ranked.position > 1;

-- 새 공지가 들어오기 전에 이전 공지를 내리고, 동시 요청에도 활성 공지는 하나만 허용한다.
drop trigger trg_deactivate_previous_announcements on public.checkin_announcements;
create trigger trg_deactivate_previous_announcements
before insert on public.checkin_announcements
for each row
when (new.is_active)
execute function public.deactivate_previous_announcements();

create unique index checkin_announcements_one_active
  on public.checkin_announcements (is_active) where is_active;
