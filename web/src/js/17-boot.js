/* ───────── boot ───────── */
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
      try{const n=await pullStore();if(n||SYNC){syncLine();update(true);renderDocs()}}catch(e){}
      try{CLOUD.subscribe(onLive)}catch(e){}});
  }
  if(location.hash.startsWith("#j-"))openDetail(decodeURIComponent(location.hash.slice(3)));
})();
