/* ───────── v10: keep an open tab fresh — re-check the catalog version on focus and every 20 minutes ───────── */
let CAT_SHA="";
const _catalogGet10=catalogGet;
catalogGet=async function(name){const body=await _catalogGet10(name);if(name==="data"&&CAT_URL){try{const m=await catFetch("meta");CAT_SHA=(m&&m.sha)||CAT_SHA}catch(e){}}return body};
async function checkFresh(){
  if(!CAT_URL||document.hidden)return;
  let m=null;try{m=await catFetch("meta")}catch(e){return}
  if(!m||!m.sha||!CAT_SHA||m.sha===CAT_SHA)return;
  await refresh(false);CAT_SHA=m.sha;
  const sc=$("#tab-sc");if(sc&&!sc.hidden)renderCapacity();
  toast(tr(["Ma’lumot yangilandi","Данные обновлены","Data updated"])+": "+(META.version||""));
}
document.addEventListener("visibilitychange",()=>{if(!document.hidden)checkFresh()});
setInterval(checkFresh,20*60*1000);
/* capacity tab: if this tab still holds an older catalog, offer a one-click reload instead of a dead end */
const _renderCapacity10=renderCapacity;
renderCapacity=function(){
  _renderCapacity10();const C=(META.side||{}).capacity,el=$("#docSC");if(C||!el)return;
  el.insertAdjacentHTML("beforeend",`<p><button class="btn pri" id="capReload">${esc(tr(["Ma’lumotni yangilash","Обновить данные","Reload data"]))}</button></p>`);
  $("#capReload").onclick=async()=>{await refresh(true);renderCapacity()};
  checkFresh();
};
