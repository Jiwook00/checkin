import type { Announcement } from "../types";
import { IS_DEMO } from "./demo/mode";
import { supabase } from "./supabase";

const ANNOUNCEMENT_COLUMNS = "*, checkin_members!created_by(nickname)";

export async function fetchActiveAnnouncement() {
  if (IS_DEMO) {
    return {
      data: (await import("../demo/announcement")).DEMO_ANNOUNCEMENT,
      error: null,
      count: null,
      status: 200,
      statusText: "OK",
    };
  }
  return supabase
    .from("checkin_announcements")
    .select<typeof ANNOUNCEMENT_COLUMNS, Announcement>(ANNOUNCEMENT_COLUMNS)
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
}

export async function saveAnnouncement(
  content: string,
  memberId: string,
  id?: string,
): Promise<Announcement> {
  const table = supabase.from("checkin_announcements");
  const change = id
    ? table.update({ content }).eq("id", id).eq("is_active", true)
    : table.insert({ content, created_by: memberId });
  const { data, error } = await change
    .select<typeof ANNOUNCEMENT_COLUMNS, Announcement>(ANNOUNCEMENT_COLUMNS)
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deactivateAnnouncement(id: string): Promise<void> {
  const { error } = await supabase
    .from("checkin_announcements")
    .update({ is_active: false })
    .eq("id", id)
    .eq("is_active", true)
    .select("id")
    .single();
  if (error) throw new Error(error.message);
}
