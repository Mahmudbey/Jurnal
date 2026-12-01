/* ───────── data ───────── */
async function loadBase(){
  const r=await fetch("data.json",{cache:"no-store"});const d=await r.json();
  META=d.meta;DATA=d.j;for(const j of DATA)prep(j);
}
function prep(j){
  if(j.cd.length&&typeof j.cd[0]==="string")j.cd=j.cd.map(c=>[c,"","","",""]);
  if(!j.st)j.st="i";if(j.sc&&!j.ix)j.ix=["Scopus"];if(j.hy&&!j.apn)j.apn="Subscription/hybrid: free; optional paid OA";
  if(j.sid&&!j.src)j.src=["https://www.scimagojr.com/journalsearch.php?q="+j.sid+"&tip=sid&clean=0"];if(j.city==null)j.city="";if(j.pub==null)j.pub="";
  j._s=[j.n,j.ne,j.pub,j.co,j.city,j.ip,j.ie,(j.tp||[]).join(" "),j.cat,j.site].filter(Boolean).join(" ").toLowerCase();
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

