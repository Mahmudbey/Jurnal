// GET /functions/v1/catalog?f=meta|data|decisions|rwdoi
// Serves the private catalog bucket to the website only (Origin allow-list). Browsers cache by version
// (IndexedDB), so the full file is downloaded about once a week per visitor.
import { admin } from "../_shared/tg.ts";

const ALLOW = (Deno.env.get("CATALOG_ORIGINS") ??
  "https://mahmudbey.github.io,http://localhost:8765").split(",").map((s) => s.trim()).filter(Boolean);
const FILES: Record<string, [string, string]> = {
  meta: ["meta.json", "application/json"],
  data: ["data.json.gz", "application/json"],
  decisions: ["decisions.json.gz", "application/json"],
  rwdoi: ["rwdoi.json.gz", "application/json"],
};

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  const ok = ALLOW.includes(origin);
  const cors: Record<string, string> = ok
    ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Headers": "apikey, authorization, x-client-info", "Access-Control-Allow-Methods": "GET, OPTIONS", Vary: "Origin" }
    : { Vary: "Origin" };
  if (req.method === "OPTIONS") return new Response(null, { status: ok ? 204 : 403, headers: cors });
  if (!ok) return new Response("forbidden", { status: 403, headers: cors });
  if (req.method !== "GET") return new Response("method", { status: 405, headers: cors });
  const f = new URL(req.url).searchParams.get("f") ?? "meta";
  const spec = FILES[f];
  if (!spec) return new Response("unknown file", { status: 400, headers: cors });
  const { data, error } = await admin().storage.from("catalog").download(spec[0]);
  if (error || !data) return new Response("not available", { status: 503, headers: cors });
  const headers: Record<string, string> = {
    ...cors,
    "Content-Type": spec[1],
    "Cache-Control": f === "meta" ? "no-cache" : "private, max-age=3600",
    "X-Robots-Tag": "noindex",
  };
  if (spec[0].endsWith(".gz")) headers["Content-Encoding"] = "gzip";
  return new Response(data.stream(), { headers });
});
