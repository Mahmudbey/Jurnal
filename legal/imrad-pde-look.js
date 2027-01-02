/* Reading settings and the contents switch of the imrad-pde pages (source: tools/imrad_pde/look.js). Loaded in the head without defer, so a saved
   choice is on the page before the first paint. Theme and text size are the site's own settings (web/src/js/16-v9x-appearance.js: oakTheme, oakZoom);
   line length, line spacing and the hidden contents belong to this guide (oakRead). Everything stays on the reader's device. */
(()=>{
  const d=document.documentElement,TH=["light","sepia","dark","night"],ZM=[85,92,100,110,120,135],R={w:["narrow","wide"],l:["tight","loose"]};
  const get=k=>{try{return localStorage.getItem(k)||""}catch(e){return""}},put=(k,v)=>{try{v?localStorage.setItem(k,v):localStorage.removeItem(k)}catch(e){}};
  let S;
  const load=()=>{let r={};try{r=JSON.parse(get("oakRead"))||{}}catch(e){}
    S={th:get("oakTheme"),z:+get("oakZoom"),w:R.w.includes(r.w)?r.w:"",l:R.l.includes(r.l)?r.l:"",t:r.t==="off"?"off":""};if(!ZM.includes(S.z))S.z=100};
  const at=(k,v)=>{if(v)d.dataset[k]=v;else delete d.dataset[k]};
  const apply=()=>{at("theme",TH.includes(S.th)?S.th:"");at("size",S.z===100?"":S.z);at("width",S.w);at("lines",S.l);at("toc",S.t)};   // the site's mono theme: the page's default colours
  load();apply();
  document.addEventListener("DOMContentLoaded",()=>{
    const $=s=>document.querySelector(s),box=$(".rdb"),P=$("#rdp"),A=$("#rda"),T=$("#rdt"),M=$(".mtoc"),bar=$("nav.top");if(!box||!P)return;
    box.hidden=false;
    // the line being read stays where it is when the text gets another size or width
    const hold=f=>{const y=bar.getBoundingClientRect().bottom,e=scrollY>4&&[...document.querySelectorAll("article>*")].find(x=>x.getBoundingClientRect().bottom>y+4),r=e&&e.getBoundingClientRect(),k=e&&r.top<y?(y-r.top)/r.height:0;
      f();dispatchEvent(new Event("pde:layout"));if(e){const n=e.getBoundingClientRect();scrollBy({top:n.top+k*n.height-(k?y:r.top),behavior:"instant"})}};
    const show=()=>{
      P.querySelectorAll("[data-k]").forEach(b=>b.setAttribute("aria-pressed",String(S[b.dataset.k]===b.dataset.v)));
      const i=ZM.indexOf(S.z);P.querySelector("output").textContent=S.z+"%";P.querySelectorAll("[data-z]").forEach(b=>b.setAttribute("aria-disabled",String(!ZM[i+ +b.dataset.z])));
      T.lastElementChild.textContent=S.t?T.dataset.on:T.dataset.off};
    const save=()=>{const r={};for(const k of["w","l","t"])if(S[k])r[k]=S[k];put("oakRead",Object.keys(r).length?JSON.stringify(r):"")};
    const set=(k,v)=>{S[k]=v;hold(apply);if(k==="th")put("oakTheme",v);else if(k==="z")put("oakZoom",v===100?"":String(v));else save();show()};
    const open=o=>{P.hidden=!o;A.setAttribute("aria-expanded",String(o));if(o&&M)M.open=false};
    A.addEventListener("click",()=>open(P.hidden));T.addEventListener("click",()=>set("t",S.t?"":"off"));
    P.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;
      if(b.dataset.k)set(b.dataset.k,b.dataset.v);else if(b.dataset.z){const n=ZM[ZM.indexOf(S.z)+ +b.dataset.z];if(n)set("z",n)}
      else{S={...S,th:"",z:100,w:"",l:""};hold(apply);put("oakTheme","");put("oakZoom","");save();show()}});
    document.addEventListener("click",e=>{if(!P.hidden&&!P.contains(e.target)&&!A.contains(e.target))open(false)});
    document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!P.hidden){open(false);A.focus()}});
    if(M)M.addEventListener("toggle",()=>{if(M.open)open(false)});
    addEventListener("pageshow",e=>{if(e.persisted){load();hold(apply);show()}});
    show();
  });
})();
