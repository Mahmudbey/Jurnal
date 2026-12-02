/* ───────── filter UI ───────── */
function countBy(skip,fn){const m={};for(const j of DATA){if(!match(j,skip))continue;for(const k of fn(j))m[k]=(m[k]||0)+1}return m}
function chipsHTML(key,opts,set){return `<div class="chips">${opts.map(([v,l,n])=>`<button class="chip" data-k="${key}" data-v="${esc(v)}" aria-pressed="${set.has(v)}">${esc(l)}${n!=null?` <span class="n">${fmt(n)}</span>`:""}</button>`).join("")}</div>`}
let openSets=(()=>{try{return JSON.parse(localStorage.getItem("oakOpen")||"null")}catch(e){return null}})()||{field:1,type:1,region:1,q:1,apc:1,ix:1,status:1};
function fs(id,title,cnt,body){return `<details class="fs" data-id="${id}" ${openSets[id]?"open":""}><summary><span>${title}</span>${cnt?`<span class="cnt">${cnt}</span>`:""}</summary><div class="fbody">${body}</div></details>`}
function renderFilters(){
  const li=LI();
  const cf=countBy("fields",j=>S.status==="a"?j._activeCodes:j._codes);
  const ct=countBy("types",j=>[j.t]);
  const cr=countBy("regions",j=>[j.rg]);
  const cc=countBy("country",j=>[j.co]);
  const ci=countBy("ix",j=>{const a=(j.ix||[]).slice();if(a.some(x=>x.startsWith("WoS")))a.push("WoS");return [...new Set(a)]});
  const cq=countBy("qs",j=>[j.q||"none"]);
  const ca=countBy("apc",j=>[apcCat(j)]);const cfk=DATA.filter(j=>j.f!=null).length,cfe=DATA.filter(j=>j.f==null&&j.fe!=null).length,cfc=DATA.filter(j=>j.f==null&&j.fe==null&&j.fc).length,cwk=DATA.filter(j=>j.wy!=null).length;
  const cv=countBy("rv",j=>[j.rv||"?"]);
  const fieldRows=FKEYS.map(c=>`<label class="chk"><input type="checkbox" data-k="fields" value="${c}" ${S.fields.has(c)?"checked":""}><code>${c}.00.00</code> ${esc(FIELDS[c][li])}<span class="n">${fmt(cf[c]||0)}</span></label>`).join("");
  const countries=Object.entries(cc).sort((a,b)=>b[1]-a[1]);
  const ixOpts=IXLIST.filter(x=>ci[x]||S.ix.has(x)).map(x=>[x,x,ci[x]||0]);
  let h="";
  h+=fs("status",t("f_status"),"",`<div class="seg" style="align-self:flex-start">${["all","a","r"].map(v=>`<button data-k="status" data-v="${v}" aria-pressed="${S.status===v}">${t("st_"+v)}</button>`).join("")}</div>`);
  h+=fs("field",t("f_field"),S.fields.size||"",`<div class="flist">${fieldRows}</div>`);
  h+=fs("type",t("f_type"),S.types.size||"",chipsHTML("types",Object.keys(TYPES).map(k=>[k,TYPES[k][li],ct[k]||0]),S.types));
  h+=fs("region",t("f_region"),(S.regions.size+(S.country?1:0))||"",chipsHTML("regions",Object.keys(REG).filter(k=>cr[k]||S.regions.has(k)).map(k=>[k,REG[k][li],cr[k]||0]),S.regions)+
     `<select class="sel" id="countrySel" aria-label="${t("f_country")}"><option value="">${t("allCountries")}</option>${countries.map(([c,n])=>`<option value="${esc(c)}" ${S.country===c?"selected":""}>${esc(c)} (${n})</option>`).join("")}</select>`);
  h+=fs("ix",t("f_ix"),S.ix.size||"",`<div class="modeswitch">${t("f_ix")}: <div class="seg">${["any","all"].map(m=>`<button data-k="ixMode" data-v="${m}" aria-pressed="${S.ixMode===m}">${t("anyall_"+m)}</button>`).join("")}</div></div>`+chipsHTML("ix",ixOpts,S.ix));
  h+=fs("q",t("f_q"),S.qs.size||"",chipsHTML("qs",["Q1","Q2","Q3","Q4","none"].map(k=>[k,k==="none"?t("noq"):k,cq[k]||0]),S.qs));
  h+=fs("apc",t("f_apc"),(S.apc.size+(S.maxUsd<5000?1:0))||"",chipsHTML("apc",[["dia",tr(["Bepul (diamond OA)","Бесплатно (diamond OA)","Free (diamond OA)"]),ca.dia||0],["hyb",tr(["Bepul — obuna/gibrid","Бесплатно — подписка/гибрид","Free — subscription/hybrid"]),ca.hyb||0],["paid",tr(["Pullik (gold OA)","Платно (gold OA)","Paid (gold OA)"]),ca.paid||0],["unk",t("unk"),ca.unk||0]],S.apc)+
     `<div class="rangev"><span>${t("maxApc")}</span><b id="usdV">${S.maxUsd>=5000?"∞":"$"+fmt(S.maxUsd)}</b></div><input type="range" id="usd" min="0" max="5000" step="50" value="${S.maxUsd}" aria-label="${t("maxApc")}">
      <label class="chk"><input type="checkbox" id="incUnk" ${S.incUnk?"checked":""}>${t("incUnk")}</label>`);
  {const cfm=countBy("fmt",j=>{const p=P(j);if(!p)return ["?"];return Object.keys(p.fmt).filter(f=>p.fmt[f]===1||(p.fmt[f]==="j"&&S.fmtJ))});
   h+=fs("fmt",tr(["Qabul qilinadigan format","Принимаемый формат","Accepted manuscript format"]),S.fmt.size||"",chipsHTML("fmt",["word","tex","pdf","rtf"].map(k=>[k,FMTL[k][li],cfm[k]||0]),S.fmt)+
   `<label class="chk"><input type="checkbox" id="fmtJ" ${S.fmtJ?"checked":""}>${tr(["“Jurnalga bog‘liq” deb belgilanganlarni ham qo‘sh","Включать «зависит от журнала»","Include “depends on journal”"])}</label><label class="chk"><input type="checkbox" id="fmtUnk" ${S.fmtUnk?"checked":""}>${tr(["Nashriyot siyosati noma’lumlarni ham ko‘rsat","Показывать без данных об издателе","Include unknown publisher policy"])} <span class="n">${fmt(cfm["?"]||0)}</span></label><p class="note" style="margin:4px 0 8px">${tr(["Nashriyot darajasidagi rasmiy yo‘riqnomalar (",""+"Официальные руководства издателей (","Publisher-level official guidelines ("])}${esc(String((META.pubs||{}).checked||""))}). ${tr(["Yakuniy talab — jurnal sahifasida. .docm (makrosli Word) hech bir nashriyot ro‘yxatida yo‘q: .docx sifatida saqlang.","Окончательно — по странице журнала. .docm (Word с макросами) не указан ни одним издателем: сохраните как .docx.","The journal page is final. .docm (macro Word) is listed by no publisher: save as .docx."])}</p>`);
   const cps=countBy("ps",j=>[j.ps||"?"]);const ns=DATA.filter(j=>j.pt).length;
   h+=fs("pt",tr(["Jarayon: topshirishdan nashrgacha","Срок: от подачи до публикации","Process: submission → publication"]),(S.ps.size+(S.maxPt<25?1:0))||"",chipsHTML("ps",["f","a","s","v"].map(k=>[k,PSL[k][li],cps[k]||0]),S.ps)+
   `<div class="rangev"><span>${tr(["Median muddat ko‘pi bilan","Медианный срок не более","Median time at most"])}</span><b id="ptV">${S.maxPt>=25?"∞":S.maxPt+" "+tr(["oy","мес","mo"])}</b></div><input type="range" id="ptR" min="1" max="25" step="1" value="${S.maxPt}" aria-label="months"><div class="ticks"><span>1</span><span>3</span><span>6</span><span>12</span><span>24</span><span>∞</span></div>
   <label class="chk"><input type="checkbox" id="ptUnk" ${S.ptUnk?"checked":""}>${tr(["Ma’lumoti yo‘qlarni ham ko‘rsat","Показывать без данных","Include journals without data"])} <span class="n">${fmt(cps["?"]||0)}</span></label><p class="note" style="margin:4px 0 8px">${tr(["Ma’lumot bor","Есть данные","Data available"])}: ${fmt(ns)} / ${fmt(DATA.length)}. ${tr(["Manba: Crossref maqola sanalari (qabul qilindi → onlayn, 80% oraliq) yoki DOAJ.","Источник: даты статей Crossref (получено → онлайн, 80% интервал) или DOAJ.","Source: Crossref article dates (received → online, 80% range) or DOAJ."])}</p>`);}
  h+=fs("freq",t("f_freq"),S.minFreq||"",`<div class="rangev"><span>${t("minFreq")}</span><b id="frV">${S.minFreq||"—"}</b></div><input type="range" id="freq" min="0" max="24" step="1" value="${S.minFreq}" aria-label="${t("f_freq")}"><label class="chk"><input type="checkbox" id="freqCont" ${S.freqCont?"checked":""}>${tr(["Uzluksiz nashr (son raqamisiz) jurnallarni ham ko‘rsat","Показывать журналы с непрерывной публикацией","Include continuous-publication journals"])}</label><label class="chk"><input type="checkbox" id="freqUnk" ${S.freqUnk?"checked":""}>${tr(["Ma’lumoti yo‘qlarni ham ko‘rsat","Показывать без данных","Include journals without data"])}</label><p class="note" style="margin:4px 0 8px">${tr(["Jurnal sayti bo‘yicha","По сайту журнала","From journal site"])}: ${fmt(cfk)} · ${tr(["Crossref bahosi","Оценка Crossref","Crossref estimate"])}: ${fmt(cfe)} · ${tr(["Uzluksiz","Непрерывные","Continuous"])}: ${fmt(cfc)} · ${tr(["Ma’lumot yo‘q","Нет данных","No data"])}: ${fmt(DATA.length-cfk-cfe-cfc)}</p>`);
  h+=fs("wy",tr(["Yillik maqolalar (OpenAlex)","Статей в год (OpenAlex)","Articles per year (OpenAlex)"]),S.minWy||"",`<select class="sel" id="minWy">${[0,10,25,50,100,200,500,1000].map(v=>`<option value="${v}" ${S.minWy===v?"selected":""}>${v?"≥ "+fmt(v):tr(["Istalgan","Любое","Any"])}</option>`).join("")}</select><label class="chk"><input type="checkbox" id="wyUnk" ${S.wyUnk?"checked":""}>${tr(["Ma’lumoti yo‘qlarni ham ko‘rsat","Показывать без данных","Include journals without data"])}</label><p class="note" style="margin:4px 0 8px">${tr(["Ma’lumot bor","Есть данные","Data available"])}: ${fmt(cwk)} / ${fmt(DATA.length)} · ${esc(String((META.openalex||{}).date||""))}</p>`);
  h+=fs("rv",t("f_review"),S.rv.size||"",chipsHTML("rv",[["double-blind","Double-blind",cv["double-blind"]||0],["single-blind","Single-blind",cv["single-blind"]||0],["blind","Blind",cv.blind||0],["open","Open",cv.open||0],["editorial","Editorial",cv.editorial||0],["?",t("unk"),cv["?"]||0]],S.rv));
  h+=fs("more",t("f_more"),"",[["oa","oa"],["site","hasSite"],["mail","hasMail"],["hideDisc","hideDisc"],["hideWarn","hideWarn"],["onlyFav","onlyFav"],["onlyVf","onlyVf"],["hideRisk","hideRisk"],["onlyEn","onlyEn"],["onlyNew","newOn"]].map(([k,l])=>`<label class="chk"><input type="checkbox" data-b="${k}" ${S[k]?"checked":""}>${t(l)}</label>`).join(""));
  $("#fsets").innerHTML=h;
}
function activeChips(){
  const li=LI(),a=[];
  for(const c of S.fields)a.push(["fields",c,c+" "+FIELDS[c][li]]);
  for(const c of S.types)a.push(["types",c,TYPES[c][li]]);
  for(const c of S.regions)a.push(["regions",c,REG[c][li]]);
  if(S.country)a.push(["country","",S.country]);
  for(const c of S.ix)a.push(["ix",c,c]);
  for(const c of S.qs)a.push(["qs",c,c==="none"?t("noq"):c]);
  for(const c of S.apc)a.push(["apc",c,{dia:"Diamond OA",hyb:tr(["Gibrid","Гибрид","Hybrid"]),paid:t("paid"),unk:"APC "+t("unk")}[c]||c]);
  if(S.maxUsd<5000)a.push(["maxUsd","","APC ≤ $"+fmt(S.maxUsd)]);
  if(S.minFreq)a.push(["minFreq","","≥ "+S.minFreq+" "+t("perYear")]);
  if(S.minWy)a.push(["minWy","","≥ "+fmt(S.minWy)+" "+tr(["maq./yil","ст./год","art./yr"])]);
  for(const k of["hideWarn","onlyFav","onlyVf"])if(S[k])a.push([k,"",t(k)]);
  for(const c of S.rv)a.push(["rv",c,c]);
  for(const c of S.fmt)a.push(["fmt",c,FMTL[c][li]]);
  for(const c of S.ps)a.push(["ps",c,PSL[c][li]]);
  if(S.maxPt<25)a.push(["maxPt","","≤ "+S.maxPt+" "+tr(["oy","мес","mo"])]);
  for(const k of["oa","site","mail","onlyEn","onlyNew"])if(S[k])a.push([k,"",t({oa:"oa",site:"hasSite",mail:"hasMail",onlyEn:"onlyEn",onlyNew:"newOn"}[k])]);
  $("#activeChips").innerHTML=a.map(([k,v,l])=>`<button class="achip" data-k="${k}" data-v="${esc(v)}">${esc(l)}</button>`).join("");
  $("#fCount").textContent=a.length?"("+a.length+")":"";
}

