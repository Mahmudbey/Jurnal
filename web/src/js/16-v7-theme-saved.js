/* ───────── v7: theme toggle, saved searches ───────── */
(function(){let th="";try{th=localStorage.getItem("oakTheme")||""}catch(e){}if(th)document.documentElement.dataset.theme=th})();
function cycleTheme(){const cur=document.documentElement.dataset.theme||"";const nx=cur===""?"dark":cur==="dark"?"light":"";if(nx)document.documentElement.dataset.theme=nx;else delete document.documentElement.dataset.theme;try{nx?localStorage.setItem("oakTheme",nx):localStorage.removeItem("oakTheme")}catch(e){}themeBtn()}
function themeBtn(){const b=$("#btnTheme");if(!b)return;const t=document.documentElement.dataset.theme||"";b.textContent=t==="dark"?"☾":t==="light"?"☀":"◐";b.title=tr(["Mavzu: ","Тема: ","Theme: "])+(t||tr(["avtomatik","авто","auto"]))}
let SAVED=[];try{SAVED=JSON.parse(localStorage.getItem("oakSaved")||"[]")}catch(e){}
function saveSaved(){try{localStorage.setItem("oakSaved",JSON.stringify(SAVED.slice(0,30)))}catch(e){}}
function savedHTML(){return `<div class="saved"><button class="btn" data-savenow>☆ ${tr(["Qidiruvni saqlash","Сохранить поиск","Save search"])}</button>${SAVED.map((s,i)=>`<span class="chip"><a href="?${esc(s.qs)}" data-saveload="${i}">${esc(s.name)}</a> <span class="note">${s.n!=null?fmt(s.n):""}</span><button data-savedel="${i}" aria-label="remove">✕</button></span>`).join("")}</div>`}
function renderSaved(){const host=$("#activeChips");if(!host)return;let el=$("#savedBar");if(!el){el=document.createElement("div");el.id="savedBar";host.before(el)}el.innerHTML=savedHTML()}
const _rl7=renderList;renderList=function(){_rl7();renderSaved()};
document.addEventListener("click",e=>{
  if(e.target.closest("#btnTheme")){cycleTheme();return}
  if(e.target.closest("[data-savenow]")){const qs=stateQS();if(!qs){toast(tr(["Avval filtr yoki qidiruv tanlang","Сначала задайте фильтры или поиск","Set filters or a query first"]));return}const name=prompt(tr(["Qidiruv nomi:","Название поиска:","Search name:"]),S.q||tr(["Mening filtrim","Мой фильтр","My filter"])+" "+(SAVED.length+1));if(!name)return;SAVED.unshift({name:name.slice(0,60),qs,n:VIEW.length,d:new Date().toISOString().slice(0,10)});saveSaved();renderSaved();toast(tr(["Saqlandi","Сохранено","Saved"]));return}
  const l=e.target.closest("[data-saveload]");if(l){e.preventDefault();const s=SAVED[+l.dataset.saveload];if(!s)return;history.replaceState(null,"","?"+s.qs);const r=$("#resetAll");if(r)r.click();history.replaceState(null,"","?"+s.qs);loadState();update();const nv=VIEW.length;if(s.n!=null&&nv!==s.n)toast(tr(["O‘zgarish: ","Изменение: ","Change: "])+(nv-s.n>0?"+":"")+(nv-s.n));s.n=nv;saveSaved();return}
  const d=e.target.closest("[data-savedel]");if(d){SAVED.splice(+d.dataset.savedel,1);saveSaved();renderSaved();return}
});
setTimeout(themeBtn,0);
