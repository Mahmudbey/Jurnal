/* ───────── v2: warnings, provenance, time-travel, decisions, checker ───────── */
const WK={
  pred:["OAK “g‘irrom/shubhali” ro‘yxatida shu nom bor (18.05.2021) — soxta yoki o‘g‘irlangan sayt bo‘lishi mumkin; rasmiy sayt va ISSN’ni tekshiring","Название есть в списке «недобросовестных» ВАК (18.05.2021) — возможен клон/угнанный сайт; проверьте официальный сайт и ISSN","Title appears on OAK’s predatory/questionable list (18 May 2021) — may be a cloned or hijacked site; verify the official site and ISSN"],
  agr:["OAK e’lonidagi “eng agressiv yirtqich jurnallar” ro‘yxatida (18.05.2021)","В списке «самых агрессивных хищных журналов» из объявления ВАК (18.05.2021)","On the “most aggressive predatory journals” list in OAK’s notice (18 May 2021)"],
  disc:["Scopus’dan chiqarilganlar ro‘yxatida (OAK, 2026-yil yanvar holati)","В списке исключённых из Scopus (ВАК, январь 2026)","On the Scopus discontinued list published by OAK (January 2026)"],
  oc:["OAK e’lonida ro‘yxatdan chiqarilgan, lekin rasmiy ro‘yxatda hali “Aktiv” — maqola yuborishdan oldin OAK’dan aniqlang","В объявлении ВАК исключён, но в официальном перечне ещё «Актив» — уточните в ВАК до подачи","Removed in an OAK announcement but still “Active” in the official list — confirm with OAK before submitting"]
};
function warnText(w){return (WK[w.k]?WK[w.k][LI()]:w.k)+(w.t&&(w.k==="disc"||w.k==="oc")?" · "+w.t:"")+(w.k==="oc"&&w.c?" · "+w.c+".00.00":"")}
const LV={A:["A — OAK rasmiy ro‘yxati bilan solishtirilgan","A — сверено с официальным перечнем ВАК","A — matched against the official OAK list"],
  B:["B — manba havolalari bor, rasmiy ro‘yxat bilan avtomatik moslanmagan","B — есть ссылки на источники, не сопоставлено автоматически","B — source links present, not auto-matched to the official list"],
  C:["C — tekshirilmagan","C — не проверено","C — not verified"]};
