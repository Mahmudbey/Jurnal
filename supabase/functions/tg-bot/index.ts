// Telegram webhook for @jurnal1bot. Deployed with --no-verify-jwt; requests are authenticated by the
// X-Telegram-Bot-Api-Secret-Token header (set when the webhook is registered).
import { admin, esc, send, SITE, timingSafeEqual, webhookSecret } from "../_shared/tg.ts";

const HELP = [
  "<b>Jurnallar atlasi</b> — OAK, Scopus va WoS jurnallari ma’lumotnomasi.",
  "",
  "/jurnal <i>ISSN yoki nom</i> — jurnal kartasi",
  "/kuzatuv — kuzatayotgan jurnal va fan shifrlaringiz",
  "/stop — ogohlantirishlarni to‘xtatish · /on — qayta yoqish",
  "/haftalik — ogohlantirishlarni haftalik dayjestga o‘tkazish",
  "",
  `Kuzatuv va sozlamalar: ${SITE}`,
  "Yakuniy qaror OAK va ilmiy kengashda; bot mustaqil xizmat.",
].join("\n");

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok");
  const got = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (!timingSafeEqual(got, await webhookSecret())) return new Response("forbidden", { status: 403 });
  const upd = await req.json().catch(() => null);
  const m = upd?.message;
  if (!m?.text || !m.chat?.id || m.chat.type !== "private") return new Response("ok");
  try {
    await handle(m);
  } catch (e) {
    console.error(e);
    await send(m.chat.id, "Xatolik yuz berdi, birozdan keyin qayta urinib ko‘ring.");
  }
  return new Response("ok");
});

