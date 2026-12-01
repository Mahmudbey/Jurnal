/* ───────── boot ───────── */
const BOOT_HASH=location.hash;
async function tgLoginFromHash(ev){
  const h=ev&&ev.type==="hashchange"?location.hash:(BOOT_HASH||location.hash);
  const m=h.match(/^#tglogin=([A-Za-z0-9]{24,48})$/);if(!m||!(window.CLOUD&&CLOUD.enabled))return;
  if(location.hash.startsWith("#tglogin="))try{history.replaceState(null,"",location.pathname+location.search)}catch(e){}
  try{await CLOUD.signInTelegramCode(m[1]);toast(tr(["Telegram orqali kirdingiz ✅","Вы вошли через Telegram ✅","Signed in with Telegram ✅"]));openAccount()}
  catch(err){toast(tr(["Kirish havolasi eskirgan yoki ishlatilgan — botda /start login ni qayta yuboring.","Ссылка устарела или использована — отправьте /start login в боте снова.","Link expired or used — send /start login to the bot again."]))}
}
(async function boot(){
  let tab="j";try{tab=localStorage.getItem("oakTab")||"j"}catch(e){}
  setTab(tab);applyLang();
  try{await loadBase()}catch(e){$("#list").innerHTML=`<div class="empty"><b>data.json</b>${esc(e.message)}</div>`;return}
  loadState();renderSort();syncLine();update();renderDocs();
  loadDecisions();
  if(window.claude&&window.claude.use){
    claude.use("downloads").then(d=>{DL=d}).catch(()=>{});
    claude.use("sample").then(s=>{SAMPLE=s}).catch(()=>{});
    claude.use("db").then(async db=>{DB=db;if(!db)return;try{const n=await pullStore();if(n||SYNC){syncLine();update(true);renderDocs()}}catch(e){}}).catch(()=>{});
  }else if(window.CLOUD){
    DL=CLOUD.downloads;
    CLOUD.ready.then(async ok=>{if(!ok)return;DB=CLOUD.db;initAcct();
      tgLoginFromHash();window.addEventListener("hashchange",tgLoginFromHash);
      if(location.hash.startsWith("#j-")&&$("#drawer").classList.contains("open"))openDetail(decodeURIComponent(location.hash.slice(3)));
      try{const n=await pullStore();if(n||SYNC){syncLine();update(true);renderDocs()}}catch(e){}
      try{CLOUD.subscribe(onLive)}catch(e){}});
  }
  if(location.hash.startsWith("#j-"))openDetail(decodeURIComponent(location.hash.slice(3)));
})();