function safeUrl(u){return typeof u==="string"&&/^https:\/\//.test(u)?u:""}

/* ── decisions ── */
let DECS=null,DECMAP={},ANNS=[];const QS={q:"",y:""};
async function loadDecisions(){
  try{const d=await catalogGet("decisions");DECS=d.decisions||[];ANNS=d.announcements||[];
    DECMAP={};for(const x of DECS){DECMAP[x.no]=x}
    if(!$("#tab-q").hidden)renderDecisions();
  }catch(e){DECS=[]}
}
function decKey(s){s=String(s||"");const m=s.match(/(?:^|[^\d.])(\d{3})(?!\d)/);if(m)return m[1];const d=s.match(/(\d{2})\.(\d{2})\.(\d{4})/);return d?"D"+d[3]+"-"+d[2]+"-"+d[1]:""}
function decCell(v){if(!v||v==="—")return "—";const k=decKey(v);if(k&&DECMAP[k])return `<button class="decl" data-dec="${esc(k)}">${esc(v)}</button>`;return esc(v)}
function gotoDecision(k){closeDrawer();QS.q="";QS.y="";setTab("q");setTimeout(()=>{const el=document.getElementById("dec-"+k);if(el){el.open=true;el.scrollIntoView({block:"center"})}},60)}
function renderDecisions(){
  const el=$("#docQ");if(!el)return;
  if(!DECS){el.innerHTML=`<div class="card"><p class="note">…</p></div>`;return}
  const by={};for(const d of DECS){const y=(d.date||"").slice(0,4)||"?";(by[y]=by[y]||{p:0,m:0,n:0});by[y].p+=d.add;by[y].m+=d.rm;by[y].n++}
  const ys=Object.keys(by).filter(y=>y!=="?"&&(by[y].p+by[y].m)>0).sort().reverse();const mx=Math.max(1,...ys.map(y=>by[y].p+by[y].m));
  const tot=DECS.length,ta=DECS.reduce((a,d)=>a+d.add,0),tm=DECS.reduce((a,d)=>a+d.rm,0);
  el.innerHTML=`<div class="card"><h3>${tr(["OAK Rayosati qarorlari reestri","Реестр решений Президиума ВАК","Register of OAK Presidium decisions"])}</h3>
   <p class="note" style="margin:4px 0 8px">${tr(["Har bir qaror: raqami, sanasi, rasmiy e’lon havolasi va unga ko‘ra kiritilgan yoki chiqarilgan jurnallar. Manba: oak.uz e’lonlari va OAK rasmiy ro‘yxati.","Каждое решение: номер, дата, ссылка на объявление и включённые/исключённые журналы. Источник: объявления oak.uz и официальный перечень.","Each decision: number, date, link to the official notice and the journals it added or removed. Source: oak.uz notices and the official OAK list."])}</p>
   <div class="sumrow"><span class="pill"><b>${fmt(tot)}</b> ${tr(["qaror","решений","decisions"])}</span><span class="pill" style="color:var(--ok)"><b>+${fmt(ta)}</b> ${tr(["kiritish","включений","additions"])}</span><span class="pill" style="color:var(--bad)"><b>−${fmt(tm)}</b> ${tr(["chiqarish","исключений","removals"])}</span></div>
   <div class="bars">${ys.slice(0,12).map(y=>`<div class="br"><button class="decl" data-qy="${y}" style="text-align:left;${QS.y===y?"font-weight:700":""}">${y}</button><div class="tr"><span class="p" style="width:${by[y].p/mx*100}%"></span><span class="m" style="width:${by[y].m/mx*100}%"></span></div><span class="note">+${by[y].p} / −${by[y].m}</span></div>`).join("")}</div></div>
   <div class="card"><div class="search" style="margin:12px 0 6px"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="qSearch" type="search" value="${esc(QS.q)}" placeholder="${esc(tr(["Qaror raqami yoki jurnal nomi…","Номер решения или название журнала…","Decision number or journal title…"]))}"></div>
   <p class="note" id="qCount" style="margin:2px 0 4px"></p><div id="qList"></div></div>
   <div class="card"><h3>${tr(["OAK e’lonlari (ilmiy nashrlar)","Объявления ВАК (научные издания)","OAK notices (scientific publications)"])}</h3><div class="timeline">${ANNS.map(a=>`<div class="tl"><time>${esc(a.date)}</time><div><b>${esc(a.title)}</b>${a.summary&&a.summary!==a.title?`<p>${esc(a.summary.slice(0,260))}${a.summary.length>260?"…":""}</p>`:""}${safeUrl(a.url)?`<p><a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.url.replace("https://",""))}</a></p>`:""}</div></div>`).join("")}</div></div>`;
  renderDecisionList();
}
function renderDecisionList(){
  const box=$("#qList");if(!box)return;const q=QS.q.toLowerCase();
  const arr=DECS.filter(d=>(!QS.y||(d.date||"").startsWith(QS.y))&&(!q||d.no.toLowerCase().includes(q)||(d.v||[]).some(v=>v.toLowerCase().includes(q))||d.j.some(x=>x.n.toLowerCase().includes(q))));
  $("#qCount").textContent=`${fmt(arr.length)} / ${fmt(DECS.length)}`+(QS.y?` · ${QS.y}`:"");
  box.innerHTML=arr.slice(0,200).map(d=>{const lbl=d.label||("№ "+((d.v&&d.v[0])||d.no));const u=safeUrl(d.url);
    return `<details class="dec" id="dec-${esc(d.no)}"><summary><span class="no">${esc(lbl)}</span><span class="dt">${esc((d.date||"").split("-").reverse().join("."))}${d.dconf===false?` <span class="tag warn" title="${esc(tr(["Ro‘yxatdagi sanalar bir-biriga mos emas","Даты в перечне расходятся","Dates in the list disagree"]))}">?</span>`:""}</span><span class="ct">${d.add?`<b class="p">+${d.add}</b> `:""}${d.rm?`<b class="m">−${d.rm}</b>`:""}</span>${u?`<a href="${esc(u)}" target="_blank" rel="noopener" class="note">${esc(u.replace("https://",""))}</a>`:`<span class="note">${esc(d.dsrc||"")}</span>`}</summary>
      ${d.ann?`<p class="note" style="margin:6px 0 0">${esc(d.ann)}</p>`:""}
      <ul>${d.j.map(x=>`<li>${x.k==="remove"?"<b style='color:var(--bad)'>−</b>":"<b style='color:var(--ok)'>+</b>"} ${x.id?`<a class="jl" data-jid="${esc(x.id)}">${esc(x.n)}</a>`:esc(x.n)} <span class="note mono">${x.c.map(esc).join(", ")}</span></li>`).join("")||`<li class="note">${tr(["Jurnallar ro‘yxati e’lon matnida","Список журналов в тексте объявления","Journal list is in the notice text"])}</li>`}</ul></details>`}).join("")||`<div class="empty"><b>${t("noRes")}</b></div>`;
}

/* ── status on a date ── */
const APPROX_FROM=/^\d{4}-01-01$/;
function statusAt(j,code,date){
  // returns {v:"ok"|"no"|"mid"|"unk", why}
  if(j.t==="I"){
    const ix=j.ix||[];const A=ix.some(x=>x==="Scopus"||x.startsWith("WoS"));const B=ix.some(x=>["AGRIS","CAS","GeoRef","PubMed","Compendex"].includes(x));
    if(j.disc){const dd=typeof j.disc==="string"?j.disc:"";if(dd&&date>=dd)return {v:"no",why:tr(["Scopus’dan chiqarilgan","Исключён из Scopus","Discontinued in Scopus"])+" ("+dd+")"};if(!dd)return {v:"mid",why:tr(["Scopus’dan chiqarilgan; qamrov davrini tekshiring","Исключён из Scopus; проверьте период охвата","Discontinued in Scopus; check coverage years"])}}
    if(A)return {v:"ok",why:tr(["A toifa baza (Scopus/WoS) — maqola baza qamrovida ekanini tekshiring","База категории A (Scopus/WoS) — проверьте, что статья в охвате базы","Category A database (Scopus/WoS) — confirm the article is covered"])};
    if(B)return {v:"ok",why:tr(["B toifa baza","База категории B","Category B database"])};
    return {v:"no",why:tr(["OAK ro‘yxatida yo‘q va A/B/C bazada tasdiqlanmagan","Нет в перечне ВАК и не подтверждён в базах A/B/C","Not on the OAK list and not confirmed in A/B/C databases"])};
  }
  const es=(j.iv||[]).filter(e=>e[0]===code);
  if(!es.length)return {v:"no",why:tr(["Bu fan tarmog‘i bo‘yicha ro‘yxatda yo‘q","Нет в перечне по этой отрасли","Not listed for this field"])};
  let best=null;
  for(const [c,f,to] of es){
    if(to==="?"){best=best||{v:"unk",why:tr(["Chiqarilgan, sanasi noma’lum","Исключён, дата неизвестна","Removed, date unknown"])};continue}
    if(f&&date<f){if(APPROX_FROM.test(f))best=best&&best.v==="ok"?best:{v:"unk",why:tr(["2019-yilgi ro‘yxatdan oldingi holat aniqlanmagan","Статус до перечня 2019 г. не установлен","Status before the 2019 list not established"])};else if(!best||best.v==="no")best={v:"no",why:tr(["Hali kiritilmagan, kiritilgan sana: ","Ещё не включён, дата включения: ","Not yet listed; listed from "])+f.split("-").reverse().join(".")};continue}
    if(to&&date>=to){if(!best)best={v:"no",why:tr(["Chiqarilgan: ","Исключён: ","Removed: "])+to.split("-").reverse().join(".")};continue}
    const fs=f?(APPROX_FROM.test(f)?f.slice(0,4)+tr([" (yil)"," (год)"," (year)"]):f.split("-").reverse().join(".")):"";
    return {v:"ok",why:(f?tr(["Ro‘yxatda: ","В перечне с ","Listed from "])+fs:tr(["Ro‘yxatda","В перечне","Listed"]))+(to?" — "+to.split("-").reverse().join("."):"")};
  }
  return best||{v:"unk",why:"?"};
}
const VDL={ok:["Hisoblanadi","Засчитывается","Counts"],no:["Hisoblanmaydi","Не засчитывается","Does not count"],mid:["Tekshirish kerak","Требует проверки","Needs checking"],unk:["Aniqlanmagan","Не установлено","Undetermined"]};
function vdHTML(v){return `<span class="vd ${v}"><i></i>${esc(tr(VDL[v]))}</span>`}
const TODAY=new Date().toISOString().slice(0,10);
function provCard(j){
  const li=LI();const pv=j.pv||{};const lvl=pv.lvl||(j.t==="I"?(j.src?"B":"C"):"C");
  const codes=j.t==="I"?[]:[...new Set(j.cd.map(c=>c[0]))];
  const decs=[...new Set(j.cd.map(c=>decKey(c[4])).filter(k=>k&&DECMAP[k]))];
  const cite=`Jurnallar atlasi, ${tr(["versiya","версия","version"])} ${META.version||META.built||""}: «${j.n}»${j.ip||j.ie?" (ISSN "+(j.ip||j.ie)+")":""}. ${tr(["Murojaat","Дата обращения","Accessed"])}: ${TODAY.split("-").reverse().join(".")}.`;
  return `<div class="card"><h3>${tr(["Ishonchlilik va manba","Достоверность и источник","Reliability and provenance"])}</h3>
   ${kv(tr(["Tekshirish darajasi","Уровень проверки","Verification level"]),`<span class="lvl ${lvl}">${lvl}</span> <span class="note">${esc((LV[lvl]||LV.C)[li])}</span>`)}
   ${j.t!=="I"?kv(tr(["OAK ro‘yxati bilan solishtirilgan","Сверено с перечнем ВАК","Checked against OAK list"]),pv.oak?esc(pv.oak.split("-").reverse().join(".")):"—"):""}
   ${decs.length?kv(tr(["Qarorlar","Решения","Decisions"]),decs.map(k=>`<button class="decl" data-dec="${esc(k)}">${esc(DECMAP[k].label||"№ "+(DECMAP[k].v[0]||k))}</button>`).join(" · ")):""}
   ${j.ovr&&j.ovr.filter(o=>o.f!=="vf").length?kv(tr(["Moderator tuzatishlari","Исправления модератора","Moderator corrections"]),j.ovr.filter(o=>o.f!=="vf").map(o=>`<span class="mono">${esc(o.f)}</span> · <a href="${esc(safeUrl(o.src))}" target="_blank" rel="noopener">${tr(["manba","источник","source"])}</a> · ${esc(o.d)}`).join("<br>")):""}
   ${kv(tr(["Ma’lumotlar versiyasi","Версия данных","Data version"]),esc(META.version||META.built||""))}
   ${kv(tr(["Iqtibos","Цитирование","Cite"]),`<span class="note">${esc(cite)}</span> <button class="copy" id="citeBtn" data-cite="${esc(cite)}">${t("copy")}</button>`)}
   ${window.CLOUD&&CLOUD.enabled?`<div class="btnrow"><button class="btn" data-report="${esc(j.id)}">${tr(["Xato haqida xabar berish","Сообщить об ошибке","Report an error"])}</button></div><div id="repBox"></div>`:""}
   <h3>${tr(["Maqola sanasidagi holat","Статус на дату публикации","Status on the publication date"])}</h3>
   <div class="tt-row" data-tj="${esc(j.id)}"><label class="fld">${tr(["Sana","Дата","Date"])}<input type="date" id="ttDate" value="${TODAY}"></label>
   ${codes.length?`<label class="fld">${tr(["Fan tarmog‘i","Отрасль","Field"])}<select id="ttCode">${codes.map(c=>`<option value="${c}" ${S.fields.has(c)?"selected":""}>${c} · ${esc(FIELDS[c]?.[li]||"")}</option>`).join("")}</select></label>`:""}</div>
   <div class="tt-res" id="ttRes"></div></div>`;
}
let TTJ=null;
function renderTT(){const row=document.querySelector("[data-tj]");if(!row)return;const j=DATA.find(x=>x.id===row.dataset.tj);if(!j)return;
  const d=$("#ttDate").value||TODAY;const c=$("#ttCode")?$("#ttCode").value:"";const r=statusAt(j,c,d);$("#ttRes").innerHTML=vdHTML(r.v)+` <span class="note">${esc(r.why)}</span>`;}
const MOJ={"январ":1,"феврал":2,"март":3,"апрел":4,"май":5,"мая":5,"июн":6,"июл":7,"август":8,"сентябр":9,"октябр":10,"ноябр":11,"декабр":12};
function isoD(s){s=String(s||"").trim();let m=s.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);if(m)return `${m[3]}-${m[2].padStart(2,"0")}-${m[1].padStart(2,"0")}`;
  m=s.toLowerCase().match(/(\d{1,2})\s+([а-яўқғҳ]+)\s+(\d{4})/);if(m){for(const k in MOJ)if(m[2].startsWith(k))return `${m[3]}-${String(MOJ[k]).padStart(2,"0")}-${m[1].padStart(2,"0")}`}
  m=s.match(/^(\d{4})/);return m?m[1]+"-01-01":""}
