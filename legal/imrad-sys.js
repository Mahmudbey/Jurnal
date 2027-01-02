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
  const near = [], lab = (f, g, t, k, c) => { const a = Q(...f), b = Q(...g), dx = a[0] - b[0], dy = a[1] - b[1], s = Math.hypot(dx, dy) || 1, X = a[0] + dx / s * k, Y = a[1] + dy / s * k, u = dx / s; if (c === "tk") { if (near.some(([p, q]) => Math.abs(p - X) < 26 && Math.abs(q - Y) < 14)) return ""; near.push([X, Y]); } return `<text class="${c}" x="${n(X)}" y="${n(Y + 4 + 3 * Math.abs(dy / s))}" text-anchor="${u > .5 ? "start" : u < -.5 ? "end" : "middle"}">${t}</text>`; };
  const free = (f, g) => { const a = Q(...f), b = Q(...g), s = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, X = a[0] + (a[0] - b[0]) / s * 9, Y = a[1] + (a[1] - b[1]) / s * 9; return !d.zt.some(([v]) => { const p = Q(...lc, v); return X < p[0] + 8 && Math.abs(Y - p[1]) < 15; }); };
  for (const [v, t] of d.xt) if (free([v, ey, 0], [v, fy, 0])) o += lab([v, ey, 0], [v, fy, 0], t, 9, "tk");
  for (const [v, t] of d.yt) if (free([ex, v, 0], [fx, v, 0])) o += lab([ex, v, 0], [fx, v, 0], t, 9, "tk");
  let py = Infinity;   // seen from above the numbers of the vertical axis run together: only those with room are written
  for (const [v, t] of d.zt) { const p = Q(...lc, v); if (py - p[1] < 11) continue; py = p[1]; o += `<text class="tk" x="${n(p[0] - 7)}" y="${n(p[1] + 4)}" text-anchor="end">${t}</text>`; }
  o += lab([.5, ey, 0], [.5, fy, 0], d.xl, W < 400 ? 36 : 42, "tx") + lab([ex, .5, 0], [fx, .5, 0], d.yl, W < 400 ? 36 : 42, "tx");
  const t = Q(...lc, 1); return o + `<text class="tx" x="4" y="16">${d.zl}</text>`;
}
/* Calculator of the imrad-sys pages (source: tools/imrad_sys/calc.js). No inline styles or handlers: the page's CSP is 'self' only.
   critsys() holds the page's formulas and the conditions of Theorems 2-5 and Proposition 2; tests/test_imrad_sys_page.py compares it with theory.py. */
