import { McpServer } from "npm:@modelcontextprotocol/sdk@1.29.0/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "npm:@modelcontextprotocol/sdk@1.29.0/server/webStandardStreamableHttp.js";
import {
  createClient,
  type SupabaseClient,
} from "npm:@supabase/supabase-js@2.97.0";
import { z } from "npm:zod@3.25.76";

const SITE = "https://monthly-checkin.vercel.app";
const ENDPOINT = "/functions/v1/checkin-mcp";
const METADATA = "/.well-known/oauth-protected-resource";

type CommentRow = {
  id: string;
  post_id: string;
  post_title: string;
  author_name: string | null;
  author_avatar_url: string | null;
  body_preview: string;
  created_at: string;
};

type OpenPoll = {
  title: string;
  deadline: string | null;
  votes_by_date: { date: string; count: number }[];
  has_responded: boolean;
};

type Database = {
  public: {
    Tables: Record<never, never>;
    Views: Record<never, never>;
    Functions: {
      checkin_mcp_comments: {
        Args: { p_limit: number };
        Returns: CommentRow[];
      };
      checkin_mcp_open_poll: {
        Args: Record<never, never>;
        Returns: OpenPoll | null;
      };
    };
  };
};

function jsonContent(value: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(value) }] };
}

function createServer(db: SupabaseClient<Database>) {
  const server = new McpServer({ name: "checkin-mcp", version: "1.0.0" });
  server.registerTool(
    "list_comments_on_my_posts",
    {
      description:
        "내 회고 글에 다른 멤버가 달아 준 최근 댓글과 댓글 링크를 조회합니다.",
      inputSchema: { limit: z.number().int().min(1).max(50).default(20) },
      annotations: { readOnlyHint: true },
    },
    async ({ limit }: { limit: number }) => {
      const { data, error } = await db.rpc("checkin_mcp_comments", {
        p_limit: limit,
      });
      if (error) throw new Error("댓글을 불러오지 못했습니다.");
      return jsonContent(
        data.map(({ post_id, ...comment }) => ({
          ...comment,
          url: `${SITE}/articles/${post_id}#comment-${comment.id}`,
        })),
      );
    },
  );
  server.registerTool(
    "get_open_poll",
    {
      description:
        "열린 일정 투표, 날짜별 득표 수, 내 응답 여부를 조회합니다. 열린 투표가 없으면 null을 반환합니다.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () => {
      const { data, error } = await db.rpc("checkin_mcp_open_poll");
      if (error) throw new Error("열린 일정 투표를 불러오지 못했습니다.");
      return jsonContent(
        data === null ? null : { ...data, url: `${SITE}/vote` },
      );
    },
  );
  return server;
}

export function createHandler(
  apiUrl: string,
  publicKey: string,
  publicUrl: string,
) {
  const origin = new URL(publicUrl).origin;
  const resource = origin + ENDPOINT;
  const metadataUrl = resource + METADATA;
  return async (req: Request): Promise<Response> => {
    const path = new URL(req.url).pathname.replace(/\/$/, "");
    if (
      req.method === "GET" &&
      (path === ENDPOINT + METADATA ||
        path === "/checkin-mcp" + METADATA ||
        path === METADATA)
    ) {
      return Response.json({
        resource,
        authorization_servers: [origin + "/auth/v1"],
        bearer_methods_supported: ["header"],
      });
    }
    if (path !== ENDPOINT && path !== "/checkin-mcp") {
      return new Response(null, { status: 404 });
    }
    if (req.headers.has("Origin") && req.headers.get("Origin") !== origin) {
      return new Response(null, { status: 403 });
    }

    const unauthorized = () =>
      new Response(null, {
        status: 401,
        headers: {
          "WWW-Authenticate": `Bearer resource_metadata="${metadataUrl}"`,
        },
      });
    const token = req.headers
      .get("Authorization")
      ?.match(/^Bearer ([^\s]+)$/i)?.[1];
    if (!token) return unauthorized();

    const db = createClient<Database>(apiUrl, publicKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    const { data, error } = await db.auth.getUser(token);
    if (error || !data.user) return unauthorized();
    if (req.method !== "POST") {
      return new Response(null, { status: 405, headers: { Allow: "POST" } });
    }

    const server = createServer(db);
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    await server.connect(transport);
    try {
      return await transport.handleRequest(req);
    } finally {
      await server.close();
    }
  };
}

if (import.meta.main) {
  const apiUrl = Deno.env.get("SUPABASE_URL");
  const publicKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!apiUrl || !publicKey)
    throw new Error("Missing Supabase URL or anonymous key");
  const publicUrl =
    Deno.env.get("CHECKIN_MCP_PUBLIC_URL") ??
    Deno.env.get("SUPABASE_PUBLIC_URL") ??
    apiUrl;
  Deno.serve(createHandler(apiUrl, publicKey, publicUrl));
}
