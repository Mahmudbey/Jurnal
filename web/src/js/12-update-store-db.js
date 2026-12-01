/* ───────── update store (db) ───────── */
let DB=null;
async function pullStore(){
  if(!DB)return 0;
  const [m,p]=await Promise.all([DB.doc("sync/meta").get(),DB.collection("patches").limit(1000).get()]);
  SYNC=m.exists?m.data():null;PATCHES=p.docs.map(d=>Object.assign({id:d.id},d.data()));
  return applyPatches();
}
async function refresh(manual){
  const ic=$("#refIco");ic.classList.add("spin");if(manual)toast(t("refreshing"));
  try{await loadBase();let n=0;try{n=await pullStore()}catch(e){if(manual)toast(t("refreshFail"))}
    syncLine();update();renderDocs();if(manual&&DB)toast(t("refreshed",{n:fmt(n)}));}
  catch(e){toast("data.json: "+e.message)}
  finally{ic.classList.remove("spin")}
}

