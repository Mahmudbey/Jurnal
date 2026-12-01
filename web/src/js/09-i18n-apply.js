/* ───────── i18n apply ───────── */
function applyLang(){
  document.documentElement.lang=L;
  document.querySelectorAll("[data-t]").forEach(e=>e.textContent=t(e.dataset.t));
  $("#appSub").textContent=t("sub");$("#q").placeholder=t("search");
  document.querySelectorAll("#langSeg button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.l===L));
  syncLine();renderSort();renderDocs();
  if(!$("#tab-k").hidden)renderChecker();if(!$("#tab-q").hidden&&DECS)renderDecisions();
}
function syncLine(){
  const d=(META.oak_date||"").split("-").reverse().join(".");
  $("#syncLine").textContent=SYNC&&SYNC.lastChecked?t("synced",{d:SYNC.oakDate?SYNC.oakDate.split("-").reverse().join("."):d,s:new Date(SYNC.lastChecked).toLocaleDateString(L==="en"?"en-GB":L==="ru"?"ru-RU":"uz-UZ")}):t("syncNever",{d});
  if(META.version)$("#syncLine").textContent+=" · "+t("ver")+" "+META.version;
  $("#newBadge").textContent=fmt(DATA.filter(isNew).length);
}

