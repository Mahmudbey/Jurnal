/* ───────── v9: "Ilmiy salohiyat" visual layer — donuts, stacked field bars, ratios, cumulative trend (pure SVG) ───────── */
const CAPC={PhD:"#0071e3",DSc:"#5e5ce6",Dotsent:"#34c759",Professor:"#ff9f0a","Katta ilmiy xodim":"#af52de"};
const CAPL=()=>({PhD:"PhD",DSc:"DSc",Dotsent:tr(["Dotsent","Доцент","Assoc. prof."]),Professor:tr(["Professor","Профессор","Professor"]),"Katta ilmiy xodim":tr(["KIX","СНС","Sr. researcher"])});
const CAPV={mode:"all",norm:false,sort:"total"};
const pct=(a,b)=>b?Math.round(1000*a/b)/10:0;
function capLegend(keys){const L=CAPL();return `<div class="cap-legend">${keys.map(k=>`<span><i style="background:${CAPC[k]}"></i>${esc(L[k]||k)}</span>`).join("")}</div>`}
function capDonut(parts,{label="",center=""}={}){
  const tot=parts.reduce((s,p)=>s+p[1],0);if(!tot)return "";const R=54,r=34,cx=70,cy=70;let a=-Math.PI/2;
  const arc=(v,c,name)=>{const da=2*Math.PI*v/tot,a2=a+da,lg=da>Math.PI?1:0,p=(rr,t)=>[cx+rr*Math.cos(t),cy+rr*Math.sin(t)];
    const[x1,y1]=p(R,a),[x2,y2]=p(R,a2-1e-6),[x3,y3]=p(r,a2-1e-6),[x4,y4]=p(r,a);a=a2;
    return `<path d="M${x1},${y1}A${R},${R} 0 ${lg} 1 ${x2},${y2}L${x3},${y3}A${r},${r} 0 ${lg} 0 ${x4},${y4}Z" fill="${c}"><title>${esc(name+": "+fmt(v)+" ("+pct(v,tot)+"%)")}</title></path>`};
  const L=CAPL();
  return `<figure class="cap-donut"><svg viewBox="0 0 140 140" role="img" aria-label="${esc(label)}">${parts.filter(p=>p[1]).map(p=>arc(p[1],CAPC[p[0]],L[p[0]]||p[0])).join("")}<text x="70" y="68" text-anchor="middle" class="cap-c1">${esc(fmt(tot))}</text><text x="70" y="84" text-anchor="middle" class="cap-c2">${esc(center)}</text></svg>
  <figcaption>${parts.map(p=>`<div><i style="background:${CAPC[p[0]]}"></i>${esc(L[p[0]]||p[0])} <b>${fmt(p[1])}</b> <span>${pct(p[1],tot)}%</span></div>`).join("")}</figcaption></figure>`;
}
function capStatus(rows){ /* 100% stacked bar: approved / under review / suspended / rejected */
  const col={ok:"#34c759",rev:"#0071e3",sus:"#ff9f0a",rej:"#ff3b30"},nm={ok:tr(["Tasdiqlangan","Утверждено","Approved"]),rev:tr(["Ko‘rib chiqilmoqda","На рассмотрении","Under review"]),sus:tr(["To‘xtatilgan","Приостановлено","Suspended"]),rej:tr(["Rad etilgan","Отклонено","Rejected"])};
  return `<div class="cap-status">${rows.map(([lbl,o])=>{const t=Object.values(o).reduce((s,v)=>s+v,0)||1;return `<div class="cs-row"><span class="cs-l">${esc(lbl)}</span><div class="cs-bar">${Object.entries(o).filter(([,v])=>v).map(([k,v])=>`<i style="width:${100*v/t}%;background:${col[k]}" title="${esc(nm[k]+": "+fmt(v)+" ("+pct(v,t)+"%)")}"></i>`).join("")}</div><span class="cs-n">${fmt(t)}</span></div>`}).join("")}
  <div class="cap-legend">${Object.keys(col).map(k=>`<span><i style="background:${col[k]}"></i>${esc(nm[k])}</span>`).join("")}</div></div>`;
}
function capStacked(rows,keys,norm){ /* horizontal stacked bars, one per field */
  const max=Math.max(...rows.map(r=>r.tot),1),L=CAPL();
  return `<div class="cap-stack">${rows.map(r=>`<div class="st-row"${r.code?` data-capcode="${r.code}" role="button" tabindex="0" title="${esc(tr(["Shu tarmoq OAK jurnallarini ochish","Открыть журналы ВАК этой отрасли","Open OAK journals of this field"]))}"`:""}><span class="st-l">${r.code?`<span class="mono">${r.code}</span> `:""}${esc(r.f.replace(/ fanlari$| fanlar$/,""))}</span><div class="st-track"><div class="st-bar" style="width:${norm?100:Math.max(.5,100*r.tot/max)}%">${keys.filter(k=>r.v[k]).map(k=>`<i style="flex:${r.v[k]};background:${CAPC[k]}" title="${esc(L[k]+": "+fmt(r.v[k])+" ("+pct(r.v[k],r.tot)+"%)")}"></i>`).join("")}</div></div><span class="st-n">${fmt(r.tot)}</span></div>`).join("")}</div>`;
}
function capRatios(rows){
  const W=380,bh=18,gap=6,lw=118,h=rows.length*(bh+gap)+8,mx=Math.max(...rows.map(r=>r.v),1);
  return `<svg class="chart cap-ratio" viewBox="0 0 ${W} ${h}" role="img">${rows.map((r,i)=>{const y=4+i*(bh+gap),w=Math.max(1,(W-lw-62)*r.v/mx);return `<g><text x="${lw-8}" y="${y+13}" text-anchor="end" class="cx" style="opacity:.85">${esc(r.l)}</text><rect x="${lw}" y="${y}" width="${w}" height="${bh}" rx="4" fill="${r.c||"var(--accent)"}"><title>${esc(r.l+": "+r.t)}</title></rect><text x="${lw+w+6}" y="${y+13}" class="cv" style="opacity:.9">${esc(r.t)}</text></g>`}).join("")}</svg>`;
}
function capCumulative(months,label){
  if(months.length<2)return "";let s=0;const pts=months.map(([m,v])=>[m,s+=v]),W=640,h=150,max=s||1,sx=i=>36+i*(W-52)/(pts.length-1),sy=v=>h-22-(h-40)*v/max;
  const area=`M${sx(0)},${h-22} `+pts.map((p,i)=>`L${sx(i)},${sy(p[1])}`).join(" ")+` L${sx(pts.length-1)},${h-22}Z`;
  const ticks=pts.map((p,i)=>i%Math.ceil(pts.length/8)===0||i===pts.length-1?`<text x="${sx(i)}" y="${h-6}" text-anchor="middle" class="cx">${esc(p[0].slice(2).replace("-","."))}</text>`:"").join("");
  return `<svg class="chart" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(label)}"><path d="${area}" fill="var(--accent)" opacity=".12"/><polyline fill="none" stroke="var(--accent)" stroke-width="2.2" points="${pts.map((p,i)=>sx(i)+","+sy(p[1])).join(" ")}"/>${pts.map((p,i)=>`<circle cx="${sx(i)}" cy="${sy(p[1])}" r="2.6" fill="var(--accent)"><title>${esc(p[0]+": "+fmt(p[1]))}</title></circle>`).join("")}<text x="${sx(pts.length-1)}" y="${sy(s)-8}" text-anchor="end" class="cv">${esc(fmt(s))}</text>${ticks}</svg>`;
}
function capMonthStack(bmt,keys,label){ /* stacked monthly bars, needs by_month_type (filled from the next sync) */
  const ms=[...new Set(Object.keys(bmt||{}).map(k=>k.split("|")[0]))].sort().slice(-24);if(!ms.length)return "";
  const tot=m=>keys.reduce((s,k)=>s+(bmt[m+"|"+k]||0),0),max=Math.max(...ms.map(tot),1),W=640,h=150,bw=(W-40)/ms.length,L=CAPL();
  return `<svg class="chart" viewBox="0 0 ${W} ${h+18}" role="img" aria-label="${esc(label)}">${ms.map((m,i)=>{let y=h;return keys.map(k=>{const v=bmt[m+"|"+k]||0,hh=(h-16)*v/max;y-=hh;return v?`<rect x="${20+i*bw+2}" y="${y}" width="${bw-4}" height="${hh}" fill="${CAPC[k]}"><title>${esc(m+" · "+L[k]+": "+fmt(v))}</title></rect>`:""}).join("")+(i%Math.ceil(ms.length/8)===0||i===ms.length-1?`<text x="${20+i*bw+bw/2}" y="${h+14}" text-anchor="middle" class="cx">${esc(m.slice(2).replace("-","."))}</text>`:"")}).join("")}</svg>${capLegend(keys)}`;
}
function capVisual(C){
  const D=C.oak.degree||{},R=C.oak.rank||{},d4=D["4"]||{},r4=R["4"]||{};
  const bt=(o,k)=>((o||{}).by_type||{})[k]||0,ft=(o,f,t)=>((o||{}).by_field_type||{})[f+"|"+t]||0,tot=k=>(D[k]||{}).total||0,rtot=k=>(R[k]||{}).total||0;
  const DK=["PhD","DSc"],RK=["Dotsent","Professor","Katta ilmiy xodim"],keys=CAPV.mode==="deg"?DK:CAPV.mode==="rank"?RK:DK.concat(RK);
  const fields=[...new Set(Object.keys(d4.by_field||{}).concat(Object.keys(r4.by_field||{})))];
  let rows=fields.map(f=>{const v={};for(const k of DK)v[k]=ft(d4,f,k);for(const k of RK)v[k]=ft(r4,f,k);const t=keys.reduce((s,k)=>s+v[k],0);return {f,code:capFieldCode(f),v,tot:t}}).filter(r=>r.tot);
  rows.sort(CAPV.sort==="name"?(a,b)=>(a.code||"99").localeCompare(b.code||"99"):CAPV.sort==="dsc"?(a,b)=>pct(b.v.DSc,b.v.PhD+b.v.DSc)-pct(a.v.DSc,a.v.PhD+a.v.DSc):(a,b)=>b.tot-a.tot);
  /* journals per field: active OAK journals carrying the field code */
  const jcount={};for(const j of DATA)if(j.t!=="I"&&j.st!=="r")for(const c of (j._activeCodes||[]))jcount[c]=(jcount[c]||0)+1;
  const deg=rows.filter(r=>r.v.PhD+r.v.DSc>=20);
  const dscShare=[...deg].sort((a,b)=>pct(b.v.DSc,b.v.PhD+b.v.DSc)-pct(a.v.DSc,a.v.PhD+a.v.DSc)).slice(0,12).map(r=>({l:r.f.replace(/ fanlari$| fanlar$/,""),v:pct(r.v.DSc,r.v.PhD+r.v.DSc),t:pct(r.v.DSc,r.v.PhD+r.v.DSc)+"%",c:CAPC.DSc}));
  const jper=deg.filter(r=>r.code&&jcount[r.code]).map(r=>({l:r.f.replace(/ fanlari$| fanlar$/,""),v:100*jcount[r.code]/(r.v.PhD+r.v.DSc),t:(Math.round(1000*jcount[r.code]/(r.v.PhD+r.v.DSc))/10)+" ("+jcount[r.code]+")",c:"#34c759"})).sort((a,b)=>a.v-b.v).slice(0,12);
  const seg=(id,opts,cur)=>`<div class="seg" role="group" data-capctl="${id}">${opts.map(([v,l])=>`<button type="button" data-v="${v}" aria-pressed="${cur===v}">${esc(l)}</button>`).join("")}</div>`;
  return `<div class="cap-grid">
   <div class="card"><h3>${tr(["Ilmiy darajalar tarkibi","Структура учёных степеней","Degrees by type"])}</h3>${capDonut(DK.map(k=>[k,bt(d4,k)]),{label:"degrees",center:tr(["daraja","степеней","degrees"])})}</div>
   <div class="card"><h3>${tr(["Ilmiy unvonlar tarkibi","Структура учёных званий","Ranks by type"])}</h3>${capDonut(RK.map(k=>[k,bt(r4,k)]),{label:"ranks",center:tr(["unvon","званий","ranks"])})}</div>
  </div>
  <div class="card"><h3>${tr(["Ko‘rib chiqish holati","Статус рассмотрения","Review status"])}</h3>${capStatus([[tr(["Ilmiy darajalar","Учёные степени","Degrees"]),{ok:tot("4"),rev:tot("1"),sus:tot("2"),rej:tot("3")}],[tr(["Ilmiy unvonlar","Учёные звания","Ranks"]),{ok:rtot("4"),rev:rtot("1"),sus:rtot("2"),rej:rtot("3")}]])}
   <p class="note">${tr(["OAK ochiq reyestrining to‘rt holati bo‘yicha (04.01.2025 dan).","По четырём статусам открытого реестра ВАК (с 04.01.2025).","Across the four statuses of the OAK open registry (since 04.01.2025)."])}</p></div>
  <div class="card"><div class="cap-head"><h3>${tr(["Fan tarmoqlari bo‘yicha taqsimot","Распределение по отраслям","Distribution by field"])}</h3><div class="cap-ctl">${seg("mode",[["all",tr(["Hammasi","Все","All"])],["deg",tr(["Darajalar","Степени","Degrees"])],["rank",tr(["Unvonlar","Звания","Ranks"])]],CAPV.mode)}${seg("norm",[["0",tr(["Soni","Число","Count"])],["1","%"]],CAPV.norm?"1":"0")}${seg("sort",[["total",tr(["Ko‘pi","Больше","Largest"])],["dsc",tr(["DSc ulushi","Доля DSc","DSc share"])],["name",tr(["Shifr","Шифр","Code"])]],CAPV.sort)}</div></div>
   ${capLegend(keys)}${capStacked(rows,keys,CAPV.norm)}<p class="note">${tr(["Qatorni bosing — shu tarmoq bo‘yicha OAK jurnallari ochiladi.","Нажмите строку — откроются журналы ВАК этой отрасли.","Click a row to open the OAK journals of that field."])}</p></div>
  <div class="cap-grid">
   <div class="card"><h3>${tr(["DSc ulushi (darajalar ichida)","Доля DSc среди степеней","DSc share of degrees"])}</h3>${capRatios(dscShare)}<p class="note">${tr(["Kamida 20 ta daraja tasdiqlangan tarmoqlar.","Отрасли с не менее чем 20 степенями.","Fields with at least 20 degrees."])}</p></div>
   <div class="card"><h3>${tr(["100 ta darajaga OAK jurnallari","Журналов ВАК на 100 степеней","OAK journals per 100 degrees"])}</h3>${capRatios(jper)}<p class="note">${tr(["Eng kam ta’minlangan 12 tarmoq; qavsda — aktiv OAK jurnallari soni. Past qiymat — nashr uchun raqobat yuqori.","12 наименее обеспеченных отраслей; в скобках — число активных журналов ВАК. Низкое значение — выше конкуренция за публикацию.","The 12 least-served fields; in brackets, active OAK journals. A low value means more competition for publication."])}</p></div>
  </div>
  <div class="card"><h3>${tr(["Jamg‘arma dinamika (tasdiqlangan darajalar)","Накопительная динамика (утверждённые степени)","Cumulative approved degrees"])}</h3>${capCumulative(Object.entries(d4.by_month||{}).sort(),"cumulative degrees")}
   ${d4.by_month_type?`<h4>${tr(["Oylar bo‘yicha: PhD va DSc","По месяцам: PhD и DSc","By month: PhD and DSc"])}</h4>${capMonthStack(d4.by_month_type,DK,"degrees by month and type")}`:""}
   ${r4.by_month_type?`<h4>${tr(["Oylar bo‘yicha unvonlar","Звания по месяцам","Ranks by month"])}</h4>${capMonthStack(r4.by_month_type,RK,"ranks by month and type")}`:""}</div>`;
}
const _renderCapacity9=renderCapacity;
renderCapacity=function(){
  _renderCapacity9();const el=$("#docSC"),C=(META.side||{}).capacity;if(!el||!C||!C.oak)return;
  const first=el.querySelector(".card");const box=document.createElement("div");box.className="cap-visual";box.innerHTML=capVisual(C);
  if(first&&first.nextSibling)first.parentNode.insertBefore(box,first.nextSibling);else el.appendChild(box);
};
document.addEventListener("click",e=>{const b=e.target.closest("[data-capctl] button");if(!b)return;const k=b.parentElement.dataset.capctl,v=b.dataset.v;
  if(k==="mode")CAPV.mode=v;else if(k==="norm")CAPV.norm=v==="1";else if(k==="sort")CAPV.sort=v;const y=window.scrollY;renderCapacity();window.scrollTo(0,y)});
document.addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.matches(".st-row[data-capcode]")){e.preventDefault();e.target.click()}});
