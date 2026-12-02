/* ───────── state ───────── */
let DATA=[],META={},PATCHES=[],SYNC=null;
const S={hideRisk:false,onlyVf:false,q:"",fields:new Set(),types:new Set(),status:"a",regions:new Set(),country:"",ix:new Set(),ixMode:"any",qs:new Set(),apc:new Set(),maxUsd:5000,incUnk:true,minFreq:0,rv:new Set(),oa:false,site:false,mail:false,hideDisc:true,onlyEn:false,onlyNew:false,hideWarn:false,onlyFav:false,freqUnk:true,freqCont:true,minWy:0,wyUnk:true,fmt:new Set(),fmtJ:true,fmtUnk:false,ps:new Set(),maxPt:25,ptUnk:true,sort:"rel",dir:-1,shown:60};
const NEW_SINCE=(()=>{const d=new Date();d.setFullYear(d.getFullYear()-1);return d.toISOString().slice(0,10)})();
const isNew=j=>!!(j._patched||(j.ld&&j.ld>=NEW_SINCE&&j.cd.some(c=>/Qo‘shildi|O‘zgartirildi/.test(c[1]))));
const IXLIST=["Scopus","WoS SCIE","WoS ESCI","WoS SSCI","WoS AHCI","WoS","UzRes","RSCI","RINC","VAK RF","zbMATH","MathSciNet","DOAJ","Crossref","Google Scholar","EBSCO","CAS","Compendex","PubMed","AGRIS","GeoRef"];
const qn=q=>({Q1:1,Q2:2,Q3:3,Q4:4})[q]||9;

