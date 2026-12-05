/* ───────── v11: data quality — field completeness per run (meta.quality from scripts/quality.py), every number explainable ───────── */
const QF={issn:["ISSN","ISSN","ISSN","ip yoki ie (bosma/elektron ISSN) bor","есть ip или ie (печатный/электронный ISSN)","print or electronic ISSN present"],
 site:["Sayt","Сайт","Website","site maydoni to‘ldirilgan","заполнено поле site","site field filled"],
 email:["E-mail","E-mail","E-mail","tahririyat e-maili (em) bor","есть e-mail редакции (em)","editorial e-mail (em) present"],
 apc:["APC","APC","APC","APC holati ma’lum (bepul / pullik / gibrid), «?» emas","статус APC известен (бесплатно / платно / гибрид), не «?»","APC status known (free / paid / hybrid), not “?”"],
 review:["Taqriz turi","Тип рецензирования","Review type","taqriz turi ma’lum (rv ≠ «?»)","тип рецензирования известен (rv ≠ «?»)","review type known (rv ≠ “?”)"],
 freq:["Chastota","Периодичность","Frequency","yillik sonlar soni (rasmiy yoki Crossref bo‘yicha) bor","есть число выпусков в год (официально или по Crossref)","issues per year present (official or from Crossref)"],
 time:["Muddat","Срок","Timeline","topshirishdan nashrgacha muddat (pt) hisoblangan","рассчитан срок от подачи до публикации (pt)","submission→publication time (pt) computed"],
 quartile:["Kvartil","Квартиль","Quartile","SJR kvartili (Q1–Q4) bor","есть квартиль SJR (Q1–Q4)","SJR quartile (Q1–Q4) present"],
 scopus:["Scopus","Scopus","Scopus","Scopus Source ID yoki «Scopus» indeks belgisi","Source ID Scopus или метка «Scopus»","Scopus source ID or “Scopus” index tag"],
 wos:["WoS","WoS","WoS","MJL ro‘yxatlaridan «WoS SCIE/SSCI/AHCI/ESCI» belgisi","метка «WoS SCIE/SSCI/AHCI/ESCI» из списков MJL","“WoS SCIE/SSCI/AHCI/ESCI” tag from MJL lists"]};
