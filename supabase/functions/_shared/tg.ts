// Shared helpers for the Telegram edge functions.
import { createClient } from "npm:@supabase/supabase-js@2.49.1";

export const BOT_TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
export const SITE = Deno.env.get("SITE_URL") ?? "https://mahmudbey.github.io/Jurnal/";

export function admin() {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");

export async function sha256(s: string): Promise<ArrayBuffer> {
  return await crypto.subtle.digest("SHA-256", enc.encode(s));
}

/** Telegram Login Widget check: HMAC-SHA256(data_check_string, SHA256(bot_token)) == hash, and fresh. */
export async function verifyLogin(d: Record<string, string>, maxAgeSec = 86400): Promise<boolean> {
  if (!BOT_TOKEN || !d.hash || !d.id || !d.auth_date) return false;
  const { hash, ...rest } = d;
  const dcs = Object.keys(rest).filter((k) => rest[k] !== undefined && rest[k] !== null && rest[k] !== "")
    .sort().map((k) => `${k}=${rest[k]}`).join("\n");
  const key = await crypto.subtle.importKey("raw", await sha256(BOT_TOKEN), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = hex(await crypto.subtle.sign("HMAC", key, enc.encode(dcs)));
  if (!timingSafeEqual(sig, String(hash).toLowerCase())) return false;
  return Math.abs(Date.now() / 1000 - Number(d.auth_date)) <= maxAgeSec;
}

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

/** Secret used for the bot webhook header; derived from the bot token so no extra secret is needed. */
export async function webhookSecret(): Promise<string> {
  return hex(await sha256("jurnal-webhook:" + BOT_TOKEN)).slice(0, 48);
}

export async function send(chatId: number | string, text: string, extra: Record<string, unknown> = {}) {
  const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true, ...extra }),
  });
  return r.ok;
}

export const esc = (s: unknown) => String(s ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]!));

export const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
