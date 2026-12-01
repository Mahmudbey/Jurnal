/* ───────── v3: favourites, account, files, reports, realtime ───────── */
let FAV=(()=>{try{return new Set(JSON.parse(localStorage.getItem("oakFav")||"[]"))}catch(e){return new Set()}})();
function saveFav(){try{localStorage.setItem("oakFav",JSON.stringify([...FAV]))}catch(e){}}
async function toggleFav(id){
  const on=!FAV.has(id);on?FAV.add(id):FAV.delete(id);saveFav();
  document.querySelectorAll(`[data-fav="${CSS.escape(id)}"]`).forEach(b=>{b.setAttribute("aria-pressed",on);b.textContent=(on?"★ ":"☆ ")+tr(["Saralash","В избранное","Save"])});
  if(S.onlyFav)update(true);
  if(window.CLOUD&&CLOUD.user){try{await CLOUD.favorites.set(id,on)}catch(e){toast(e.message)}}
}
async function syncFav(){
  if(!(window.CLOUD&&CLOUD.user))return;
  try{const remote=new Set(await CLOUD.favorites.list());for(const id of FAV)if(!remote.has(id))await CLOUD.favorites.set(id,true);for(const id of remote)FAV.add(id);saveFav()}catch(e){}
}
function onLive(){pullStore().then(n=>{syncLine();update(true);renderDocs();toast(tr(["Yangi o‘zgarishlar yuklandi","Загружены новые изменения","New changes loaded"]))}).catch(()=>{})}
function acctLabel(){const b=$("#btnAcct");if(!b)return;b.hidden=!(window.CLOUD&&CLOUD.enabled);const u=CLOUD.user;$("#acctLbl").textContent=u?(u.email||"").split("@")[0]:t("acct")}
function initAcct(){acctLabel();syncFav();CLOUD.onAuth(()=>{acctLabel();syncFav();if($("#drawer").classList.contains("open")&&$("#dBody .acct"))openAccount()})}
async function openAccount(){
  const u=CLOUD.user;
  $("#dTitle").innerHTML=`<h2>${esc(u?tr(["Shaxsiy kabinet","Личный кабинет","Account"]):tr(["Kirish","Вход","Sign in"]))}</h2>${u?`<div class="sub">${esc(u.email||"")}</div>`:""}`;
  let b=`<div class="acct">`;
  if(!u){
    b+=`<div class="card"><h3>${tr(["E-pochta orqali","По e-mail","By e-mail"])}</h3><p class="note">${tr(["Pochtangizga kirish havolasi yuboriladi. Parol kerak emas.","На почту придёт ссылка для входа. Пароль не нужен.","A sign-in link is sent to your inbox. No password needed."])}</p>
      <input type="email" id="acEmail" autocomplete="email" placeholder="name@example.uz"><div class="btnrow"><button class="btn pri" id="acSend">${tr(["Havola yuborish","Отправить ссылку","Send link"])}</button><button class="btn" id="acGh">GitHub</button></div><p class="note" id="acMsg"></p></div>
      <div class="card"><h3>${tr(["Kirgandan keyin","После входа","After signing in"])}</h3><ul style="font-size:13px;padding-left:18px">
      <li>${tr(["Saralangan jurnallar barcha qurilmalarda","Избранное на всех устройствах","Favourites on every device"])}</li><li>${tr(["Tekshiruv natijalarini saqlash","Сохранение результатов проверки","Saved check results"])}</li><li>${tr(["Shaxsiy fayllar (ro‘yxatlar, CV)","Личные файлы (списки, CV)","Private files (lists, CV)"])}</li><li>${tr(["Xatolar haqida xabar berish","Сообщения об ошибках","Error reports"])}</li></ul></div>`;
  }else{
    let prof={};try{prof=await CLOUD.profile.get()||{}}catch(e){}
    let checks=[],files=[];try{checks=await CLOUD.checks.list()}catch(e){}try{files=await CLOUD.files.list()}catch(e){}
    const favs=[...FAV].map(id=>DATA.find(j=>j.id===id)).filter(Boolean);
    b+=`<div class="card"><h3>${tr(["Profil","Профиль","Profile"])}</h3>
      <label class="fld">${tr(["Ism","Имя","Name"])}<input id="pfName" value="${esc(prof.display_name||"")}"></label>
      <label class="fld">${tr(["Tashkilot","Организация","Organisation"])}<input id="pfOrg" value="${esc(prof.organization||"")}"></label>
      <label class="fld">ORCID<input id="pfOrcid" value="${esc(prof.orcid||"")}" placeholder="0000-0000-0000-0000"></label>
      <div class="btnrow"><button class="btn pri" id="pfSave">${tr(["Saqlash","Сохранить","Save"])}</button><button class="btn" id="acOut">${tr(["Chiqish","Выйти","Sign out"])}</button></div></div>
     <div class="card"><h3>${tr(["Saralangan jurnallar","Избранные журналы","Favourite journals"])} (${favs.length})</h3>${favs.map(j=>`<div class="rowx"><a class="jl" data-jid="${esc(j.id)}">${esc(j.n)}</a><button class="copy" data-fav="${esc(j.id)}" aria-pressed="true">★</button></div>`).join("")||`<p class="note">—</p>`}</div>
     <div class="card"><h3>${tr(["Saqlangan tekshiruvlar","Сохранённые проверки","Saved checks"])}</h3>${checks.map(c=>`<div class="rowx"><span>${esc(c.title||"")} <span class="note">${esc((c.created_at||"").slice(0,10))}</span></span><span><button class="copy" data-ckload="${esc(c.id)}">${tr(["Ochish","Открыть","Open"])}</button><button class="copy" data-ckdel="${esc(c.id)}">✕</button></span></div>`).join("")||`<p class="note">—</p>`}</div>
     <div class="card"><h3>${tr(["Fayllarim","Мои файлы","My files"])}</h3><input type="file" id="fUp"><p class="note">${tr(["Fayllar faqat sizga ko‘rinadi.","Файлы видны только вам.","Files are visible only to you."])}</p>
      ${files.map(f=>`<div class="rowx"><span>${esc(f.name)} <span class="note">${fmt(Math.round((f.size||0)/1024))} KB</span></span><span><button class="copy" data-fopen="${esc(f.path)}">${tr(["Ochish","Открыть","Open"])}</button><button class="copy" data-fdel="${esc(f.id)}">✕</button></span></div>`).join("")}</div>`;
    window._acFiles=files;window._acChecks=checks;
  }
  b+=`</div>`;
  $("#dBody").innerHTML=b;$("#drawer").classList.add("open");$("#drawer").setAttribute("aria-hidden","false");$("#scrim").hidden=false;
}
function parseRefFile(name,text){
  const out=[];
  if(/\.bib$/i.test(name)){
    for(const e of text.split(/@\w+\s*\{/).slice(1)){const jm=e.match(/journal\s*=\s*[{"]([^}"]+)[}"]/i);if(!jm)continue;const im=e.match(/issn\s*=\s*[{"]([^}"]+)[}"]/i);const ym=e.match(/year\s*=\s*[{"]?(\d{4})/i);
      out.push([im?im[1].split(/[ ,;]/)[0]:jm[1].replace(/\s+/g," ").trim(),ym?`01.01.${ym[1]}`:""].filter(Boolean).join("; "))}
  }else if(/\.ris$/i.test(name)){
    let cur={};for(const ln of text.split(/\r?\n/)){const m=ln.match(/^([A-Z][A-Z0-9])  - (.*)$/);if(!m)continue;if(m[1]==="TY")cur={};if(["JO","JF","T2"].includes(m[1])&&!cur.j)cur.j=m[2].trim();if(m[1]==="SN")cur.sn=m[2].trim();if(m[1]==="PY"||m[1]==="Y1")cur.y=(m[2].match(/\d{4}/)||[""])[0];if(m[1]==="ER"&&cur.j)out.push([cur.sn||cur.j,cur.y?`01.01.${cur.y}`:""].filter(Boolean).join("; "))}
  }else{for(const ln of text.split(/\r?\n/)){const v=ln.split(/[,;\t]/).map(x=>x.trim()).filter(Boolean).join("; ");if(v)out.push(v)}}
  return out;
}
document.addEventListener("click",async e=>{
  const fv=e.target.closest("[data-fav]");if(fv){e.preventDefault();e.stopPropagation();toggleFav(fv.dataset.fav);return}
  if(e.target.closest("#btnAcct")){openAccount();return}
  const id=e.target.id;
  try{
    if(id==="acSend"){const em=$("#acEmail").value.trim();if(!/^\S+@\S+\.\S+$/.test(em)){$("#acMsg").textContent=tr(["E-pochtani tekshiring","Проверьте e-mail","Check the e-mail"]);return}await CLOUD.signInEmail(em);$("#acMsg").textContent=tr(["Havola yuborildi — pochtangizni oching.","Ссылка отправлена — проверьте почту.","Link sent — check your inbox."]);return}
    if(id==="acGh"){await CLOUD.signInGitHub();return}
    if(id==="acOut"){await CLOUD.signOut();closeDrawer();return}
    if(id==="pfSave"){await CLOUD.profile.save({display_name:$("#pfName").value.trim(),organization:$("#pfOrg").value.trim(),orcid:$("#pfOrcid").value.trim()});toast(tr(["Saqlandi","Сохранено","Saved"]));return}
    if(id==="ckSave"){const title=($("#ckIn").value.split(/\n/)[0]||"").slice(0,60)+` (${CK.length})`;await CLOUD.checks.save({title,field:$("#ckCode").value,date:$("#ckDate").value,input:$("#ckIn").value,result:CK.map(r=>({line:r.line,date:r.date,v:r.v,why:r.why,jid:r.j?r.j.id:null,c:r.c||null})),version:META.version});toast(tr(["Tekshiruv saqlandi","Проверка сохранена","Check saved"]));return}
    const cl=e.target.closest("[data-ckload]");if(cl){const c=(window._acChecks||[]).find(x=>x.id===cl.dataset.ckload);if(c){closeDrawer();setTab("k");renderChecker(true);$("#ckIn").value=c.input||"";if(c.field)$("#ckCode").value=c.field;if(c.check_date)$("#ckDate").value=c.check_date;runChecker()}return}
    const cd=e.target.closest("[data-ckdel]");if(cd){await CLOUD.checks.remove(cd.dataset.ckdel);openAccount();return}
    const fo=e.target.closest("[data-fopen]");if(fo){const u=await CLOUD.files.url(fo.dataset.fopen);window.open(u,"_blank","noopener");return}
    const fd=e.target.closest("[data-fdel]");if(fd){const f=(window._acFiles||[]).find(x=>x.id===fd.dataset.fdel);if(f){await CLOUD.files.remove(f);openAccount()}return}
    const rp=e.target.closest("[data-report]");if(rp){if(!CLOUD.user){openAccount();return}$("#repBox").innerHTML=`<label class="fld">${tr(["Nima noto‘g‘ri? (manba havolasi bilan)","Что неверно? (со ссылкой на источник)","What is wrong? (with a source link)"])}<textarea id="repMsg" rows="4" style="border:1px solid var(--sep);border-radius:9px;padding:8px;background:var(--surface2)"></textarea></label><div class="btnrow"><button class="btn pri" id="repSend" data-jid-r="${esc(rp.dataset.report)}">${tr(["Yuborish","Отправить","Send"])}</button></div>`;return}
    if(id==="repSend"){const msg=$("#repMsg").value.trim();if(msg.length<10)return;await CLOUD.reports.submit(e.target.dataset.jidR,msg);$("#repBox").innerHTML=`<p class="note">${tr(["Rahmat! Xabar tahririyatga yuborildi.","Спасибо! Сообщение отправлено редакции.","Thank you — sent to the editors."])}</p>`;return}
  }catch(err){toast(err.code==="auth"?tr(["Avval tizimga kiring","Сначала войдите","Sign in first"]):(err.message||String(err)))}
},true);
document.addEventListener("change",async e=>{
  if(e.target.id==="ckFile"){const f=e.target.files[0];if(!f)return;if(f.size>5*1048576){toast("> 5 MB");return}const txt=await f.text();const lines=parseRefFile(f.name,txt);$("#ckIn").value=lines.slice(0,500).join("\n");toast(`${lines.length} ${tr(["qator o‘qildi","строк прочитано","lines read"])}`);if(lines.length)runChecker()}
  if(e.target.id==="fUp"){const f=e.target.files[0];if(!f)return;try{await CLOUD.files.upload(f);toast(tr(["Fayl yuklandi","Файл загружен","File uploaded"]));openAccount()}catch(err){toast(err.message)}}
});

