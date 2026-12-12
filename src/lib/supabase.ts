import { createClient } from "@supabase/supabase-js";
import { createBlockedSupabaseClient } from "./demo/blocked-client";
import { IS_DEMO } from "./demo/mode";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// 둘러보기(/demo)에서는 요청이 하나도 나가지 않는 클라이언트를 쓴다
export const supabase = IS_DEMO
  ? createBlockedSupabaseClient(supabaseUrl)
  : createClient(supabaseUrl, supabaseAnonKey);
