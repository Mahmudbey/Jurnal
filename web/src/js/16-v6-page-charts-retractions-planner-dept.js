/* ───────── v6: journal page, yearly charts, retractions, publication planner, department panel ───────── */
const OA_MAIL=(window.ATLAS_CONFIG||{}).openalexMail||"";
function oaURL(path,params){const u=new URL("https://api.openalex.org/"+path);for(const[k,v]of Object.entries(params||{}))u.searchParams.set(k,v);if(OA_MAIL)u.searchParams.set("mailto",OA_MAIL);return u.toString()}
async function oaGet(path,params){const r=await fetch(oaURL(path,params));if(!r.ok)throw new Error("OpenAlex HTTP "+r.status);return r.json()}

/* ── tiny SVG charts ── */
function barChart(pairs,{h=120,color="var(--accent)",fmtv=v=>v,label=""}={}){
  if(!pairs.length)return "";const W=Math.max(260,pairs.length*34),max=Math.max(...pairs.map(p=>p[1]||0),1),bw=W/pairs.length;
  return `<svg class="chart" viewBox="0 0 ${W} ${h+30}" role="img" aria-label="${esc(label)}">${pairs.map((p,i)=>{const v=p[1]||0,bh=Math.round((h-14)*v/max),x=i*bw+4,y=h-bh;return `<g><rect x="${x}" y="${y}" width="${bw-8}" height="${bh}" rx="3" fill="${color}"><title>${esc(p[0]+": "+fmtv(v))}</title></rect>${bh>14||pairs.length<=12?`<text x="${x+(bw-8)/2}" y="${y-3}" text-anchor="middle" class="cv">${esc(String(fmtv(v)))}</text>`:""}<text x="${x+(bw-8)/2}" y="${h+14}" text-anchor="middle" class="cx">${esc(String(p[0]).slice(-2))}</text></g>`}).join("")}</svg>`;
}
function lineChart(pairs,{h=120,color="var(--accent)",label=""}={}){
  if(pairs.length<2)return "";const W=Math.max(260,pairs.length*34),vals=pairs.map(p=>p[1]),max=Math.max(...vals),min=Math.min(...vals,0),sx=i=>16+i*(W-32)/(pairs.length-1),sy=v=>h-8-(h-24)*(v-min)/((max-min)||1);
  return `<svg class="chart" viewBox="0 0 ${W} ${h+22}" role="img" aria-label="${esc(label)}"><polyline fill="none" stroke="${color}" stroke-width="2.2" points="${pairs.map((p,i)=>sx(i)+","+sy(p[1])).join(" ")}"/>${pairs.map((p,i)=>`<circle cx="${sx(i)}" cy="${sy(p[1])}" r="3.2" fill="${color}"><title>${esc(p[0]+": "+p[1])}</title></circle><text x="${sx(i)}" y="${sy(p[1])-7}" text-anchor="middle" class="cv">${esc(String(p[1]))}</text><text x="${sx(i)}" y="${h+14}" text-anchor="middle" class="cx">${esc(String(p[0]).slice(-2))}</text>`).join("")}</svg>`;
}

/* ── metrics by year (OpenAlex counts_by_year live; exaly series from the catalogue) ── */
function chartsCard(j){
  if(!j.oax&&!(j.ex&&j.ex.hist))return "";
  return `<div class="card charts" id="ch-${esc(j.id)}"><h3>${tr(["Ko‘rsatkichlar yillar bo‘yicha","Показатели по годам","Metrics by year"])}</h3><div class="chbody"><p class="note">${j.oax?tr(["Yuklanmoqda…","Загрузка…","Loading…"]):""}</p></div>
  ${j.ex&&j.ex.hist?`<h4>${tr(["exaly 2-yillik impakt (JIF emas)","exaly 2-летний импакт (не JIF)","exaly 2-year impact (not JIF)"])}</h4>${lineChart(j.ex.hist.filter(x=>x[1]!=null).map(x=>[x[0],x[1]]),{color:"#af52de",label:"exaly"})}`:""}
  <p class="note">OpenAlex (CC0) · exaly (CC BY-SA 4.0)</p></div>`;
}
const OA_CACHE=new Map();
async function loadCharts(j){
  if(!j.oax)return;const el=document.querySelector(`#ch-${CSS.escape(j.id)} .chbody`);if(!el)return;
  try{let s=OA_CACHE.get(j.oax);if(!s){s=await oaGet("sources/"+j.oax,{select:"counts_by_year,summary_stats,works_count,cited_by_count"});OA_CACHE.set(j.oax,s)}
    const cy=(s.counts_by_year||[]).slice().sort((a,b)=>a.year-b.year).slice(-10);
    const el2=document.querySelector(`#ch-${CSS.escape(j.id)} .chbody`);if(!el2)return;
    el2.innerHTML=cy.length?`<h4>${tr(["Maqolalar soni","Число статей","Articles"])}</h4>${barChart(cy.map(c=>[c.year,c.works_count]),{label:"works"})}<h4>${tr(["Olingan iqtiboslar","Полученные цитирования","Citations received"])}</h4>${barChart(cy.map(c=>[c.year,c.cited_by_count]),{color:"#34c759",fmtv:v=>v>=1000?(v/1000).toFixed(1)+"k":v,label:"citations"})}${s.summary_stats?`<p class="note">2yr mean citedness ${esc(String((s.summary_stats["2yr_mean_citedness"]||0).toFixed(2)))} · h-index ${esc(String(s.summary_stats.h_index||"—"))} · i10 ${esc(String(s.summary_stats.i10_index||"—"))}</p>`:""}`:`<p class="note">${tr(["Ma’lumot yo‘q","Нет данных","No data"])}</p>`;
  }catch(e){el.innerHTML=`<p class="note">OpenAlex: ${esc(e.message)}</p>`}
}

