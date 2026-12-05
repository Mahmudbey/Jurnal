/* ───────── v9c: capacity story — key findings, clickable numbers with their evidence, field × metric heatmap ───────── */
const CAPSRC={
  deg:n=>["OAK ochiq ma’lumotlari: ilmiy darajalar ("+({4:"tasdiqlangan",1:"ko‘rib chiqilmoqda",2:"to‘xtatilgan",3:"rad etilgan"})[n]+")","https://oak.uz/ochiq-malumotlar/degree/"+n],
  rank:n=>["OAK ochiq ma’lumotlari: ilmiy unvonlar ("+({4:"tasdiqlangan",1:"ko‘rib chiqilmoqda",2:"to‘xtatilgan",3:"rad etilgan"})[n]+")","https://oak.uz/ochiq-malumotlar/rank/"+n],
  acad:["Fanlar akademiyasi: haqiqiy a’zolar","https://academy.uz/uz/academics/members"],
  list:["OAK: dissertatsiya natijalari uchun tavsiya etilgan jurnallar ro‘yxati","https://oak.uz/pages/31738"]
};
let CAPEV={},CAPEVN=0;
function ev(o){const id="e"+(++CAPEVN);CAPEV[id]=o;return id}
function evNum(text,o,cls){return `<button type="button" class="evn ${cls||""}" data-ev="${ev(o)}" title="${esc(tr(["Asosini ko‘rish","Показать основание","Show the evidence"]))}">${esc(text)}</button>`}
function capPeriod(C){const ms=Object.keys(((C.oak.degree||{})["4"]||{}).by_month||{}).sort();return {from:"04.01.2025",to:(C.date||"").split("-").reverse().join("."),months:ms.length,first:ms[0]||"",last:ms[ms.length-1]||""}}
function openEvidence(id){
  const o=CAPEV[id];if(!o)return;let d=$("#evDlg");
  if(!d){document.body.insertAdjacentHTML("beforeend",`<dialog id="evDlg" class="cmpdlg evdlg"><div class="cmphead"><b id="evTitle"></b><button class="btn" id="evClose" aria-label="close">✕</button></div><div id="evBody"></div></dialog>`);d=$("#evDlg");$("#evClose").onclick=()=>d.close();d.addEventListener("click",e=>{if(e.target===d)d.close()})}
  $("#evTitle").textContent=o.title;
  $("#evBody").innerHTML=`<div class="ev-val">${esc(o.value)}</div>${o.meaning?`<p class="ev-mean">${esc(o.meaning)}</p>`:""}
   ${o.formula?`<h4>${tr(["Qanday hisoblangan","Как рассчитано","How it is computed"])}</h4><p class="ev-f">${esc(o.formula)}</p>`:""}
   ${(o.parts||[]).length?`<table class="mini ev-t"><tbody>${o.parts.map(p=>`<tr><td>${esc(p[0])}</td><td class="num">${esc(String(p[1]))}</td><td>${p[2]?`<a href="${esc(p[2][1])}" target="_blank" rel="noopener">${esc(p[2][0])} ↗</a>`:""}</td></tr>`).join("")}</tbody></table>`:""}
   ${o.period?`<p class="note">${tr(["Davr","Период","Period"])}: ${esc(o.period)}</p>`:""}
   ${(o.caveats||[]).length?`<h4>${tr(["E’tibor bering","Обратите внимание","Caveats"])}</h4><ul class="ev-c">${o.caveats.map(c=>`<li>${esc(c)}</li>`).join("")}</ul>`:""}
   <div class="ev-act">${o.code?`<button class="btn pri" data-capcode="${o.code}" data-evclose>${tr(["Shu tarmoq OAK jurnallari","Журналы ВАК этой отрасли","OAK journals of this field"])} →</button>`:""}${(o.src||[]).map(s=>`<a class="btn" href="${esc(s[1])}" target="_blank" rel="noopener">${esc(s[0])} ↗</a>`).join("")}</div>`;
  if(d.showModal)d.showModal();else d.setAttribute("open","");
}
document.addEventListener("click",e=>{const b=e.target.closest("[data-ev]");if(b&&CAPEV[b.dataset.ev]){e.preventDefault();e.stopPropagation();openEvidence(b.dataset.ev);return}if(e.target.closest("[data-evclose]")){const d=$("#evDlg");if(d)d.close()}},true);

