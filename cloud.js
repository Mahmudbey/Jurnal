/* Ilmiy faoliyat — cloud layer (Supabase: auth, Postgres, storage, realtime).
   Works without configuration: then only the static data and browser-local features are used.
   Config comes from config.js (generated at deploy time from repository variables). */
(function () {
  "use strict";
  const C = window.ATLAS_CONFIG || {};
  const SB_SRC = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0/dist/umd/supabase.js";
  const SB_SRI = "sha512-/zF4EnnY9NQRDrH0giDkoe7tY1Oo0sUVeOJ2Wz+okK1DOIJKzB7dCVBXMiYilxz9J9VJQHj+CBPYZhED2aTdqQ==";  // pinned file hash

  // Downloads outside claude.ai: a plain Blob + <a download>.
  const downloads = {
    async save({ filename, data }) {
      const type = /\.csv$/.test(filename) ? "text/csv;charset=utf-8" : /\.json$/.test(filename) ? "application/json" : /\.html?$/.test(filename) ? "text/html;charset=utf-8" : "application/octet-stream";
      const blob = data instanceof Blob ? data : new Blob([data], { type });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = filename; a.rel = "noopener";
      document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    }
  };

  /* The server functions run next to the database. Left to itself the platform starts a function in the region nearest to the caller, and
     every database query then crosses an ocean several times (measured from America, 2027-01-01: a filtered list took 4–6 s, next to the
     database 1–2 s). A region set by hand is not replaced by the platform during an outage, so a request that it does not answer is
     repeated without it, and the region is left alone for five minutes. Only for requests that may be repeated. */
  const FN = window.ATLAS_FN = { region: C.fnRegion === undefined ? "eu-central-1" : C.fnRegion, off: 0 };
  FN.fetch = async (u, o) => {
    if (!FN.region || Date.now() < FN.off) return fetch(u, o);
    const again = () => { FN.off = Date.now() + 300000; return fetch(u, o); };
    let r;
    try { r = await fetch(u + (u.includes("?") ? "&" : "?") + "forceFunctionRegion=" + FN.region, o); }
    catch (e) { if (e && e.name === "AbortError") throw e; return again(); }
    if (r.status < 502 || r.status > 504) return r;
    let j = null;
    try { j = await r.clone().json(); } catch (e) {}
    return j && j.reason !== undefined ? r : again();   // our own 503 («warming», «not_ready») names a reason; the platform's does not
  };

  const CLOUD = { enabled: false, downloads, user: null, ready: Promise.resolve(false), _subs: [] };
  window.CLOUD = CLOUD;
  CLOUD.log = function () {};
  if (!C.supabaseUrl || !C.supabaseAnonKey) return;
  /* The first requests of every visit start here, side by side: this file runs while the browser is still receiving the
     rest of the page, and the page used to ask one after another (settings, then the page base, then the list). The page
     takes an answer over when it needs exactly this request; an answer that failed is asked for again there. The list is
     asked for in advance only without a query string, so its state is known to be the default one. */
  if (!C.catalogLocal) {
    const E = window.ATLAS_EARLY = {}, k = { apikey: C.supabaseAnonKey }, js = { ...k, "Content-Type": "application/json" };
    const ask = (u, o) => { const p = (u.startsWith("/functions/") ? FN.fetch : fetch)(C.supabaseUrl + u, o); p.catch(() => {}); return p; };
    E.meta = ask("/functions/v1/catalog?f=meta", { headers: k, cache: "no-store" });
    E.flags = ask("/rest/v1/rpc/site_flags", { method: "POST", headers: js, body: "{}" });
    if (!location.search) {
      const body = JSON.stringify({ s: "", off: 0, lim: 120 });
      E.view = { body, p: ask("/functions/v1/view", { method: "POST", headers: { ...js, Authorization: "Bearer " + C.supabaseAnonKey }, body }) };
    }
  }
  // anonymous, cookie-less usage events: kind + short ref only (no user id, no IP stored by us)
  const LOGQ = [];
  let logT = 0;
  CLOUD.log = function (kind, ref) {
    try {
      if (!/^[a-z_]{2,24}$/.test(kind) || /^(localhost|127\.)/.test(location.hostname)) return;
      LOGQ.push({ kind, ref: ref == null ? null : String(ref).slice(0, 120) });
      clearTimeout(logT);
      logT = setTimeout(() => {
        const rows = LOGQ.splice(0, 50);
        fetch(C.supabaseUrl + "/rest/v1/events", { method: "POST", keepalive: true,
          headers: { apikey: C.supabaseAnonKey, "Content-Type": "application/json", Prefer: "return=minimal" },
          body: JSON.stringify(rows) }).catch(() => {});
      }, 1500);
    } catch (e) {}
  };

  function load(src, sri) {
    return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.async = true; if (sri) { s.integrity = sri; s.crossOrigin = "anonymous"; } s.onload = res; s.onerror = () => rej(new Error("load " + src)); document.head.appendChild(s); });
  }

  /* One account works on a limited number of devices at a time (0045, `account_devices`); the one that was signed out finds out at the next
     start, when the tab is opened again (at most every 10 minutes) or when its token is renewed. */
  const OUT = "ilmOut"; let asked = 0;
  const mark = () => { try { localStorage.setItem(OUT, String(Date.now())); } catch (e) {} };
  const own = () => { try { return Date.now() - Number(localStorage.getItem(OUT) || 0) < 15000; } catch (e) { return false; } };   // also seen by the other tabs
  async function alive() {
    if (!CLOUD.user) return;
    asked = Date.now();
    try {
      const { data, error } = await CLOUD.sb.rpc("devices");
      if (!error && data && data.ok && data.alive === false) await CLOUD.sb.auth.signOut({ scope: "local" });
    } catch (e) {}
  }

  CLOUD.ready = (async () => {
    try {
      await load(SB_SRC, SB_SRI);
      const sb = window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey, { auth: { persistSession: true, detectSessionInUrl: true, flowType: "pkce" } });
      CLOUD.sb = sb; CLOUD.enabled = true;
      const { data } = await sb.auth.getSession();
      CLOUD.user = data.session ? data.session.user : null;
      sb.auth.onAuthStateChange((e, session) => {
        if (e === "SIGNED_OUT" && CLOUD.user && !own()) CLOUD.closed = true;   // not by the person here: the device limit, or «sign out» on another device
        if (session) CLOUD.closed = false;
        CLOUD.user = session ? session.user : null; CLOUD._subs.forEach(f => { try { f(CLOUD.user); } catch (x) {} });
      });
      // the client must not be called inside the callback above; the check itself is not waited for
      if (CLOUD.user) setTimeout(alive, 0);
      document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - asked > 6e5) alive(); });
      return true;
    } catch (e) { console.warn("cloud disabled:", e.message); CLOUD.enabled = false; return false; }
  })();

  const need = () => { if (!CLOUD.enabled) throw new Error("cloud disabled"); return CLOUD.sb; };
  const uid = () => { if (!CLOUD.user) throw Object.assign(new Error("sign-in required"), { code: "auth" }); return CLOUD.user.id; };
  const chk = ({ data, error }) => { if (error) throw error; return data; };

  /* Adapter with the same shape the page uses for claude.ai's db capability. */
  CLOUD.db = {
    doc(path) {
      return { async get() {
        if (path !== "sync/meta") return { exists: false, data: () => null };
        const r = chk(await need().from("sync_meta").select("data").eq("id", "meta").maybeSingle());
        return { exists: !!r, data: () => (r ? r.data : null) };
      } };
    },
    collection(name) {
      let n = 1000;
      const q = { limit(x) { n = x; return q; }, async get() {
        if (name !== "patches") return { docs: [] };
        const rows = chk(await need().from("patches").select("id,op,date,decision,note,src,fields").order("date", { ascending: false }).limit(n));
        return { docs: rows.map(r => ({ id: r.id, data: () => ({ op: r.op, date: r.date, decision: r.decision, note: r.note, src: r.src, fields: r.fields }) })) };
      } };
      return q;
    }
  };

  CLOUD.onAuth = f => CLOUD._subs.push(f);
  CLOUD.signInEmail = async email => chk(await need().auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } }));
  // Telegram: the bot sends a one-time link (#tglogin=CODE); the edge function swaps it for a magic-link token
  CLOUD.telegramBot = C.telegramBot || "jurnal1bot";
  CLOUD.peekTelegramCode = async code => {
    const r = await fetch(C.supabaseUrl + "/functions/v1/tg-auth", { method: "POST",
      headers: { "Content-Type": "application/json", apikey: C.supabaseAnonKey }, body: JSON.stringify({ login_code: code, peek: true }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.who) throw new Error(j.error || ("HTTP " + r.status));
    return j.who;
  };
  CLOUD.signInTelegramCode = async code => {
    const r = await fetch(C.supabaseUrl + "/functions/v1/tg-auth", { method: "POST",
      headers: { "Content-Type": "application/json", apikey: C.supabaseAnonKey }, body: JSON.stringify({ login_code: code }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.token_hash) throw new Error(j.error || ("HTTP " + r.status));
    chk(await need().auth.verifyOtp({ token_hash: j.token_hash, type: "magiclink" }));
  };
  CLOUD.signInTelegramApp = async data => {   // inside Telegram: the signed launch data instead of a code
    const r = await fetch(C.supabaseUrl + "/functions/v1/tg-auth", { method: "POST",
      headers: { "Content-Type": "application/json", apikey: C.supabaseAnonKey }, body: JSON.stringify({ init_data: data }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.token_hash) throw new Error(j.error || ("HTTP " + r.status));
    chk(await need().auth.verifyOtp({ token_hash: j.token_hash, type: "magiclink" }));
  };
  CLOUD.tgLinkUrl = async () => {
    const a = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789", b = crypto.getRandomValues(new Uint8Array(20));
    const code = [...b].map(x => a[x % a.length]).join("");
    chk(await need().from("tg_link_codes").insert({ code, user_id: uid() }));
    return `https://t.me/${CLOUD.telegramBot}?start=${code}`;
  };
  CLOUD.signOut = async () => { mark(); await need().auth.signOut({ scope: "local" }); };   // this device only; the others have their own button
  CLOUD.devices = {
    async list() { return chk(await need().rpc("devices")); },
    async drop(id) { return chk(await need().rpc("device_drop", { p_id: id || null })); }   // without an id — all the other devices
  };

  CLOUD.profile = {
    async get() { return chk(await need().from("profiles").select("*").eq("id", uid()).maybeSingle()); },
    async save(p) { return chk(await need().from("profiles").upsert({ id: uid(), display_name: p.display_name || null, organization: p.organization || null, orcid: p.orcid || null }).select().single()); },
    async saveNotify(p) { return chk(await need().from("profiles").update({ notify_mode: p.mode, notify_events: p.events, lang: p.lang }).eq("id", uid()).select().single()); }
  };
  CLOUD.watches = {
    async list() { return chk(await need().from("watches").select("id,kind,ref,created_at").eq("user_id", uid()).order("created_at", { ascending: false })); },
    async set(kind, ref, on) {
      const sb = need(), u = uid();
      if (on) chk(await sb.from("watches").upsert({ user_id: u, kind, ref }, { onConflict: "user_id,kind,ref", ignoreDuplicates: true }));
      else chk(await sb.from("watches").delete().eq("user_id", u).eq("kind", kind).eq("ref", ref));
    }
  };
  CLOUD.notifications = {
    async recent() { return chk(await need().from("notifications").select("id,status,sent_at,created_at,journal_events(journal_id,kind,code,sync_date)").eq("user_id", uid()).order("created_at", { ascending: false }).limit(30)); }
  };
  CLOUD.exportMe = async () => chk(await need().rpc("export_me"));
  CLOUD.exportTake = async (kind, n) => chk(await need().rpc("export_take", { p_kind: kind, p_rows: n }));
  CLOUD.exportFetch = async (kind, n) => {
    const s = (await need().auth.getSession()).data.session;
    if (!s) return { ok: false, reason: "signin" };
    const r = await fetch(C.supabaseUrl + "/functions/v1/export?kind=" + encodeURIComponent(kind) + "&n=" + (n | 0), { headers: { apikey: C.supabaseAnonKey, Authorization: "Bearer " + s.access_token }, cache: "no-store" });
    if (r.status === 401 || r.status === 429) return r.json();
    if (!r.ok) throw new Error("export: HTTP " + r.status);
    const left = r.headers.get("X-Export-Left"), credits = r.headers.get("X-Export-Credits");
    return { ok: true, left: left === "" || left == null ? null : +left, credits: credits === "" || credits == null ? null : +credits, detail: await r.json() };
  };
  CLOUD.deleteMe = async () => { chk(await need().rpc("delete_me")); mark(); await need().auth.signOut({ scope: "local" }); };
  CLOUD.favorites = {
    async list() { return chk(await need().from("favorites").select("journal_id,created_at").eq("user_id", uid())).map(r => r.journal_id); },
    async set(jid, on) {
      const sb = need(), u = uid();
      if (on) chk(await sb.from("favorites").upsert({ user_id: u, journal_id: jid }));
      else chk(await sb.from("favorites").delete().eq("user_id", u).eq("journal_id", jid));
    }
  };
  CLOUD.checks = {
    async save(c) { return chk(await need().from("checks").insert({ user_id: uid(), title: c.title, field: c.field || null, check_date: c.date || null, input: c.input, result: c.result, data_version: c.version || null }).select("id").single()); },
    async list() { return chk(await need().from("checks").select("id,title,field,check_date,created_at,input,result").eq("user_id", uid()).order("created_at", { ascending: false }).limit(50)); },
    async remove(id) { chk(await need().from("checks").delete().eq("id", id).eq("user_id", uid())); }
  };
  CLOUD.files = {
    async upload(file) {
      const sb = need(), u = uid();
      if (file.size > (C.maxUploadMB || 20) * 1048576) throw new Error("too large");
      const safe = file.name.normalize("NFKD").replace(/[^\w.\-]+/g, "_").slice(-80);
      const path = `${u}/${Date.now()}_${safe}`;
      chk(await sb.storage.from("user-files").upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false }));
      return chk(await sb.from("user_files").insert({ user_id: u, path, name: file.name, size: file.size, mime: file.type || null }).select().single());
    },
    async list() { return chk(await need().from("user_files").select("*").eq("user_id", uid()).order("created_at", { ascending: false })); },
    async url(path) { return chk(await need().storage.from("user-files").createSignedUrl(path, 300)).signedUrl; },
    async remove(row) { const sb = need(); chk(await sb.storage.from("user-files").remove([row.path])); chk(await sb.from("user_files").delete().eq("id", row.id)); }
  };
  CLOUD.editors = {   // the editorial office of a national journal (0050)
    async mine() { return chk(await need().rpc("editor_mine")) || []; },
    async claim(jid, post, source) { return chk(await need().rpc("editor_claim", { p_journal: jid, p_post: post, p_source: source })); },
    async confirm(jid) { return chk(await need().rpc("editor_confirm", { p_journal: jid })); }
  };
  CLOUD.reports = {
    async submit(jid, message, field, extra = {}) {
      return chk(await need().from("reports").insert({ user_id: uid(), journal_id: jid, field: field || null, message,
        current_value: extra.current || null, proposed_value: extra.proposed || null, source_url: extra.source || null, ...(extra.role ? { role: extra.role } : {}) }).select("id").single());
    },
    async mine() { return chk(await need().from("reports").select("id,journal_id,field,status,editor_note,created_at").eq("user_id", uid()).order("created_at", { ascending: false }).limit(30)); }
  };
  CLOUD.exp = {
    async submit(row) { return chk(await need().from("experiences").insert({ ...row, user_id: uid() }).select("id").single()); },
    async mine() { return chk(await need().from("experiences").select("id,journal_id,submitted,outcome,status,editor_note,created_at").eq("user_id", uid()).order("created_at", { ascending: false }).limit(50)); },
    async remove(id) { return chk(await need().from("experiences").delete().eq("id", id).eq("user_id", uid())); },
    async stats(jid) { const sb = CLOUD.sb; if (!sb) return null; const r = await sb.rpc("experience_stats", { p_journal: jid }); return r.error ? null : r.data; }
  };
  CLOUD.requests = {
    async submit(row) { return chk(await need().from("journal_requests").insert({ ...row, user_id: uid() }).select("id").single()); }
  };
  CLOUD.subscribe = function (cb) {
    const sb = need();
    return sb.channel("atlas-updates")
      .on("postgres_changes", { event: "*", schema: "public", table: "patches" }, p => cb("patches", p))
      .on("postgres_changes", { event: "*", schema: "public", table: "sync_meta" }, p => cb("sync_meta", p))
      .subscribe();
  };
})();
