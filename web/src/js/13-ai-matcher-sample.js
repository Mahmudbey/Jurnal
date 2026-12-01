/* ───────── AI matcher (sample) ───────── */
let SAMPLE=null;
async function aiMatch(){
  const txt=$("#aiText").value.trim();const st=$("#aiState"),res=$("#aiRes");if(!txt)return;
  if(!SAMPLE){st.textContent=t("aiNo");return}
  const pool=(VIEW.length?VIEW:DATA).filter(j=>j.st!=="r").slice().sort((a,b)=>relScore(b)-relScore(a)).slice(0,220).map(j=>({id:j.id,n:j.ne||j.n,f:j._activeCodes.join(","),q:j.q||"",ix:(j.ix||[]).slice(0,4).join(","),apc:j.apc==="free"?"free":j.usd!=null?"$"+j.usd:j.apc||"?",tp:(j.tp||[]).join(", "),t:j.t}));
  st.textContent=t("aiWait");res.innerHTML="";$("#aiBtn").disabled=true;
  try{
    const lang=["Uzbek (Latin)","Russian","English"][LI()];
    const out=await SAMPLE.json(`You help a researcher in Uzbekistan choose journals. Paper:\n"""${txt.slice(0,3000)}"""\nCandidate journals (JSON, t: M=national OAK, R=CIS OAK, X=foreign OAK, I=international Scopus/WoS not on OAK list; f=OAK field codes; q=SJR quartile):\n${JSON.stringify(pool)}\nPick the 8 best-fitting candidates by scope match first, then quality (quartile/indexing), then cost. Return JSON array [{"id":"...","why":"one sentence in ${lang}"}]. Use only ids from the list.`,{modelTier:"default"});
    const arr=Array.isArray(out)?out:(out&&out.items)||[];
    res.innerHTML=arr.map(o=>{const j=DATA.find(x=>x.id===o.id);if(!j)return "";return `<div class="pick" data-id="${esc(j.id)}" role="button" tabindex="0"><b>${esc(j.n)} <span class="q ${j.q||"none"}" style="height:20px;font-size:11px">${j.q||"—"}</span></b><span class="note">${esc(o.why||"")}</span></div>`}).join("");
    st.textContent="";
  }catch(e){st.textContent=e&&e.code==="not_granted"?t("aiNo"):t("aiErr")}
  finally{$("#aiBtn").disabled=false}
}

