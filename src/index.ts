// Прозрачный stateless-прокси: Gemini -> этот Worker (/mcp) -> Glovo Discover MCP.
export interface Env {
  TARGET_URL: string; // по умолчанию https://api.glovoapp.com/discovery-mcp/mcp
  USER_AGENT?: string;
}

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type, accept, mcp-protocol-version, mcp-session-id",
};

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(req.url);
    if (pathname === "/health") return new Response("ok");
    if (pathname !== "/mcp") return new Response("not found", { status: 404 });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    // stateless Streamable HTTP: только POST (GET/SSE-канал не нужен)
    if (req.method !== "POST") return new Response("method not allowed", { status: 405, headers: { ...CORS, allow: "POST" } });

    const h = new Headers();
    h.set("content-type", "application/json");
    h.set("accept", "application/json, text/event-stream");
    h.set("user-agent", env.USER_AGENT || "Claude-User");
    const v = req.headers.get("mcp-protocol-version");
    if (v) h.set("mcp-protocol-version", v);

    const up = await fetch(env.TARGET_URL, { method: "POST", headers: h, body: req.body });

    const out = new Headers(CORS);
    for (const k of ["content-type", "cache-control", "mcp-session-id"]) {
      const val = up.headers.get(k);
      if (val) out.set(k, val);
    }
    return new Response(up.body, { status: up.status, headers: out }); // стрим SSE без буферизации
  },
};
