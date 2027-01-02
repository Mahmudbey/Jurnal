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
/* Calculator, 3D controls and reading aids of the imrad-pde pages (source: tools/imrad_pde/calc.js). No inline styles or handlers: the page's CSP is 'self' only.
   critical() holds the page's formulas for beta_F, sigma*, beta_S and the conditions of Theorems 2-4; tests/test_imrad_pde_page.py compares it with theory.py. */
function critical(p){
  const {N,m,p:P,q,l,n1,n2,n3,beta:b}=p,th=m+P+q-3,om=P+n1-n2,D=(N+n1)*th+(1-q)*om,A=(1+l)*om+n3-n1,e=1e-9;
  const r={th,om,D,aB:null,gB:null,bF:null,bS:m+P+q-2,sg:null,bad:[],v:"",why:[]};
  const need=(ok,k)=>{if(!ok)r.bad.push(k)};
  need(N>=1&&Number.isInteger(N),"N");need(P>1,"p");need(m+P>2,"mp");need(l>-1,"l");need(b>1,"beta");need(N+n1>0,"n1");need(om>0,"om");need(A>0,"A");
  if(q<1)need(D>0,"D");
  if(r.bad.length){r.v="bad";return r}
  const den=b-1-(1+l)*th;r.sg=den>e?A/den:null;
  if(q>=1){
    r.bF=1+(1+l)*th;const w=m===1&&P===2&&!l&&!n1&&!n2&&!n3;
    r.v=(w?"w":"h")+(Math.abs(b-r.bF)<e?"0":b<r.bF?"-":"+");
    if(r.v==="w-"&&q===1&&b>=1.5)r.v="w?";
    return r;
  }
  r.aB=(N+n1)/D;r.gB=(1-q)/D;r.bF=1+(1+l)*th+(1-q)*A/(N+n1);
  const t2=b>r.bS+e&&(n3-n1)*(1-q)<(b-1)*(N+n1)-e,a=l<=0||l*(m+P-2)<b-r.bS-e;
  r.T4=b>=r.bF-e&&t2&&a;
  if(Math.abs(b-r.bF)<e)r.v="crit";
  else if(b<r.bF){
    if(t2)r.v=a?"T2a":"T2b";   // (a) fails only for l > 0: case (b)
    else{r.v="sub";if(!(b>r.bS+e))r.why.push("bS");if(!((n3-n1)*(1-q)<(b-1)*(N+n1)-e))r.why.push("w")}
  }else{
    const c1=l>=0,c2=n1<=n3;
    r.v=c1&&c2?"T3":"sup";if(!c1)r.why.push("l0");if(!c2)r.why.push("n13");
  }
  return r;
}
if(typeof document!=="undefined")(()=>{
  const $=s=>document.querySelector(s),lang=document.documentElement.lang,out=$("#calc-o"),form=$("#calc-f");
  if(out&&form){
    const T=JSON.parse(out.dataset.t),K=["N","m","p","q","l","n1","n2","n3","beta"];
    const num=(v,d=3)=>v===null?"—":Number(v.toFixed(d)).toLocaleString(lang==="en"?"en-GB":"ru-RU",{maximumFractionDigits:d}).replace("-","−");
    const line=r=>{ // number line: 1, beta_S, beta_F and the chosen beta
      const b=+form.elements.beta.value,hi=Math.max(r.bF,r.bS,b)*1.12,X=v=>20+580*(v-1)/(hi-1),y=46;
      const at=(x,k=30)=>Math.min(600-k,Math.max(20+k,x)).toFixed(1);
      const mk=(v,t,c,up)=>v<1?"":`<path class="ln ${c}" d="M${X(v).toFixed(1)} ${y-9}v18"/><text class="${c}" text-anchor="middle" x="${up?at(X(v),60):X(v).toFixed(1)}" y="${up?24:80}">${t}</text>`;
      const B='<tspan class="it">β</tspan>',S=s=>`<tspan class="sb" dy="4">${s}</tspan>`,gap=X(b)-X(r.bS),bx=r.bS>=1&&Math.abs(gap)<40?X(r.bS)+(gap<0?-40:40):X(b);
      return `<svg class="cl" viewBox="0 0 620 90" role="img" aria-label="${T.axis}"><path class="ax" d="M20 ${y}H600"/><path class="ln" d="M20 ${y-5}v10"/><text class="tk" text-anchor="middle" x="20" y="80">1</text>`+
        mk(r.bS,B+S("S"),"c4",0)+mk(r.bF,B+S("F")+`<tspan dy="-4"> = ${num(r.bF)}</tspan>`,"c1",1)+`<circle class="dt c2" cx="${X(b).toFixed(1)}" cy="${y}" r="6"/><text class="c2" text-anchor="middle" x="${bx.toFixed(1)}" y="80">${B}</text></svg>`;
    };
    const run=()=>{
      const p={};let ok=true;
      for(const k of K){const i=form.elements[k],v=i.value.trim()===""?NaN:Number(i.value);p[k]=v;const g=Number.isFinite(v);ok=ok&&g;i.setAttribute("aria-invalid",String(!g))}
      if(!ok){out.innerHTML=`<p class="cv">${T.empty}</p>`;return}
      const r=critical(p);
      if(r.v==="bad"){out.innerHTML=`<p class="cv">${T.v.bad}</p><ul>${r.bad.map(k=>`<li>${T.bad[k]}</li>`).join("")}</ul>`;return}
      const why=r.why.map(k=>T.why[k]).join("; ");
      const G=[["<i>θ</i>",num(r.th)],["<i>D</i>",num(r.D)],[T.diff,Math.abs(r.th)<1e-9?T.d0:r.th>0?T.dp:T.dm],["<i>α</i><sub>B</sub>, <i>γ</i><sub>B</sub>",r.aB===null?"—":num(r.aB)+"; "+num(r.gB)],["<i>β</i><sub>F</sub>",num(r.bF)],["<i>β</i><sub>S</sub>",num(r.bS)],["<i>σ</i>*(<i>β</i>)",num(r.sg)]];
      out.innerHTML=`<p class="cv">${T.v[r.v]}</p>`+(why?`<p class="cw">${T.whyt} ${why}.</p>`:"")+(r.T4?`<p class="cw">${T.t4.replace("{}",num(r.sg))}</p>`:"")+line(r)+`<dl class="cg">${G.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl>`;
    };
    const press=b=>document.querySelectorAll(".cp button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));
    form.addEventListener("submit",e=>e.preventDefault());
    form.addEventListener("input",()=>{press(null);run()});
    document.querySelectorAll(".cp button").forEach(b=>b.addEventListener("click",()=>{const v=JSON.parse(b.dataset.preset);for(const k of K)form.elements[k].value=v[k]??0;press(b);run()}));
    press(null);run();
  }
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
    if(e.parentNode.localName==="article"&&e.localName==="div"){e.style.fontSize="";wide(e,false);if(e.scrollWidth>e.clientWidth+1)wide(e,true)}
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