/* ── retractions (Retraction Watch via Crossref) ── */
RISKT.rw=["m",["Retraction Watch: oxirgi 3 yilda 5 tadan ortiq retraksiya","Retraction Watch: более 5 ретракций за 3 года","Retraction Watch: more than 5 retractions in 3 years"]];
const _riskOf6=riskOf;riskOf=function(j){const r=_riskOf6(j);if(j.rw&&!r._rw){r._rw=1;const y=new Date().getFullYear();const n3=Object.entries(j.rw.y||{}).filter(([k])=>+k>=y-2).reduce((a,[,v])=>a+v,0);if(n3>5&&!r.f.includes("rw")){r.f.push("rw");const idx=r.ok.includes("ix");const m=r.f.filter(k=>RISKT[k][0]==="m").length;if(r.lvl==="l"&&m>=2&&!idx)r.lvl="m"}}return r};
function rwCard(j){
  const w=j.rw;if(!w)return "";const yrs=Object.entries(w.y||{}).map(([k,v])=>[+k,v]).sort((a,b)=>a[0]-b[0]).slice(-12);
  return `<div class="card rwc"><h3>${tr(["Retraksiyalar","Ретракции","Retractions"])} <span class="rlv ${w.n>20?"h":w.n>5?"m":"l"}">${fmt(w.n)}</span></h3>
  ${yrs.length?barChart(yrs,{color:"#ff3b30",label:"retractions"}):""}
  ${w.r&&w.r.length?`<ul class="rl">${w.r.map(([r,n])=>`<li><span class="sev">${fmt(n)}</span> ${esc(r)}</li>`).join("")}</ul>`:""}
  ${kv(tr(["Oxirgi retraksiya","Последняя ретракция","Latest retraction"]),esc(w.last||"—"))}${w.eoc?kv(tr(["Xavotir bildirish (EoC)","Выражение обеспокоенности","Expressions of concern"]),fmt(w.eoc)):""}
  <p class="note">Retraction Watch (Crossref, ${esc(((META.side||{}).rw||{}).date||"")}) · <a href="https://retractiondatabase.org/" target="_blank" rel="noopener">retractiondatabase.org ↗</a> · ${tr(["Yirik jurnallarda mutlaq son ko‘p bo‘lishi tabiiy — yillik maqolalar soni bilan solishtiring.","У крупных журналов абсолютное число выше естественно — сравнивайте с числом статей.","Large journals naturally have more — compare with yearly output."])}</p></div>`;
}
function rwStatsHTML(){
  const m=(META.side||{}).rw;if(!m)return "";const li=LI();
  const by=Object.entries(m.by_year||{}).map(([k,v])=>[+k,v]).slice(-15);
  return `<div class="card rwstats" id="rwstats"><h3>${tr(["Retraksiyalar statistikasi (Retraction Watch)","Статистика ретракций (Retraction Watch)","Retraction statistics (Retraction Watch)"])}</h3>
  <div class="kpis"><div class="kpi"><b>${fmt(m.total)}</b><span>${tr(["Jami retraksiya","Всего ретракций","Total retractions"])}</span></div><div class="kpi"><b>${fmt(m.matched)}</b><span>${tr(["Atlas jurnallari","Журналов атласа","Atlas journals"])}</span></div><div class="kpi"><b>${fmt(m.uz_total)}</b><span>${tr(["O‘zbekiston mualliflari ishtirokida","С авторами из Узбекистана","With Uzbekistan authors"])}</span></div></div>
  <h4>${tr(["Yillar bo‘yicha","По годам","By year"])}</h4>${barChart(by,{color:"#ff3b30",fmtv:v=>v>=1000?(v/1000).toFixed(1)+"k":v,label:"by year"})}
  <div class="rwgrid"><div><h4>${tr(["Mamlakatlar (affiliatsiya)","Страны (аффилиация)","Countries (affiliation)"])}</h4><table class="mini">${(m.countries||[]).slice(0,15).map(([c,n])=>`<tr><td>${esc(c)}</td><td>${fmt(n)}</td></tr>`).join("")}</table></div>
  <div><h4>${tr(["O‘zbekiston tashkilotlari (affiliatsiya)","Организации Узбекистана","Uzbekistan institutions"])}</h4><table class="mini">${(m.uz_inst||[]).slice(0,15).map(([c,n])=>`<tr><td>${esc(c)}</td><td>${fmt(n)}</td></tr>`).join("")}</table></div>
  <div><h4>${tr(["Asosiy sabablar","Основные причины","Top reasons"])}</h4><table class="mini">${(m.reasons||[]).slice(0,12).map(([c,n])=>`<tr><td>${esc(c)}</td><td>${fmt(n)}</td></tr>`).join("")}</table></div></div>
  <p class="note">${tr(["Manba: Retraction Watch ma’lumotlar bazasi (Crossref ochiq qilgan). Faqat «Retraction» hisoblangan. Tashkilot nomlari maqoladagi affiliatsiyadan avtomatik olinadi va bir xil tashkilot turli yozilishi mumkin. Mualliflar bo‘yicha reyting ataylab berilmaydi (shaxsiy obro‘ va ism yozilishidagi noaniqlik).","Источник: база Retraction Watch (открыта Crossref). Учтены только «Retraction». Названия организаций берутся из аффилиаций и могут писаться по-разному. Рейтинг по авторам намеренно не приводится.","Source: Retraction Watch database (opened by Crossref). Only “Retraction” counted. Institution names come from affiliations and may vary in spelling. Author rankings are deliberately not shown."])}</p></div>`;
}

