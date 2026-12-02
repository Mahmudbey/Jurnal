/* ───────── list & stats ───────── */
let PUBM=null,PUBMeta=null;
function P(j){if(PUBMeta!==META){PUBMeta=META;PUBM={};for(const p of ((META.pubs||{}).p||[]))PUBM[p.k]=p}return j&&j.pk?PUBM[j.pk]:null}
const FMTL={word:["MS Word (.docx/.doc)","MS Word (.docx/.doc)","MS Word (.docx/.doc)"],tex:["LaTeX (.tex + .cls/.sty/.bib)","LaTeX (.tex + .cls/.sty/.bib)","LaTeX (.tex + .cls/.sty/.bib)"],pdf:["PDF (dastlabki topshiriq)","PDF (первичная подача)","PDF (first submission)"],rtf:["RTF","RTF","RTF"]};
const PSL={f:["Tez · ≤ 3 oy","Быстро · ≤ 3 мес","Fast · ≤ 3 mo"],a:["O‘rtacha · 3–6 oy","Средне · 3–6 мес","Average · 3–6 mo"],s:["Sekin · 6–12 oy","Медленно · 6–12 мес","Slower · 6–12 mo"],v:["Juda sekin · > 12 oy","Очень медленно · > 12 мес","Very slow · > 12 mo"],"?":["Ma’lumot yo‘q","Нет данных","No data"]};
const PTSRC={cr:["Crossref: qabul qilindi → onlayn (maqolalar sanasi)","Crossref: получено → онлайн (даты статей)","Crossref: received → online (article dates)"],cr2:["Crossref: ko‘rib chiqish + ishlab chiqarish yig‘indisi","Crossref: рецензирование + производство","Crossref: review + production sum"],doaj:["DOAJ: jurnal e’lon qilgan o‘rtacha hafta","DOAJ: средние недели, заявленные журналом","DOAJ: average weeks stated by the journal"]};
function dur(d){if(d==null)return "";if(d<45)return d+" "+tr(["kun","дн.","d"]);const m=d/30.4;return (m<10?m.toFixed(1).replace(/\.0$/,""):Math.round(m))+" "+tr(["oy","мес","mo"])}
function rng(a){return a?(a[0]===a[2]?dur(a[1]):dur(a[0])+" – "+dur(a[2])):""}
function fval(j){return j.f??j.fe??null}
function freqText(j){return j.f!=null?j.f+" "+t("perYear"):j.fe!=null?"≈ "+j.fe+" "+t("perYear")+(j.fvol>1?" ("+j.fvol+" "+tr(["jild","томов","vols"])+")":""):j.fc?tr(["uzluksiz","непрерывно","continuous"]):""}
function apcCat(j){return j.apk==="hybrid"?"hyb":j.apk==="diamond"?"dia":j.apk==="unk"?"unk":j.apc==="paid"?"paid":j.apc==="free"?"dia":"unk"}
function apcHTML(j){
  if(j.apk==="hybrid")return `<span class="apc free" title="${esc(tr(["Obuna jurnali: chop etish bepul, ochiq kirish ixtiyoriy va pullik","Подписной журнал: публикация бесплатна, открытый доступ — платно по желанию","Subscription journal: free to publish; open access optional and paid"]))}">${tr(["Bepul·gibrid","Беспл.·гибрид","Free·hybrid"])}</span>`;
  if(j.apc==="free")return `<span class="apc free">${t("free")}</span>`;
  if(j.apc==="paid")return `<span class="apc paid">${j.apa!=null?esc(fmtMoney(j)):t("paid")}</span>`;
  return `<span class="apc unk">APC ?</span>`;
}
function fmtMoney(j){if(j.apa==null)return "";const cur=j.apcur||"USD";const sym={USD:"$",EUR:"€",GBP:"£"}[cur];return sym?sym+fmt(j.apa):fmt(j.apa)+" "+cur}
function rowHTML(j){
  const li=LI();
  const codes=(j.st==="r"?j._codes:j._activeCodes.length?j._activeCodes:j._codes).slice(0,6);
  const ix=(j.ix||[]).filter(x=>x!=="Crossref"&&x!=="Google Scholar").slice(0,4);
  return `<div class="row" data-id="${esc(j.id)}" tabindex="0" role="button">
   <div style="min-width:0"><div class="t">${esc(j.n)}</div>
    <div class="s">${esc(TYPES[j.t][li])} · ${esc(j.co)}${j.city?" · "+esc(j.city):""}${j.pub?" · "+esc(j.pub):""}</div>
    <div class="tags">${vfTag(j)}${j.st==="r"?`<span class="tag rm">OAK</span>`:""}${j.ow?`<span class="tag bad" title="${esc(j.ow.map(w=>WK[w.k]?WK[w.k][LI()]:w.k).join("; "))}">⚠ OAK</span>`:""}${isNew(j)?`<span class="tag new">${t("new")}</span>`:""}${j.disc?`<span class="tag warn">Scopus ✕${typeof j.disc==="string"?" "+j.disc:""}</span>`:""}${j.chg?`<span class="tag warn" title="Scopus: journal change policy">⚠ ${j.chg}</span>`:""}${codes.map(c=>`<span class="tag code" title="${esc(FIELDS[c]?.[li]||"")}">${c}</span>`).join("")}${ix.map(x=>`<span class="tag ix">${esc(x)}</span>`).join("")}</div></div>
   <div class="side"><button class="cmpb" data-cmp="${esc(j.id)}" aria-pressed="${CMP.has(j.id)}" title="${esc(tr(["Solishtirishga qo‘shish","Добавить к сравнению","Add to compare"]))}">⇄</button><span class="q ${j.q||"none"}">${j.q||"—"}</span>${apcHTML(j)}${j.pt?`<span class="spd ${j.ps}" title="${esc(tr(["Topshirishdan nashrgacha (median)","От подачи до публикации (медиана)","Submission → publication (median)"]))}">⏱ ${esc(dur(j.pt[1]))}</span>`:""}${freqText(j)?`<span class="meta-s">${esc(freqText(j))}</span>`:j.wy!=null?`<span class="meta-s">${fmt(j.wy)} ${tr(["maq./yil","ст./год","art./yr"])}</span>`:""}</div></div>`;
}
function renderList(){
  const n=VIEW.length;
  $("#countLine").innerHTML=`<b>${fmt(n)}</b> ${t("res")} ${t("of")} ${fmt(DATA.length)}`;
  if(!n){$("#list").innerHTML=`<div class="empty"><b>${t("noRes")}</b>${t("noResHint")}</div>`;$("#moreWrap").hidden=true;return}
  $("#list").innerHTML=VIEW.slice(0,S.shown).map(rowHTML).join("");
  const rest=n-S.shown;$("#moreWrap").hidden=rest<=0;$("#moreBtn").textContent=t("showMore",{n:fmt(Math.min(rest,60))});
}
function renderStats(){
  const v=VIEW,n=v.length||1;
  const k=[["k_total",v.length,null],["k_active",v.filter(j=>j.st==="a").length,()=>{S.status="a"}],["k_scopus",v.filter(j=>(j.ix||[]).includes("Scopus")).length,()=>{S.ix=new Set(["Scopus"]);S.ixMode="any"}],
    ["k_q1",v.filter(j=>j.q==="Q1"||j.q==="Q2").length,()=>{S.qs=new Set(["Q1","Q2"])}],["k_free",v.filter(j=>j.apc==="free").length,()=>{S.apc=new Set(["free"])}],["k_new",v.filter(isNew).length,()=>{S.onlyNew=true}]];
  $("#stats").innerHTML=k.map(([l,c],i)=>`<button class="stat" data-i="${i}"><div class="v">${fmt(c)}</div><div class="l">${t(l)}</div><div class="bar2"><i style="width:${Math.round(c/n*100)}%"></i></div></button>`).join("");
  $("#stats").onclick=e=>{const b=e.target.closest(".stat");if(!b)return;const f=k[+b.dataset.i][2];if(f){f();update()}};
}
function renderSort(){
  $("#sort").innerHTML=["rel","name","q","sjr","cs","h","apc","freq","wy","pt","date"].map(k=>`<option value="${k}" ${S.sort===k?"selected":""}>${t("s_"+k)}</option>`).join("");
  $("#sortDir").textContent=S.dir<0?"↓":"↑";
}
function update(keepShown){if(!keepShown)S.shown=60;saveHash();compute();renderFilters();activeChips();renderStats();renderList();$("#btnNew").setAttribute("aria-pressed",S.onlyNew);$("#btnNew").classList.toggle("on",S.onlyNew)}

