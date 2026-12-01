/* ───────── export ───────── */
function rowsForExport(){
  const li=LI();
  return VIEW.map(j=>({"№ OAK":j.no||"","Title":j.n,"Title (EN)":j.ne||"","Type":TYPES[j.t][li],"OAK status":j.t==="I"?"—":j.st==="a"?"active":"removed",
    "Fields":j.cd.map(c=>c[0]+".00.00"+(c[1]?" ("+c[1]+")":"")).join("; "),"Country":j.co,"Region":REG[j.rg]?.[li]||"","City":j.city||"","Publisher":j.pub||"",
    "Website":j.site||"","Submission":j.sub||"","E-mail":j.em||"","Phone":j.ph||"","ISSN print":j.ip||"","ISSN online":j.ie||"",
    "Indexing":(j.ix||[]).join("; "),"SJR source id":j.sid||"","Quartile":j.q||"","SJR":j.sjr??"","H-index":j.h??"","Scopus category":j.cat||"","Discontinued":j.disc?"yes":"","exaly 2-year impact (not JIF)":j.ex&&j.ex.i2!=null?j.ex.i2:"","WoS editions":(j.ix||[]).filter(x=>x.startsWith("WoS")).join("; "),
    "APC":j.apc||"?","APC amount":j.apa??"","APC currency":j.apcur||"","APC ≈ USD":j.usd??"","APC note":j.apn||"","Issues/year":fval(j)??(j.fc?"continuous":""),"Issues/year source":j.f!=null?"journal":j.fe!=null?"Crossref "+(j.fem||""):"","Articles/year (OpenAlex)":j.wy??"","APC type":j.apk||"","Optional OA fee USD":j.oafee??"","Peer review":j.rv||"","Acceptance %":j.ac??"","Days to decision":j.dy??"",
    "CiteScore":j.cs??"","CiteScore year":j.csy??"","SNIP":j.snip??"","Scopus coverage":j.scv?j.scv.join("–"):"","Scopus source page":(j.sc||j.sid)?"https://www.scopus.com/sourceid/"+(j.sc||j.sid):"","SCImago page":(j.sc||j.sid)?"https://www.scimagojr.com/journalsearch.php?q="+(j.sc||j.sid)+"&tip=sid":"",
    "Word":(P(j)||{fmt:{}}).fmt.word??"","LaTeX":(P(j)||{fmt:{}}).fmt.tex??"","PDF first submission":(P(j)||{fmt:{}}).fmt.pdf??"","Submission system":(P(j)||{}).sys||"","Author guidelines":j.guide||"","Review (DOAJ)":j.rvD||"",
    "Submission→publication median (days)":j.pt?j.pt[1]:"","Submission→publication range (days)":j.pt?j.pt[0]+"–"+j.pt[2]:"","Timeline source":j.pt?j.pt[3]:"","Speed":j.ps?PSL[j.ps][2]:"","Review days median":j.tl&&j.tl.ra?j.tl.ra[1]:"","Accepted→online days median":j.tl&&j.tl.ao?j.tl.ao[1]:"","DOAJ weeks to publication":j.wkD??"","Licence":j.lic||"",
    "Languages":(j.lg||[]).join(", "),"Open access":j.oa==null?"":j.oa?"yes":"no","Topics":(j.tp||[]).join("; "),"Author notes":j.g||"","OAK last date":j.ld||"","Decisions":j.cd.map(c=>c[4]).filter(Boolean).join("; ")}));
}
function toCSV(rows){if(!rows.length)return "";const h=Object.keys(rows[0]);const q=v=>{v=String(v??"");return /[",\n;]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};return "﻿"+[h.join(","),...rows.map(r=>h.map(k=>q(r[k])).join(","))].join("\r\n")}
let DL=null;
async function doExport(kind){if(window.CLOUD)CLOUD.log("export",kind);
  $("#expPop").hidden=true;
  if(kind==="link"){await copyText(shareURL());return}
  if(kind==="tsv"){const r=rowsForExport();if(!r.length)return;const h=Object.keys(r[0]);const c=v=>String(v??"").replace(/[\t\r\n]+/g," ");await copyText([h.join("\t"),...r.map(x=>h.map(k=>c(x[k])).join("\t"))].join("\n"));return}
  const rows=rowsForExport();const stamp=new Date().toISOString().slice(0,10);const name=`OAK_jurnallar_${stamp}.${kind}`;
  let data;
  if(kind==="csv")data=toCSV(rows);
  else if(kind==="json")data=JSON.stringify({exported:stamp,oak_date:META.oak_date,count:rows.length,journals:rows},null,1);
  else{if(!window.XLSX){kind="csv";data=toCSV(rows)}else{const ws=XLSX.utils.json_to_sheet(rows);ws["!cols"]=Object.keys(rows[0]||{}).map(k=>({wch:Math.min(48,Math.max(8,k.length+2))}));ws["!autofilter"]={ref:ws["!ref"]};const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,"Journals");data=new Blob([XLSX.write(wb,{type:"array",bookType:"xlsx"})])}}
  if(DL){try{await DL.save({filename:name.replace(/\.\w+$/,"."+kind),data});toast(t("expDone",{n:fmt(rows.length)}));return}catch(e){if(e&&e.code==="declined"){toast(t("expDecl"));return}if(e&&e.code==="rate_limited")return}}
  const ok=await copyText(toCSV(rows));toast(ok?t("expNo"):t("expNo").split(".")[0]);
}