function ivFromCd(j){return j.cd.filter(c=>Array.isArray(c)&&c.length>=4).map(c=>{const rm=/chiqar/i.test(c[1]||"");let f=isoD(c[2]),to=rm?(isoD(c[3])||"?"):"";if(to&&to!=="?"&&f&&to<f)f="";return [c[0],f,to]})}

/* ── checker ── */
const TRL={"а":"a","б":"b","в":"v","г":"g","д":"d","е":"e","ё":"yo","ж":"j","з":"z","и":"i","й":"y","к":"k","л":"l","м":"m","н":"n","о":"o","п":"p","р":"r","с":"s","т":"t","у":"u","ф":"f","х":"x","ц":"ts","ч":"ch","ш":"sh","щ":"sh","ъ":"","ы":"i","ь":"","э":"e","ю":"yu","я":"ya","ў":"o","қ":"q","ғ":"g","ҳ":"h"};
function tkey(s){s=String(s||"").normalize("NFKC").toLowerCase().replace(/\[чиқарилган\]|\(\d{4}\)/g,"").replace(/\(https?:\/\/[^)]*\)/g,"").replace(/[ʻ‘’'`ʼ]/g,"");
  s=[...s].map(c=>TRL[c]??c).join("");s=s.replace(/jurnali|journal|журнали|jurnal|ilmiy|илмий|elektron|электрон/g,"");return s.replace(/[^a-z0-9]+/g,"")}
const STOP=new Set(["of","the","and","for","in","on","va","i","и","journal","jurnali","international","scientific","research"]);
function toks(s){return String(s||"").normalize("NFKC").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w=>w.length>2&&!STOP.has(w))}
let IDX=null;
function buildIdx(){IDX={issn:new Map(),key:new Map()};for(const j of DATA){for(const i of [j.ip,j.ie])if(i){const k=i.toUpperCase();(IDX.issn.get(k)||IDX.issn.set(k,[]).get(k)).push(j)}
  for(const n of [j.n,j.ne,...(j.nv||[])])if(n){const k=tkey(n);if(k.length>2)(IDX.key.get(k)||IDX.key.set(k,[]).get(k)).push(j)}}}
