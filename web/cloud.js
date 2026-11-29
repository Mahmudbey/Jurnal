/* Jurnallar atlasi — cloud layer (Supabase: auth, Postgres, storage, realtime).
   Works without configuration: then only the static data and browser-local features are used.
   Config comes from config.js (generated at deploy time from repository variables). */
(function () {
  "use strict";
  const C = window.ATLAS_CONFIG || {};
  const SB_SRC = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0/dist/umd/supabase.js";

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

  const CLOUD = { enabled: false, downloads, user: null, ready: Promise.resolve(false), _subs: [] };
  window.CLOUD = CLOUD;
  if (!C.supabaseUrl || !C.supabaseAnonKey) return;

  function load(src) {
    return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.async = true; s.onload = res; s.onerror = () => rej(new Error("load " + src)); document.head.appendChild(s); });
  }

  CLOUD.ready = (async () => {
    try {
      await load(SB_SRC);
      const sb = window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey, { auth: { persistSession: true, detectSessionInUrl: true, flowType: "pkce" } });
      CLOUD.sb = sb; CLOUD.enabled = true;
      const { data } = await sb.auth.getSession();
      CLOUD.user = data.session ? data.session.user : null;
      sb.auth.onAuthStateChange((_e, session) => { CLOUD.user = session ? session.user : null; CLOUD._subs.forEach(f => { try { f(CLOUD.user); } catch (x) {} }); });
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
  CLOUD.signInGitHub = async () => chk(await need().auth.signInWithOAuth({ provider: "github", options: { redirectTo: location.origin + location.pathname } }));
  CLOUD.signOut = async () => { await need().auth.signOut(); };

  CLOUD.profile = {
    async get() { return chk(await need().from("profiles").select("*").eq("id", uid()).maybeSingle()); },
    async save(p) { return chk(await need().from("profiles").upsert({ id: uid(), display_name: p.display_name || null, organization: p.organization || null, orcid: p.orcid || null }).select().single()); }
  };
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
  CLOUD.reports = {
    async submit(jid, message, field) { return chk(await need().from("reports").insert({ user_id: uid(), journal_id: jid, field: field || null, message }).select("id").single()); }
  };
  CLOUD.subscribe = function (cb) {
    const sb = need();
    return sb.channel("atlas-updates")
      .on("postgres_changes", { event: "*", schema: "public", table: "patches" }, p => cb("patches", p))
      .on("postgres_changes", { event: "*", schema: "public", table: "sync_meta" }, p => cb("sync_meta", p))
      .subscribe();
  };
})();