function qualityHTML(){
  const Q=META.quality;if(!Q||!Q.groups)return "";const li=LI(),P=Q.prev&&Q.prev.groups;
  const grp=g=>{const G=Q.groups[g];if(!G||!G.n)return "";const gl=g==="oak"?tr(["OAK aktiv jurnallari","Активные журналы ВАК","Active OAK journals"]):tr(["Barcha jurnallar","Все журналы","All journals"]);
   return `<h4>${esc(gl)} · ${G.n.toLocaleString()}</h4><div class="bars qbars">${Object.keys(QF).filter(k=>G.f[k]).map(k=>{const [c,p]=G.f[k],pp=P&&P[g]&&P[g].f[k]?P[g].f[k][1]:null,d=pp==null?null:Math.round((p-pp)*10)/10;
    const id=ev({title:QF[k][li]+" — "+gl,value:p+"% ("+c.toLocaleString()+" / "+G.n.toLocaleString()+")",
     meaning:tr(["Bu maydon to‘ldirilgan jurnallar ulushi.","Доля журналов, у которых заполнено это поле.","Share of journals with this field filled."]),
     formula:tr(["ulush = to‘ldirilgan / jami × 100; to‘ldirilgan: ","доля = заполнено / всего × 100; заполнено: ","share = filled / total × 100; filled: "])+QF[k][3+li],
     parts:[[tr(["To‘ldirilgan","Заполнено","Filled"]),c],[tr(["Jami","Всего","Total"]),G.n]].concat(pp!=null?[[tr(["Oldingi yig‘im","Предыдущий сбор","Previous run"])+" ("+Q.prev.date+")",pp+"%"]]:[]),
     period:tr(["Yig‘im sanasi","Дата сбора","Run date"])+": "+Q.date+(Q.version?" · v"+Q.version:""),
     caveats:[tr(["«To‘ldirilgan» qiymat to‘g‘riligini emas, mavjudligini bildiradi.","«Заполнено» означает наличие значения, а не его проверку.","“Filled” means a value is present, not that it was verified."]),
      tr(["Ulush 10 foiz punktdan ko‘p tushsa, yangi ma’lumot e’lon qilinmaydi — oxirgi to‘g‘ri versiya qoladi.","При падении доли более чем на 10 п.п. новые данные не публикуются — остаётся последняя корректная версия.","If a share falls by more than 10 points, new data is not published — the last good version stays."])],
     src:[["GitHub · quality.py","https://github.com/Mahmudbey/Jurnal/blob/main/scripts/quality.py"]]});
    return `<button class="br qbr" data-ev="${id}"><span>${esc(QF[k][li])}</span><span class="tr"><span class="p" style="width:${p}%"></span></span><b class="num">${p}%${d?` <small class="${d>0?"up":"dn"}">${d>0?"+":""}${d}</small>`:""}</b></button>`}).join("")}</div>`};
  return `<div class="card" id="quality"><h3>${tr(["Ma’lumot to‘liqligi","Полнота данных","Data completeness"])}</h3><p class="note" style="margin:0 0 6px">${tr(["Har bir sonni bosing — formula, son va manba ochiladi.","Нажмите на число — откроются формула, счёт и источник.","Tap a number for its formula, counts and source."])} ${esc(Q.date)}</p>${grp("oak")}${grp("all")}</div>`;
}
const _rd11=renderDocs;renderDocs=function(){_rd11();const b=$("#docB");if(!b)return;const o=b.querySelector("#quality");if(o)o.remove();const h=qualityHTML();if(!h)return;const d=document.createElement("div");d.innerHTML=h;const at=b.querySelector("#rwstats")||b.querySelector("#scopus");if(at)at.after(d.firstElementChild);else b.prepend(d.firstElementChild)};
/* OAK × Scopus × WoS overlap — counted live from the loaded catalog; each number opens its basis */
function overlapHTML(){
  const oak=DATA.filter(j=>String(j.id).startsWith("oak")&&j.st==="a");if(!oak.length)return "";
  const isS=j=>!!j.sc||(j.ix||[]).includes("Scopus"),isW=j=>(j.ix||[]).some(x=>String(x).startsWith("WoS ")),n=oak.length;
  const sets=[["both",j=>isS(j)&&isW(j),["Scopus va WoS","Scopus и WoS","Scopus and WoS"]],["s",j=>isS(j)&&!isW(j),["Faqat Scopus","Только Scopus","Scopus only"]],["w",j=>!isS(j)&&isW(j),["Faqat WoS","Только WoS","WoS only"]],["none",j=>!isS(j)&&!isW(j),["Xalqaro bazasiz","Без межд. баз","Neither"]]];
  const issn=oak.filter(j=>j.ip||j.ie).length,lb=issn<n/2;
  const cell=(lab,c,cav)=>{const p=Math.round(1000*c/n)/10,id=ev({title:tr(lab)+" — "+tr(["OAK aktiv jurnallari","активные журналы ВАК","active OAK journals"]),value:c.toLocaleString()+" / "+n.toLocaleString()+" ("+p+"%)",
    formula:tr(["Scopus: Source ID (Scopus API yoki Elsevier ro‘yxati) yoki «Scopus» belgisi. WoS: MJL ro‘yxatlaridagi SCIE/SSCI/AHCI/ESCI. Moslik faqat ISSN bo‘yicha.","Scopus: Source ID (API Scopus или список Elsevier) или метка «Scopus». WoS: SCIE/SSCI/AHCI/ESCI из списков MJL. Сопоставление только по ISSN.","Scopus: source ID (Scopus API or Elsevier list) or “Scopus” tag. WoS: SCIE/SSCI/AHCI/ESCI from MJL lists. Matched by ISSN only."]),
    parts:[[tr(["Jurnallar","Журналы","Journals"]),c],[tr(["OAK aktiv jami","Всего активных ВАК","Active OAK total"]),n],[tr(["ISSN bor","С ISSN","With ISSN"]),issn]],
    period:(META.version?"v"+META.version:"")+((META.side||{}).scl?" · Elsevier "+(META.side.scl.list||""):"")+((META.side||{}).mjl?" · MJL "+((META.side.mjl.lists||{}).SCIE||""):""),
    caveats:[cav||"",tr(["ISSN’siz jurnallar xalqaro bazalarga moslanmaydi — xalqaro bazadagilar soni quyi chegara.","Журналы без ISSN не сопоставляются — число в межд. базах — нижняя граница.","Journals without an ISSN cannot be matched — counts in international databases are lower bounds."])].filter(Boolean),
    src:[["Scopus source list","https://www.elsevier.com/products/scopus/content/content-policy-and-selection"],["Master Journal List","https://mjl.clarivate.com/collection-list-downloads"]]});
    return `<button class="stat ovl" data-ev="${id}"><b>${lb&&lab!==sets[3][2]?"≥":""}${c.toLocaleString()}</b><span>${esc(tr(lab))}</span><small>${p}%</small></button>`};
  const eds=["SCIE","SSCI","AHCI","ESCI"].map(e=>[e,oak.filter(j=>(j.ix||[]).includes("WoS "+e)).length]);
  return `<div class="card" id="overlap"><h3>${tr(["OAK jurnallari xalqaro bazalarda","Журналы ВАК в международных базах","OAK journals in international databases"])}</h3><div class="ovlgrid">${sets.map(s=>cell(s[2],oak.filter(s[1]).length)).join("")}</div><div class="ovlgrid">${eds.map(([e,c])=>cell(["WoS "+e,"WoS "+e,"WoS "+e],c)).join("")}</div><p class="note">${tr(["Sonni bosing — asosi ochiladi.","Нажмите на число — откроется основание.","Tap a number for its basis."])}</p></div>`;
}
const _rd11b=renderDocs;renderDocs=function(){_rd11b();const b=$("#docB");if(!b||!DATA.length)return;const o=b.querySelector("#overlap");if(o)o.remove();const h=overlapHTML();if(!h)return;const d=document.createElement("div");d.innerHTML=h;const q=b.querySelector("#quality");if(q)q.before(d.firstElementChild);else b.prepend(d.firstElementChild)};