async function handle(m: any) {
  const sb = admin();
  const chat = m.chat.id as number;
  const [cmd0, ...rest] = String(m.text).trim().split(/\s+/);
  const cmd = cmd0.toLowerCase().replace(/@jurnal1bot$/, "");
  const arg = rest.join(" ").trim();
  const me = async () => (await sb.from("profiles").select("id,notify_mode").eq("tg_chat_id", chat).maybeSingle()).data;

  if (cmd === "/start" && arg === "login") {
    const code = randomCode(32);
    await sb.from("tg_login_codes").delete().lt("expires_at", new Date().toISOString());
    await sb.from("tg_login_codes").insert({ code, telegram_id: m.from?.id ?? chat, username: m.from?.username ?? null,
      name: [m.from?.first_name, m.from?.last_name].filter(Boolean).join(" ") || null });
    return send(chat, "Saytga kirish uchun tugmani bosing (10 daqiqa amal qiladi, bir marta ishlatiladi).", {
      reply_markup: { inline_keyboard: [[{ text: "🔐 Jurnallar atlasiga kirish", url: `${SITE}#tglogin=${code}` }]] },
    });
  }
  if (cmd === "/start") {
    if (/^[A-Za-z0-9]{10,32}$/.test(arg)) {
      const { data: c } = await sb.from("tg_link_codes").select("user_id,expires_at").eq("code", arg).maybeSingle();
      if (!c || new Date(c.expires_at) < new Date()) return send(chat, "Havola eskirgan. Saytda “Telegram’ni ulash” tugmasini qayta bosing.");
      // one Telegram chat belongs to one account
      await sb.from("profiles").update({ tg_chat_id: null }).eq("tg_chat_id", chat);
      await sb.from("profiles").update({ tg_chat_id: chat, telegram_id: m.from?.id ?? chat, telegram_username: m.from?.username ?? null }).eq("id", c.user_id);
      await sb.from("tg_link_codes").delete().eq("code", arg);
      return send(chat, "✅ Akkaunt ulandi. Kuzatayotgan jurnallaringiz bo‘yicha ogohlantirishlar shu yerga keladi.\n\n" + HELP);
    }
    return send(chat, HELP);
  }
  if (cmd === "/help" || cmd === "/yordam") return send(chat, HELP);

  if (cmd === "/jurnal" || cmd === "/j") {
    if (arg.length < 3) return send(chat, "Masalan: <code>/jurnal 1072-3374</code> yoki <code>/jurnal Mathematical Sciences</code>");
    const issn = arg.toUpperCase().replace(/[^0-9X]/g, "");
    let q = sb.from("journals").select("id,n,ip,ie,t,st,q,codes,warned,data").limit(5);
    q = issn.length === 8 ? q.or(`ip.eq.${issn.slice(0, 4)}-${issn.slice(4)},ie.eq.${issn.slice(0, 4)}-${issn.slice(4)}`) : q.ilike("n", `%${arg.replace(/[%_,()]/g, " ")}%`);
    const { data: rows } = await q;
    if (!rows?.length) return send(chat, "Topilmadi. ISSN yoki nomning boshqa qismini yozib ko‘ring.");
    return send(chat, rows.map(card).join("\n\n"));
  }

  const p = await me();
  if (!p) return send(chat, `Avval akkauntni ulang: ${SITE} → Kirish → “Telegram’ni ulash”.`);
  if (cmd === "/stop") {
    await sb.from("profiles").update({ notify_mode: "off" }).eq("id", p.id);
    return send(chat, "🔕 Ogohlantirishlar to‘xtatildi. Qayta yoqish: /on");
  }
  if (cmd === "/on") {
    await sb.from("profiles").update({ notify_mode: "instant" }).eq("id", p.id);
    return send(chat, "🔔 Ogohlantirishlar yoqildi (sinxronlashdan keyin darhol).");
  }
  if (cmd === "/haftalik") {
    await sb.from("profiles").update({ notify_mode: "weekly" }).eq("id", p.id);
    return send(chat, "🗓 Ogohlantirishlar haftalik dayjest sifatida keladi.");
  }
  if (cmd === "/kuzatuv") {
    const { data: w } = await sb.from("watches").select("kind,ref").eq("user_id", p.id).limit(50);
    if (!w?.length) return send(chat, `Kuzatuv ro‘yxati bo‘sh. Saytda jurnal kartasidagi 🔔 tugmasini bosing: ${SITE}`);
    const ids = w.filter((x) => x.kind === "journal").map((x) => x.ref);
    const { data: js } = ids.length ? await sb.from("journals").select("id,n").in("id", ids) : { data: [] };
    const nm = Object.fromEntries((js ?? []).map((j: any) => [j.id, j.n]));
    return send(chat, "<b>Kuzatuvingiz</b> (rejim: " + p.notify_mode + ")\n" + w.map((x) => x.kind === "journal" ? `• ${esc(nm[x.ref] ?? x.ref)}` : `• Fan shifri ${esc(x.ref)}`).join("\n"));
  }
  return send(chat, HELP);
}

function randomCode(n: number): string {
  const a = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const b = crypto.getRandomValues(new Uint8Array(n));
  return [...b].map((x) => a[x % a.length]).join("");
}

function card(j: any): string {
  const d = j.data ?? {};
  const oak = j.t === "I" ? "OAK ro‘yxatida emas" : j.st === "a" ? "✅ OAK ro‘yxatida" : "⛔ OAK ro‘yxatidan chiqarilgan";
  const bits = [
    `<b>${esc(j.n)}</b>`,
    [j.ip, j.ie].filter(Boolean).join(" · "),
    oak + (j.warned ? " · ⚠️ OAK ogohlantirishi" : ""),
    [j.q ? `Kvartil ${j.q}` : "", d.sjr != null ? `SJR ${d.sjr}` : "", d.cs != null ? `CiteScore ${d.cs}` : ""].filter(Boolean).join(" · "),
    d.pt ? `Topshirishdan nashrgacha ≈ ${Math.round(d.pt[1] / 30.4 * 10) / 10} oy` : "",
    `${SITE}#j-${encodeURIComponent(j.id)}`,
  ];
  return bits.filter(Boolean).join("\n");
}