function findJ(q){
  const im=q.match(/\b(\d{4})-?(\d{3}[\dXx])\b/);
  if(im){const k=(im[1]+"-"+im[2]).toUpperCase();const r=IDX.issn.get(k);if(r)return {m:"issn",js:[...new Set(r)]}}
  const name=q.replace(/\b\d{4}-?\d{3}[\dXx]\b/g,"").replace(/\b\d{2}\.\d{2}\.\d{4}\b|\b\d{4}-\d{2}-\d{2}\b/g,"").replace(/[;|\t]+/g," ").trim();
  if(!name)return {m:"none",js:[]};
  const r=IDX.key.get(tkey(name));if(r)return {m:"name",js:[...new Set(r)]};
  const qt=toks(name);if(!qt.length)return {m:"none",js:[]};
  let best=[],bs=0;const qs=new Set(qt);
  for(const j of DATA){const jt=new Set(toks(j.n+" "+(j.ne||"")));let inter=0;for(const w of qs)if(jt.has(w))inter++;if(!inter)continue;const sc=inter/(qs.size+jt.size-inter);if(sc>bs+1e-9){bs=sc;best=[j]}else if(Math.abs(sc-bs)<1e-9)best.push(j)}
  return bs>=0.6?{m:"fuzzy",js:best.slice(0,3),score:bs}:{m:"none",js:[]};
}
let CK=[];
const CK_EXAMPLE=`0003-701X
Mexanika muammolari jurnali
Development of science; 01.05.2026
O‘zbekiston fizika jurnali; 15.03.2018
Journal of Natural Products
Aging`;
function renderChecker(force){
  const el=$("#docK");if(!el||(el.dataset.ready===L&&!force))return;const keep=$("#ckIn")?$("#ckIn").value:"";const hadOut=CK.length;el.dataset.ready=L;const li=LI();
  el.innerHTML=`<div class="card"><h3>${tr(["Maqolalar ro‘yxatini tekshirish","Проверка списка публикаций","Check a list of publications"])}</h3>
   <p class="note" style="margin:4px 0 0">${tr(["Har qatorga bitta jurnal: ISSN yoki nom. Qator oxiriga maqola sanasini qo‘shish mumkin (KK.OO.YYYY). Natija OAK qarorlari sanalari bo‘yicha hisoblanadi.","По одному журналу в строке: ISSN или название. В конце строки можно указать дату статьи (ДД.ММ.ГГГГ). Статус рассчитывается по датам решений ВАК.","One journal per line: ISSN or title. Optionally end a line with the article date (DD.MM.YYYY). Status is computed from OAK decision dates."])}</p>
   <div class="ck-grid"><textarea id="ckIn" spellcheck="false" placeholder="0003-701X\nO‘zbekiston fizika jurnali; 15.03.2024"></textarea>
    <div><label class="fld">${tr(["Fan tarmog‘i (shifr)","Отрасль (шифр)","Field (code)"])}<select id="ckCode"><option value="">${tr(["Barcha tarmoqlar","Все отрасли","Any field"])}</option>${FKEYS.map(c=>`<option value="${c}">${c}.00.00 · ${esc(FIELDS[c][li])}</option>`).join("")}</select></label>
     <label class="fld">${tr(["Maqola sanasi (standart)","Дата статьи (по умолчанию)","Article date (default)"])}<input type="date" id="ckDate" value="${TODAY}"></label>
     <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" id="ckRun">${tr(["Tekshirish","Проверить","Check"])}</button><button class="btn" id="ckEx">${tr(["Namuna","Пример","Example"])}</button></div>
     <label class="fld" style="margin-top:12px">${tr(["Fayldan yuklash (.txt, .csv, .bib, .ris)","Загрузить из файла (.txt, .csv, .bib, .ris)","Load from file (.txt, .csv, .bib, .ris)"])}<input type="file" id="ckFile" accept=".txt,.csv,.bib,.ris,text/plain"></label></div></div></div>
   <div class="card" id="ckOut" hidden></div>
   <div class="card"><h3>${tr(["Qanday hisoblanadi","Как рассчитывается","How it is computed"])}</h3><ul style="font-size:13px;margin:6px 0 14px;padding-left:18px;display:flex;flex-direction:column;gap:4px">
    <li>${tr(["Milliy, MDH va xorijiy (OAK) jurnallar: maqola sanasi jurnal shu shifr bo‘yicha ro‘yxatda bo‘lgan oraliqqa tushsa — hisoblanadi. Chiqarilishidan oldin chop etilgan maqolalar hisobga olinadi (OAK, 13.06.2026 e’loni).","Национальные, СНГ и зарубежные (ВАК): засчитывается, если дата статьи попадает в период нахождения журнала в перечне по шифру. Статьи до исключения учитываются (объявление ВАК 13.06.2026).","National, CIS and foreign OAK-list journals: counts if the article date falls within the period the journal was listed for that field. Articles published before removal still count (OAK notice of 13 Jun 2026)."])}</li>
    <li>${tr(["Xalqaro jurnallar: OAK A/B/C toifali bazalarda (Scopus, WoS, AGRIS, CAS, GeoRef, PubMed, Compendex) indekslanishi. Scopus’dan chiqarilgan bo‘lsa, chiqarilgan sanadan keyingi maqola hisoblanmaydi.","Международные журналы: индексация в базах категорий A/B/C (Scopus, WoS, AGRIS, CAS, GeoRef, PubMed, Compendex). После исключения из Scopus статьи не засчитываются.","International journals: indexing in OAK category A/B/C databases (Scopus, WoS, AGRIS, CAS, GeoRef, PubMed, Compendex). After Scopus discontinuation, later articles do not count."])}</li>
    <li>${tr(["“2019 йил” kabi aniq bo‘lmagan sanalar oldidagi holat “aniqlanmagan” deb ko‘rsatiladi. Yakuniy qaror ilmiy kengash va OAK tomonidan qabul qilinadi.","Статус до неточных дат вида «2019 йил» показывается как «не установлено». Окончательное решение принимают учёный совет и ВАК.","Status before imprecise dates such as “2019 йил” is shown as undetermined. The final decision rests with the scientific council and OAK."])}</li></ul></div>`;
  if(keep){$("#ckIn").value=keep;if(hadOut)runChecker()}
}
function runChecker(){
  if(!IDX)buildIdx();const code=$("#ckCode").value;const dd=$("#ckDate").value||TODAY;
  const lines=$("#ckIn").value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean).slice(0,500);
  CK=lines.map(line=>{
    let date=dd;const m1=line.match(/\b(\d{2})\.(\d{2})\.(\d{4})\b/),m2=line.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
    if(m1)date=`${m1[3]}-${m1[2]}-${m1[1]}`;else if(m2)date=m2[0];
    const f=findJ(line);
    if(!f.js.length)return {line,date,v:"unk",why:tr(["Bazada topilmadi — ISSN bilan qayta urinib ko‘ring","Не найдено в базе — попробуйте ISSN","Not found — try the ISSN"]),m:"none"};
    const res=f.js.map(j=>{const cs=j.t==="I"?[""]:(code?[code]:[...new Set(j.cd.map(c=>c[0]))]);let best=null;
      for(const c of cs){const r=statusAt(j,c,date);r.c=c;const rank={ok:3,mid:2,unk:1,no:0}[r.v];if(!best||rank>{ok:3,mid:2,unk:1,no:0}[best.v])best=r}
      if(j.ow&&j.ow.length&&best.v==="ok")best={...best,v:"mid",why:best.why+" · ⚠ "+j.ow.map(w=>warnText(w)).join("; ")};
      return {j,...best}});
    res.sort((a,b)=>({ok:3,mid:2,unk:1,no:0}[b.v])-({ok:3,mid:2,unk:1,no:0}[a.v]));
    const r=res[0];if(f.m==="fuzzy"&&r.v==="ok")r.v="mid";
    if(r.v==="ok"&&res.slice(1).some(x=>x.j.ow&&x.j.ow.length)){r.v="mid";r.why+=" · "+tr(["Shu nomli boshqa jurnal OAK ogohlantirishiga ega — ISSN bilan aniqlang","Одноимённый журнал имеет предупреждение ВАК — уточните по ISSN","A same-name title carries an OAK warning — disambiguate by ISSN"])}
    return {line,date,v:r.v,why:r.why+(f.m==="fuzzy"?" · "+tr(["taxminiy moslik","приблизительное совпадение","approximate match"]):""),m:f.m,j:r.j,c:r.c,alt:res.slice(1).map(x=>x.j)};
  });
  const cnt={ok:0,no:0,mid:0,unk:0};CK.forEach(r=>cnt[r.v]++);
  const out=$("#ckOut");out.hidden=false;
  out.innerHTML=`<h3>${tr(["Natija","Результат","Result"])}</h3><div class="sumrow">${["ok","mid","unk","no"].map(v=>`<span class="pill">${vdHTML(v)} <b>${cnt[v]}</b></span>`).join("")}
   <span class="grow"></span><button class="btn" data-ckx="html">${tr(["Hisobot (HTML)","Отчёт (HTML)","Report (HTML)"])}</button><button class="btn" data-ckx="csv">CSV</button>${window.CLOUD&&CLOUD.user?`<button class="btn" id="ckSave">${tr(["Saqlash","Сохранить","Save"])}</button>`:""}</div>
   <div class="tbl ck-tbl"><table><thead><tr><th>#</th><th>${tr(["Kiritilgan","Ввод","Input"])}</th><th>${tr(["Jurnal","Журнал","Journal"])}</th><th>${tr(["Sana","Дата","Date"])}</th><th>${tr(["Xulosa","Вывод","Verdict"])}</th></tr></thead><tbody>
   ${CK.map((r,i)=>`<tr><td>${i+1}</td><td class="mono">${esc(r.line)}</td><td>${r.j?`<a class="jl" data-jid="${esc(r.j.id)}">${esc(r.j.n)}</a><small>${esc(TYPES[r.j.t][LI()])}${r.j.ip||r.j.ie?" · "+esc(r.j.ip||r.j.ie):""}${r.c?" · "+r.c+".00.00":""}${r.m==="issn"?" · ISSN":""}</small>${r.alt&&r.alt.length?`<small>${tr(["Boshqa mosliklar","Другие совпадения","Other matches"])}: ${r.alt.map(a=>`<a class="jl" data-jid="${esc(a.id)}">${esc(a.n)}</a>`).join(", ")}</small>`:""}`:"—"}</td><td class="mono">${esc(r.date.split("-").reverse().join("."))}</td><td>${vdHTML(r.v)}<small>${esc(r.why)}</small></td></tr>`).join("")}</tbody></table></div>
   <p class="note" style="margin:8px 0 12px">${t("ver")} ${esc(META.version||"")} · OAK ${esc((META.oak_date||"").split("-").reverse().join("."))}</p>`;
}
async function exportChecker(kind){
  if(!CK.length)return;const stamp=new Date().toISOString().slice(0,16).replace("T"," ");const code=$("#ckCode").value;
  const rows=CK.map((r,i)=>({"#":i+1,"Input":r.line,"Journal":r.j?r.j.n:"","ISSN":r.j?(r.j.ip||r.j.ie||""):"","Type":r.j?TYPES[r.j.t][LI()]:"","Field":r.c?r.c+".00.00":"","Date":r.date,"Verdict":tr(VDL[r.v]),"Reason":r.why,"Match":r.m}));
  let data,name;
  if(kind==="csv"){data=toCSV(rows);name=`jurnal_tekshiruv_${stamp.slice(0,10)}.csv`}
  else{const h=Object.keys(rows[0]);
    data=`<!DOCTYPE html><html lang="${L}"><head><meta charset="utf-8"><title>Jurnallar atlasi — ${esc(tr(["tekshiruv hisoboti","отчёт проверки","check report"]))}</title><style>body{font:13px/1.5 -apple-system,Segoe UI,Arial,sans-serif;margin:32px;color:#111}h1{font-size:20px;margin:0 0 4px}table{border-collapse:collapse;width:100%;margin-top:14px}th,td{border:1px solid #ccc;padding:6px 8px;text-align:left;vertical-align:top}th{background:#f2f2f2}.m{color:#555;font-size:12px}</style></head><body>
<h1>Jurnallar atlasi — ${esc(tr(["nashrlarni tekshirish hisoboti","отчёт проверки публикаций","publication check report"]))}</h1>
<div class="m">${esc(tr(["Yaratilgan","Сформирован","Generated"]))}: ${esc(stamp)} · ${esc(t("ver"))} ${esc(META.version||"")} · OAK ${esc(META.oak_date||"")} · ${esc(tr(["Shifr","Шифр","Field"]))}: ${esc(code?code+".00.00":tr(["barchasi","все","any"]))}</div>
<div class="m">${esc(tr(["Manbalar","Источники","Sources"]))}: ${(META.sources||[]).map(s=>esc(s.n)+" ("+esc(s.u)+")").join("; ")}</div>
<table><thead><tr>${h.map(k=>`<th>${esc(k)}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${h.map(k=>`<td>${esc(r[k])}</td>`).join("")}</tr>`).join("")}</tbody></table>
<p class="m">${esc(tr(["Hisobot ma’lumot uchun. Yakuniy qaror ilmiy kengash va OAK tomonidan qabul qilinadi.","Отчёт носит справочный характер. Окончательное решение принимают учёный совет и ВАК.","For reference only. The final decision rests with the scientific council and OAK."]))}</p></body></html>`;
    name=`jurnal_tekshiruv_${stamp.slice(0,10)}.html`}
  if(DL){try{await DL.save({filename:name,data});toast(t("expDone",{n:fmt(rows.length)}));return}catch(e){if(e&&e.code==="declined"){toast(t("expDecl"));return}}}
  const ok=await copyText(kind==="csv"?data:toCSV(rows));toast(ok?t("expNo"):t("expNo").split(".")[0]);
}


document.addEventListener("click",e=>{
  const d=e.target.closest("[data-dec]");if(d){e.preventDefault();e.stopPropagation();gotoDecision(d.dataset.dec);return}
  const jl=e.target.closest("[data-jid]");if(jl){e.preventDefault();openDetail(jl.dataset.jid);return}
  if(e.target.closest("#ckRun")){runChecker();return}
  if(e.target.closest("#ckEx")){$("#ckIn").value=CK_EXAMPLE;runChecker();return}
  const ex=e.target.closest("[data-ckx]");if(ex){exportChecker(ex.dataset.ckx);return}
  const qy=e.target.closest("[data-qy]");if(qy){QS.y=QS.y===qy.dataset.qy?"":qy.dataset.qy;renderDecisions();return}
  const cite=e.target.closest("#citeBtn");if(cite){copyText(cite.dataset.cite);return}
},true);
document.addEventListener("input",e=>{
  if(e.target.id==="qSearch"){clearTimeout(e.target._t);e.target._t=setTimeout(()=>{QS.q=e.target.value.trim();renderDecisionList()},150)}
});
document.addEventListener("change",e=>{
  if(e.target.id==="ttDate"||e.target.id==="ttCode")renderTT();
});