function capFieldRows(C){
  const D=C.oak.degree||{},R=C.oak.rank||{},d4=D["4"]||{},r4=R["4"]||{},ft=(o,f,t)=>((o||{}).by_field_type||{})[f+"|"+t]||0;
  const jc={},js={},ji={},jl={};for(const j of DATA)if(j.t!=="I"&&j.st!=="r")for(const c of (j._activeCodes||[])){jc[c]=(jc[c]||0)+1;if(j.ip||j.ie)ji[c]=(ji[c]||0)+1;
    if(j.sid&&!j.disc&&(j.ix||[]).includes("Scopus")){js[c]=(js[c]||0)+1;(jl[c]=jl[c]||[]).push(j)}}  /* verifiable only: SCImago/Scopus source id, not discontinued */
  return [...new Set(Object.keys(d4.by_field||{}).concat(Object.keys(r4.by_field||{})))].map(f=>{const code=capFieldCode(f),v={PhD:ft(d4,f,"PhD"),DSc:ft(d4,f,"DSc"),Dotsent:ft(r4,f,"Dotsent"),Professor:ft(r4,f,"Professor"),"Katta ilmiy xodim":ft(r4,f,"Katta ilmiy xodim")};
    const deg=v.PhD+v.DSc,J=code?jc[code]||0:0;return {f,short:f.replace(/ fanlari$| fanlar$/,""),code,v,deg,J,S:code?js[code]||0:0,I:code?ji[code]||0:0,SL:code?(jl[code]||[]):[],dscp:pct(v.DSc,deg),dpj:J?Math.round(10*deg/J)/10:null}});
}
const capDegEv=(r,P,k)=>({title:r.short+" · "+k,value:fmt(r.v[k]),meaning:tr([`${P.from}–${P.to} oralig‘ida OAK ${r.short.toLowerCase()} fanlari bo‘yicha tasdiqlagan ${k} soni.`,`Число ${k}, утверждённых ВАК по отрасли «${r.short}» за ${P.from}–${P.to}.`,`${k} approved by the OAK in ${r.short} between ${P.from} and ${P.to}.`]),
  formula:tr(["Reyestr qatorlari soni: «Ilmiy daraja turi» = "+k+", «Fan tarmog‘i» = "+r.f,"Число строк реестра: тип = "+k+", отрасль = "+r.f,"Count of registry rows: type = "+k+", field = "+r.f]),
  parts:[[k,fmt(r.v[k]),["DSc","PhD"].includes(k)?CAPSRC.deg(4):CAPSRC.rank(4)]],period:P.from+" – "+P.to,code:r.code,src:[["DSc","PhD"].includes(k)?CAPSRC.deg(4):CAPSRC.rank(4)],
  caveats:[tr(["Faqat shu davrda tasdiqlanganlar; respublikadagi jami kadrlar soni emas.","Только утверждённые за период; не общее число кадров.","Approvals in the period only, not the national total."])]});
const capJEv=(r,P)=>({title:r.short+" · "+tr(["OAK jurnallari","Журналы ВАК","OAK journals"]),value:fmt(r.J),meaning:tr([`${r.code} shifrli tarmoq bo‘yicha hozir aktiv bo‘lgan OAK jurnallari soni (milliy, MDH va xorijiy).`,`Активные журналы ВАК по отрасли ${r.code}.`,`OAK journals currently active for field ${r.code} (national, CIS and foreign).`]),
  formula:tr(["Atlasdagi jurnallar: OAK ro‘yxatida "+r.code+" tarmog‘i holati «Aktiv» yoki «Qo‘shildi».","Журналы атласа со статусом «Актив» по отрасли "+r.code+".","Atlas journals whose OAK status for field "+r.code+" is active."]),
  parts:[[tr(["Aktiv OAK jurnallari","Активные журналы ВАК","Active OAK journals"]),fmt(r.J),CAPSRC.list],[tr(["Ulardan Scopus’da","Из них в Scopus","Of which in Scopus"]),fmt(r.S)]],code:r.code,src:[CAPSRC.list],period:tr(["OAK ro‘yxati holati","Состояние перечня ВАК","OAK list as of"])+": "+((META.oak_date||"").split("-").reverse().join("."))});
