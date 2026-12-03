/* ───────── v9d: field distribution chart rebuilt (clickable segments/totals, value labels, scale) + field profile ───────── */
const KIXFULL=()=>tr(["KIX — katta ilmiy xodim (ilmiy unvon)","СНС — старший научный сотрудник (учёное звание)","Sr. researcher — senior research fellow (academic rank)"]);
capLegend=function(keys){const L=CAPL();return `<div class="cap-legend">${keys.map(k=>`<span><i style="background:${CAPC[k]}"></i>${esc(L[k]||k)}</span>`).join("")}</div>${keys.includes("Katta ilmiy xodim")?`<p class="cap-foot">${esc(KIXFULL())}</p>`:""}`};
function capCtx(){const C=(META.side||{}).capacity;if(!C||!C.oak)return null;const P=capPeriod(C),rows=capFieldRows(C),by={};for(const r of rows)by[r.f]=r;return {C,P,rows,by}}
function capNiceMax(v){const p=Math.pow(10,Math.floor(Math.log10(Math.max(v,1)))),m=v/p;return (m<=1?1:m<=2?2:m<=2.5?2.5:m<=5?5:10)*p}
capStacked=function(rows,keys,norm){
  const X=capCtx();if(!X)return "";const L=CAPL(),max=norm?100:capNiceMax(Math.max(...rows.map(r=>r.tot),1)),ticks=[0,.25,.5,.75,1];
  const compEv=(r,R)=>({title:R.short+" · "+tr(["tarkib","состав","breakdown"]),value:fmt(r.tot),meaning:tr([`${X.P.from}–${X.P.to} davrida ${R.short.toLowerCase()} bo‘yicha tasdiqlangan ${keys.map(k=>L[k]).join(", ")} yig‘indisi.`,`Сумма (${keys.map(k=>L[k]).join(", ")}) по отрасли «${R.short}» за ${X.P.from}–${X.P.to}.`,`Sum of ${keys.map(k=>L[k]).join(", ")} in ${R.short}, ${X.P.from}–${X.P.to}.`]),
    formula:keys.map(k=>L[k]).join(" + ")+" = "+keys.map(k=>fmt(R.v[k])).join(" + ")+" = "+fmt(r.tot),parts:keys.map(k=>[L[k],fmt(R.v[k])+" ("+pct(R.v[k],r.tot)+"%)",["PhD","DSc"].includes(k)?CAPSRC.deg(4):CAPSRC.rank(4)]),period:X.P.from+" – "+X.P.to,code:R.code,src:[CAPSRC.deg(4),CAPSRC.rank(4)]});
  return `<div class="fs"><div class="fs-axis"><span></span><div class="fs-ticks">${ticks.map(t=>`<b style="left:${t*100}%">${norm?Math.round(t*100)+"%":fmt(Math.round(t*max))}</b>`).join("")}</div><span></span></div>
  ${rows.map(r=>{const R=X.by[r.f]||{short:r.f,v:r.v,code:r.code};const w=norm?100:100*r.tot/max;
    return `<div class="fs-row"><button type="button" class="fs-l" data-fp="${esc(r.f)}" title="${esc(tr(["Tarmoq profili","Профиль отрасли","Field profile"]))}">${r.code?`<span class="mono">${r.code}</span> `:""}${esc(R.short)}</button>
    <div class="fs-track">${ticks.slice(1,-1).map(t=>`<i class="fs-g" style="left:${t*100}%"></i>`).join("")}<div class="fs-bar" style="width:${Math.max(.6,w)}%">${keys.filter(k=>r.v[k]).map(k=>{const sw=100*r.v[k]/r.tot,lab=sw*w/100>=7?(norm?Math.round(sw)+"%":fmt(r.v[k])):"";
      return `<button type="button" class="fs-s" style="flex:${r.v[k]};background:${CAPC[k]}" data-ev="${ev(capDegEv(R,X.P,k))}" aria-label="${esc(L[k]+": "+fmt(r.v[k]))}" title="${esc(L[k]+": "+fmt(r.v[k])+" ("+pct(r.v[k],r.tot)+"%)")}">${lab}</button>`}).join("")}</div></div>
    ${evNum(fmt(r.tot),compEv(r,R),"fs-n")}${r.code?`<button type="button" class="fs-j" data-capcode="${r.code}" title="${esc(tr(["Shu tarmoq OAK jurnallari","Журналы ВАК этой отрасли","OAK journals of this field"]))}" aria-label="journals">→</button>`:`<span></span>`}</div>`}).join("")}</div>`;
};
function openFieldProfile(f){
  const X=capCtx();if(!X)return;const R=X.by[f];if(!R)return;const L=CAPL(),P=X.P;
  const rankOf=(arr,val)=>arr.filter(x=>x>val).length+1,degs=X.rows.map(x=>x.deg),dp=X.rows.filter(x=>x.dpj!=null).map(x=>x.dpj);
  const js=DATA.filter(j=>j.t!=="I"&&j.st!=="r"&&R.code&&(j._activeCodes||[]).includes(R.code));
  const top=[...js].sort((a,b)=>qn(a.q)-qn(b.q)||(b.sjr||0)-(a.sjr||0)).slice(0,10);
  const kinds={M:0,R:0,X:0};for(const j of js)kinds[j.t]=(kinds[j.t]||0)+1;
  const kp=(lbl,val,o)=>`<div class="fp-k"><span>${esc(lbl)}</span>${o?evNum(val,o,"kn"):`<b>${esc(val)}</b>`}</div>`;
  const body=`<p class="ev-mean">${tr([`${P.from}–${P.to} davri, OAK ochiq reyestrlari va OAK jurnallar ro‘yxati bo‘yicha. Har raqamni bosing — asosi ochiladi.`,`Период ${P.from}–${P.to}, по открытым реестрам и перечню ВАК. Нажмите число — откроется основание.`,`Period ${P.from}–${P.to}, from OAK open registries and the OAK list. Click any number for its evidence.`])}</p>
   <div class="fp-ks">${["PhD","DSc","Dotsent","Professor","Katta ilmiy xodim"].map(k=>kp(L[k],fmt(R.v[k]),capDegEv(R,P,k))).join("")}${kp(tr(["OAK jurnallari","Журналы ВАК","OAK journals"]),fmt(R.J),R.code?capJEv(R,P):null)}${kp(tr(["Ulardan Scopus’da","Из них в Scopus","In Scopus"]),fmt(R.S),R.code?capJEv(R,P):null)}${R.dpj!=null?kp(tr(["1 jurnalga daraja","Степеней на журнал","Degrees / journal"]),String(R.dpj),capDpjEv(R,P)):""}${kp(tr(["DSc ulushi","Доля DSc","DSc share"]),R.dscp+"%",capDscEv(R,P))}</div>
   <p class="cap-foot">${esc(KIXFULL())}</p>
   <h4>${tr(["Boshqa tarmoqlar orasida o‘rni","Место среди отраслей","Rank among fields"])}</h4>
   <ul class="fp-rank"><li>${tr(["Darajalar soni bo‘yicha","По числу степеней","By number of degrees"])}: <b>${rankOf(degs,R.deg)}</b> / ${degs.length}</li>${R.dpj!=null?`<li>${tr(["Jurnallarga bosim bo‘yicha (1 = eng yuqori)","По нагрузке на журналы (1 = выше всех)","By pressure on journals (1 = highest)"])}: <b>${rankOf(dp,R.dpj)}</b> / ${dp.length}</li>`:""}<li>${tr(["Jurnallar tarkibi","Состав журналов","Journal mix"])}: ${tr(["milliy","национальные","national"])} ${fmt(kinds.M||0)} · ${tr(["MDH","СНГ","CIS"])} ${fmt(kinds.R||0)} · ${tr(["xorijiy","зарубежные","foreign"])} ${fmt(kinds.X||0)}</li></ul>
   ${top.length?`<h4>${tr(["Yuqori reytingli OAK jurnallari (kvartil, SJR)","Журналы ВАК с высшим рейтингом (квартиль, SJR)","Top-ranked OAK journals (quartile, SJR)"])}</h4><table class="mini fp-t"><tbody>${top.map(j=>`<tr><td><a href="#p-${encodeURIComponent(j.id)}" data-evclose>${esc(j.n)}</a></td><td>${j.q?`<span class="tag q${(j.q||"").slice(1)}">${esc(j.q)}</span>`:""}</td><td class="num">${j.sjr?esc(String(j.sjr)):"—"}</td><td>${esc((j.ix||[]).filter(x=>/Scopus|WoS/.test(x)).join(", "))}</td></tr>`).join("")}</tbody></table>`:""}
   <div class="ev-act">${R.code?`<button class="btn pri" data-capcode="${R.code}" data-evclose>${tr(["Barcha","Все","All"])} ${fmt(R.J)} ${tr(["ta OAK jurnali","журналов ВАК","OAK journals"])} →</button>`:""}<a class="btn" href="${CAPSRC.deg(4)[1]}" target="_blank" rel="noopener">${tr(["OAK reyestri","Реестр ВАК","OAK registry"])} ↗</a></div>`;
  const id=ev({title:"",value:""});openEvidence(id);$("#evTitle").textContent=(R.code?R.code+" · ":"")+R.f;$("#evBody").innerHTML=body;
}
document.addEventListener("click",e=>{const b=e.target.closest("[data-fp]");if(!b)return;e.preventDefault();openFieldProfile(b.dataset.fp)});
