/* 3D surfaces of the imrad-pde pages (source: tools/imrad_pde/surf.js). surface() is pure: build_page.py runs it with Node for the picture
   inside the page, the browser runs the same function when the reader turns it.
   d: nx, ny, z (0..1000, row by row; null = no cell), optional x (0..1000 per column or per vertex) and y (0..1000 per row or per vertex), s (box sides), xt/yt/zt ([place 0..1, label]), xl/yl/zl,
   c (extra curves: {c: class, p: [[x, y, z], ...]}), k (row drawn as a highlighted curve). */
function surface(d, az, el) {
  const W = d.w || 460, H = d.h || 330, r = Math.PI / 180, ca = Math.cos(az * r), sa = Math.sin(az * r), ce = Math.cos(el * r), se = Math.sin(el * r), [sx, sy, sz] = d.s;
  const R = Math.hypot(sx, sy) / 2, K = Math.min((W - (W < 400 ? 74 : 118)) / (2 * R), (H - (W < 400 ? 66 : 74)) / (sz * ce + 2 * R * se)), cx = W / 2 + 8, cy = H / 2 - 3;
  const Q = (x, y, z) => { x = (x - .5) * sx; y = (y - .5) * sy; z = (z - .5) * sz; return [cx + K * (x * ca - y * sa), cy - K * (z * ce + (x * sa + y * ca) * se)]; };
  const n = v => v.toFixed(1), ln = (a, b, c) => { const p = Q(...a), q = Q(...b); return `<path class="${c}" d="M${n(p[0])} ${n(p[1])}L${n(q[0])} ${n(q[1])}"/>`; };
  const fx = sa > 0 ? 1 : 0, fy = ca > 0 ? 1 : 0, ex = 1 - fx, ey = 1 - fy; let o = "";
  for (const [v] of d.xt) o += ln([v, 0, 0], [v, 1, 0], "gr") + ln([v, fy, 0], [v, fy, 1], "gr");
  for (const [v] of d.yt) o += ln([0, v, 0], [1, v, 0], "gr") + ln([fx, v, 0], [fx, v, 1], "gr");
  for (const [v] of d.zt) o += ln([fx, 0, v], [fx, 1, v], "gr") + ln([0, fy, v], [1, fy, v], "gr");
  const { nx, ny, z } = d, at = (i, j) => { const k = j * nx + i, v = z[k]; return v === null ? null : [d.x ? d.x[d.x.length > nx ? k : i] / 1000 : i / (nx - 1), d.y ? d.y[d.y.length > ny ? k : j] / 1000 : j / (ny - 1), v / 1000]; };
  const cells = [];
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; if (v.includes(null)) continue;
    const m = k => (v[0][k] + v[1][k] + v[2][k] + v[3][k]) / 4, p = v.map(a => Q(...a).map(t => Math.round(t * 10)));
    cells.push([(m(0) - .5) * sx * sa + (m(1) - .5) * sy * ca, `<path class="s${Math.min(9, Math.max(0, Math.floor(m(2) * 10)))}" d="M${p[0][0]} ${p[0][1]}l${[1, 2, 3].map(k => p[k][0] - p[k - 1][0] + " " + (p[k][1] - p[k - 1][1])).join(" ")}z"/>`]);
  }
  cells.sort((a, b) => b[0] - a[0]);
  o += `<g class="sf" transform="scale(.1)">${cells.map(c => c[1]).join("")}</g>`;
  const pl = (p, c) => `<polyline class="ln ${c}" points="${p.map(a => Q(...a).map(n).join()).join(" ")}"/>`;
  for (const q of d.c || []) o += pl(q.p, q.c);
  if (d.k !== undefined) o += pl(Array.from({ length: nx }, (_, i) => at(i, d.k)).filter(Boolean), "now");
  o += ln([0, ey, 0], [1, ey, 0], "ax") + ln([ex, 0, 0], [ex, 1, 0], "ax");
  const lc = Q(fx, ey, 0)[0] < Q(ex, fy, 0)[0] ? [fx, ey] : [ex, fy]; o += ln([...lc, 0], [...lc, 1], "ax");
  const lab = (f, g, t, k, c) => { const a = Q(...f), b = Q(...g), dx = a[0] - b[0], dy = a[1] - b[1], s = Math.hypot(dx, dy) || 1, X = a[0] + dx / s * k, Y = a[1] + dy / s * k, u = dx / s; return `<text class="${c}" x="${n(X)}" y="${n(Y + 4 + 3 * Math.abs(dy / s))}" text-anchor="${u > .5 ? "start" : u < -.5 ? "end" : "middle"}">${t}</text>`; };
  const free = (f, g) => { const a = Q(...f), b = Q(...g), s = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, X = a[0] + (a[0] - b[0]) / s * 9, Y = a[1] + (a[1] - b[1]) / s * 9; return !d.zt.some(([v]) => { const p = Q(...lc, v); return X < p[0] + 8 && Math.abs(Y - p[1]) < 15; }); };
  for (const [v, t] of d.xt) if (free([v, ey, 0], [v, fy, 0])) o += lab([v, ey, 0], [v, fy, 0], t, 9, "tk");
  for (const [v, t] of d.yt) if (free([ex, v, 0], [fx, v, 0])) o += lab([ex, v, 0], [fx, v, 0], t, 9, "tk");
  let py = Infinity;   // seen from above the numbers of the vertical axis run together: only those with room are written
  for (const [v, t] of d.zt) { const p = Q(...lc, v); if (py - p[1] < 11) continue; py = p[1]; o += `<text class="tk" x="${n(p[0] - 7)}" y="${n(p[1] + 4)}" text-anchor="end">${t}</text>`; }
  o += lab([.5, ey, 0], [.5, fy, 0], d.xl, W < 400 ? 24 : 32, "tx") + lab([ex, .5, 0], [fx, .5, 0], d.yl, W < 400 ? 24 : 32, "tx");
  const t = Q(...lc, 1); return o + `<text class="tx" x="4" y="16">${d.zl}</text>`;
}
/* CSV quality checker and country explorer of the imrad pages (source: tools/imrad/check.js). No inline styles or handlers: the page's CSP is 'self' only.
   csvParse() and csvCheck() are pure; tests/test_imrad_page.py runs them with Node and compares the result with pandas. The file is read in the browser and sent nowhere. */