/* ── journal page (full page; the drawer stays) ── */
function openPage(id){
  openDetail(id);const t=$("#dTitle").innerHTML,b=$("#dBody").innerHTML;$("#dBody").innerHTML="";$("#dTitle").innerHTML="";closeDrawer();
  const j=DATA.find(x=>x.id===id)||{};
  $("#pageBody").innerHTML=`<div class="pagebar"><button class="btn" data-pageback>← ${tr(["Jurnallar ro‘yxati","К списку журналов","Back to journals"])}</button><span class="grow"></span><button class="btn" data-copy="${esc(location.origin+location.pathname+"#p-"+encodeURIComponent(id))}">🔗 ${tr(["Sahifa havolasi","Ссылка на страницу","Page link"])}</button><button class="btn" data-pagedrawer="${esc(id)}">${tr(["Oynada ochish","Открыть в окне","Open as panel"])}</button></div><div class="pagehead">${t}</div><div class="pagegrid">${b}</div>`;
  ["j","k","q","a","l","b","n","pl","dp","sc"].forEach(x=>{const s=$("#tab-"+x);if(s)s.hidden=true});$("#tab-p").hidden=false;document.querySelectorAll("#tabSeg button").forEach(x=>x.setAttribute("aria-pressed","false"));
  try{history.replaceState(null,"",location.pathname+location.search+"#p-"+encodeURIComponent(id))}catch(e){}
  document.title=(j.n||"")+" — Jurnallar atlasi";setTimeout(()=>{if(!$("#tab-p").hidden&&!location.hash.startsWith("#p-"))try{history.replaceState(null,"",location.pathname+location.search+"#p-"+encodeURIComponent(id))}catch(e){}},1500);window.scrollTo(0,0);setTimeout(()=>{loadExp(j);loadCharts(j)},0);
}
const _setTab6=setTab;setTab=function(k){const p=$("#tab-p");if(p)p.hidden=true;["pl","dp","sc"].forEach(x=>{const s=$("#tab-"+x);if(s)s.hidden=x!==k});_setTab6(k);if(k==="pl")renderPlanner();if(k==="dp")renderDept();if(location.hash.startsWith("#p-"))try{history.replaceState(null,"",location.pathname+location.search)}catch(e){};document.title="Jurnallar atlasi"};

/* ── publication planner (defence-date aware) ── */
const PLAN_RULES={
 cur:{phd:{tot:7,lab:["Amaldagi nizom: PhD — kamida 7 ilmiy ish","Действующее положение: PhD — не менее 7 работ","Current regulation: PhD — at least 7 works"]},dsc:{tot:15,lab:["Amaldagi nizom: DSc — kamida 15 ilmiy ish","Действующее положение: DSc — не менее 15 работ","Current regulation: DSc — at least 15 works"]}},
 d27:{phd:{tot:8,nat:3,intl:1,lab:["2027 loyihasi: PhD — kamida 8 ish, shundan ≥3 milliy jurnalda, ≥1 xalqaro baza jurnalida","Проект 2027: PhD — не менее 8 работ, ≥3 в национальных журналах, ≥1 в журнале международной базы","2027 draft: PhD — at least 8 works, ≥3 in national journals, ≥1 in an international-database journal"]},dsc:{tot:16,lab:["2027 loyihasi: DSc — kamida 16 ish (taqsimot loyihada aniqlanmagan)","Проект 2027: DSc — не менее 16 работ","2027 draft: DSc — at least 16 works"]}}};
