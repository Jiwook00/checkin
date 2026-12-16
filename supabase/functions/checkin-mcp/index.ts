import { WebStandardStreamableHTTPServerTransport } from "npm:@modelcontextprotocol/sdk@1.29.0/server/webStandardStreamableHttp.js";
import { createClient } from "npm:@supabase/supabase-js@2.97.0";
import { createServer } from "./server.ts";

const ENDPOINT = "/functions/v1/checkin-mcp";
const METADATA = "/.well-known/oauth-protected-resource";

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

    const db = createClient(apiUrl, publicKey, {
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

    const server = createServer({ db, userId: data.user.id });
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
  if (!apiUrl || !publicKey) {
    throw new Error("Missing Supabase URL or anonymous key");
  }
  const publicUrl =
    Deno.env.get("CHECKIN_MCP_PUBLIC_URL") ??
    Deno.env.get("SUPABASE_PUBLIC_URL") ??
    apiUrl;
  Deno.serve(createHandler(apiUrl, publicKey, publicUrl));
}