const capScEv=(r,P)=>({title:r.short+" · Scopus",value:fmt(r.S)+(r.I<r.J/2?" ("+tr(["kamida","не менее","at least"])+")":""),
  meaning:tr([`${r.code} tarmog‘idagi aktiv OAK jurnallaridan Scopus manba identifikatori (SCImago Source ID) bilan tasdiqlangan va Scopus’dan chiqarilmaganlari. Har birini quyidagi havoladan tekshirish mumkin.`,`Активные журналы ВАК отрасли ${r.code}, подтверждённые идентификатором источника Scopus (SCImago Source ID) и не исключённые из Scopus. Каждый можно проверить по ссылке.`,`Active OAK journals of field ${r.code} confirmed by a Scopus source ID (SCImago) and not discontinued. Each can be checked via its link.`]),
  formula:tr(["Jurnal ISSN orqali Scopus/SCImago bilan moslangan, Source ID bor va Scopus’dan chiqarilganlar ro‘yxatida yo‘q.","ISSN сопоставлен со Scopus/SCImago, есть Source ID, нет в списке исключённых.","ISSN matched to Scopus/SCImago, has a Source ID, not on the discontinued list."]),
  parts:[[tr(["Aktiv OAK jurnallari","Активные журналы ВАК","Active OAK journals"]),fmt(r.J),CAPSRC.list],[tr(["Ulardan ISSN ko‘rsatilgan","Из них с ISSN","Of which with an ISSN"]),fmt(r.I)+" ("+pct(r.I,r.J)+"%)"],...r.SL.slice(0,40).map(j=>[j.n,j.q||"—",["SCImago ↗","https://www.scimagojr.com/journalsearch.php?q="+j.sid+"&tip=sid&clean=0"]])],
  code:r.code,src:[["SCImago Journal Rank","https://www.scimagojr.com/"],["Scopus Sources","https://www.scopus.com/sources"]],
  caveats:r.I<r.J/2?[tr([`Bu tarmoqdagi ${fmt(r.J)} ta jurnaldan faqat ${fmt(r.I)} tasida OAK ro‘yxatida ISSN bor; ISSN’siz jurnalni Scopus bilan ishonchli moslab bo‘lmaydi. Shuning uchun son — quyi chegara.`,`Только у ${fmt(r.I)} из ${fmt(r.J)} журналов есть ISSN; без ISSN надёжное сопоставление невозможно, поэтому число — нижняя граница.`,`Only ${fmt(r.I)} of ${fmt(r.J)} journals have an ISSN in the OAK list; without one a journal cannot be matched reliably, so this is a lower bound.`])]:[]});
const capDpjEv=(r,P)=>({title:r.short+" · "+tr(["1 jurnalga yangi daraja","Новых степеней на 1 журнал","New degrees per journal"]),value:String(r.dpj),
  meaning:tr([`${P.from}–${P.to} davrida ${r.short.toLowerCase()} bo‘yicha har bir aktiv OAK jurnaliga o‘rtacha ${r.dpj} ta yangi PhD/DSc to‘g‘ri keldi. Qiymat yuqori bo‘lsa, shu tarmoq jurnallariga maqola bosimi kuchliroq — joy olish qiyinroq bo‘lishi mumkin.`,`За ${P.from}–${P.to} на каждый активный журнал ВАК по отрасли «${r.short}» пришлось в среднем ${r.dpj} новых степеней PhD/DSc. Чем выше, тем сильнее нагрузка на журналы.`,`Between ${P.from} and ${P.to}, each active OAK journal in ${r.short} faced on average ${r.dpj} new PhD/DSc holders. Higher means more pressure on its journals.`]),
  formula:"(PhD + DSc) ÷ "+tr(["aktiv OAK jurnallari","активные журналы ВАК","active OAK journals"])+" = ("+fmt(r.v.PhD)+" + "+fmt(r.v.DSc)+") ÷ "+fmt(r.J)+" = "+r.dpj,
  parts:[["PhD",fmt(r.v.PhD),CAPSRC.deg(4)],["DSc",fmt(r.v.DSc),CAPSRC.deg(4)],[tr(["Aktiv OAK jurnallari","Активные журналы ВАК","Active OAK journals"]),fmt(r.J),CAPSRC.list]],period:P.from+" – "+P.to,code:r.code,src:[CAPSRC.deg(4),CAPSRC.list],
  caveats:[tr(["Taxminiy ko‘rsatkich: bitta jurnal bir nechta tarmoqda bo‘lishi mumkin, bitta daraja uchun bir nechta maqola kerak, xorijiy jurnallarga ham chiqish mumkin.","Оценка: журнал может входить в несколько отраслей, для степени нужно несколько статей, можно публиковаться и в зарубежных журналах.","An estimate: a journal may serve several fields, a degree needs several papers, and authors also publish abroad."])]});
