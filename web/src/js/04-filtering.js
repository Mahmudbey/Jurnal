/* ───────── filtering ───────── */
function match(j,skip){
  if(S.q){const ws=S.q.toLowerCase().split(/\s+/).filter(Boolean);for(const w of ws)if(!j._s.includes(w))return false}
  if(skip!=="fields"&&S.fields.size&&!(S.status==="a"?j._activeCodes:j._codes).some(c=>S.fields.has(c)))return false;
  if(skip!=="types"&&S.types.size&&!S.types.has(j.t))return false;
  if(skip!=="status"){if(S.status==="a"&&j.st==="r")return false;if(S.status==="r"&&j.st!=="r")return false}
  if(skip!=="regions"&&S.regions.size&&!S.regions.has(j.rg))return false;
  if(skip!=="country"&&S.country&&j.co!==S.country)return false;
  if(skip!=="ix"&&S.ix.size){const ix=j.ix||[];const has=x=>x==="WoS"?ix.some(y=>y.startsWith("WoS")):ix.includes(x);if(S.ixMode==="any"?![...S.ix].some(has):![...S.ix].every(has))return false}
  if(skip!=="qs"&&S.qs.size){const k=j.q||"none";if(!S.qs.has(k))return false}
  if(skip!=="apc"&&S.apc.size){if(!S.apc.has(apcCat(j)))return false}
  if(S.maxUsd<5000){if(j.usd==null){if(!S.incUnk)return false}else if(j.usd>S.maxUsd)return false}
  if(S.minFreq>0){const v=fval(j);if(v==null){if(j.fc?!S.freqCont:!S.freqUnk)return false}else if(v<S.minFreq)return false}
  if(S.minWy>0&&(j.wy==null?!S.wyUnk:j.wy<S.minWy))return false;
  if(skip!=="rv"&&S.rv.size&&!S.rv.has(j.rv||"?"))return false;
  if(skip!=="fmt"&&S.fmt.size){const p=P(j);if(!p){if(!S.fmtUnk)return false}else{for(const f of S.fmt){const v=p.fmt[f];if(!(v===1||(v==="j"&&S.fmtJ)))return false}}}
  if(skip!=="ps"&&S.ps.size){if(!j.ps){if(!S.ptUnk)return false}else if(!S.ps.has(j.ps))return false}
  if(S.maxPt<25){if(!j.pt){if(!S.ptUnk)return false}else if(j.pt[1]>S.maxPt*30.4)return false}
  if(S.oa&&j.oa!==true)return false;
  if(S.site&&!j.site)return false;
  if(S.mail&&!j.em)return false;
  if(S.hideDisc&&j.disc)return false;
  if(S.hideWarn&&j.ow&&j.ow.length)return false;
  if(S.onlyFav&&!FAV.has(j.id))return false;
  if(S.onlyVf&&!(j.vf&&j.vf.d))return false;
  if(S.hideRisk&&riskOf(j).lvl==="h")return false;
  if(S.onlyEn&&!j.en)return false;
  if(S.onlyNew&&!isNew(j))return false;
  return true;
}
function relScore(j){let s=0;if(j.q)s+=(5-qn(j.q))*10;if(j.en)s+=8;if(j.site)s+=3;if(j.ix)s+=j.ix.length;if(j.vf)s+=6;if(j.t==="M")s+=2;if(j.st==="r")s-=30;if(S.q&&j.n.toLowerCase().includes(S.q.toLowerCase()))s+=40;return s}
function sorted(arr){
  const k=S.sort,d=S.dir;
  const v=j=>k==="name"?j.n.toLowerCase():k==="q"?qn(j.q):k==="sjr"?(j.sjr??-1):k==="h"?(j.h??-1):k==="apc"?(j.usd??(d>0?1e9:-1)):k==="freq"?(fval(j)??-1):k==="wy"?(j.wy??-1):k==="date"?(j.ld||""):k==="pt"?(j.pt?j.pt[1]:(d>0?1e9:-1)):k==="cs"?(j.cs??-1):relScore(j);
  return arr.slice().sort((a,b)=>{const x=v(a),y=v(b);let r=typeof x==="string"?x.localeCompare(y):x-y;if(k==="q")r=-r;return d*r||a.n.localeCompare(b.n)});
}
let VIEW=[];
function compute(){VIEW=sorted(DATA.filter(j=>match(j)));}

