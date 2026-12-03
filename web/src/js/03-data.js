/* ───────── data ───────── */
/* Catalog source: on the public website it comes from the private `catalog` edge function (no public
   data files); the Claude artifact ships its own data.json. Cached in IndexedDB by version. */
const CAT_CFG=(window.ATLAS_CONFIG||{});
const CAT_URL=CAT_CFG.supabaseUrl&&!CAT_CFG.catalogLocal?CAT_CFG.supabaseUrl+"/functions/v1/catalog":"";
function idb(){return new Promise((res,rej)=>{const o=indexedDB.open("atlas",1);o.onupgradeneeded=()=>o.result.createObjectStore("kv");o.onsuccess=()=>res(o.result);o.onerror=()=>rej(o.error)})}
async function idbGet(k){try{const db=await idb();return await new Promise(r=>{const q=db.transaction("kv").objectStore("kv").get(k);q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)})}catch(e){return null}}
async function idbPut(k,v){try{const db=await idb();await new Promise(r=>{const t=db.transaction("kv","readwrite");t.objectStore("kv").put(v,k);t.oncomplete=r;t.onerror=r})}catch(e){}}
async function catFetch(f){const h={};if(CAT_CFG.supabaseAnonKey)h.apikey=CAT_CFG.supabaseAnonKey;const r=await fetch(CAT_URL+"?f="+f,{headers:h,cache:"no-store"});if(!r.ok)throw new Error("catalog "+f+": HTTP "+r.status);return r.json()}
async function catalogGet(name){ // name: "data" | "decisions"
  if(!CAT_URL){const r=await fetch(name+".json",{cache:"no-store"});if(!r.ok)throw new Error(name+".json: HTTP "+r.status);return r.json()}
  let meta=null;try{meta=await catFetch("meta")}catch(e){}
  const cached=await idbGet("cat:"+name);
  if(cached&&(!meta||cached.sha===meta.sha))return cached.body;   // offline or unchanged -> cache
  const body=await catFetch(name);
  idbPut("cat:"+name,{sha:meta?meta.sha:"",body});
  return body;
}
async function loadBase(){
  const d=await catalogGet("data");
  META=d.meta;DATA=d.j;for(const j of DATA)prep(j);
}
function prep(j){
  if(j.cd.length&&typeof j.cd[0]==="string")j.cd=j.cd.map(c=>[c,"","","",""]);
  if(!j.st)j.st="i";if(j.sc&&!j.ix)j.ix=["Scopus"];if(j.hy&&!j.apn)j.apn="Subscription/hybrid: free; optional paid OA";
  if(j.sid&&!j.src)j.src=["https://www.scimagojr.com/journalsearch.php?q="+j.sid+"&tip=sid&clean=0"];if(j.city==null)j.city="";if(j.pub==null)j.pub="";
  j._s=[j.n,j.ne,(j.nv||[]).join(" "),j.pub,j.co,j.city,j.ip,j.ie,(j.tp||[]).join(" "),j.cat,j.site].filter(Boolean).join(" ").toLowerCase();
  j._codes=j.cd.map(c=>c[0]);
  if(j.t!=="I"&&!j.iv)j.iv=ivFromCd(j);
  j._activeCodes=j.cd.filter(c=>!/chiqar/i.test(c[1])).map(c=>c[0]);
}
function applyPatches(){
  // patches come from the shared update store written by the weekly OAK check
  let n=0;
  for(const p of PATCHES){
    const i=DATA.findIndex(j=>j.id===p.id);
    if(p.op==="add"&&i<0){const j=Object.assign({cd:[],t:"M",co:"?",rg:"?",st:"a"},p.fields||{},{id:p.id});j._patched=p.date||1;prep(j);DATA.push(j);n++}
    else if(i>=0){const j=DATA[i];if(p.op==="remove"){j.st="r";j.cd=j.cd.map(c=>[c[0],"Chiqarildi",c[2],p.date||"",p.decision||""])}else{if(p.fields&&p.fields.cd)delete j.iv;Object.assign(j,p.fields||{})}j._patched=p.date||1;prep(j);n++}
  }
  return n;
}