const capDscEv=(r,P)=>({title:r.short+" · "+tr(["DSc ulushi","Доля DSc","DSc share"]),value:r.dscp+"%",meaning:tr([`${r.short} bo‘yicha tasdiqlangan har 100 ta ilmiy darajadan ${Math.round(r.dscp)} tasi fan doktori (DSc).`,`Из каждых 100 степеней по отрасли «${r.short}» ${Math.round(r.dscp)} — доктора наук (DSc).`,`Of every 100 degrees approved in ${r.short}, ${Math.round(r.dscp)} are DSc.`]),
  formula:"DSc ÷ (PhD + DSc) = "+fmt(r.v.DSc)+" ÷ ("+fmt(r.v.PhD)+" + "+fmt(r.v.DSc)+") = "+r.dscp+"%",parts:[["PhD",fmt(r.v.PhD),CAPSRC.deg(4)],["DSc",fmt(r.v.DSc),CAPSRC.deg(4)]],period:P.from+" – "+P.to,code:r.code,src:[CAPSRC.deg(4)]});

function capFindings(rows,P,C){
  const deg=rows.filter(r=>r.deg>=20),tot=rows.reduce((s,r)=>s+r.deg,0);if(!deg.length)return "";
  const top=[...deg].sort((a,b)=>b.deg-a.deg)[0],withJ=deg.filter(r=>r.dpj!=null),hi=[...withJ].sort((a,b)=>b.dpj-a.dpj)[0],lo=[...withJ].sort((a,b)=>a.dpj-b.dpj)[0],ds=[...deg].sort((a,b)=>b.dscp-a.dscp)[0];
  const d4=(C.oak.degree||{})["4"]||{},avg=Math.round(d4.total/Math.max(1,P.months));
  const it=[
   [tr(["Eng ko‘p daraja","Больше всего степеней","Most degrees"]),`${top.short}: ${evNum(fmt(top.deg),{...capDegEv(top,P,"PhD"),title:top.short+" · PhD + DSc",value:fmt(top.deg),formula:"PhD + DSc = "+fmt(top.v.PhD)+" + "+fmt(top.v.DSc)+" = "+fmt(top.deg),parts:[["PhD",fmt(top.v.PhD),CAPSRC.deg(4)],["DSc",fmt(top.v.DSc),CAPSRC.deg(4)]]})} ${tr(["ta, ya’ni barcha darajalarning","— это","— that is"])} ${evNum(pct(top.deg,tot)+"%",{title:tr(["Ulush","Доля","Share"]),value:pct(top.deg,tot)+"%",formula:fmt(top.deg)+" ÷ "+fmt(tot),parts:[[top.short,fmt(top.deg),CAPSRC.deg(4)],[tr(["Jami","Всего","Total"]),fmt(tot),CAPSRC.deg(4)]],period:P.from+" – "+P.to,src:[CAPSRC.deg(4)],code:top.code})}${tr([" i."," всех степеней."," of all degrees."])}`],
   [tr(["Jurnallarga bosim eng yuqori","Наибольшая нагрузка на журналы","Highest pressure on journals"]),`${hi.short}: ${tr(["har bir OAK jurnaliga","на каждый журнал ВАК","each OAK journal faces"])} ${evNum(String(hi.dpj),capDpjEv(hi,P))} ${tr(["ta yangi daraja.","новых степеней.","new degrees."])} ${tr(["Eng past:","Ниже всего:","Lowest:"])} ${lo.short} — ${evNum(String(lo.dpj),capDpjEv(lo,P))}.`],
   [tr(["DSc ulushi eng yuqori","Наибольшая доля DSc","Highest DSc share"]),`${ds.short}: ${evNum(ds.dscp+"%",capDscEv(ds,P))} (${tr(["umumiy o‘rtacha","в среднем","overall"])} ${evNum(pct(rows.reduce((s,r)=>s+r.v.DSc,0),tot)+"%",{title:tr(["O‘rtacha DSc ulushi","Средняя доля DSc","Average DSc share"]),value:pct(rows.reduce((s,r)=>s+r.v.DSc,0),tot)+"%",formula:"ΣDSc ÷ Σ(PhD+DSc)",parts:[["DSc",fmt(rows.reduce((s,r)=>s+r.v.DSc,0)),CAPSRC.deg(4)],["PhD + DSc",fmt(tot),CAPSRC.deg(4)]],period:P.from+" – "+P.to,src:[CAPSRC.deg(4)]})}).`],
   [tr(["Sur’at","Темп","Pace"]),`${tr(["Oyiga o‘rtacha","В среднем в месяц","On average"])} ${evNum(fmt(avg),{title:tr(["Oylik o‘rtacha","Среднее в месяц","Monthly average"]),value:fmt(avg),formula:fmt(d4.total)+" ÷ "+P.months+" "+tr(["oy","мес.","months"]),parts:[[tr(["Tasdiqlangan darajalar","Утверждённые степени","Approved degrees"]),fmt(d4.total),CAPSRC.deg(4)],[tr(["Oylar","Месяцев","Months"]),P.months]],period:P.first+" – "+P.last,src:[CAPSRC.deg(4)]})} ${tr(["ta ilmiy daraja tasdiqlanmoqda.","степеней утверждается.","degrees approved per month."])}`]
  ];
  return `<div class="card cap-find"><h3>${tr(["Asosiy xulosalar","Главные выводы","Key findings"])}</h3><ol>${it.map(([h,b])=>`<li><b>${esc(h)}.</b> ${b}</li>`).join("")}</ol><p class="note">${tr(["Ko‘k raqamni bosing — hisob-kitob, manba va havolalar ochiladi.","Нажмите синее число — откроются расчёт, источник и ссылки.","Click a blue number to see the calculation, source and links."])}</p></div>`;
}
function capPressure(rows,P){
  const r=rows.filter(x=>x.deg>=20&&x.dpj!=null).sort((a,b)=>b.dpj-a.dpj).slice(0,14),mx=Math.max(...r.map(x=>x.dpj),1);
  return `<div class="card"><h3>${tr(["Bitta OAK jurnaliga nechta yangi daraja to‘g‘ri keladi","Сколько новых степеней приходится на один журнал ВАК","New degrees per OAK journal"])}</h3>
   <p class="ev-mean">${tr([`${P.from}–${P.to} davrida tasdiqlangan PhD va DSc soni shu tarmoqdagi aktiv OAK jurnallari soniga bo‘lingan. Uzun ustun — jurnallarga talab katta, maqola joylash qiyinroq bo‘lishi mumkin; qisqa ustun — tanlov kengroq.`,`Число PhD и DSc за ${P.from}–${P.to}, делённое на число активных журналов ВАК отрасли. Длинный столбец — высокий спрос на журналы.`,`PhD and DSc approved in ${P.from}–${P.to} divided by the field’s active OAK journals. A longer bar means more demand per journal.`])}</p>
   <div class="pr-list">${r.map(x=>`<div class="pr-row"><span class="pr-l">${x.code?`<span class="mono">${x.code}</span> `:""}${esc(x.short)}</span><div class="pr-track"><i style="width:${100*x.dpj/mx}%"></i></div>${evNum(String(x.dpj),capDpjEv(x,P),"pr-v")}<span class="pr-s">${fmt(x.deg)} ÷ ${evNum(fmt(x.J),capJEv(x,P),"sm")}</span></div>`).join("")}</div>
   <p class="note">${tr(["Kamida 20 ta daraja tasdiqlangan tarmoqlar. Ustundagi raqam — 1 jurnalga daraja; o‘ngda — darajalar ÷ jurnallar.","Отрасли с ≥20 степенями. Число — степеней на журнал; справа — степени ÷ журналы.","Fields with at least 20 degrees. The number is degrees per journal; right: degrees ÷ journals."])}</p></div>`;
}
function capHeat(rows,P){
  const cols=[["PhD",r=>r.v.PhD,"n","PhD"],["DSc",r=>r.v.DSc,"n","DSc"],["DSc %",r=>r.dscp,"p"],[tr(["Dotsent","Доцент","Assoc."]),r=>r.v.Dotsent,"n","Dotsent"],["Prof.",r=>r.v.Professor,"n","Professor"],[tr(["KIX","СНС","Sr."]),r=>r.v["Katta ilmiy xodim"],"n","Katta ilmiy xodim"],[tr(["OAK jurnal","Журн. ВАК","OAK jour."]),r=>r.J,"j"],["Scopus ✓",r=>r.S,"s"],[tr(["Daraja / jurnal","Степ./журн.","Deg./jour."]),r=>r.dpj,"d"]];
  const rs=rows.filter(r=>r.deg+r.v.Dotsent+r.v.Professor>=10).sort((a,b)=>(a.code||"99").localeCompare(b.code||"99"));
  const rank=cols.map(c=>{const v=rs.map(c[1]).filter(x=>x!=null).sort((a,b)=>a-b);return x=>x==null||v.length<2?null:v.filter(y=>y<x).length/(v.length-1)});
  const evFor=(c,r)=>c[2]==="p"?capDscEv(r,P):c[2]==="s"?capScEv(r,P):c[2]==="j"?capJEv(r,P):c[2]==="d"?capDpjEv(r,P):capDegEv(r,P,c[3]);
  return `<div class="card"><h3>${tr(["Fan tarmoqlari: taqqoslash xaritasi","Отрасли: тепловая карта","Fields compared: heatmap"])}</h3>
   <p class="ev-mean">${tr(["Har bir ustun alohida bo‘yalgan: to‘q rang — shu ko‘rsatkich bo‘yicha tarmoqlar ichida yuqori, och rang — past. «Daraja / jurnal» ustunida to‘q sariq — jurnallarga bosim yuqori. Katakni bosing — asos ochiladi.","Каждый столбец окрашен отдельно: тёмный — высокий среди отраслей, светлый — низкий. В «Степ./журн.» оранжевый — высокая нагрузка. Нажмите ячейку — откроется основание.","Each column is shaded on its own: darker means higher among fields. In “Deg./jour.” orange means more pressure. Click a cell for its evidence."])}</p>
   <div class="tbl heat-wrap"><table class="heat"><thead><tr><th>${tr(["Fan tarmog‘i","Отрасль","Field"])}</th>${cols.map(c=>`<th>${esc(c[0])}</th>`).join("")}</tr></thead><tbody>${rs.map(r=>`<tr><th><button class="lnk" data-fp="${esc(r.f)}">${r.code?`<span class="mono">${r.code}</span> `:""}${esc(r.short)}</button></th>${cols.map((c,i)=>{const v=c[1](r),q=rank[i](v),hue=c[2]==="d"?"28,100%,50%":"211,100%,45%";if(v==null)return `<td class="hc na">—</td>`;if(c[2]==="s"&&r.I<r.J/2)return `<td class="hc lb" title="${esc(tr(["Quyi chegara: ISSN kam","Нижняя граница: мало ISSN","Lower bound: few ISSNs"]))}">${evNum("≥"+fmt(v),evFor(c,r),"hn")}</td>`;const a=.08+.72*(q||0);return `<td class="hc" style="background:hsla(${hue},${a.toFixed(2)})${a>.5?";color:#fff":""}">${evNum(c[2]==="p"?v+"%":fmt(v),evFor(c,r),"hn")}</td>`}).join("")}</tr>`).join("")}</tbody></table></div>
   <div class="heat-scale"><span>${tr(["past","низко","low"])}</span><i></i><span>${tr(["yuqori","высоко","high"])}</span><span class="hs-n">${tr(["Scopus ✓ — Scopus manba ID bilan tasdiqlangan, chiqarilmagan jurnallar. Chiziqli katak «≥» — tarmoqdagi jurnallarning yarmidan kamida ISSN bor, son quyi chegara.","Scopus ✓ — подтверждены Source ID Scopus, не исключены. Штрих «≥» — ISSN менее чем у половины журналов, число — нижняя граница.","Scopus ✓ — confirmed by a Scopus source ID, not discontinued. Hatched “≥” — fewer than half the journals have an ISSN, so this is a lower bound."])}</span></div></div>`;
}
function capShare(rows,P){
  const r=rows.filter(x=>x.deg>=20).sort((a,b)=>b.dscp-a.dscp).slice(0,14),mx=Math.max(...r.map(x=>x.dscp),1),avg=pct(rows.reduce((s,x)=>s+x.v.DSc,0),rows.reduce((s,x)=>s+x.deg,0));
  return `<div class="card"><h3>${tr(["Fan doktorlari (DSc) ulushi","Доля докторов наук (DSc)","Share of DSc"])}</h3><p class="ev-mean">${tr([`Har 100 ta tasdiqlangan darajadan nechtasi DSc. Umumiy o‘rtacha — ${avg}%. Yuqori ulush — tarmoqda yuqori malakali kadrlar tayyorlanishi faolroq.`,`Сколько из 100 степеней — DSc. Среднее — ${avg}%.`,`How many of every 100 degrees are DSc. Overall average: ${avg}%.`])}</p>
   <div class="pr-list">${r.map(x=>`<div class="pr-row"><span class="pr-l">${x.code?`<span class="mono">${x.code}</span> `:""}${esc(x.short)}</span><div class="pr-track ds"><i style="width:${100*x.dscp/mx}%"></i><b style="left:${100*avg/mx}%" title="${esc(tr(["o‘rtacha","среднее","average"]))} ${avg}%"></b></div>${evNum(x.dscp+"%",capDscEv(x,P),"pr-v")}<span class="pr-s">${evNum(fmt(x.v.DSc),capDegEv(x,P,"DSc"),"sm")} / ${fmt(x.deg)}</span></div>`).join("")}</div>
   <p class="note">${tr(["Vertikal chiziq — umumiy o‘rtacha.","Вертикальная линия — среднее.","The vertical line is the overall average."])}</p></div>`;
}
const _capVisual9=capVisual;
capVisual=function(C){
  CAPEV={};CAPEVN=0;const P=capPeriod(C),rows=capFieldRows(C);let h=_capVisual9(C);
  /* replace the terse "journals per 100 degrees" card with the explained pressure chart */
  const gi=h.lastIndexOf('<div class="cap-grid">');
  if(gi>0&&h.indexOf("cap-ratio",gi)>0){const end=h.indexOf('<div class="card"><h3>',h.lastIndexOf("cap-ratio"));h=h.slice(0,gi)+capShare(rows,P)+h.slice(end)}
  return capFindings(rows,P,C)+h.replace(/(<div class="card"><h3>(Jamg‘arma|Накопительная|Cumulative))/,capPressure(rows,P)+capHeat(rows,P)+"$1");
};
document.addEventListener("keydown",e=>{if(e.key==="Escape"){const d=$("#evDlg");if(d&&d.open)d.close()}});
/* KPI tiles, donut legends and review-status totals: attach evidence to the numbers already drawn */
const _renderCapacity9c=renderCapacity;
renderCapacity=function(){
  _renderCapacity9c();const C=(META.side||{}).capacity,el=$("#docSC");if(!C||!C.oak||!el)return;
  const P=capPeriod(C),D=C.oak.degree||{},R=C.oak.rank||{},bt=(o,k)=>((o||{}).by_type||{})[k]||0,L=CAPL();
  const typeEv=(k,isDeg)=>({title:(L[k]||k)+" · "+tr(["jami tasdiqlangan","всего утверждено","total approved"]),value:fmt(bt(isDeg?D["4"]:R["4"],k)),meaning:tr([`${P.from}–${P.to} davrida OAK tasdiqlagan ${L[k]||k} soni (barcha fan tarmoqlari).`,`Число утверждённых ВАК (${L[k]||k}) за ${P.from}–${P.to}.`,`${L[k]||k} approved by the OAK in ${P.from}–${P.to}, all fields.`]),
    formula:tr(["Reyestrdagi «"+k+"» turidagi qatorlar soni","Число строк реестра с типом «"+k+"»","Registry rows of type “"+k+"”"]),parts:[[L[k]||k,fmt(bt(isDeg?D["4"]:R["4"],k)),isDeg?CAPSRC.deg(4):CAPSRC.rank(4)]],period:P.from+" – "+P.to,src:[isDeg?CAPSRC.deg(4):CAPSRC.rank(4)],
    caveats:[tr(["Reyestr 04.01.2025 dan boshlanadi; bu davr ichidagi tasdiqlashlar soni.","Реестр начинается с 04.01.2025.","The registry starts on 04.01.2025."])]});
  const kmap={PhD:["PhD",1],DSc:["DSc",1],Dotsent:["Dotsent",0],Professor:["Professor",0]};
  el.querySelectorAll(".kpi").forEach(k=>{const lbl=(k.querySelector("span")||{}).textContent||"",b=k.querySelector("b");if(!b)return;
    let o=null;for(const[t,[key,isD]]of Object.entries(kmap))if(lbl.startsWith(L[t]||t))o=typeEv(key,isD);
    if(!o&&/KIX|Katta|Старш|Senior/.test(lbl))o=typeEv("Katta ilmiy xodim",0);
    if(!o&&/kadem|Academ/.test(lbl)){const A=C.academy||{};o={title:lbl,value:fmt(A.total||0),meaning:tr(["Fanlar akademiyasi rasmiy sahifasida haqiqiy a’zo sifatida ko‘rsatilganlar (dublikatlarsiz).","Указанные на сайте АН как действительные члены (без дублей).","Listed as full members on the Academy site (deduplicated)."]),parts:[[tr(["Akademiklar","Академики","Academicians"]),fmt(A.total||0),CAPSRC.acad]],src:[CAPSRC.acad],period:(C.date||"")}}
    if(o)b.outerHTML=evNum(b.textContent,o,"kn")});
  el.querySelectorAll(".cap-donut figcaption div").forEach(d=>{const b=d.querySelector("b");if(!b)return;const name=d.textContent.trim().split(" ")[0];
    const key=Object.keys(L).find(k=>L[k]===name||k===name)||(name==="KIX"?"Katta ilmiy xodim":null);if(key)b.outerHTML=evNum(b.textContent,typeEv(key,key==="PhD"||key==="DSc"))});
  el.querySelectorAll(".cs-row").forEach((r,i)=>{const n=r.querySelector(".cs-n");if(!n)return;const isD=i===0,src=k=>isD?CAPSRC.deg(k):CAPSRC.rank(k),T=k=>((isD?D:R)[k]||{}).total||0;
    n.innerHTML=evNum(n.textContent,{title:r.querySelector(".cs-l").textContent+" · "+tr(["holatlar bo‘yicha","по статусам","by status"]),value:n.textContent,formula:tr(["Tasdiqlangan + ko‘rib chiqilmoqda + to‘xtatilgan + rad etilgan","Утверждено + на рассмотрении + приостановлено + отклонено","Approved + under review + suspended + rejected"]),
      parts:[[tr(["Tasdiqlangan","Утверждено","Approved"]),fmt(T("4")),src(4)],[tr(["Ko‘rib chiqilmoqda","На рассмотрении","Under review"]),fmt(T("1")),src(1)],[tr(["To‘xtatilgan","Приостановлено","Suspended"]),fmt(T("2")),src(2)],[tr(["Rad etilgan","Отклонено","Rejected"]),fmt(T("3")),src(3)]],period:P.from+" – "+P.to,src:[src(4)]})});
};