let PLAN={};try{PLAN=JSON.parse(localStorage.getItem("oakPlan")||"{}")}catch(e){}
function renderPlanner(){
  const el=$("#docPL");if(!el)return;const P0=Object.assign({deg:"phd",reg:"d27",date:"",code:"",nat:0,intl:0,conf:0,other:0,bufm:2},PLAN);
  el.innerHTML=`<h2>${tr(["Nashr rejalashtiruvchi","Планировщик публикаций","Publication planner"])}</h2><p class="lead">${tr(["Himoya sanasidan orqaga hisoblab, qancha maqola va qachongacha yuborish kerakligini ko‘rsatadi. Jurnal muddatlari atlasdagi median qiymatlardan olinadi.","Считает от даты защиты назад: сколько статей и до какой даты подавать. Сроки журналов — медианы из атласа.","Counts back from your defence date: how many papers and by when to submit. Journal times use atlas medians."])}</p>
  <form id="planF" class="v5f card">
   <label>${tr(["Daraja","Степень","Degree"])}<select name="deg"><option value="phd" ${P0.deg==="phd"?"selected":""}>PhD</option><option value="dsc" ${P0.deg==="dsc"?"selected":""}>DSc</option></select></label>
   <label>${tr(["Qoidalar","Правила","Rules"])}<select name="reg"><option value="cur" ${P0.reg==="cur"?"selected":""}>${tr(["Amaldagi nizom (31.12.2026 gacha e’lon qilinganlar)","Действующее положение","Current regulation"])}</option><option value="d27" ${P0.reg==="d27"?"selected":""}>${tr(["2027 yangi nizom (LOYIHA)","Новое положение 2027 (ПРОЕКТ)","2027 regulation (DRAFT)"])}</option></select></label>
   <label>${tr(["Rejalashtirilgan himoya sanasi","Планируемая дата защиты","Planned defence date"])}<input type="date" name="date" value="${esc(P0.date)}" required></label>
   <label>${tr(["Fan tarmog‘i (01–24)","Отрасль (01–24)","Field code (01–24)"])}<select name="code"><option value="">—</option>${Object.keys(FIELDS).map(c=>`<option value="${c}" ${P0.code===c?"selected":""}>${c} · ${esc(FIELDS[c][LI()])}</option>`).join("")}</select></label>
   <label>${tr(["Chop etilgan: milliy (OAK) jurnallarda","Опубликовано: в национальных журналах ВАК","Published: national OAK journals"])}<input type="number" min="0" name="nat" value="${P0.nat}"></label>
   <label>${tr(["Chop etilgan: xalqaro baza (A/B/C) jurnallarida","Опубликовано: в журналах международных баз","Published: international-database journals"])}<input type="number" min="0" name="intl" value="${P0.intl}"></label>
   <label>${tr(["Konferensiya materiallari","Материалы конференций","Conference papers"])}<input type="number" min="0" name="conf" value="${P0.conf}"></label>
   <label>${tr(["Boshqa hisoblanadigan ishlar","Другие засчитываемые работы","Other counted works"])}<input type="number" min="0" name="other" value="${P0.other}"></label>
   <label>${tr(["Himoya hujjatlari uchun zaxira (oy)","Запас на документы к защите (мес.)","Buffer for defence paperwork (months)"])}<input type="number" min="0" max="12" name="bufm" value="${P0.bufm}"></label>
   <div class="wide row2"><button class="btn pri" type="submit">${tr(["Rejani hisoblash","Рассчитать план","Build plan"])}</button><span class="note">${tr(["Kiritilganlar faqat brauzeringizda saqlanadi.","Данные хранятся только в вашем браузере.","Stored only in your browser."])}</span></div></form><div id="planOut"></div>`;
  if(P0.date)buildPlan(P0);
}
function addMonths(d,m){const x=new Date(d);x.setMonth(x.getMonth()+m);return x}
function fmtD(d){return d.toISOString().slice(0,10).split("-").reverse().join(".")}
function buildPlan(P0){
  const R=PLAN_RULES[P0.reg][P0.deg],done=+P0.nat+ +P0.intl+ +P0.conf+ +P0.other,needTot=Math.max(0,R.tot-done),needNat=R.nat?Math.max(0,R.nat-P0.nat):0,needIntl=R.intl?Math.max(0,R.intl-P0.intl):0;
  const defence=new Date(P0.date),deadline=addMonths(defence,-P0.bufm),today=new Date();
  const pool=DATA.filter(j=>j.st!=="r"&&(!P0.code||(j._activeCodes||[]).includes(P0.code))&&riskOf(j).lvl!=="h");
  const pick=(f,n)=>pool.filter(f).sort((a,b)=>((a.pt?a.pt[1]:400)-(b.pt?b.pt[1]:400))||(qn(a.q||"Q5")-qn(b.q||"Q5"))).slice(0,n);
  const natJ=pick(j=>j.t==="M"&&j.pt&&j.pt[1]>=30,6).concat(pick(j=>j.t==="M"&&!j.pt,4)).slice(0,6);
  const isIntl=j=>(j.ix||[]).some(x=>x==="Scopus"||x.startsWith("WoS"))&&!j.disc;const intlJ=pick(j=>isIntl(j)&&j.pt&&j.pt[1]>=30,6);
  const med=arr=>{const v=arr.map(j=>j.pt&&j.pt[1]).filter(Boolean).sort((a,b)=>a-b);return v.length?v[Math.floor(v.length/2)]:null};
  const natDays=med(pool.filter(j=>j.t==="M"))||90,intlDays=med(pool.filter(isIntl))||240;
  const rows=[];const items=[];for(let i=0;i<needIntl;i++)items.push(["intl",intlDays]);for(let i=0;i<needNat;i++)items.push(["nat",natDays]);while(items.length<needTot)items.push(["any",natDays]);
  items.forEach(([k,d],i)=>{const sub=new Date(deadline.getTime()-(d+30)*864e5-i*14*864e5);rows.push({k,d,sub})});
  const late=rows.filter(r=>r.sub<today).length,monthsLeft=Math.round((deadline-today)/(30.4*864e5));
  const lab={intl:tr(["Xalqaro baza (A/B/C) jurnali","Журнал международной базы","International-database journal"]),nat:tr(["Milliy OAK jurnali","Национальный журнал ВАК","National OAK journal"]),any:tr(["Istalgan hisoblanadigan ish","Любая засчитываемая работа","Any counted work"])};
  $("#planOut").innerHTML=`<div class="card"><h3>${tr(["Natija","Итог","Result"])}</h3><p><b>${esc(R.lab[LI()])}</b>${P0.reg==="d27"?` <span class="tag warn">${tr(["loyiha — yakuniy emas","проект — не окончательно","draft — not final"])}</span>`:""}</p>
   <div class="kpis"><div class="kpi"><b>${done}/${R.tot}</b><span>${tr(["bajarilgan","выполнено","done"])}</span></div><div class="kpi"><b>${needTot}</b><span>${tr(["yana kerak","ещё нужно","still needed"])}</span></div><div class="kpi"><b>${monthsLeft}</b><span>${tr(["oy (zaxiragacha)","мес. (до запаса)","months (to buffer)"])}</span></div><div class="kpi"><b class="${late?"bad":""}">${late}</b><span>${tr(["kechikkan topshiriq","просроченных подач","late submissions"])}</span></div></div>
   ${rows.length?`<table class="mini plan"><thead><tr><th>#</th><th>${tr(["Turi","Тип","Type"])}</th><th>${tr(["Kutilgan muddat","Ожидаемый срок","Expected time"])}</th><th>${tr(["Yuborish kerak (eng kechi)","Подать не позднее","Submit by"])}</th></tr></thead><tbody>${rows.map((r,i)=>`<tr class="${r.sub<today?"late":""}"><td>${i+1}</td><td>${esc(lab[r.k])}</td><td>~${esc(dur(r.d))}</td><td><b>${fmtD(r.sub)}</b>${r.sub<today?` ⚠`:""}</td></tr>`).join("")}</tbody></table>`:`<p>✓ ${tr(["Talab bajarilgan.","Требование выполнено.","Requirement met."])}</p>`}
   <p class="note">${tr(["Hisob: yuborish sanasi = himoya − zaxira − (jurnal mediani + 30 kun indekslanish) − navbat (har keyingi maqola 2 hafta oldin). Median: tanlangan fan tarmog‘idagi barcha mos jurnallar bo‘yicha; ma’lumot bo‘lmasa milliy 3 oy, xalqaro 8 oy (taxmin). Talab manbalari: amaldagi nizom (PhD 7, DSc 15) va OAK’ning 2027 loyihasi (matbuot xabarlari) — yakuniy matnni lex.uz/oak.uz’da tekshiring.","Расчёт: дата подачи = защита − запас − (медиана журнала + 30 дней на индексацию) − очередь (каждая следующая статья на 2 недели раньше). Медиана по рекомендованным журналам; без данных — 3 мес. (нац.) и 8 мес. (междунар.), оценка. Проверяйте официальный текст.","Submit-by = defence − buffer − (journal median + 30 days indexing) − queue (2 weeks per paper). Medians from suggested journals; otherwise 3 mo national, 8 mo international (assumption). Check the official text."])}</p></div>
   ${natJ.length&&(needNat||needTot)?`<div class="card"><h3>${tr(["Tavsiya: milliy jurnallar (tez, xavfi past)","Рекомендации: национальные журналы","Suggested national journals"])}</h3><div class="recl">${natJ.map(j=>`<div class="pick" data-id="${esc(j.id)}" role="button" tabindex="0"><b>${esc(j.n)}</b> ${j.pt?`<span class="spd ${j.ps}">⏱ ${esc(dur(j.pt[1]))}</span>`:""} ${apcHTML(j)}</div>`).join("")}</div></div>`:""}
   ${intlJ.length&&needIntl+needTot?`<div class="card"><h3>${tr(["Tavsiya: xalqaro baza jurnallari","Рекомендации: журналы международных баз","Suggested international journals"])}</h3><div class="recl">${intlJ.map(j=>`<div class="pick" data-id="${esc(j.id)}" role="button" tabindex="0"><b>${esc(j.n)}</b> <span class="q ${j.q||"none"}">${j.q||"—"}</span> ${j.pt?`<span class="spd ${j.ps}">⏱ ${esc(dur(j.pt[1]))}</span>`:""} ${apcHTML(j)}</div>`).join("")}</div><p class="note">${tr(["Aniqroq tanlov uchun «Qo‘llanmalar» → «Maqolam uchun jurnal topish».","Для точного подбора — «Подбор журнала для статьи».","For topic matching use “Find a journal for my paper”."])}</p></div>`:""}`;
}

/* ── department / university panel (OpenAlex institutions or ORCID list) ── */
let DEPT={};
function renderDept(){
  const el=$("#docDP");if(!el)return;const y=new Date().getFullYear();
  el.innerHTML=`<h2>${tr(["OTM / kafedra paneli","Панель вуза / кафедры","University / department panel"])}</h2><p class="lead">${tr(["Tashkilot yoki xodimlar ORCID ro‘yxati bo‘yicha nashrlar qaysi jurnallarda chiqqanini atlas bilan solishtiradi: OAK holati, kvartil, xavf, retraksiyalar. Ma’lumot OpenAlex’dan (CC0) to‘g‘ridan-to‘g‘ri brauzerga olinadi.","Сопоставляет публикации организации или списка ORCID с атласом: статус ВАК, квартиль, риск, ретракции. Данные OpenAlex (CC0) загружаются прямо в браузер.","Matches an institution’s (or ORCID list’s) publications with the atlas: OAK status, quartile, risk, retractions. OpenAlex (CC0) data loads directly in your browser."])}</p>
  <div class="card"><div class="v5f"><label class="wide">${tr(["Tashkilot (OpenAlex/ROR qidiruvi)","Организация (поиск OpenAlex/ROR)","Institution (OpenAlex/ROR search)"])}<input id="dpQ" placeholder="National University of Uzbekistan" autocomplete="off"></label><div class="wide" id="dpSug"></div>
  <label class="wide">${tr(["yoki xodimlar ORCID ro‘yxati (har qatorda bittadan)","или список ORCID сотрудников (по одному в строке)","or staff ORCID iDs (one per line)"])}<textarea id="dpOrcid" rows="3" placeholder="0000-0002-1825-0097"></textarea></label>
  <label>${tr(["Yildan","С года","From year"])}<input id="dpY1" type="number" value="${y-4}" min="1990" max="${y}"></label><label>${tr(["Yilgacha","По год","To year"])}<input id="dpY2" type="number" value="${y}" min="1990" max="${y}"></label>
  <div class="wide row2"><button class="btn pri" id="dpGo">${tr(["Tahlil qilish","Анализировать","Analyse"])}</button><span class="note" id="dpMsg">${DEPT.inst?esc(DEPT.inst.display_name):""}</span></div></div></div><div id="dpOut"></div>`;
}
async function dpSuggest(q){
  if(q.length<3){$("#dpSug").innerHTML="";return}
  try{const r=await oaGet("autocomplete/institutions",{q});$("#dpSug").innerHTML=(r.results||[]).slice(0,6).map(x=>`<button class="chipbtn" data-dpinst="${esc(x.id.split("/").pop())}" data-dpname="${esc(x.display_name)}">${esc(x.display_name)} <span class="note">${esc(x.hint||"")}</span></button>`).join("")}catch(e){}
}
async function runDept(){
  const y1=+$("#dpY1").value,y2=+$("#dpY2").value,orcids=$("#dpOrcid").value.split(/\s+/).map(s=>s.trim().replace(/^https?:\/\/orcid\.org\//,"")).filter(s=>/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(s));
  if(!DEPT.inst&&!orcids.length){toast(tr(["Tashkilotni tanlang yoki ORCID kiriting","Выберите организацию или введите ORCID","Choose an institution or enter ORCID iDs"]));return}
  const base=(DEPT.inst&&!orcids.length?`institutions.id:${DEPT.inst.id}`:`author.orcid:${orcids.slice(0,50).join("|")}`)+`,publication_year:${y1}-${y2},type:article|review`;
  $("#dpMsg").textContent=tr(["Yuklanmoqda…","Загрузка…","Loading…"]);$("#dpOut").innerHTML="";
  try{
    const [tot,ret,grp,yrs]=await Promise.all([oaGet("works",{filter:base,per_page:1}),oaGet("works",{filter:base+",is_retracted:true",per_page:1}),oaGet("works",{filter:base,group_by:"primary_location.source.id",per_page:200}),oaGet("works",{filter:base,group_by:"publication_year"})]);
    const byOax=new Map(DATA.filter(j=>j.oax).map(j=>[j.oax,j]));let inAtlas=0,q12=0,hi=0,oakA=0,disc=0;const rows=[];
    for(const g of grp.group_by||[]){const sid=String(g.key).split("/").pop();const j=byOax.get(sid);const n=g.count;if(j){inAtlas+=n;if(j.q==="Q1"||j.q==="Q2")q12+=n;if(riskOf(j).lvl==="h")hi+=n;if((j._activeCodes||[]).length)oakA+=n;if(j.disc)disc+=n}rows.push({sid,name:g.key_display_name||sid,n,j})}
    const T=tot.meta.count,pct=v=>T?Math.round(100*v/T)+"%":"—";DEPT.rows=rows;DEPT.meta={T,y1,y2,who:DEPT.inst&&!orcids.length?DEPT.inst.display_name:orcids.length+" ORCID"};
    $("#dpOut").innerHTML=`<div class="card"><h3>${esc(DEPT.meta.who)} · ${y1}–${y2}</h3><div class="kpis">${[[fmt(T),tr(["Maqola va sharhlar","Статьи и обзоры","Articles & reviews"])],[pct(q12),"Q1–Q2"],[pct(oakA),tr(["OAK’da aktiv jurnalda","В активных журналах ВАК","In OAK-active journals"])],[pct(hi),tr(["Yuqori xavfli jurnalda","В журналах высокого риска","In high-risk journals"])],[fmt(disc),tr(["Scopus’dan chiqarilgan jurnalda","В исключённых из Scopus","In Scopus-discontinued"])],[fmt(ret.meta.count),tr(["Retraksiya qilingan","Отозвано (retracted)","Retracted"])]].map(k=>`<div class="kpi"><b>${k[0]}</b><span>${esc(k[1])}</span></div>`).join("")}</div>
     <h4>${tr(["Yillar bo‘yicha","По годам","By year"])}</h4>${barChart((yrs.group_by||[]).map(g=>[+g.key,g.count]).sort((a,b)=>a[0]-b[0]),{label:"by year"})}
     <div class="row2" style="margin:8px 0"><button class="btn" data-dpcsv>CSV</button><span class="note">${tr(["Jadvalda eng ko‘p ishlatilgan 200 ta jurnal (OpenAlex group_by chegarasi).","В таблице 200 самых частых журналов (лимит OpenAlex).","Table shows the top 200 journals (OpenAlex group_by limit)."])}</span></div>
     <div class="tbl"><table class="mini"><thead><tr><th>${tr(["Jurnal","Журнал","Journal"])}</th><th>N</th><th>Q</th><th>OAK</th><th>${tr(["Xavf","Риск","Risk"])}</th><th>${tr(["Retr.","Ретр.","Retr."])}</th></tr></thead><tbody>${rows.map(r=>{const j=r.j;return `<tr>${j?`<td><a href="#p-${esc(encodeURIComponent(j.id))}" data-pagego="${esc(j.id)}">${esc(j.n)}</a></td>`:`<td>${esc(r.name)} <span class="note">${tr(["atlasda yo‘q","нет в атласе","not in atlas"])}</span></td>`}<td>${fmt(r.n)}</td><td>${j&&j.q?`<span class="q ${j.q}">${j.q}</span>`:"—"}</td><td>${j?((j._activeCodes||[]).length?esc(j._activeCodes.join(",")):j.st==="r"?"✕":"—"):"—"}</td><td>${j?`<span class="rlv ${riskOf(j).lvl}">${esc(RISKL[riskOf(j).lvl][LI()])}</span>`:"—"}</td><td>${j&&j.rw?fmt(j.rw.n):"—"}</td></tr>`}).join("")}</tbody></table></div>
     <p class="note">OpenAlex (CC0). ${tr(["Affiliatsiya va ORCID bog‘lanishi OpenAlex algoritmiga bog‘liq; to‘liqlikni tashkilot ro‘yxati bilan solishtiring.","Привязка аффилиаций и ORCID зависит от OpenAlex; сверяйте с внутренними списками.","Affiliation and ORCID linkage depend on OpenAlex; cross-check with internal lists."])}</p></div>`;
    $("#dpMsg").textContent="";if(window.CLOUD&&CLOUD.log)try{CLOUD.log("dept",DEPT.meta.who)}catch(e){}
  }catch(e){$("#dpMsg").textContent=e.message}
}
function dpCSV(){if(!DEPT.rows)return;const L=[["journal","openalex_id","atlas_id","papers","quartile","oak_codes","risk","retractions"]].concat(DEPT.rows.map(r=>[r.j?r.j.n:r.name,r.sid,r.j?r.j.id:"",r.n,r.j?r.j.q||"":"",r.j?(r.j._activeCodes||[]).join(" "):"",r.j?riskOf(r.j).lvl:"",r.j&&r.j.rw?r.j.rw.n:""]));
  const csv=L.map(r=>r.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(",")).join("\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["﻿"+csv],{type:"text/csv"}));a.download=`dept_${DEPT.meta.y1}-${DEPT.meta.y2}.csv`;a.click()}

/* ── wiring ── */
const _extra6=extraCards;extraCards=function(j){setTimeout(()=>loadCharts(j),0);return _extra6(j)+chartsCard(j)+rwCard(j)+`<div class="card pagelink"><button class="btn" data-pageopen="${esc(j.id)}">⤢ ${tr(["Alohida sahifada ochish","Открыть отдельной страницей","Open as a full page"])}</button></div>`};
const _rd6=renderDocs;renderDocs=function(){_rd6();const b=$("#docB");if(b){const o=b.querySelector("#rwstats");if(o)o.remove();const sc=b.querySelector("#scopus");const d=document.createElement("div");d.innerHTML=rwStatsHTML();if(d.firstElementChild){if(sc)sc.after(d.firstElementChild);else b.prepend(d.firstElementChild)}}if($("#tab-pl")&&!$("#tab-pl").hidden)renderPlanner()};
document.addEventListener("click",e=>{
  const po=e.target.closest("[data-pageopen],[data-pagego]");if(po){e.preventDefault();openPage(po.dataset.pageopen||po.dataset.pagego);return}
  if(e.target.closest("[data-pageback]")){setTab("j");return}
  const pd=e.target.closest("[data-pagedrawer]");if(pd){const id=pd.dataset.pagedrawer;setTab("j");openDetail(id);return}
  const di=e.target.closest("[data-dpinst]");if(di){DEPT.inst={id:di.dataset.dpinst,display_name:di.dataset.dpname};$("#dpQ").value=di.dataset.dpname;$("#dpSug").innerHTML="";$("#dpMsg").textContent=di.dataset.dpname;return}
  if(e.target.closest("#dpGo")){runDept();return}
  if(e.target.closest("[data-dpcsv]")){dpCSV();return}
});
let _dpT=null;document.addEventListener("input",e=>{if(e.target.id==="dpQ"){clearTimeout(_dpT);const q=e.target.value.trim();DEPT.inst=null;_dpT=setTimeout(()=>dpSuggest(q),300)}});
document.addEventListener("submit",e=>{if(e.target.id!=="planF")return;e.preventDefault();const fd=Object.fromEntries(new FormData(e.target).entries());for(const k of["nat","intl","conf","other","bufm"])fd[k]=Math.max(0,+fd[k]||0);PLAN=fd;try{localStorage.setItem("oakPlan",JSON.stringify(fd))}catch(x){}buildPlan(fd)});
const P_HASH=location.hash;
function routePage(h){const m=(typeof h==="string"?h:location.hash).match(/^#p-(.+)$/);if(m&&DATA&&DATA.length){openPage(decodeURIComponent(m[1]))}}
window.addEventListener("hashchange",routePage);
(function waitData(n){if(typeof DATA!=="undefined"&&DATA&&DATA.length&&document.querySelector("#list .row")){setTimeout(()=>routePage(P_HASH),400)}else if((n||0)<200)setTimeout(()=>waitData((n||0)+1),300)})();
GUIDES.push({id:"planner",c:"law",d:"2026-12-02",t:["Nashr rejasi va OTM paneli: qanday foydalanish","План публикаций и панель вуза: как пользоваться","Publication plan and university panel: how to use"],s:["Himoya sanasidan orqaga hisob; tashkilot nashrlari tahlili.","Расчёт от даты защиты; анализ публикаций организации.","Back-planning from the defence date; institution analysis."],
 b:`<p><b>Nashr rejasi</b> («Nashr rejasi» bo‘limi): daraja, qoidalar (amaldagi nizom yoki 2027 loyihasi), himoya sanasi va chop etilgan ishlar sonini kiriting. Atlas qolgan ishlar sonini va har biri uchun eng kechi yuborish sanasini hisoblaydi: himoya − hujjatlar zaxirasi − (jurnal mediani + 30 kun indekslanish). Fan tarmog‘ingizdagi tez va xavfi past jurnallar tavsiya qilinadi.</p>
<p><b>OTM paneli</b>: tashkilotni (OpenAlex/ROR) tanlang yoki xodimlar ORCID ro‘yxatini kiriting. Tanlangan yillardagi maqolalar qaysi jurnallarda chiqqani atlas bilan solishtiriladi: Q1–Q2 ulushi, OAK’da aktiv jurnallar, yuqori xavfli va Scopus’dan chiqarilgan jurnallar, retraksiyalar. Jadvalni CSV qilib yuklab olish mumkin.</p>
<p class="note">Talab raqamlari: amaldagi nizom — PhD 7, DSc 15 ilmiy ish; 2027 loyihasi — PhD 8 (≥3 milliy, ≥1 xalqaro baza), DSc 16. Loyiha yakuniy emas — lex.uz/oak.uz’dagi tasdiqlangan matnni tekshiring.</p>`,
 src:[["infoedu.uz: amaldagi nizom (PhD 7, DSc 15)","https://infoedu.uz/s/8g4"],["talimxabarlari.uz: yangi nizom loyihasi","https://talimxabarlari.uz/82888/"],["OpenAlex","https://openalex.org"]]});
/* ── DOI list check: retracted? which journal? (Tekshiruv tab) ── */
function doiCardHTML(){return `<div class="card" id="doiCard"><h3>${tr(["DOI ro‘yxatini tekshirish (retraksiya va jurnal xavfi)","Проверка списка DOI (ретракции и риск журнала)","Check a DOI list (retractions and journal risk)"])}</h3><p class="note">${tr(["Adabiyotlar ro‘yxatidagi yoki o‘z maqolalaringiz DOI’larini kiriting (50 tagacha). OpenAlex orqali retraksiya holati va jurnal atlas bo‘yicha tekshiriladi.","Введите DOI из списка литературы или своих статей (до 50). Статус ретракции через OpenAlex и риск журнала по атласу.","Paste DOIs from a reference list or your papers (up to 50). Retraction status via OpenAlex and journal risk from the atlas."])}</p><textarea id="doiIn" rows="4" placeholder="10.1016/j.xxx.2024.01.001"></textarea><div class="row2"><button class="btn pri" id="doiGo">${tr(["Tekshirish","Проверить","Check"])}</button><span class="note" id="doiMsg"></span></div><div id="doiOut"></div></div>`}
let RWDOI=null;async function rwDois(){if(RWDOI)return RWDOI;try{RWDOI=await catalogGet("rwdoi")}catch(e){RWDOI={}}return RWDOI||{}}
async function runDoi(){
  const dois=[...new Set(($("#doiIn").value.match(/10\.\d{4,9}\/[^\s"<>,;]+/g)||[]).map(d=>d.replace(/[.)\]]+$/,"").toLowerCase()))].slice(0,50);
  if(!dois.length){toast(tr(["DOI topilmadi","DOI не найдены","No DOIs found"]));return}
  $("#doiMsg").textContent=tr(["Yuklanmoqda…","Загрузка…","Loading…"]);
  try{const r=await oaGet("works",{filter:"doi:"+dois.join("|"),per_page:50,select:"doi,title,is_retracted,publication_year,primary_location"});
    const byOax=new Map(DATA.filter(j=>j.oax).map(j=>[j.oax,j]));const got=new Map((r.results||[]).map(w=>[(w.doi||"").replace("https://doi.org/","").toLowerCase(),w]));
    const rwd=await rwDois();let ret=0,hi=0;
    const rows=dois.map(d=>{const w=got.get(d);if(!w){const rv=rwd[d];if(rv&&rv[0]==="R")ret++;return `<tr class="${rv&&rv[0]==="R"?"late":""}"><td class="mono">${esc(d)}</td><td colspan="3" class="note">${tr(["OpenAlex’da topilmadi","Не найдено в OpenAlex","Not found in OpenAlex"])}</td><td>${rv&&rv[0]==="R"?"<b>RETRACTED</b> <span class=note>RW "+esc(rv.slice(1))+"</span>":"—"}</td></tr>`}
      const src=w.primary_location&&w.primary_location.source;const sid=src&&src.id?src.id.split("/").pop():"";const j=byOax.get(sid);const rwv=rwd[d];const isR=w.is_retracted||(rwv&&rwv[0]==="R");if(isR)ret++;if(j&&riskOf(j).lvl==="h")hi++;
      return `<tr class="${isR?"late":""}"><td class="mono"><a href="https://doi.org/${esc(d)}" target="_blank" rel="noopener">${esc(d)}</a></td><td>${esc((w.title||"").slice(0,90))} <span class="note">${esc(w.publication_year||"")}</span></td><td>${j?`<a href="#p-${esc(encodeURIComponent(j.id))}" data-pagego="${esc(j.id)}">${esc(j.n)}</a>`:esc(src&&src.display_name||"—")}</td><td>${j?`<span class="rlv ${riskOf(j).lvl}">${esc(RISKL[riskOf(j).lvl][LI()])}</span>`:"—"}</td><td>${isR?`<b>RETRACTED</b>${rwv?` <span class="note">RW ${esc(rwv.slice(1))}</span>`:""}`:rwv&&rwv[0]==="E"?"EoC (RW)":"—"}</td></tr>`}).join("");
    $("#doiOut").innerHTML=`<p><b>${dois.length}</b> DOI · ${tr(["retraksiya","ретракций","retracted"])}: <b class="${ret?"bad":""}">${ret}</b> · ${tr(["yuqori xavfli jurnalda","в журналах высокого риска","in high-risk journals"])}: <b>${hi}</b></p><div class="tbl"><table class="mini plan"><thead><tr><th>DOI</th><th>${tr(["Sarlavha","Название","Title"])}</th><th>${tr(["Jurnal","Журнал","Journal"])}</th><th>${tr(["Xavf","Риск","Risk"])}</th><th>Retraction</th></tr></thead><tbody>${rows}</tbody></table></div><p class="note">OpenAlex is_retracted + Retraction Watch (Crossref) DOI</p>`;
    $("#doiMsg").textContent="";
  }catch(e){$("#doiMsg").textContent=e.message}
}
const _rc6=renderChecker;renderChecker=function(force){_rc6(force);const k=$("#docK");if(k&&!k.querySelector("#doiCard")){const d=document.createElement("div");d.innerHTML=doiCardHTML();k.appendChild(d.firstElementChild)}};
document.addEventListener("click",e=>{if(e.target.closest("#doiGo"))runDoi()});