function csvParse(t){
  if(t.charCodeAt(0)===0xFEFF)t=t.slice(1);
  const head=[];let q=false,ln="";for(const c of t){if(c==='"')q=!q;if((c==="\n"||c==="\r")&&!q){if(ln.trim())head.push(ln);ln="";if(head.length>9)break}else ln+=c}if(ln.trim()&&head.length<10)head.push(ln);
  const cnt=(l,d)=>{let k=0,u=false;for(const c of l){if(c==='"')u=!u;else if(c===d&&!u)k++}return k};
  let d=",",best=-1;for(const x of[",",";","\t","|"]){const v=head.map(l=>cnt(l,x)),m=v[0];if(!m)continue;const s=v.filter(k=>k===m).length/v.length*100+Math.min(m,50)/100;if(s>best){best=s;d=x}}
  const R=[];let r=[],f="",u=false;
  for(let i=0;i<t.length;i++){const c=t[i];
    if(u){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else u=false}else f+=c}
    else if(c==='"'&&f==="")u=true;else if(c===d){r.push(f);f=""}
    else if(c==="\n"||c==="\r"){if(c==="\r"&&t[i+1]==="\n")i++;r.push(f);f="";if(r.length>1||r[0].trim()!=="")R.push(r);r=[]}else f+=c}
  if(f!==""||r.length){r.push(f);if(r.length>1||r[0].trim()!=="")R.push(r)}
  return{d,rows:R};
}
function csvCheck(t){
  const{d,rows}=csvParse(t);if(rows.length<2)return{empty:true};
  const H=rows[0].map(x=>x.trim()),B=rows.slice(1),n=B.length,m=H.length,F=[],C=[],add=(k,v,lv)=>F.push({k,v,lv});
  const NA=new Set(["","na","n/a","nan","null","none","-","—",".","..","#n/a","?"]),num=/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i,com=/^[+-]?\d+,\d+$/,date=/^(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[./]\d{1,2}[./]\d{2,4})([ T]\d{1,2}:\d{2}(:\d{2})?.*)?$/;
  const qt=(s,p)=>{const i=(s.length-1)*p,a=Math.floor(i);return s[a]+(s[Math.min(a+1,s.length-1)]-s[a])*(i-a)};
  const bad=H.filter((h,i)=>!h||H.indexOf(h)!==i);if(bad.length)add("name",{x:[...new Set(bad.map(x=>x||'""'))].slice(0,5).join(", ")},2);
  let rag=0,first=0;B.forEach((r,i)=>{if(r.length!==m){rag++;if(!first)first=i+2}});if(rag)add("rag",{n:rag,i:first},2);
  const S=new Set();let dup=0;for(const r of B){const k=JSON.stringify(r);if(S.has(k))dup++;else S.add(k)}if(dup)add("dup",{n:dup},2);
  for(let j=0;j<m;j++){
    const c={name:H[j]||`#${j+1}`,miss:0,type:"emp"},V=[],T=[],U=new Map();let nn=0,nc=0,nd=0;
    const iso=B.every(r=>/^([A-Z]{2})?$/.test((r[j]||"").trim()));   // a column of two-letter codes: NA is Namibia there, not a gap
    for(const r of B){const s=(r[j]===undefined?"":r[j]).trim();if(NA.has(s.toLowerCase())&&!(iso&&s)){c.miss++;continue}U.set(s,(U.get(s)||0)+1);if(num.test(s)){nn++;V.push(+s);T.push(s)}else if(com.test(s)){nc++;V.push(+s.replace(",","."));T.push(s)}else{if(date.test(s))nd++;V.push(NaN);T.push(s)}}
    const N=T.length;c.uniq=U.size;c.vals=null;
    if(N){
      const k=nn+nc;
      if(k===N)c.type="num";else if(nd===N)c.type="date";else if(k>=.5*N){c.type="mix";const o=[...U.keys()].filter(s=>!num.test(s)&&!com.test(s));add("mix",{c:c.name,n:N-k,x:o.slice(0,3).join(", ")},2)}else c.type="txt";
      if(nc&&nc>=.2*k)add("comma",{c:c.name},2);
      if(U.size===1&&N>1)add("cons",{c:c.name},1);
      if(c.type==="num"||c.type==="mix"){
        const s=V.filter(x=>!isNaN(x)).sort((a,b)=>a-b),md=qt(s,.5),dv=s.map(x=>Math.abs(x-md)).sort((a,b)=>a-b),mad=1.4826*qt(dv,.5);c.min=s[0];c.med=md;c.max=s[s.length-1];
        for(const z of[-99,-999,-9999,9999,99999]){const q=s.filter(x=>x===z).length;if(q>1&&(z===c.min||z===c.max)&&Math.abs(z)>5*Math.max(1,Math.abs(md)))add("code",{c:c.name,x:z,n:q},2)}
        c.out=mad>0&&U.size>10?s.filter(x=>Math.abs(x-md)>3*mad).length:0;if(c.out)add("out",{c:c.name,n:c.out},0);
        if(/%|percent|share|rate|foiz|ulush|доля|процент/i.test(c.name)){const q=s.filter(x=>x<0||x>100).length;if(q&&q<.2*s.length)add("neg",{c:c.name,n:q},1)}
        if(c.type==="num"){c.vals=new Float64Array(n).fill(NaN);let i=0;B.forEach((r,g)=>{const q=(r[j]===undefined?"":r[j]).trim();if(!NA.has(q.toLowerCase()))c.vals[g]=V[i++]})}
      }
      if(c.type==="txt"&&U.size<=2000){const g=new Map();for(const s of U.keys()){const k=s.toLowerCase().replace(/[\s._-]+/g," ").replace(/[‘’ʻʼ`´']/g,"'");g.set(k,[...(g.get(k)||[]),s])}const o=[...g.values()].filter(a=>a.length>1);if(o.length)add("vary",{c:c.name,x:o.slice(0,3).map(a=>a.slice(0,3).join(" / ")).join("; ")},1)}
      if(!c.miss&&U.size===n&&n>2&&c.type!=="num")add("id",{c:c.name},0);
    }
    if(c.miss)add("miss",{c:c.name,p:c.miss/n},c.miss/n>.2?1:0);C.push(c);
  }
  const Q=C.filter(c=>c.vals&&c.uniq>5);
  for(let a=0;a<Q.length&&a<40;a++)for(let b=a+1;b<Q.length&&b<40;b++){let k=0,sx=0,sy=0,xx=0,yy=0,xy=0;const X=Q[a].vals,Y=Q[b].vals;for(let i=0;i<n;i++){const x=X[i]-Q[a].med,y=Y[i]-Q[b].med;if(x===x&&y===y){k++;sx+=x;sy+=y;xx+=x*x;yy+=y*y;xy+=x*y}}const r=(k*xy-sx*sy)/Math.sqrt((k*xx-sx*sx)*(k*yy-sy*sy));if(k>10&&Math.abs(r)>.995)add("same",{a:Q[a].name,b:Q[b].name,r},1)}
  C.forEach(c=>{delete c.vals});F.sort((a,b)=>b.lv-a.lv);return{d,n,m,cols:C,found:F};
}
if(typeof document!=="undefined")(()=>{
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]);
  const lazy=(()=>{let p;return()=>p||(p=fetch("imrad-data.csv").then(r=>{if(!r.ok)throw new Error(r.status);return r.text()}).catch(e=>{p=null;throw e}))})();
  // the checker
  const K=document.getElementById("csv");
  if(K){
    const T=JSON.parse(K.dataset.t),O=K.querySelector("#csv-o"),I=K.querySelector("#csv-f"),MAX=30*1048576,nf=v=>{const a=Math.abs(v);return(a>=1e6||(a&&a<.001)?v.toExponential(2):String(+v.toPrecision(5))).replace(".",T.dec).replace("-","−")},gr=v=>String(v).replace(/\B(?=(\d{3})+$)/g,T.dec==="."?",":"\u00a0"),pc=v=>(100*v>=.1||!v?(100*v).toFixed(1):"<0.1").replace(".",T.dec)+"%",sub=(s,o)=>s.replace(/\{(\w+)\}/g,(_,k)=>o[k]===undefined?"":o[k]);
    O.innerHTML="";
    const say=t=>{O.innerHTML=`<p>${esc(t)}</p>`};
    const show=(t,enc)=>{
      const r=csvCheck(t);if(r.empty){say(T.empty);return}
      const fv=v=>Object.fromEntries(Object.entries(v).map(([k,x])=>[k,k==="p"?pc(x):k==="r"?x.toFixed(3).replace(".",T.dec).replace("-","−"):k==="n"||k==="i"?gr(x):String(x)]));
      const L=r.found.filter(f=>f.k!=="miss"&&f.k!=="out"),many=r.found.filter(f=>f.k==="miss"&&f.lv>0);
      const li=[...L,...many].map(f=>`<li class="l${f.lv}">${esc(sub(T.f[f.k],fv(f.v)))}</li>`).join("");
      const rows=r.cols.slice(0,200).map(c=>`<tr><td>${esc(c.name)}</td><td>${T[c.type]}</td><td>${pc(c.miss/r.n)}</td><td>${gr(c.uniq||0)}</td><td>${c.med===undefined?"":`${nf(c.min)} · ${nf(c.med)} · ${nf(c.max)}`}</td><td>${c.out===undefined?"":gr(c.out)}</td></tr>`).join("");
      O.innerHTML=`<p class="cv">${esc(sub(T.head,{r:gr(r.n),c:gr(r.m),d:r.d==="\t"?T.tab:`“${r.d}”`,k:enc}))}</p>${li?`<ul class="fl">${li}</ul>`:`<p>${esc(T.ok)}</p>`}<div class="tblw" tabindex="0" role="group" aria-label="${esc(T.title)}"><table><thead><tr>${["col","type","miss","uniq","range","out"].map(k=>`<th>${esc(T[k])}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>`;
    };
    I.addEventListener("change",()=>{
      const f=I.files[0];if(!f)return;if(f.size>MAX){say(T.big);return}say(T.load);
      f.arrayBuffer().then(b=>{let t,k="UTF-8";try{t=new TextDecoder("utf-8",{fatal:true}).decode(b)}catch(e){k="Windows-1251";t=new TextDecoder("windows-1251").decode(b)}setTimeout(()=>{try{show(t,k)}catch(e){say(sub(T.fail,{e:e.message}))}I.value=""},20)}).catch(e=>say(sub(T.fail,{e:e.message})));
    });
    K.querySelector("#csv-s").addEventListener("click",()=>{say(T.load);lazy().then(t=>setTimeout(()=>show(t,"UTF-8"),20)).catch(e=>say(sub(T.fail,{e:e.message})))});
  }
  // the explorer
  const X=document.getElementById("exp");
  if(X){
    const T=JSON.parse(X.dataset.t),O=X.querySelector("#exp-o"),S=X.querySelector("#exp-c"),v1=v=>v.toFixed(1).replace(".",T.dec);let D=null;
    const parse=t=>{const R=csvParse(t).rows,h=R[0],i=k=>h.indexOf(k),g=(r,k)=>r[i(k)]===""?null:+r[i(k)],M=new Map();for(const r of R.slice(1)){const k=r[i("iso3")];if(!M.has(k))M.set(k,[]);M.get(k).push({y:+r[i("year")],u:g(r,"yu"),r:r[i("real")]==="1",f:g(r,"flfp"),n:g(r,"flfp_ne")})}return M};
    const plot=(P,ttl,ser,dots,key)=>{const W=380,H=250,l=40,b=30,t=30,rr=12,vs=P.flatMap(p=>[ser(p),...dots.map(d=>d(p))]).filter(v=>v!==null);if(!vs.length)return"";let hi=Math.max(...vs),st=hi>60?20:hi>30?10:hi>12?5:2;hi=Math.min(100,Math.ceil(hi*1.04/st)*st);const x=y=>l+(y-1999.5)/25*(W-l-rr),y=v=>H-b-v/hi*(H-b-t);let o="";
      for(let v=0;v<=hi;v+=st)o+=`<path class="gr" d="M${l} ${y(v).toFixed(1)}H${W-rr}"/><text class="tk" x="${l-6}" y="${(y(v)+4).toFixed(1)}" text-anchor="end">${v}</text>`;
      for(const v of[2000,2005,2010,2015,2020,2024])o+=`<text class="tk" x="${x(v).toFixed(1)}" y="${H-b+18}" text-anchor="middle">${v}</text>`;
      let d="",on=false;for(const p of P){const v=ser(p);if(v===null){on=false;continue}d+=`${on?"L":"M"}${x(p.y).toFixed(1)} ${y(v).toFixed(1)}`;on=true}o+=`<path class="ln c2 da" d="${d}"/>`;
      dots.forEach((f,j)=>{for(const p of P){const v=f(p);if(v!==null)o+=j?"":key?`<rect class="dt c3" x="${(x(p.y)-4).toFixed(1)}" y="${(y(v)-4).toFixed(1)}" width="8" height="8"/>`:`<circle class="dt c1" cx="${x(p.y).toFixed(1)}" cy="${y(v).toFixed(1)}" r="4.8"/>`}});
      const k=key?`<rect class="dt c3" x="${W-150}" y="9" width="8" height="8"/>`:`<circle class="dt c1" cx="${W-146}" cy="13" r="4.8"/>`;
      return`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(ttl)}">${o}<text class="tx b" x="6" y="17">${esc(ttl)}</text>${k}<text class="tx" x="${W-136}" y="17">${esc(key?T.nat:T.real)}</text></svg>`};
    const draw=()=>{const P=D.get(S.value)||[],U=P.filter(p=>p.u!==null),R=U.filter(p=>p.r),z=R[R.length-1];
      if(!U.length){O.innerHTML=`<p>${esc(T.none)}</p>`;return}
      const s=(z?T.sum:T.sum0).replace("{n}",U.length).replace("{r}",R.length).replace("{v}",z?v1(z.u):"").replace("{y}",z?z.y:"");
      O.innerHTML=`<p class="cv">${esc(s)}</p><div class="tri duo">${plot(P,T.yu,p=>p.u,[p=>p.r?p.u:null])}${plot(P,T.fl,p=>p.f,[p=>p.n],true)}</div><p class="cn">– – ${esc(T.model)}</p>`};
    let busy=false;const go=()=>{if(D){draw();return}if(busy)return;busy=true;O.innerHTML=`<p>${esc(T.load)}</p>`;lazy().then(t=>{D=parse(t);draw()}).catch(()=>{O.innerHTML=`<p>${esc(T.fail)}</p>`}).finally(()=>{busy=false})};
    O.innerHTML="";S.addEventListener("change",go);
    if("IntersectionObserver"in window){const w=new IntersectionObserver(e=>{if(e.some(x=>x.isIntersecting)){w.disconnect();go()}},{rootMargin:"200px"});w.observe(X)}else go();
  }
})();
// shared with the imrad-pde pages (tools/imrad_pde/calc.js)
if(typeof document!=="undefined")(()=>{
  // 3D surfaces: drag or use the sliders to turn; the time slider moves the highlighted slice
  document.querySelectorAll(".tr3").forEach(b=>{
    const T=JSON.parse(b.dataset.t),V=[...b.querySelectorAll("svg.v3")].map(s=>[s,JSON.parse(s.dataset.s)]),a0=+b.dataset.az,e0=+b.dataset.el;let az=a0,el=e0,q=0;
    // a long axis title turned to the side stays inside the picture, and below the numbers of its axis
    const fit=s=>{const{width:w,height:h}=s.viewBox.baseVal,T=[...s.querySelectorAll("text")].map(t=>{const b=t.getBBox();return{t,b,k:Math.max(2-b.x,0)+Math.min(w-2-b.x-b.width,0)}});
      for(const{t,b,k}of T){if(k)t.setAttribute("x",+t.getAttribute("x")+k);if(!t.classList.contains("tx"))continue;
        const low=Math.max(...T.filter(o=>o.t!==t&&o.b.x+o.k<b.x+k+b.width&&o.b.x+o.k+o.b.width>b.x+k&&o.b.y<b.y+b.height-3&&o.b.y+o.b.height>b.y+3).map(o=>o.b.y+o.b.height-3));
        if(low>b.y)t.setAttribute("y",+t.getAttribute("y")+Math.min(low-b.y,h-2-b.y-b.height))}};
    const put=()=>{q=0;for(const[s,d]of V){s.innerHTML=surface(d,az,el);fit(s)}},draw=()=>{if(!q)q=requestAnimationFrame(put)};
    const box=document.createElement("div");box.className="c3d";
    const mk=(t,lo,hi,get,set)=>{const l=document.createElement("label"),i=document.createElement("input");i.type="range";i.min=lo;i.max=hi;i.value=get();i.addEventListener("input",()=>{set(+i.value);draw()});l.append(t,i);box.append(l);return i};
    const A=mk(T.az,-180,180,()=>az,v=>{az=v}),E=mk(T.el,5,85,()=>el,v=>{el=v}),R=document.createElement("button");
    const turn=(a,e)=>{az=((a+540)%360)-180;el=Math.min(85,Math.max(5,e));A.value=az;E.value=el;draw()};
    R.type="button";R.textContent=T.rs;R.addEventListener("click",()=>turn(a0,e0));box.append(R);
    for(const[s]of V){
      let p=null;s.classList.add("on");
      s.addEventListener("pointerdown",e=>{p=[e.clientX,e.clientY,az,el];s.setPointerCapture(e.pointerId)});
      s.addEventListener("pointermove",e=>{if(p)turn(p[2]+(e.clientX-p[0])*.5,e.pointerType==="touch"?p[3]:p[3]+(e.clientY-p[1])*.4)});
      for(const n of["pointerup","pointercancel"])s.addEventListener(n,()=>{p=null});
    }
    const sl=b.querySelector(".sl3");
    if(sl){
      const D=JSON.parse(sl.dataset.e),l=document.createElement("label"),i=document.createElement("input"),o=document.createElement("output"),f=x=>x.replace(".",D.dec);
      sl.classList.add("c3d");i.type="range";i.min=0;i.max=D.t.length-1;i.value=0;l.append(D.w,i);sl.append(l,o);
      const say=()=>{const k=+i.value;for(const[,d]of V)d.k=k;o.textContent=D.t[k]+D.b.map((v,j)=>`; β = ${v}: max u = ${f(D.top[j][k])}`).join("");i.setAttribute("aria-valuetext",o.textContent)};
      i.addEventListener("input",()=>{say();draw()});say();
    }
    b.append(box);
  });
  // wide formulas and tables: the full column first (class out), then smaller type for a formula (down to 76%), then sideways scrolling with a shaded edge and keyboard access
  const S=[...document.querySelectorAll(".eq,.tblw,.pde pre")],edge=e=>e.classList.toggle("sc",e.scrollWidth-e.clientWidth-e.scrollLeft>3);
  const wide=(e,o)=>{e.classList.toggle("out",o);const c=e.previousElementSibling;if(c&&c.classList.contains("tc"))c.classList.toggle("out",o)};
  const fit=()=>S.forEach(e=>{
    if(e.parentNode.localName==="article"&&e.localName==="div"){e.style.fontSize="";wide(e,false);if(e.scrollWidth>e.clientWidth)wide(e,true)}
    if(e.classList.contains("eq")){e.style.fontSize="";const k=e.clientWidth/e.scrollWidth;if(k<.995)e.style.fontSize=Math.max(.76,k*.985)+"em"}
    if(e.scrollWidth>e.clientWidth+1)e.tabIndex=0;else e.removeAttribute("tabindex");edge(e);
  });
  S.forEach(e=>e.addEventListener("scroll",()=>edge(e),{passive:true}));
  let W=0;const rs=()=>{if(innerWidth!==W){W=innerWidth;fit()}};addEventListener("load",()=>document.fonts.ready.then(fit));addEventListener("resize",rs);
  // contents: the current section is marked in both lists; the list beside the text follows the reader, unless the reader is in it
  const L=new Map(),D=document.querySelector(".mtoc"),N=document.querySelector(".stoc>ul"),M=D&&D.querySelector("ul");
  document.querySelectorAll(".stoc a,.mtoc a").forEach(a=>{const i=a.getAttribute("href").slice(1);L.set(i,[...(L.get(i)||[]),a])});
  const H=[...L.keys()].map(i=>document.getElementById(i)).filter(Boolean),bar=document.querySelector("nav.top");
  const show=(n,x)=>{const t=x.getBoundingClientRect(),b=n.getBoundingClientRect(),z=b.height/n.offsetHeight||1;if(t.top<b.top+20||t.bottom>b.bottom-20)n.scrollTop+=(t.top-b.top)/z-n.clientHeight/2};
  let tick=0,now="";
  const cur=()=>{tick=0;let c=H[0];const y=bar.getBoundingClientRect().bottom+60;for(const h of H)if(h.getBoundingClientRect().top<y)c=h;if(!c||c.id===now)return;
    for(const a of L.get(now)||[])a.removeAttribute("aria-current");now=c.id;for(const a of L.get(now)){a.setAttribute("aria-current","true");if(N&&N.contains(a)&&N.offsetHeight&&!N.matches(":hover"))show(N,a)}};
  addEventListener("scroll",()=>{if(!tick)tick=requestAnimationFrame(cur)},{passive:true});cur();
  addEventListener("pde:layout",()=>{fit();now&&L.get(now).forEach(a=>a.removeAttribute("aria-current"));now="";cur()});   // text size, line length or contents changed (look.js)
  if(D){
    D.addEventListener("toggle",()=>{if(D.open&&L.get(now))show(M,L.get(now).find(a=>M.contains(a)))});
    M.addEventListener("click",e=>{if(e.target.closest("a"))D.open=false});
    document.addEventListener("click",e=>{if(D.open&&!D.contains(e.target))D.open=false});
    D.addEventListener("keydown",e=>{if(e.key==="Escape"&&D.open){D.open=false;D.querySelector("summary").focus()}});
  }
})();
