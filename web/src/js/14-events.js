/* ───────── events ───────── */
function setTab(k){document.querySelectorAll("#tabSeg button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.tab===k));["j","k","q","a","l","b","n"].forEach(x=>$("#tab-"+x).hidden=x!==k);if(k==="k")renderChecker();if(k==="l")renderLaw();if(k==="q")renderDecisions();try{localStorage.setItem("oakTab",k)}catch(e){}}
document.addEventListener("click",async e=>{
  const c=e.target.closest("[data-copy]");if(c){e.stopPropagation();if(!await copyText(c.dataset.copy)){const r=document.createRange();r.selectNodeContents(c.previousElementSibling||c);getSelection().removeAllRanges();getSelection().addRange(r)}return}
  const tab=e.target.closest("#tabSeg button");if(tab){setTab(tab.dataset.tab);return}
  const lb=e.target.closest("#langSeg button");if(lb){L=lb.dataset.l;try{localStorage.setItem("oakL",L)}catch(x){}applyLang();update(true);return}
  const chip=e.target.closest("#fsets [data-k]");
  if(chip&&chip.tagName==="BUTTON"){const k=chip.dataset.k,v=chip.dataset.v;if(k==="status"||k==="ixMode")S[k]=v;else{S[k].has(v)?S[k].delete(v):S[k].add(v)}update();return}
  const ac=e.target.closest(".achip");if(ac){const k=ac.dataset.k,v=ac.dataset.v;if(S[k] instanceof Set)S[k].delete(v);else if(k==="country")S.country="";else if(k==="maxUsd")S.maxUsd=5000;else if(k==="minFreq")S.minFreq=0;else if(k==="minWy")S.minWy=0;else if(k==="maxPt")S.maxPt=25;else S[k]=false;update();return}
  const row=e.target.closest(".row,.pick");if(row){openDetail(row.dataset.id);return}
  if(e.target.closest("#expMenu .pop button")){doExport(e.target.closest("button").dataset.x);return}
  if(e.target.closest("#btnExport")){$("#expPop").hidden=!$("#expPop").hidden;return}
  if(!e.target.closest("#expMenu"))$("#expPop").hidden=true;
});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeDrawer();if((e.key==="Enter"||e.key===" ")&&e.target.matches(".row,.pick")){e.preventDefault();openDetail(e.target.dataset.id)}});
$("#fsets").addEventListener("change",e=>{
  const x=e.target;
  if(x.dataset.k==="fields"){x.checked?S.fields.add(x.value):S.fields.delete(x.value);update()}
  else if(x.id==="countrySel"){S.country=x.value;update()}
  else if(x.id==="incUnk"){S.incUnk=x.checked;update()}
  else if(x.id==="freqUnk"){S.freqUnk=x.checked;update()}
  else if(x.id==="freqCont"){S.freqCont=x.checked;update()}
  else if(x.id==="wyUnk"){S.wyUnk=x.checked;update()}
  else if(x.id==="fmtJ"){S.fmtJ=x.checked;update()}
  else if(x.id==="fmtUnk"){S.fmtUnk=x.checked;update()}
  else if(x.id==="ptUnk"){S.ptUnk=x.checked;update()}
  else if(x.id==="minWy"){S.minWy=+x.value;update()}
  else if(x.dataset.b){S[x.dataset.b]=x.checked;update()}
});
$("#fsets").addEventListener("input",e=>{const x=e.target;
  if(x.id==="usd"){S.maxUsd=+x.value;$("#usdV").textContent=S.maxUsd>=5000?"∞":"$"+fmt(S.maxUsd);clearTimeout(x._t);x._t=setTimeout(()=>{compute();activeChips();renderStats();renderList()},120)}
  if(x.id==="ptR"){S.maxPt=+x.value;$("#ptV").textContent=S.maxPt>=25?"∞":S.maxPt+" "+tr(["oy","мес","mo"]);clearTimeout(x._t);x._t=setTimeout(()=>{compute();activeChips();renderStats();renderList();saveHash()},120)}
  if(x.id==="freq"){S.minFreq=+x.value;$("#frV").textContent=S.minFreq||"—";clearTimeout(x._t);x._t=setTimeout(()=>{compute();activeChips();renderStats();renderList()},120)}});
$("#fsets").addEventListener("toggle",e=>{const d=e.target;if(d.dataset&&d.dataset.id){openSets[d.dataset.id]=d.open?1:0;try{localStorage.setItem("oakOpen",JSON.stringify(openSets))}catch(x){}}},true);
let qt,qlog;$("#q").addEventListener("input",e=>{clearTimeout(qt);qt=setTimeout(()=>{S.q=e.target.value.trim();update()},160);clearTimeout(qlog);qlog=setTimeout(()=>{const v=e.target.value.trim().toLowerCase();if(v.length>=3&&window.CLOUD)CLOUD.log("search",v.slice(0,60))},1800)});
$("#sort").addEventListener("change",e=>{S.sort=e.target.value;S.dir=e.target.value==="name"||e.target.value==="apc"||e.target.value==="pt"?1:-1;renderSort();update(true)});
$("#sortDir").addEventListener("click",()=>{S.dir*=-1;renderSort();update(true)});
$("#moreBtn").addEventListener("click",()=>{S.shown+=60;renderList()});
$("#resetAll").addEventListener("click",()=>{Object.assign(S,{hideRisk:false,onlyVf:false,q:"",fields:new Set(),types:new Set(),status:"a",regions:new Set(),country:"",ix:new Set(),qs:new Set(),apc:new Set(),maxUsd:5000,incUnk:true,minFreq:0,rv:new Set(),oa:false,site:false,mail:false,hideDisc:true,onlyEn:false,onlyNew:false,hideWarn:false,onlyFav:false,freqUnk:true,freqCont:true,minWy:0,wyUnk:true});$("#q").value="";update()});
$("#btnNew").addEventListener("click",()=>{S.onlyNew=!S.onlyNew;if(S.onlyNew){S.status="all";setTab("j")}update()});
$("#btnRefresh").addEventListener("click",()=>refresh(true));
$("#openFilters").addEventListener("click",()=>{$("#filters").classList.add("open");$("#scrim").hidden=false});
$("#scrim").addEventListener("click",closeDrawer);$("#dClose").addEventListener("click",closeDrawer);
document.addEventListener("click",e=>{if(e.target.id==="aiBtn")aiMatch()});