function critsys(p){
  const {N,p:P,n1,n2,n3,b1,a1,b2,a2}=p,m=[p.m1,p.m2],q=[p.q1,p.q2],l=[p.l1,p.l2],e=1e-9,I=[0,1];
  const om=P+n1-n2,r=n3-n1,th=I.map(i=>m[i]+P+q[i]-3),D=I.map(i=>(N+n1)*th[i]+(1-q[i])*om),k=I.map(i=>1+l[i]),De=a1*b2-(1-b1)*(1-a2);
  const o={om,r,th,D,De,bad:[],v:"",why:[],t4:[]},need=(ok,c)=>{if(!ok)o.bad.push(c)};
  need(N>=1&&Number.isInteger(N),"N");need(P>1,"p");need(N+n1>0,"n1");need(om>0,"om");
  for(const i of I){need(q[i]<1,"q"+(i+1));need(m[i]+P>2,"m"+(i+1));need(l[i]>-1,"l"+(i+1));if(q[i]<1)need(D[i]>0,"D"+(i+1))}
  need(b1>=0&&a2>=0&&a1>0&&b2>0,"pow");
  if(o.bad.length){o.v="bad";return o}
  o.a=D.map(d=>(N+n1)/d);o.g=I.map(i=>(1-q[i])/D[i]);o.gam=Math.min(...o.g);o.L=[1+Math.max(th[0],0)-b1,1+Math.max(th[1],0)-a2];
  const bal=(A,B,g)=>[A*(b1-1)+B*a1-k[0]-r*g,A*b2+B*(a2-1)-k[1]-r*g];
  const src=g=>{const x=k[0]+r*g,y=k[1]+r*g;return Math.abs(De)<e?null:[(a1*y+(1-a2)*x)/De,(b2*x+(1-b1)*y)/De]};
  const none=([e1,e2])=>{   // conditions of Theorem 2 that hold
    const [L1,L2]=o.L,c=[];
    if(L1<-e&&e1>e)c.push("au");if(L2<-e&&e2>e)c.push("av");
    if(a1*b2>L1*L2+e||(Math.min(L1,L2)<-e&&Math.max(L1,L2)>=-e)){if(L2>=-e&&Math.max(L2,0)*e1+a1*e2>e)c.push("bv");if(L1>=-e&&Math.max(L1,0)*e2+b2*e1>e)c.push("bu")}
    return c;
  };
  o.E=bal(o.a[0],o.a[1],o.gam);o.e=I.map(i=>-o.E[i]-om*(o.g[i]-o.gam));o.S=src(o.gam);o.k=k.map(v=>v+r*o.gam);
  o.R=De>e&&!l[0]&&!l[1]?[(a1+1-a2)/De,(b2+1-b1)/De]:null;
  const wedge=()=>{const [E1,E2]=o.E,S=o.S;if(b1>=1&&a2>=1)return E1>e&&E2>e;if(De<=e)return false;return !((b1>1&&!(E1>e))||(a2>1&&!(E2>e))||(a2<=1&&!(S[0]<o.a[0]-e))||(b1<=1&&!(S[1]<o.a[1]-e)))};
  let no=none(o.e);const [e1,e2]=o.e,[L1,L2]=o.L,Z=x=>Math.abs(x)<=e;
  const A0=De>e?[(a1+1-a2)/De,(b2+1-b1)/De]:null;
  if(Math.min(...th)>e&&Math.abs(r)<e&&A0&&Math.min(...A0)>e&&e1>e&&e2>e&&Math.abs(th[0]*A0[0]-th[1]*A0[1])<1-e)no.push("c");
  if(!no.length){   // Theorem 4: the critical curve itself
    if(Math.max(...th.map(Math.abs))<e&&De>e&&((L2>e&&Z(L2*e1+a1*e2)&&e2>=-e)||(L1>e&&Z(L1*e2+b2*e1)&&e1>=-e)))no.push("ki");
    if(I.some(i=>th[i]>=-e&&o.g[i]<=o.gam+e&&o.L[i]<-e&&Z(o.e[i])))no.push("kii");
  }
  const yes=[],lo=Math.min(...l)>=-e,rp=r>=-e,r0=Math.abs(r)<e,own=Math.min(b1-q[0],a2-q[1])>=-e,sm=Math.min(b1+a1,b2+a2);
  if(lo&&rp&&own){
    if(b1>=1-e&&a2>=1-e&&(r0||Math.min(...th)>=-e)&&o.E[0]>e&&o.E[1]>e)yes.push("i");
    if(Math.min(...th)>e){const g=Math.max(...o.g),[A,B]=th.map(t=>(1-g*om)/t);if(Math.min(...bal(A,B,g))>e)yes.push("iii")}
    const prof=Math.abs(P-2)<e||Math.abs(q[0]-q[1])<e&&(P<2||sm>=1-e&&(r0||sm>1+e));   // the two exponential profiles of part (ii) exist
    if(Math.max(...th.map(Math.abs))<e&&prof&&De>e&&wedge())yes.push("ii");
  }
  if(b1<=1+e&&a2<=1+e&&De<=e&&r0&&own)yes.push("all");
  o.v=no.length?"blow":yes.includes("all")?"all":yes.length?"global":"open";o.why=no.length?no:yes;
  const inv=om+Math.min(p.s1*th[0],p.s2*th[1]);
  if(inv>e){const g=1/inv,E=bal(p.s1*g,p.s2*g,g);o.t4=none([-E[0],-E[1]])}
  return o;
}
if(typeof document!=="undefined")(()=>{
  const $=s=>document.querySelector(s),lang=document.documentElement.lang,out=$("#calc-o"),form=$("#calc-f");
  if(!out||!form)return;
  const T=JSON.parse(out.dataset.t),K=["N","p","m1","m2","q1","q2","l1","l2","n1","n2","n3","b1","a1","b2","a2","s1","s2"];
  const num=(v,d=3)=>v===null||!Number.isFinite(v)?"–":Number(v.toFixed(d)).toLocaleString(lang==="en"?"en-GB":"ru-RU",{maximumFractionDigits:d}).replace("-","−"),two=v=>v?v.map(x=>num(x)).join("; "):"–";
  const sub=(a,b)=>`<tspan class="it">${a}</tspan><tspan class="sb" dy="4">${b}</tspan><tspan dy="-4">&#8203;</tspan>`;
  const plane=(r,p)=>{   // decay rates (A, B): both sources negligible in the blue area; the box A < a1, B < a2 is what a solution can do
    const M=1.45*Math.max(r.a[0],r.a[1],r.S&&r.S[0]>0&&r.S[1]>0&&Math.max(...r.S)<3*Math.max(...r.a)?Math.max(...r.S):0),X=v=>44+246*v/M,Y=v=>262-246*v/M,F=v=>v.toFixed(1);
    const cut=(P,a,b,c)=>P.flatMap(([x,y],i)=>{const [z,w]=P[(i+1)%P.length],s=a*x+b*y-c,t=a*z+b*w-c,h=s>=0?[[x,y]]:[];if((s>0)!==(t>0)&&s!==t){const k=s/(s-t);h.push([x+k*(z-x),y+k*(w-y)])}return h});
    const box=[[0,0],[M,0],[M,M],[0,M]],G=cut(cut(box,p.b1-1,p.a1,r.k[0]),p.b2,p.a2-1,r.k[1]),pt=P=>P.map(([x,y])=>F(X(x))+","+F(Y(y))).join(" ");
    const ln=(a,b,c,k)=>{   // a x + b y = c inside the box: the two outermost crossings with the four sides
      const h=[],on=v=>v>-1e-9*M&&v<M*(1+1e-9);
      for(const v of [0,M]){if(Math.abs(b)>1e-12&&on((c-a*v)/b))h.push([v,(c-a*v)/b]);if(Math.abs(a)>1e-12&&on((c-b*v)/a))h.push([(c-b*v)/a,v])}
      h.sort((s,t)=>s[0]-t[0]||s[1]-t[1]);const s=h[0],t=h[h.length-1];
      return h.length<2||Math.hypot(s[0]-t[0],s[1]-t[1])<1e-6*M?"":`<polyline class="ln ${k}" points="${pt([s,t])}"/>`};
    const [A,B]=r.a,w=A>.72*M;
    return `<svg class="cl pl" viewBox="0 0 310 304" role="img" aria-label="${T.axis}">`+(G.length>2?`<polygon class="ar ok" points="${pt(G)}"/>`:"")+ln(p.b1-1,p.a1,r.k[0],"c1")+ln(p.b2,p.a2-1,r.k[1],"c2")+
      `<polyline class="ln dsh" points="${pt([[0,B],[A,B],[A,0]])}"/><circle class="dt fgd" cx="${F(X(A))}" cy="${F(Y(B))}" r="4.5"/><text class="tk lb" x="${F(X(A)+(w?-8:8))}" y="${F(Y(B)-8)}" text-anchor="${w?"end":"start"}">(${sub("a",1)}, ${sub("a",2)})</text>`+
      `<path class="ax" d="M44 16V262H290"/><text class="tk" x="36" y="266" text-anchor="end">0</text><text class="tk" x="${F(X(A))}" y="280" text-anchor="middle">${num(A,2)}</text><text class="tk" x="38" y="${F(Y(B)+4)}" text-anchor="end">${num(B,2)}</text>`+
      `<text class="tx it" x="284" y="298" text-anchor="end">A</text><text class="tx it" x="44" y="11">B</text></svg>`;
  };
  const edge=(p,key)=>{   // the largest value of one coupling exponent at which Theorem 2 still excludes global solutions
    const f=x=>critsys({...p,[key]:x}).v==="blow",hi=60;let a=0,b=0;
    if(f(hi))return Infinity;
    for(let i=600;i>0;i--)if(f(hi*(i/600)**2)){a=hi*(i/600)**2;b=hi*((i+1)/600)**2;break}
    if(!b)return null;
    for(let i=0;i<50;i++){const c=(a+b)/2;if(f(c))a=c;else b=c}
    return a;
  };
  const BAD={om:["p","n1","n2"],pow:["b1","a1","b2","a2"],D1:["m1","p","q1"],D2:["m2","p","q2"]};   // the fields a broken condition speaks of
  const calc=()=>{
    const p={},no=[],flag=ks=>{for(const k of K)form.elements[k].setAttribute("aria-invalid",String(ks.includes(k)))};
    for(const k of K){const s=form.elements[k].value.trim().replace(",",".").replace("−","-");p[k]=s===""?NaN:Number(s);if(!Number.isFinite(p[k]))no.push(k)}
    flag(no);
    if(no.length){out.innerHTML=`<p class="cv">${T.empty} ${no.map(k=>form.elements[k].labels[0].firstElementChild.innerHTML).join(", ")}</p>`;return}
    const r=critsys(p);
    if(r.v==="bad"){flag(r.bad.flatMap(k=>BAD[k]||[k]));out.innerHTML=`<p class="cv">${T.v.bad}</p><ul>${r.bad.map(k=>`<li>${T.bad[k]}</li>`).join("")}</ul>`;return}
    const lim=(k,n)=>{const x=r.v==="all"?null:edge(p,k);return x===null?"":`<li>${(x===Infinity?T.edgi:T.edge.replace("{}",num(x))).replace("{k}",n)}</li>`};
    const t4=r.t4.length?T.t4y:T.t4n,th=v=>Math.abs(v)<1e-9?T.d0:v>0?T.dp:T.dm;
    const G=[["<i>θ</i><sub>1</sub>; <i>θ</i><sub>2</sub>",two(r.th)],[T.diff,r.th.map(th).join("; ")],["<i>a</i><sub>1</sub>; <i>a</i><sub>2</sub>",two(r.a)],["<i>g</i><sub>1</sub>; <i>g</i><sub>2</sub>",two(r.g)],["<i>E</i><sub>1</sub>; <i>E</i><sub>2</sub>",two(r.E)],["<i>e</i><sub>1</sub>; <i>e</i><sub>2</sub>",two(r.e)],
      ["Λ<sub>1</sub>; Λ<sub>2</sub>",two(r.L)],["Δ",num(r.De)],["<i>A</i><sub>s</sub>; <i>B</i><sub>s</sub>",two(r.S)],["<i>A</i><sub>0</sub>; <i>B</i><sub>0</sub>",two(r.R)]];
    out.innerHTML=`<div class="c2c"><div><p class="cv">${T.v[r.v]}</p><ul>${r.why.map(k=>`<li>${T.why[k]}</li>`).join("")}${lim("b2","<i>β</i><sub>2</sub>")}${lim("a1","<i>α</i><sub>1</sub>")}</ul><p class="cw">${t4}</p></div><figure>${plane(r,p)}<figcaption>${T.cap}</figcaption></figure></div><dl class="cg">${G.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl>`;
  };
  const live=document.createElement("p");live.className="live";live.setAttribute("role","status");out.removeAttribute("aria-live");out.before(live);   // a screen reader hears the conclusion, not the whole answer
  const run=()=>{calc();const c=out.querySelector(".cv").textContent;if(live.textContent!==c)live.textContent=c},show=v=>lang==="en"?String(v):String(v).replace(".",",");
  const press=b=>document.querySelectorAll(".cp button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));
  form.addEventListener("submit",e=>e.preventDefault());
  form.addEventListener("input",()=>{press(null);run()});
  document.querySelectorAll(".cp button").forEach(b=>b.addEventListener("click",()=>{const v=JSON.parse(b.dataset.preset);for(const k of K)form.elements[k].value=show(v[k]??0);press(b);run()}));
  for(const k of K)form.elements[k].value=show(form.elements[k].value);
  press(null);run();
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
      const say=()=>{const k=+i.value;for(const[,d]of V)d.k=k;o.textContent=D.t[k]+D.b.map((v,j)=>`; ${v} = ${f(D.top[j][k])}`).join("");i.setAttribute("aria-valuetext",o.textContent)};
      i.addEventListener("input",()=>{say();draw()});say();
    }
    b.append(box);
  });
  // wide formulas and tables: the full column first (class out), then smaller type for a formula (down to 76%), then sideways scrolling with a shaded edge and keyboard access
  const S=[...document.querySelectorAll(".eq,.tblw,.pde pre")],edge=e=>e.classList.toggle("sc",e.scrollWidth-e.clientWidth-e.scrollLeft>3);
  const wide=(e,o)=>{e.classList.toggle("out",o);const c=e.previousElementSibling;if(c&&c.classList.contains("tc"))c.classList.toggle("out",o)};
  const fit=()=>S.forEach(e=>{
    if(e.parentNode.localName==="article"&&e.localName==="div"){e.style.fontSize="";wide(e,false);if(e.scrollWidth>e.clientWidth)wide(e,true)}
    if(e.classList.contains("eq")){e.style.fontSize="";const k=e.clientWidth/e.scrollWidth;if(k<.9995)e.style.fontSize=Math.max(.76,k*.985)+"em"}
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
