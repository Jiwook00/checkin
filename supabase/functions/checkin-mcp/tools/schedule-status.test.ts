import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { installFakeFetch, jsonResponse } from "../../_shared/testing.ts";
import { scheduleStatus } from "./schedule-status.ts";
import { createClient } from "npm:@supabase/supabase-js@2.97.0";

const project = "https://project.example";
const db = () => createClient(project, "public-key");

Deno.test("#346 RPC 결과에 url이 붙고 readOnlyHint: true", async () => {
  assertEquals(scheduleStatus.config.annotations.readOnlyHint, true);
  assertEquals(scheduleStatus.name, "get_schedule_status");
  const fake = installFakeFetch(({ url }) =>
    url === project + "/rest/v1/rpc/checkin_mcp_schedule_status"
      ? jsonResponse(200, {
          state: "confirmed",
          date: "2026-12-26",
          time: "21:00",
          weekday: "토",
          type: "offline",
          location: "성수",
          session: "2026-12",
          announcement: null,
        })
      : undefined,
  );
  try {
    const result = await scheduleStatus.handler({}, { db: db(), userId: "u" });
    assertEquals(JSON.parse(result.content[0].text), {
      state: "confirmed",
      date: "2026-12-26",
      time: "21:00",
      weekday: "토",
      type: "offline",
      location: "성수",
      session_label: "2026년 회고",
      announcement: null,
      url: "https://monthly-checkin.vercel.app/vote",
    });
    assertEquals(fake.unexpected, []);
  } finally {
    fake.restore();
  }
});

Deno.test("#346 확정이 아닌 상태도 announcement와 url을 갖는다", async () => {
  const fake = installFakeFetch(({ url }) =>
    url.endsWith("/rpc/checkin_mcp_schedule_status")
      ? jsonResponse(200, { state: "none" })
      : undefined,
  );
  try {
    const result = await scheduleStatus.handler({}, { db: db(), userId: "u" });
    assertEquals(JSON.parse(result.content[0].text), {
      state: "none",
      announcement: null,
      url: "https://monthly-checkin.vercel.app/vote",
    });
  } finally {
    fake.restore();
  }
});
