// POST /functions/v1/tg-auth  body: the unmodified Telegram Login Widget user object
// -> { token_hash } ; the browser then calls supabase.auth.verifyOtp({ token_hash, type: "magiclink" }).
// Deployed with --no-verify-jwt (the caller is not signed in yet). Trust comes from the Telegram signature.
import { admin, CORS, verifyLogin } from "../_shared/tg.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let d: Record<string, string>;
  try {
    const raw = await req.json();
    d = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, String(v)]));
  } catch {
    return json({ error: "bad json" }, 400);
  }
  const sb = admin();
  // path 1: one-time code from the bot (/start login); path 2: Telegram Login Widget signature
  if (d.login_code) {
    if (!/^[A-Za-z0-9]{24,48}$/.test(d.login_code)) return json({ error: "bad code" }, 400);
    const { data: c } = await sb.from("tg_login_codes").delete().eq("code", d.login_code).select().maybeSingle();
    if (!c || new Date(c.expires_at) < new Date()) return json({ error: "code expired" }, 401);
    d = { id: String(c.telegram_id), username: c.username ?? "", first_name: c.name ?? "" };
  } else if (!(await verifyLogin(d))) {
    return json({ error: "invalid telegram signature" }, 401);
  }
  const tgId = Number(d.id);
  const name = [d.first_name, d.last_name].filter(Boolean).join(" ") || d.username || `tg${tgId}`;
  // existing account linked to this Telegram id?
  const { data: prof } = await sb.from("profiles").select("id").eq("telegram_id", tgId).maybeSingle();
  let email: string;
  if (prof) {
    const { data: u } = await sb.auth.admin.getUserById(prof.id);
    email = u.user?.email ?? `tg${tgId}@telegram.user`;
  } else {
    email = `tg${tgId}@telegram.user`; // placeholder address, never mailed
    await sb.auth.admin.createUser({ email, email_confirm: true, user_metadata: { display_name: name, telegram_username: d.username ?? null } });
  }
  const { data: link, error } = await sb.auth.admin.generateLink({ type: "magiclink", email });
  if (error || !link?.properties?.hashed_token) return json({ error: "link: " + (error?.message ?? "unknown") }, 500);
  await sb.from("profiles").update({
    telegram_id: tgId,
    telegram_username: d.username ?? null,
    tg_chat_id: tgId, // private chat id equals the user id; delivery works once the user has started the bot
  }).eq("id", link.user.id);
  return json({ token_hash: link.properties.hashed_token });
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}
