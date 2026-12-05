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
function initAcct(){acctLabel();syncFav();syncWatch();CLOUD.onAuth(()=>{acctLabel();syncFav();syncWatch();if($("#drawer").classList.contains("open")&&$("#dBody .acct"))openAccount()})}
let WATCH=new Set();
const EVK={oak_added:["OAK ro‘yxatiga kiritildi","Включён в перечень ВАК","Added to the OAK list"],oak_removed:["OAK ro‘yxatidan chiqarildi","Исключён из перечня ВАК","Removed from the OAK list"],oak_warned:["OAK ogohlantirishi berildi","Предупреждение ВАК","OAK warning issued"],scopus_discontinued:["Scopus qamrovi to‘xtadi","Прекращено индексирование Scopus","Scopus coverage discontinued"],new_in_code:["Kuzatilayotgan shifrda yangi jurnal","Новый журнал по отслеживаемому шифру","New journal in a watched field"],quartile_changed:["Kvartil o‘zgardi (yillik)","Изменился квартиль (ежегодно)","Quartile changed (yearly)"],apc_changed:["APC o‘zgardi","Изменился APC","APC changed"],index_changed:["WoS / Scopus holati o‘zgardi","Изменился статус WoS / Scopus","WoS / Scopus status changed"]};
const RSTAT={open:["Ko‘rib chiqilmoqda","На рассмотрении","Under review"],accepted:["Qabul qilindi","Принято","Accepted"],rejected:["Rad etildi","Отклонено","Rejected"],done:["Tuzatildi","Исправлено","Fixed"]};
function notifyCard(p,watches){
  const ev=new Set(p.notify_events||[]),mode=p.notify_mode||"instant";
  const tgOk=!!p.tg_chat_id;
  const wj=watches.filter(w=>w.kind==="journal"),wc=watches.filter(w=>w.kind==="code");
  return `<div class="card"><h3>${tr(["Ogohlantirishlar","Уведомления","Alerts"])}</h3>
   <div class="rowx"><span>Telegram: ${tgOk?`<b>✅ ${tr(["ulangan","подключён","connected"])}</b>${p.telegram_username?` (@${esc(p.telegram_username)})`:""}`:`<span class="note">${tr(["ulanmagan","не подключён","not connected"])}</span>`}</span>${tgOk?"":`<button class="btn pri" id="acTgLink">${tr(["Telegram’ni ulash","Подключить Telegram","Connect Telegram"])}</button>`}</div>
   ${tgOk?"":`<p class="note">${tr(["Bot ochiladi; “Start” bosing — akkaunt ulanadi.","Откроется бот; нажмите «Start» — аккаунт будет привязан.","The bot opens; press “Start” to link your account."])}</p>`}
   <label class="fld">${tr(["Qachon yuborilsin","Когда отправлять","When to send"])}<select id="ntMode"><option value="instant" ${mode==="instant"?"selected":""}>${tr(["Har bir yangilanishdan keyin darhol","Сразу после каждого обновления","Right after each update"])}</option><option value="weekly" ${mode==="weekly"?"selected":""}>${tr(["Haftalik dayjest","Еженедельный дайджест","Weekly digest"])}</option><option value="off" ${mode==="off"?"selected":""}>${tr(["O‘chirilgan","Выключено","Off"])}</option></select></label>
   <div class="fld">${tr(["Hodisalar","События","Events"])}${Object.keys(EVK).map(k=>`<label class="chk"><input type="checkbox" data-ev="${k}" ${ev.has(k)?"checked":""}>${esc(tr(EVK[k]))}</label>`).join("")}</div>
   <label class="fld">${tr(["Xabarlar tili","Язык сообщений","Message language"])}<select id="ntLang">${["uz","ru","en"].map(l=>`<option value="${l}" ${(p.lang||"uz")===l?"selected":""}>${l.toUpperCase()}</option>`).join("")}</select></label>
   <div class="btnrow"><button class="btn pri" id="ntSave">${tr(["Sozlamalarni saqlash","Сохранить настройки","Save settings"])}</button></div>
   <h3 style="margin-top:14px">${tr(["Kuzatayotgan jurnallar","Отслеживаемые журналы","Watched journals"])} (${wj.length})</h3>
   ${wj.map(w=>{const j=DATA.find(x=>x.id===w.ref);return `<div class="rowx"><a class="jl" data-jid="${esc(w.ref)}">${esc(j?j.n:w.ref)}</a><button class="copy" data-unwatch="journal:${esc(w.ref)}">✕</button></div>`}).join("")||`<p class="note">${tr(["Jurnal kartasidagi 🔔 tugmasi bilan qo‘shing.","Добавляйте кнопкой 🔔 в карточке журнала.","Add with the 🔔 button on a journal card."])}</p>`}
   <h3 style="margin-top:14px">${tr(["Kuzatayotgan fan shifrlari","Отслеживаемые шифры","Watched field codes"])} (${wc.length})</h3>
   ${wc.map(w=>`<div class="rowx"><span>${esc(w.ref)} ${FIELDS[w.ref]?esc(tr(FIELDS[w.ref])):""}</span><button class="copy" data-unwatch="code:${esc(w.ref)}">✕</button></div>`).join("")}
   <div class="btnrow"><select id="wcAdd"><option value="">${tr(["Fan shifrini tanlang…","Выберите шифр…","Choose a field…"])}</option>${FKEYS.map(k=>`<option value="${k}">${k}.00.00 — ${esc(tr(FIELDS[k]))}</option>`).join("")}</select><button class="btn" id="wcBtn">${tr(["Qo‘shish","Добавить","Add"])}</button></div>
   <p class="note">${tr(["Ogohlantirishlar har haftalik rasmiy ma’lumot yangilanishidan keyin Telegram botga yuboriladi.","Уведомления отправляются в Telegram-бот после еженедельного обновления официальных данных.","Alerts go to the Telegram bot after each weekly official-data update."])}</p></div>`;
}
async function toggleWatch(id){
  if(!(window.CLOUD&&CLOUD.user)){openAccount();return}
  const on=!WATCH.has(id);
  try{await CLOUD.watches.set("journal",id,on);on?WATCH.add(id):WATCH.delete(id);toast(on?tr(["Kuzatuvga qo‘shildi 🔔","Добавлено в отслеживание 🔔","Watching 🔔"]):tr(["Kuzatuvdan olindi","Удалено из отслеживания","Unwatched"]));document.querySelectorAll(`[data-watch="${CSS.escape(id)}"]`).forEach(b=>{b.setAttribute("aria-pressed",String(on));b.textContent=on?"🔔 "+tr(["Kuzatilmoqda","Отслеживается","Watching"]):"🔕 "+tr(["Kuzatish","Отслеживать","Watch"])})}catch(e){toast(e.message)}
}
async function syncWatch(){if(!(window.CLOUD&&CLOUD.user)){WATCH=new Set();return}try{WATCH=new Set((await CLOUD.watches.list()).filter(w=>w.kind==="journal").map(w=>w.ref))}catch(e){}}
async function openAccount(){
  const u=CLOUD.user;
  $("#dTitle").innerHTML=`<h2>${esc(u?tr(["Shaxsiy kabinet","Личный кабинет","Account"]):tr(["Kirish","Вход","Sign in"]))}</h2>${u?`<div class="sub">${esc(u.email||"")}</div>`:""}`;
  let b=`<div class="acct">`;
  if(!u){
    b+=`<div class="card"><h3>Telegram</h3><p class="note">${tr(["Botga o‘ting va “Start” bosing — bot bir martalik kirish tugmasini yuboradi. Ogohlantirishlar ham shu botga keladi.","Откройте бота и нажмите «Start» — бот пришлёт одноразовую кнопку входа. Уведомления тоже придут в бот.","Open the bot and press “Start” — it sends a one-time sign-in button. Alerts arrive in the same bot."])}</p>
      <div class="btnrow"><a class="btn pri" id="acTg" href="https://t.me/${esc(CLOUD.telegramBot||"jurnal1bot")}?start=login" target="_blank" rel="noopener">✈️ ${tr(["Telegram orqali kirish","Войти через Telegram","Sign in with Telegram"])}</a></div></div>
      <div class="card"><h3>${tr(["E-pochta orqali","По e-mail","By e-mail"])}</h3><p class="note">${tr(["Pochtangizga kirish havolasi yuboriladi. Parol kerak emas.","На почту придёт ссылка для входа. Пароль не нужен.","A sign-in link is sent to your inbox. No password needed."])}</p>
      <input type="email" id="acEmail" autocomplete="email" placeholder="name@example.uz"><div class="btnrow"><button class="btn pri" id="acSend">${tr(["Havola yuborish","Отправить ссылку","Send link"])}</button></div><p class="note" id="acMsg"></p></div>
      <div class="card"><h3>${tr(["Kirgandan keyin","После входа","After signing in"])}</h3><ul style="font-size:13px;padding-left:18px">
      <li>${tr(["Jurnallar va fan shifrlarini kuzatish, Telegram ogohlantirishlari","Отслеживание журналов и шифров, уведомления в Telegram","Watch journals and field codes, Telegram alerts"])}</li><li>${tr(["Saralangan jurnallar barcha qurilmalarda","Избранное на всех устройствах","Favourites on every device"])}</li><li>${tr(["Tekshiruv natijalarini saqlash","Сохранение результатов проверки","Saved check results"])}</li><li>${tr(["Xatolar haqida manba bilan xabar berish","Сообщения об ошибках с источником","Error reports with sources"])}</li></ul>
      <p class="note"><a href="https://mahmudbey.github.io/Jurnal/legal/privacy.html" target="_blank" rel="noopener">${tr(["Maxfiylik siyosati","Политика конфиденциальности","Privacy policy"])}</a> · <a href="https://mahmudbey.github.io/Jurnal/legal/terms.html" target="_blank" rel="noopener">${tr(["Foydalanish shartlari","Условия использования","Terms"])}</a></p></div>`;
  }else{
    let prof={};try{prof=await CLOUD.profile.get()||{}}catch(e){}
    let checks=[],files=[],watches=[],reps=[];try{checks=await CLOUD.checks.list()}catch(e){}try{files=await CLOUD.files.list()}catch(e){}try{watches=await CLOUD.watches.list();WATCH=new Set(watches.filter(w=>w.kind==="journal").map(w=>w.ref))}catch(e){}try{reps=await CLOUD.reports.mine()}catch(e){}
    const favs=[...FAV].map(id=>DATA.find(j=>j.id===id)).filter(Boolean);
    b+=`<div class="card"><h3>${tr(["Profil","Профиль","Profile"])}</h3>
      <label class="fld">${tr(["Ism","Имя","Name"])}<input id="pfName" value="${esc(prof.display_name||"")}"></label>
      <label class="fld">${tr(["Tashkilot","Организация","Organisation"])}<input id="pfOrg" value="${esc(prof.organization||"")}"></label>
      <label class="fld">ORCID<input id="pfOrcid" value="${esc(prof.orcid||"")}" placeholder="0000-0000-0000-0000"></label>
      <div class="btnrow"><button class="btn pri" id="pfSave">${tr(["Saqlash","Сохранить","Save"])}</button><button class="btn" id="acOut">${tr(["Chiqish","Выйти","Sign out"])}</button>${["editor","admin"].includes(prof.role)?`<a class="btn" href="https://mahmudbey.github.io/Jurnal/admin.html" target="_blank" rel="noopener">🛡 ${tr(["Moderatsiya paneli","Панель модерации","Moderation"])}</a>`:""}</div></div>
     ${notifyCard(prof,watches)}
     <div class="card"><h3>${tr(["Saralangan jurnallar","Избранные журналы","Favourite journals"])} (${favs.length})</h3>${favs.map(j=>`<div class="rowx"><a class="jl" data-jid="${esc(j.id)}">${esc(j.n)}</a><button class="copy" data-fav="${esc(j.id)}" aria-pressed="true">★</button></div>`).join("")||`<p class="note">—</p>`}</div>
     <div class="card"><h3>${tr(["Saqlangan tekshiruvlar","Сохранённые проверки","Saved checks"])}</h3>${checks.map(c=>`<div class="rowx"><span>${esc(c.title||"")} <span class="note">${esc((c.created_at||"").slice(0,10))}</span></span><span><button class="copy" data-ckload="${esc(c.id)}">${tr(["Ochish","Открыть","Open"])}</button><button class="copy" data-ckdel="${esc(c.id)}">✕</button></span></div>`).join("")||`<p class="note">—</p>`}</div>
     <div class="card"><h3>${tr(["Fayllarim","Мои файлы","My files"])}</h3><input type="file" id="fUp"><p class="note">${tr(["Fayllar faqat sizga ko‘rinadi.","Файлы видны только вам.","Files are visible only to you."])}</p>
      ${files.map(f=>`<div class="rowx"><span>${esc(f.name)} <span class="note">${fmt(Math.round((f.size||0)/1024))} KB</span></span><span><button class="copy" data-fopen="${esc(f.path)}">${tr(["Ochish","Открыть","Open"])}</button><button class="copy" data-fdel="${esc(f.id)}">✕</button></span></div>`).join("")}</div>
     <div class="card"><h3>${tr(["Xato hisobotlarim","Мои сообщения об ошибках","My error reports"])}</h3>${reps.map(r=>{const j=DATA.find(x=>x.id===r.journal_id);return `<div class="rowx"><span>${esc(j?j.n:r.journal_id)}${r.field?` · ${esc(r.field)}`:""} <span class="note">${esc((r.created_at||"").slice(0,10))}</span></span><span class="tag">${esc(RSTAT[r.status]?tr(RSTAT[r.status]):r.status)}</span></div>${r.editor_note?`<p class="note" style="margin:0 0 6px 8px">${esc(r.editor_note)}</p>`:""}`}).join("")||`<p class="note">—</p>`}</div>
     <div class="card"><h3>${tr(["Ma’lumotlarim","Мои данные","My data"])}</h3><p class="note">${tr(["Barcha ma’lumotlaringiz nusxasini oling yoki akkauntni butunlay o‘chiring.","Скачайте копию всех данных или полностью удалите аккаунт.","Download a copy of all your data or delete the account completely."])}</p><div class="btnrow"><button class="btn" id="acExport">${tr(["JSON yuklab olish","Скачать JSON","Download JSON"])}</button><button class="btn" id="acDelete" style="color:#c4271c">${tr(["Akkauntni o‘chirish","Удалить аккаунт","Delete account"])}</button></div></div>`;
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
    const wb=e.target.closest("[data-watch]");if(wb){e.preventDefault();toggleWatch(wb.dataset.watch);return}
    const uw=e.target.closest("[data-unwatch]");if(uw){const [k,r]=uw.dataset.unwatch.split(":");await CLOUD.watches.set(k,r,false);if(k==="journal")WATCH.delete(r);openAccount();return}
    if(id==="wcBtn"){const v=$("#wcAdd").value;if(!v)return;await CLOUD.watches.set("code",v,true);toast(tr(["Fan shifri kuzatuvga qo‘shildi","Шифр добавлен","Field added"]));openAccount();return}
    if(id==="acTgLink"){const w=window.open("about:blank","_blank");try{const u=await CLOUD.tgLinkUrl();if(w)w.location=u;else location.href=u}catch(err){if(w)w.close();toast(err.message)}return}
    if(id==="ntSave"){const events=[...document.querySelectorAll("[data-ev]")].filter(x=>x.checked).map(x=>x.dataset.ev);await CLOUD.profile.saveNotify({mode:$("#ntMode").value,events,lang:$("#ntLang").value});toast(tr(["Saqlandi","Сохранено","Saved"]));return}
    if(id==="acExport"){const d=await CLOUD.exportMe();await CLOUD.downloads.save({filename:"jurnallar-atlasi-mening-malumotlarim.json",data:JSON.stringify(d,null,1)});return}
    if(id==="acDelete"){if(!confirm(tr(["Akkaunt va unga bog‘liq barcha ma’lumotlar (kuzatuv, tekshiruvlar, fayllar) butunlay o‘chiriladi. Bu amalni qaytarib bo‘lmaydi. Davom etasizmi?","Аккаунт и все связанные данные будут удалены безвозвратно. Продолжить?","The account and all related data will be deleted permanently. Continue?"])))return;await CLOUD.deleteMe();closeDrawer();toast(tr(["Akkaunt o‘chirildi","Аккаунт удалён","Account deleted"]));return}
    if(id==="acOut"){await CLOUD.signOut();closeDrawer();return}
    if(id==="pfSave"){await CLOUD.profile.save({display_name:$("#pfName").value.trim(),organization:$("#pfOrg").value.trim(),orcid:$("#pfOrcid").value.trim()});toast(tr(["Saqlandi","Сохранено","Saved"]));return}
    if(id==="ckSave"){const title=($("#ckIn").value.split(/\n/)[0]||"").slice(0,60)+` (${CK.length})`;await CLOUD.checks.save({title,field:$("#ckCode").value,date:$("#ckDate").value,input:$("#ckIn").value,result:CK.map(r=>({line:r.line,date:r.date,v:r.v,why:r.why,jid:r.j?r.j.id:null,c:r.c||null})),version:META.version});toast(tr(["Tekshiruv saqlandi","Проверка сохранена","Check saved"]));return}
    const cl=e.target.closest("[data-ckload]");if(cl){const c=(window._acChecks||[]).find(x=>x.id===cl.dataset.ckload);if(c){closeDrawer();setTab("k");renderChecker(true);$("#ckIn").value=c.input||"";if(c.field)$("#ckCode").value=c.field;if(c.check_date)$("#ckDate").value=c.check_date;runChecker()}return}
    const cd=e.target.closest("[data-ckdel]");if(cd){await CLOUD.checks.remove(cd.dataset.ckdel);openAccount();return}
    const fo=e.target.closest("[data-fopen]");if(fo){const u=await CLOUD.files.url(fo.dataset.fopen);window.open(u,"_blank","noopener");return}
    const fd=e.target.closest("[data-fdel]");if(fd){const f=(window._acFiles||[]).find(x=>x.id===fd.dataset.fdel);if(f){await CLOUD.files.remove(f);openAccount()}return}
    const rp=e.target.closest("[data-report]");if(rp){if(!CLOUD.user){openAccount();return}$("#repBox").innerHTML=`<label class="fld">${tr(["Maydon","Поле","Field"])}<select id="repField">${[["",["Boshqa","Другое","Other"]],["oak",["OAK holati / shifr","Статус ВАК / шифр","OAK status / code"]],["issn",["ISSN","ISSN","ISSN"]],["site",["Sayt / e-mail","Сайт / e-mail","Site / e-mail"]],["apc",["APC","APC","APC"]],["q",["Kvartil / SJR","Квартиль / SJR","Quartile / SJR"]],["f",["Chastota","Периодичность","Frequency"]],["pt",["Muddatlar","Сроки","Timeline"]],["fmt",["Formatlar","Форматы","Formats"]],["rv",["Taqriz turi","Тип рецензирования","Review type"]]].map(([v,l])=>`<option value="${v}">${esc(tr(l))}</option>`).join("")}</select></label><label class="fld">${tr(["To‘g‘ri qiymat","Правильное значение","Correct value"])}<input id="repNew" maxlength="300"></label><label class="fld">${tr(["Manba havolasi (majburiy)","Ссылка на источник (обязательно)","Source URL (required)"])}<input id="repSrc" type="url" placeholder="https://"></label><label class="fld">${tr(["Izoh","Комментарий","Comment"])}<textarea id="repMsg" rows="3" style="border:1px solid var(--sep);border-radius:9px;padding:8px;background:var(--surface2)"></textarea></label><div class="btnrow"><button class="btn pri" id="repSend" data-jid-r="${esc(rp.dataset.report)}">${tr(["Yuborish","Отправить","Send"])}</button></div><p class="note" id="repErr"></p>`;$("#repBox").scrollIntoView({behavior:"smooth",block:"center"});return}
    if(id==="repSend"){const src=$("#repSrc").value.trim(),nv=$("#repNew").value.trim(),msg=$("#repMsg").value.trim()||nv;if(!/^https?:\/\/\S+\.\S+/.test(src)){$("#repErr").textContent=tr(["Manba havolasini kiriting (https://…)","Укажите ссылку на источник","Add a source URL"]);return}if((msg||"").length<3){$("#repErr").textContent=tr(["To‘g‘ri qiymat yoki izohni yozing","Укажите значение или комментарий","Add a value or a comment"]);return}await CLOUD.reports.submit(e.target.dataset.jidR,msg,$("#repField").value||null,{proposed:nv,source:src});CLOUD.log("report",e.target.dataset.jidR);$("#repBox").innerHTML=`<p class="note">${tr(["Rahmat! Moderator manbani tekshirib, tuzatishni kiritadi. Holatini “Shaxsiy kabinet”da ko‘rasiz.","Спасибо! Модератор проверит источник и внесёт исправление. Статус — в личном кабинете.","Thank you — a moderator will verify the source. Track it in your account."])}</p>`;return}
  }catch(err){toast(err.code==="auth"?tr(["Avval tizimga kiring","Сначала войдите","Sign in first"]):(err.message||String(err)))}
},true);
document.addEventListener("change",async e=>{
  if(e.target.id==="ckFile"){const f=e.target.files[0];if(!f)return;if(f.size>5*1048576){toast("> 5 MB");return}const txt=await f.text();const lines=parseRefFile(f.name,txt);$("#ckIn").value=lines.slice(0,500).join("\n");toast(`${lines.length} ${tr(["qator o‘qildi","строк прочитано","lines read"])}`);if(lines.length)runChecker()}
  if(e.target.id==="fUp"){const f=e.target.files[0];if(!f)return;try{await CLOUD.files.upload(f);toast(tr(["Fayl yuklandi","Файл загружен","File uploaded"]));openAccount()}catch(err){toast(err.message)}}
});

