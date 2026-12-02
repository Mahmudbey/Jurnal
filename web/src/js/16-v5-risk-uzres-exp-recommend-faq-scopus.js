/* ───────── v5: transparent risk indicators, UzRes, author experiences, recommender, FAQ, Scopus page, journal requests ───────── */

/* ── 1. Transparent risk indicators (inspired by Cabells' severity levels, but open and rule-based) ── */
const RISKT={
 oakrm:["s",["OAK ro‘yxatidan chiqarilgan","Исключён из перечня ВАК","Removed from the OAK list"]],
 oakw:["s",["OAK ogohlantirishi (g‘irrom yoki shubhali nashrlar ro‘yxati)","Предупреждение ВАК (список сомнительных изданий)","OAK warning (questionable outlets list)"]],
 disc:["s",["Scopus qamrovi to‘xtatilgan (discontinued)","Индексация в Scopus прекращена","Scopus coverage discontinued"]],
 chg:["m",["Scopus: jurnal siyosati o‘zgargan (title change/merge)","Scopus: изменение политики журнала","Scopus: journal policy change"]],
 noissn:["m",["ISSN ko‘rsatilmagan","ISSN не указан","No ISSN"]],
 nosite:["m",["Rasmiy sayt topilmadi","Официальный сайт не найден","No official website found"]],
 paidnoix:["m",["Pullik APC, lekin Scopus/WoS/DOAJ’da yo‘q","Платный APC, но нет в Scopus/WoS/DOAJ","Paid APC but not in Scopus/WoS/DOAJ"]],
 toofast:["m",["Topshirishdan nashrgacha median 3 haftadan kam (g‘ayrioddiy tez)","Медиана от подачи до публикации < 3 недель (необычно быстро)","Submission→publication median under 3 weeks (unusually fast)"]],
 norv:["l",["Taqriz turi ma’lum emas","Тип рецензирования неизвестен","Peer-review type unknown"]],
 nocontact:["l",["Aloqa e-maili yo‘q","Нет контактного e-mail","No contact e-mail"]]};
const RISKOK={ix:["Scopus yoki WoS’da joriy indeks","Действующая индексация Scopus/WoS","Current Scopus/WoS indexing"],doaj:["DOAJ’da ro‘yxatda","В DOAJ","Listed in DOAJ"],oak:["OAK ro‘yxatida aktiv","Активен в перечне ВАК","Active in the OAK list"],vf:["Moderator tekshirgan","Проверен модератором","Moderator-verified"],cr:["Crossref’da maqola sanalari bor","Есть даты статей в Crossref","Crossref article dates available"],uzr:["Uzbekistan Research Online platformasida","На платформе Uzbekistan Research Online","On Uzbekistan Research Online"]};
const _riskCache=new WeakMap();
function riskOf(j){
  let r=_riskCache.get(j);if(r)return r;const f=[],ix=j.ix||[];
  const idx=ix.some(x=>x==="Scopus"||x.startsWith("WoS"))&&!j.disc;
  if(j.st==="r")f.push("oakrm");if((j.ow||[]).some(w=>w.k==="pred"||w.k==="agr"))f.push("oakw");if(j.disc)f.push("disc");
  if(j.chg)f.push("chg");if(!j.ip&&!j.ie)f.push("noissn");if(!j.site)f.push("nosite");
  if(j.apc==="paid"&&!idx&&!j.doaj)f.push("paidnoix");if(j.pt&&j.pt[1]<21&&j.pt[3]!=="doaj")f.push("toofast");
  if(!j.rv||j.rv==="?")f.push("norv");if(!j.em)f.push("nocontact");
  const ok=[];if(idx)ok.push("ix");if(j.doaj)ok.push("doaj");if(j.st!=="r"&&(j._activeCodes||[]).length)ok.push("oak");if(j.vf&&j.vf.d)ok.push("vf");if(j.tl)ok.push("cr");if(j.uzr)ok.push("uzr");
  const s=f.filter(k=>RISKT[k][0]==="s").length,m=f.filter(k=>RISKT[k][0]==="m").length;
  r={f,ok,lvl:s?"h":(m>=2&&!idx)?"m":"l"};_riskCache.set(j,r);return r;
}
const RISKL={h:["Yuqori xavf","Высокий риск","High risk"],m:["O‘rtacha xavf","Средний риск","Medium risk"],l:["Past xavf","Низкий риск","Low risk"]};
function riskCard(j){
  const r=riskOf(j),li=LI(),sev={s:["jiddiy","серьёзно","severe"],m:["o‘rtacha","умеренно","moderate"],l:["kichik","незначит.","minor"]};
  return `<div class="card risk"><h3>${tr(["Xavf ko‘rsatkichlari","Индикаторы риска","Risk indicators"])} <span class="rlv ${r.lvl}">${esc(RISKL[r.lvl][li])}</span></h3>
  ${r.f.length?`<ul class="rl">${r.f.map(k=>`<li class="${RISKT[k][0]}"><span class="sev">${esc(sev[RISKT[k][0]][li])}</span> ${esc(RISKT[k][1][li])}</li>`).join("")}</ul>`:""}
  ${r.ok.length?`<ul class="rl ok">${r.ok.map(k=>`<li>✓ ${esc(RISKOK[k][li])}</li>`).join("")}</ul>`:""}
  <p class="note">${tr(["Ochiq qoidalar: har bir belgi atlasdagi rasmiy manbadan (OAK, Scopus, DOAJ, ISSN, Crossref) avtomatik olinadi. Bu baho emas — tekshirish uchun yo‘l-yo‘riq. Mezonlar: Qo‘llanmalar → «Xavf ko‘rsatkichlari».","Открытые правила: каждый признак берётся из официальных источников (ВАК, Scopus, DOAJ, ISSN, Crossref). Это не оценка, а подсказка для проверки.","Open rules: each flag comes from official sources in the atlas (OAK, Scopus, DOAJ, ISSN, Crossref). Not a verdict — a checklist prompt."])}</p></div>`;
}

/* ── 2. UzRes card ── */
function uzresCard(j){if(!j.uzr)return "";return `<div class="card uzr"><h3>UzRes · Uzbekistan Research Online</h3><p>${tr(["Jurnal Vazirlik va Elsevier’ning Digital Commons asosidagi platformasida joylashgan.","Журнал размещён на платформе Минвуза и Elsevier (Digital Commons).","Hosted on the Ministry–Elsevier Digital Commons platform."])} <a href="${esc(safeUrl(j.uzr))}" target="_blank" rel="noopener">uzjournals.edu.uz ↗</a></p><p class="note">${tr(["OAK Rayosatining 30.07.2020 qaroriga ko‘ra platformadagi OTM jurnallarida xorijiy olimlar taqrizidan o‘tgan ingliz tilidagi maqolalar xorijiy jurnallardagi maqolalarga tenglashtirilgan (41 ta jurnal). Bu jurnal shu ro‘yxatda ekanini oak.uz’da tasdiqlang.","По решению Президиума ВАК от 30.07.2020 англоязычные статьи с зарубежным рецензированием в вузовских журналах платформы приравнены к зарубежным (41 журнал). Проверьте наличие журнала в этом списке на oak.uz.","By the OAK Presidium decision of 30.07.2020, English articles reviewed by foreign scholars in the platform’s university journals count as foreign publications (41 journals). Confirm this journal is on that list at oak.uz."])}</p></div>`}

/* ── 3. Author experiences (SciRev-style; public sees aggregates only) ── */
function expCard(j){
  const cloud=window.CLOUD&&CLOUD.enabled;
  return `<div class="card exp" id="exp-${esc(j.id)}"><h3>${tr(["Mualliflar tajribasi","Опыт авторов","Author experiences"])}</h3><div class="expstats"><p class="note">${cloud?tr(["Yuklanmoqda…","Загрузка…","Loading…"]):tr(["Bulut xizmati ulanmagan.","Облачный сервис не подключён.","Cloud service not connected."])}</p></div>
  ${cloud?`<button class="btn" data-expadd="${esc(j.id)}">＋ ${tr(["Tajribamni qo‘shish","Добавить мой опыт","Add my experience"])}</button>`:""}<p class="note">${tr(["Faqat moderator tasdiqlagan yozuvlar hisoblanadi; ommaga faqat sanalar, raundlar va natija (median) ko‘rsatiladi, muallif va izoh ko‘rsatilmaydi.","Учитываются только одобренные записи; публично — только сроки, раунды и исход (медиана), без автора и комментария.","Only moderator-approved entries count; the public sees only dates, rounds and outcome (medians) — never the author or comments."])}</p></div>`;
}
async function loadExp(j){
  const el=document.querySelector(`#exp-${CSS.escape(j.id)} .expstats`);if(!el||!(window.CLOUD&&CLOUD.enabled))return;
  const s=await CLOUD.exp.stats(j.id);
  if(!s){el.innerHTML=`<p class="note">${tr(["Hali tasdiqlangan tajriba yo‘q — birinchi bo‘ling.","Пока нет одобренных отзывов — будьте первым.","No approved experiences yet — be the first."])}</p>`;return}
  const d=v=>v==null?"—":dur(Math.round(v));const tot=(s.acc||0)+(s.rej||0);
  el.innerHTML=`<div class="kvg">${kv(tr(["Birinchi javob (median)","Первый ответ (медиана)","First response (median)"]),d(s.first))}${kv(tr(["Yakuniy qaror (median)","Окончательное решение (медиана)","Final decision (median)"]),d(s.final))}${kv(tr(["Nashrgacha (median)","До публикации (медиана)","To publication (median)"]),d(s.pub))}${kv(tr(["Taqriz raundlari","Раунды рецензирования","Review rounds"]),s.rounds??"—")}${kv(tr(["Natija","Исход","Outcome"]),tot?`${s.acc} ✓ / ${s.rej} ✕${s.desk?` (desk ${s.desk})`:""}`:"—")}${kv(tr(["Taqriz sifati / umumiy","Качество рецензий / общая","Report quality / overall"]),(s.quality??"—")+" / "+(s.overall??"—")+" ⁄ 5")}</div><p class="note">n = ${s.n}</p>`;
}
function expForm(jid){
  const j=DATA.find(x=>x.id===jid);if(!j)return;
  if(!(CLOUD.user)){toast(tr(["Avval kiring (Telegram yoki e-mail)","Сначала войдите","Please sign in first"]));if(typeof openAccount==="function")openAccount();return}
  const L3=(a)=>tr(a);
  $("#v5Title").textContent=L3(["Tajriba: ","Опыт: ","Experience: "])+j.n;
  $("#v5Body").innerHTML=`<form id="expF" class="v5f">
   <label>${L3(["Yuborilgan sana*","Дата подачи*","Submitted*"])}<input type="date" name="submitted" required max="${new Date().toISOString().slice(0,10)}"></label>
   <label>${L3(["Birinchi javob","Первый ответ","First response"])}<input type="date" name="first_response"></label>
   <label>${L3(["Yakuniy qaror","Окончательное решение","Final decision"])}<input type="date" name="final_decision"></label>
   <label>${L3(["Nashr (onlayn)","Публикация (онлайн)","Published (online)"])}<input type="date" name="published"></label>
   <label>${L3(["Taqriz raundlari","Раунды","Rounds"])}<input type="number" name="rounds" min="0" max="10"></label>
   <label>${L3(["Taqrizlar soni","Число рецензий","Number of reports"])}<input type="number" name="reports" min="0" max="10"></label>
   <label>${L3(["Natija*","Исход*","Outcome*"])}<select name="outcome" required><option value="accepted">${L3(["Qabul qilindi","Принята","Accepted"])}</option><option value="rejected">${L3(["Taqrizdan keyin rad","Отклонена после рецензии","Rejected after review"])}</option><option value="desk_rejected">${L3(["Taqrizsiz rad (desk)","Отклонена без рецензии","Desk-rejected"])}</option><option value="withdrawn">${L3(["Qaytarib olindi","Отозвана","Withdrawn"])}</option></select></label>
   <label>${L3(["Taqriz sifati (1–5)","Качество рецензий (1–5)","Report quality (1–5)"])}<input type="number" name="report_quality" min="1" max="5"></label>
   <label>${L3(["Umumiy baho (1–5)","Общая оценка (1–5)","Overall (1–5)"])}<input type="number" name="overall" min="1" max="5"></label>
   <label>APC<input type="number" name="apc_paid" min="0" step="1"></label><label>${L3(["Valyuta","Валюта","Currency"])}<input name="apc_currency" maxlength="3" placeholder="USD"></label>
   <label class="wide">${L3(["Izoh (faqat moderatorga)","Комментарий (только модератору)","Comment (moderators only)"])}<textarea name="comment" maxlength="1500" rows="3"></textarea></label>
   <div class="wide row2"><button class="btn pri" type="submit">${L3(["Yuborish","Отправить","Submit"])}</button><span class="note" id="expMsg"></span></div></form>`;
  $("#v5Dlg").dataset.jid=jid;openV5();
}
function openV5(){const d=$("#v5Dlg");if(d.showModal)d.showModal();else d.setAttribute("open","")}
function closeV5(){const d=$("#v5Dlg");d.close?d.close():d.removeAttribute("open")}
function reqForm(){
  if(!(window.CLOUD&&CLOUD.user)){toast(tr(["Avval kiring (Telegram yoki e-mail)","Сначала войдите","Please sign in first"]));if(typeof openAccount==="function")openAccount();return}
  $("#v5Title").textContent=tr(["Jurnal qo‘shishni so‘rash","Запросить добавление журнала","Request a journal"]);
  $("#v5Body").innerHTML=`<form id="reqF" class="v5f"><label class="wide">${tr(["Jurnal nomi*","Название*","Title*"])}<input name="title" required minlength="3" maxlength="300"></label><label>ISSN<input name="issn" pattern="\\d{4}-\\d{3}[\\dX]" placeholder="1234-567X"></label><label>${tr(["Sayt","Сайт","Website"])}<input name="url" type="url" placeholder="https://"></label><label class="wide">${tr(["Izoh (qaysi ro‘yxatda: OAK, Scopus, WoS…)","Комментарий (в каком списке)","Note (which list: OAK, Scopus, WoS…)"])}<textarea name="note" maxlength="1000" rows="3"></textarea></label><div class="wide row2"><button class="btn pri" type="submit">${tr(["Yuborish","Отправить","Submit"])}</button><span class="note" id="reqMsg"></span></div></form>`;
  openV5();
}

/* ── 4. Cross-publisher recommender (JANE / JournalFinder style, runs locally on the atlas) ── */
const RSTOP=new Set("the and for with from that this were was are using use based study analysis method methods results paper new into than their which these between within over also can our has have been its not but all two one may such each more most other both via under about effect effects data model models approach case problem problems system systems research article journal of in on to a an is be by as at or it we".split(" ").concat("и в на по с для из от что это как при или к о а не их также".split(" ")).concat("va bilan uchun bu ham da esa yoki bo‘yicha asosida tadqiqot natijalari".split(" ")));
let RIDX=null;
function rtok(s){return (s||"").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g,"").split(/[^a-z0-9а-яёўқғҳ]+/i).filter(w=>w.length>2&&!RSTOP.has(w))}
function stem(w){return w.length>6?w.slice(0,w.length-2):w}
function buildRIdx(){
  const df=new Map(),docs=[];
  for(const j of DATA){if(j.st==="r")continue;const toks=new Map();
    const add=(s,wt)=>{for(const w of rtok(s)){const k=stem(w);toks.set(k,(toks.get(k)||0)+wt)}};
    add((j.tp||[]).join(" "),3);add((j.sca||[]).join(" ")+" "+(j.cat||""),2);add(j.ne||j.n,2);add((j.wcat||[]).join(" "),2);add(j.aims,1);
    for(const k of toks.keys())df.set(k,(df.get(k)||0)+1);docs.push([j,toks])}
  RIDX={df,docs,N:docs.length};
}
function recommend(text,opts){
  if(!RIDX)buildRIdx();const q=new Map(),orig=new Map();for(const w of rtok(text)){const k=stem(w);q.set(k,(q.get(k)||0)+1);if(!orig.has(k))orig.set(k,w)}
  if(!q.size)return [];const{df,docs,N}=RIDX;const out=[];
  for(const [j,toks] of docs){
    if(opts.inView&&!VIEWSET.has(j.id))continue;if(opts.oak&&!(j._activeCodes||[]).length)continue;if(opts.idx&&!(j.ix||[]).some(x=>x==="Scopus"||x.startsWith("WoS")))continue;if(opts.free&&!(j.apc==="free"||j.apk==="hybrid"||j.apk==="diamond"))continue;
    let s=0;const hit=[];for(const [k,qn] of q){const tf=toks.get(k);if(tf){const idf=Math.log(1+N/(df.get(k)||1));s+=Math.min(tf,6)*idf*Math.min(qn,3);hit.push(orig.get(k))}}
    if(!s)continue;if(j.q)s*=1+(5-qn(j.q))*0.04;if(riskOf(j).lvl==="h")s*=0.5;out.push([s,j,hit])}
  out.sort((a,b)=>b[0]-a[0]);return out.slice(0,20);
}
let VIEWSET=new Set(),REC_TXT="",REC_RES="",REC_OPT={};
function recCardHTML(){return `<div class="card rec" id="recCard"><h3>${tr(["Maqolam uchun jurnal topish (barcha nashriyotlar bo‘yicha)","Подбор журнала для статьи (по всем издателям)","Find a journal for my paper (all publishers)"])}</h3>
  <p class="note">${tr(["Nom, annotatsiya va kalit so‘zlarni kiriting. Atlas 31 mingdan ortiq jurnalning mavzulari, Scopus/WoS sohalari va nomlari bilan solishtiradi. Elsevier, Springer kabi nashriyot vositalari faqat o‘z jurnallarini tavsiya qiladi — bu yerda hammasi. Natija brauzerda hisoblanadi, matn hech qayerga yuborilmaydi.","Введите название, аннотацию и ключевые слова. Атлас сравнит их с тематикой 31 тыс. журналов. Инструменты издателей предлагают только свои журналы — здесь все. Расчёт в браузере, текст никуда не отправляется.","Enter title, abstract and keywords. The atlas compares them with the topics of 31k+ journals. Publisher tools only suggest their own journals — this covers all. Runs in your browser; text is not sent anywhere."])}</p>
  <textarea id="recText" rows="5" placeholder="${esc(tr(["Masalan: doubly nonlinear degenerate parabolic equations, self-similar solutions, blow-up","Например: …","e.g. doubly nonlinear degenerate parabolic equations, self-similar solutions, blow-up"]))}">${esc(REC_TXT)}</textarea>
  <div class="recopts"><label class="chk"><input type="checkbox" id="recOak" ${REC_OPT.oak?"checked":""}> ${tr(["Faqat OAK’da aktiv","Только активные в ВАК","OAK-active only"])}</label><label class="chk"><input type="checkbox" id="recIdx" ${REC_OPT.idx?"checked":""}> Scopus/WoS</label><label class="chk"><input type="checkbox" id="recFree" ${REC_OPT.free?"checked":""}> ${tr(["Bepul nashr","Бесплатная публикация","Free to publish"])}</label><label class="chk"><input type="checkbox" id="recView" ${REC_OPT.inView?"checked":""}> ${tr(["Joriy filtrlar ichida","В пределах текущих фильтров","Within current filters"])}</label><button class="btn pri" id="recBtn">${tr(["Topish","Найти","Find"])}</button></div><div id="recRes">${REC_RES}</div></div>`}
function runRec(){
  const txt=$("#recText").value.trim();if(txt.length<8){toast(tr(["Kamida bir necha so‘z kiriting","Введите хотя бы несколько слов","Enter a few words at least"]));return}
  VIEWSET=new Set(VIEW.map(j=>j.id));REC_TXT=txt;REC_OPT={oak:$("#recOak").checked,idx:$("#recIdx").checked,free:$("#recFree").checked,inView:$("#recView").checked};
  const r=recommend(txt,REC_OPT);
  if(window.CLOUD&&CLOUD.log)try{CLOUD.log("recommend",String(r.length))}catch(e){}
  REC_RES=r.length?`<div class="recl">${r.map(([s,j,hit])=>`<div class="pick" data-id="${esc(j.id)}" role="button" tabindex="0"><b>${esc(j.n)}</b> <span class="q ${j.q||"none"}">${j.q||"—"}</span> ${apcHTML(j)}${j.pt?` <span class="spd ${j.ps}">⏱ ${esc(dur(j.pt[1]))}</span>`:""}${riskOf(j).lvl==="h"?` <span class="rlv h">${esc(RISKL.h[LI()])}</span>`:""}<span class="note">${esc((j.ix||[]).slice(0,4).join(" · "))}${(j._activeCodes||[]).length?" · OAK "+esc(j._activeCodes.join(",")):""} · ${tr(["mos so‘zlar","совпадения","matched"])}: ${esc(hit.slice(0,6).join(", "))}</span></div>`).join("")}</div><p class="note">${tr(["Mavzu mosligi bo‘yicha tartib; kvartil biroz, yuqori xavf esa kamaytiruvchi omil. Har doim jurnalning «Aims & Scope» sahifasini o‘qing.","Порядок по тематической близости; квартиль слегка повышает, высокий риск понижает. Всегда читайте «Aims & Scope».","Ranked by topic match; quartile nudges up, high risk down. Always read the journal’s Aims & Scope."])}</p>`:`<p class="note">${tr(["Mos jurnal topilmadi — boshqa kalit so‘zlar bilan urinib ko‘ring.","Ничего не найдено — попробуйте другие ключевые слова.","Nothing found — try other keywords."])}</p>`;
  $("#recRes").innerHTML=REC_RES;
}

/* ── 5. FAQ ── */
const FAQ=[
 [["Atlas rasmiy manbami?","Атлас — официальный источник?","Is the atlas an official source?"],["Yo‘q. Atlas OAK, SCImago, Scopus, Crossref, DOAJ, MJL va boshqa rasmiy manbalarni bir joyga yig‘adi va har birini havola bilan ko‘rsatadi. Yakuniy qaror — OAK va ilmiy kengashda.","Нет. Атлас собирает данные ВАК, SCImago, Scopus, Crossref, DOAJ, MJL и др. со ссылками. Окончательное решение — за ВАК и учёным советом.","No. It aggregates OAK, SCImago, Scopus, Crossref, DOAJ, MJL and others with links. Final decisions rest with the OAK and the scientific council."]],
 [["Ma’lumot qanchalik tez yangilanadi?","Как часто обновляются данные?","How often is data updated?"],["OAK ro‘yxati va e’lonlari har sinxronlashda tekshiriladi; Scopus — API orqali; Crossref muddatlari va exaly — har haftada navbat bilan. Sana sahifa tepasida va har kartada ko‘rsatiladi.","Перечень и объявления ВАК проверяются при каждой синхронизации; Scopus — через API; Crossref и exaly — еженедельно по очереди. Дата указана вверху и в каждой карточке.","The OAK list and announcements are checked on every sync; Scopus via API; Crossref timelines and exaly rotate weekly. Dates show at the top and on each card."]],
 [["Jurnal OAK ro‘yxatida, lekin maqolam hisoblanadimi?","Журнал в перечне ВАК — статья засчитается?","The journal is on the OAK list — will my article count?"],["Faqat jurnal sizning fan tarmog‘ingiz shifri bo‘yicha va maqola chop etilgan sanada aktiv bo‘lsa. Kartadagi «OAK holati» jadvalida har shifr uchun kiritilgan/chiqarilgan sanalar bor.","Только если журнал активен по шифру вашей отрасли на дату публикации. Даты включения/исключения — в таблице «Статус ВАК».","Only if the journal is active for your field code on the publication date. See the OAK status table on the card."]],
 [["Kvartil SCImago’da va Scopus’da nega har xil?","Почему квартиль в SCImago и Scopus разный?","Why do SCImago and Scopus quartiles differ?"],["Ular turli ko‘rsatkichlarga (SJR va CiteScore), oynalarga (3 va 4 yil) va kategoriyalarga tayanadi. Batafsil — «Haqida» sahifasidagi metodologiya va «Kvartil, CiteScore, SJR va JIF» qo‘llanmasi.","Разные показатели (SJR и CiteScore), окна (3 и 4 года) и категории. Подробно — методология и руководство о квартилях.","Different metrics (SJR vs CiteScore), windows (3 vs 4 years) and categories. See the methodology and the quartile guide."]],
 [["Impact Factor (JIF) qayerda?","Где Impact Factor (JIF)?","Where is the Impact Factor (JIF)?"],["JIF — Clarivate’ning litsenziyali ma’lumoti, atlasda ko‘rsatilmaydi. Kartada JCR/MJL’da tekshirish havolasi bor. exaly’ning 2-yillik impakti mustaqil indeks va JIF emas.","JIF — лицензионные данные Clarivate, в атласе не показываются; есть ссылка на JCR/MJL. 2-летний импакт exaly — независимый индекс, не JIF.","JIF is licensed Clarivate data and is not shown; the card links to JCR/MJL. exaly’s 2-year impact is an independent index, not JIF."]],
 [["«Xavf ko‘rsatkichlari» nima?","Что такое «Индикаторы риска»?","What are “Risk indicators”?"],["Ochiq qoidalar to‘plami: OAK’dan chiqarilgan, OAK ogohlantirishi, Scopus’dan chiqarilgan (jiddiy); ISSN yo‘q, sayt yo‘q, indekssiz pullik APC, g‘ayrioddiy tez nashr (o‘rtacha); taqriz turi yoki e-mail yo‘q (kichik). Bu baho emas — nimani tekshirish kerakligini ko‘rsatadi.","Набор открытых правил: исключение из ВАК, предупреждение ВАК, исключение из Scopus (серьёзно); нет ISSN, сайта, платный APC без индексации, необычно быстрая публикация (умеренно); нет типа рецензирования или e-mail (незначительно).","An open rule set: removed from OAK, OAK warning, Scopus discontinued (severe); no ISSN, no site, paid APC without indexing, unusually fast publication (moderate); unknown review type or no e-mail (minor)."]],
 [["UzRes belgisi nimani bildiradi?","Что означает отметка UzRes?","What does the UzRes badge mean?"],["Jurnal Uzbekistan Research Online (uzjournals.edu.uz) platformasida joylashgan. OAK Rayosatining 30.07.2020 qaroriga ko‘ra platformadagi 41 ta OTM jurnalida xorijiy taqrizdan o‘tgan ingliz tilidagi maqolalar xorijiy nashrga tenglashtirilgan — jurnal shu ro‘yxatda ekanini tasdiqlang.","Журнал размещён на платформе Uzbekistan Research Online. По решению ВАК от 30.07.2020 англоязычные статьи с зарубежным рецензированием в 41 вузовском журнале платформы приравнены к зарубежным.","The journal is hosted on Uzbekistan Research Online. Per the OAK decision of 30.07.2020, English articles with foreign review in 41 university journals there count as foreign publications."]],
 [["Mualliflar tajribasi qanday ishlaydi?","Как работает «Опыт авторов»?","How do author experiences work?"],["Kirgan foydalanuvchi o‘z maqolasining sanalari (yuborish, birinchi javob, qaror, nashr), raundlar soni va natijasini kiritadi. Moderator tasdiqlagach, kartada faqat medianalar va natijalar soni ko‘rinadi; ism va izoh ko‘rsatilmaydi.","Пользователь вводит даты своей статьи, число раундов и исход. После одобрения модератором в карточке видны только медианы и число исходов, без имени и комментария.","Signed-in users enter their own dates, rounds and outcome. After moderation, cards show medians and outcome counts only — no names or comments."]],
 [["Jurnal atlasda yo‘q bo‘lsa?","Что делать, если журнала нет в атласе?","What if a journal is missing?"],["«Jurnal qo‘shishni so‘rash» tugmasini bosing (sahifa pastida yoki qidiruv natijasi bo‘sh bo‘lganda): nom, ISSN va sayt yetarli. So‘rov moderatorga boradi.","Нажмите «Запросить добавление журнала» (внизу страницы или при пустом поиске): название, ISSN и сайт.","Use “Request a journal” (page footer or empty search): title, ISSN and website are enough."]],
 [["Xato topsam nima qilay?","Нашёл ошибку — что делать?","I found an error — what now?"],["Kartadagi «Xato haqida xabar» tugmasi orqali to‘g‘ri qiymat va manba havolasini yuboring. Tasdiqlangan tuzatish audit jurnaliga yoziladi va keyingi sinxronlashda chiqadi.","Через кнопку «Сообщить об ошибке» с источником. Исправление фиксируется в журнале аудита и публикуется при следующей синхронизации.","Use “Report an error” with a source link. Corrections are logged and published on the next sync."]],
 [["Ma’lumotni yuklab olsa bo‘ladimi?","Можно ли выгрузить данные?","Can I download the data?"],["Ha: Excel, CSV, JSON yoki filtrlar havolasi. Kod va baza Apache 2.0 asosida (NOTICE va muallif nomi saqlanishi shart); exaly maydonlari CC BY-SA 4.0.","Да: Excel, CSV, JSON или ссылка на фильтры. Apache 2.0 (сохраняйте NOTICE и автора); поля exaly — CC BY-SA 4.0.","Yes: Excel, CSV, JSON or a filter link. Apache 2.0 (keep NOTICE and attribution); exaly fields CC BY-SA 4.0."]],
 [["Atlas maqola chop etish xizmatini ko‘rsatadimi?","Оказывает ли атлас услуги публикации?","Does the atlas sell publication services?"],["Yo‘q. Atlas mustaqil va hech qanday nashr xizmatini sotmaydi — tavsiyalar faqat ma’lumotga tayanadi.","Нет. Атлас независим и не продаёт услуги публикации.","No. The atlas is independent and sells no publication services."]],
 [["Ogohlantirishlarni qanday olaman?","Как получать уведомления?","How do I get alerts?"],["Kiring, jurnal kartasida «Kuzatish»ni bosing va Telegram (@jurnal1bot) ni ulang: OAK holati, kvartil yoki Scopus o‘zgarsa, xabar keladi.","Войдите, нажмите «Отслеживать» и подключите Telegram (@jurnal1bot).","Sign in, press “Watch” on a card and link Telegram (@jurnal1bot)."]],
 [["2027-yildan nima o‘zgaradi?","Что меняется с 2027 года?","What changes from 2027?"],["PF-98 Farmoni bilan himoyadagi bir qator bosqichlar bekor qilinadi. Batafsil — «Qonunchilik» bo‘limi va «2027-yil 1-yanvardan…» qo‘llanmasi.","Указ УП-98 отменяет ряд этапов защиты. Подробно — раздел «Законодательство» и руководство.","Decree PF-98 abolishes several defence steps. See the Legislation tab and the 2027 guide."]]];
function faqHTML(){const li=LI();return `<div class="faq" id="faq"><h2>${tr(["Ko‘p beriladigan savollar","Частые вопросы","FAQ"])}</h2>${FAQ.map((f,i)=>`<details class="card guide" id="faq-${i+1}"><summary><b>${esc(f[0][li])}</b></summary><div class="gbody"><p>${esc(f[1][li])}</p></div></details>`).join("")}</div>`}

/* ── 6. Scopus & WoS page (in the Databases tab) ── */
function scopusHTML(){
  const li=LI(),sc=DATA.filter(j=>(j.ix||[]).includes("Scopus")&&j.st!=="r"),q12=sc.filter(j=>j.q==="Q1"||j.q==="Q2").length,disc=DATA.filter(j=>j.disc).length,areas=new Set();sc.forEach(j=>(j.sca||[]).forEach(a=>areas.add(a)));
  const wos=DATA.filter(j=>(j.ix||[]).some(x=>x.startsWith("WoS"))).length,uzr=DATA.filter(j=>j.uzr).length;
  const steps=[["Topshirish","Подача","Submission"],["Texnik tekshiruv","Техническая проверка","Technical check"],["Tahririyat bahosi (desk)","Оценка редактора (desk)","Editorial screening (desk)"],["Taqriz","Рецензирование","Peer review"],["Qayta ishlash","Доработка","Revision"],["Yakuniy qaror","Окончательное решение","Final decision"],["Korrektura va onlayn nashr","Корректура и онлайн-публикация","Proofs & online publication"],["Bazada indekslanish","Индексация в базе","Indexing in the database"]];
  return `<div class="scp" id="scopus"><h2>Scopus · Web of Science</h2>
  <div class="kpis">${[[fmt(sc.length),tr(["Scopus’da joriy","Сейчас в Scopus","Currently in Scopus"]),"sc"],[fmt(q12),"Q1–Q2","q12"],[fmt(areas.size),tr(["Scopus sohalari","Областей Scopus","Scopus subject areas"]),""],[fmt(disc),tr(["Scopus’dan chiqarilgan","Исключены из Scopus","Scopus discontinued"]),"disc"],[fmt(wos),tr(["WoS tegi bor","С отметкой WoS","With a WoS tag"]),"wos"],[fmt(uzr),"UzRes","uzr"]].map(k=>`<button class="kpi" ${k[2]?`data-scgo="${k[2]}"`:"disabled"}><b>${k[0]}</b><span>${esc(k[1])}</span></button>`).join("")}</div>
  <div class="card"><h3>${tr(["Maqola qanday yo‘ldan o‘tadi","Путь статьи","How an article moves"])}</h3><ol class="steps">${steps.map((s,i)=>`<li><span>${i+1}</span>${esc(s[li])}</li>`).join("")}</ol><p class="note">${tr(["Har bosqich muddati jurnal kartasidagi «Jarayon» (Crossref sanalari) va «Mualliflar tajribasi» blokida ko‘rsatiladi. Indekslanish onlayn nashrdan keyin bir necha hafta olishi mumkin; jurnal chiqarilgan bo‘lsa, yangi maqolalar qo‘shilmaydi.","Сроки этапов — в блоках «Процесс» и «Опыт авторов». Индексация может занять несколько недель после онлайн-публикации; у исключённых журналов новые статьи не добавляются.","Stage durations are shown in the card’s Process and Author-experience blocks. Indexing can take weeks after online publication; discontinued journals get no new articles."])}</p></div>
  <div class="card"><h3>${tr(["Bazalarni solishtirish (qidiruv imkoniyatlari)","Сравнение баз (возможности поиска)","Comparing databases (search capabilities)"])}</h3><div class="tbl"><table><thead><tr><th></th><th>Web of Science Core Collection</th><th>Scopus</th><th>SCImago (SJR)</th><th>OpenAlex</th></tr></thead><tbody>
   <tr><th>${tr(["Kirish","Доступ","Access"])}</th><td>${tr(["Obuna (paywalled)","Подписка","Paywalled"])}</td><td>${tr(["Obuna; Sources ro‘yxati bepul","Подписка; список Sources бесплатно","Subscription; Sources list free"])}</td><td>${tr(["Bepul","Бесплатно","Free"])}</td><td>${tr(["Bepul, CC0","Бесплатно, CC0","Free, CC0"])}</td></tr>
   <tr><th>${tr(["Jurnallar","Журналы","Journals"])}</th><td>21 100+</td><td>—</td><td>—</td><td>—</td></tr>
   <tr><th>${tr(["Ko‘rinadigan yozuvlar / eksport","Доступно записей / экспорт","Accessible records / export"])}</th><td>10 000 / 5 000</td><td>—</td><td>—</td><td>API</td></tr>
   <tr><th>API</th><td>${tr(["So‘rov bo‘yicha","По запросу","Upon request"])}</td><td>Elsevier API (key)</td><td>—</td><td>${tr(["Ochiq","Открыт","Open"])}</td></tr>
   <tr><th>${tr(["Maydon kodlari","Коды полей","Field codes"])}</th><td>34</td><td>—</td><td>—</td><td>—</td></tr>
   <tr><th>${tr(["Bibliometrik vositalar","Библиометрические инструменты","Bibliometric tools"])}</th><td>Bibliometrix, CiteSpace, VOSviewer</td><td>—</td><td>—</td><td>—</td></tr></tbody></table></div>
   <p class="note">WoS: Search Smart (Gusenbauer, 2024, doi:10.1002/jrsm.1746) — ${tr(["eksport 02.12.2026","экспорт 02.12.2026","export of 02.12.2026"])}. ${tr(["«—» — tasdiqlangan ma’lumot hali kiritilmagan.","«—» — проверенные данные ещё не внесены.","“—” — verified data not yet added."])}</p></div></div>`;
}

/* ── wiring ── */
function fdCard(j){if(!j.fd)return "";return `<div class="card"><h3>${tr(["Nashriyot ma’lumoti: tahririyat tezligi","Данные издателя: скорость редакции","Publisher data: editorial speed"])}</h3>${kv(tr(["Topshirishdan birinchi qarorgacha (median)","От подачи до первого решения (медиана)","Submission to first decision (median)"]),"<b>"+esc(dur(j.fd.d))+"</b>")}${j.fd.a!=null?kv(tr(["Topshirishdan qabulgacha (median)","От подачи до принятия (медиана)","Submission to acceptance (median)"]),esc(dur(j.fd.a))):""}<p class="note"><a href="${esc(safeUrl(j.fd.u))}" target="_blank" rel="noopener">Springer Nature ↗</a> · ${tr(["nashriyot e’lon qilgan raqam","цифра, заявленная издателем","publisher-stated figure"])}</p></div>`}
function extraCards(j){setTimeout(()=>loadExp(j),0);return fdCard(j)+riskCard(j)+uzresCard(j)+expCard(j)}
const _rd5=renderDocs;renderDocs=function(){_rd5();
  const a=$("#docA");if(a&&!a.querySelector("#recCard")){const d=document.createElement("div");d.innerHTML=recCardHTML();a.prepend(d.firstElementChild)}
  if(a){const old=a.querySelector("#faq");if(old)old.remove();const d=document.createElement("div");d.innerHTML=faqHTML();a.appendChild(d.firstElementChild)}
  const b=$("#docB");if(b){const old=b.querySelector("#scopus");if(old)old.remove();const d=document.createElement("div");d.innerHTML=scopusHTML();b.prepend(d.firstElementChild)}};
const _rl5=renderList;renderList=function(){_rl5();if(!VIEW.length){const e=$("#list .empty");if(e&&!e.querySelector("[data-reqj]"))e.insertAdjacentHTML("beforeend",`<p><button class="btn" data-reqj>${tr(["Jurnal qo‘shishni so‘rash","Запросить добавление журнала","Request a journal"])}</button></p>`)}};
document.addEventListener("click",async e=>{
  const ea=e.target.closest("[data-expadd]");if(ea){expForm(ea.dataset.expadd);return}
  if(e.target.closest("[data-reqj]")){e.preventDefault();reqForm();return}
  if(e.target.closest("#v5Close")){closeV5();return}
  if(e.target.closest("#recBtn")){runRec();return}
  const sg=e.target.closest("[data-scgo]");if(sg){const k=sg.dataset.scgo,r=$("#resetAll");if(r)r.click();S.status="all";
    if(k==="sc"){S.ix=new Set(["Scopus"]);S.status="a"}else if(k==="q12"){S.ix=new Set(["Scopus"]);S.qs=new Set(["Q1","Q2"])}else if(k==="disc"){S.hideDisc=false;S.q=""}else if(k==="wos"){S.ix=new Set(["WoS"])}else if(k==="uzr"){S.ix=new Set(["UzRes"])}
    setTab("j");update();if(k==="disc"){VIEW=VIEW.filter(j=>j.disc);renderList()}return}
});
document.addEventListener("submit",async e=>{
  const f=e.target;if(f.id!=="expF"&&f.id!=="reqF")return;e.preventDefault();
  const fd=Object.fromEntries([...new FormData(f).entries()].filter(([k,v])=>v!==""));
  const msg=$(f.id==="expF"?"#expMsg":"#reqMsg");
  try{
    if(f.id==="expF"){for(const k of["rounds","reports","report_quality","overall","apc_paid"])if(fd[k]!=null)fd[k]=Number(fd[k]);if(fd.apc_currency)fd.apc_currency=fd.apc_currency.toUpperCase();
      await CLOUD.exp.submit({journal_id:$("#v5Dlg").dataset.jid,...fd});}
    else{if(fd.issn)fd.issn=fd.issn.toUpperCase();await CLOUD.requests.submit(fd)}
    msg.textContent=tr(["Yuborildi — moderator ko‘rib chiqadi. Rahmat!","Отправлено — модератор рассмотрит. Спасибо!","Sent — a moderator will review it. Thank you!"]);setTimeout(closeV5,1500);
  }catch(err){msg.textContent=(err&&err.message||String(err)).slice(0,160)}
});
GUIDES.push({id:"risk",c:"chk",d:"2026-12-02",t:["Xavf ko‘rsatkichlari: qanday hisoblanadi","Индикаторы риска: как считаются","Risk indicators: how they are computed"],
 s:["Ochiq qoidalar, uch daraja va ularning manbalari.","Открытые правила, три уровня и источники.","Open rules, three levels and their sources."],
 b:`<p>Pullik «qora ro‘yxatlar» (masalan, Cabells Predatory Reports 74 mezonni jiddiy, o‘rtacha va kichik darajalarga ajratadi) yopiq va obuna asosida. Atlas shu g‘oyani <b>ochiq</b> qiladi: har bir belgi rasmiy manbadan avtomatik olinadi va kartada ko‘rinadi.</p>
<table><thead><tr><th>Daraja</th><th>Belgi</th><th>Manba</th></tr></thead><tbody>
<tr><td>Jiddiy</td><td>OAK ro‘yxatidan chiqarilgan</td><td>oak.uz ro‘yxati</td></tr>
<tr><td>Jiddiy</td><td>OAK ogohlantirishi (g‘irrom/shubhali nashrlar)</td><td>oak.uz/pages/6395, 28517</td></tr>
<tr><td>Jiddiy</td><td>Scopus qamrovi to‘xtatilgan</td><td>Scopus API, SCImago</td></tr>
<tr><td>O‘rtacha</td><td>ISSN yo‘q; rasmiy sayt yo‘q; Scopus jurnal siyosati o‘zgargan</td><td>ISSN, OAK, Scopus</td></tr>
<tr><td>O‘rtacha</td><td>Pullik APC, lekin Scopus/WoS/DOAJ’da yo‘q</td><td>OpenAlex, DOAJ</td></tr>
<tr><td>O‘rtacha</td><td>Topshirishdan nashrgacha median 3 haftadan kam</td><td>Crossref</td></tr>
<tr><td>Kichik</td><td>Taqriz turi yoki e-mail ma’lum emas</td><td>DOAJ, jurnal sayti</td></tr></tbody></table>
<p><b>Yakuniy daraja:</b> kamida bitta jiddiy belgi — «Yuqori»; Scopus/WoS’da bo‘lmagan jurnalda ikki va undan ko‘p o‘rtacha belgi — «O‘rtacha»; qolganlari — «Past». Ijobiy belgilar (joriy indeks, DOAJ, OAK’da aktiv, «Tekshirilgan», Crossref, UzRes) alohida ko‘rsatiladi. Filtr: «Qo‘shimcha» → «Yuqori xavfli jurnallarni yashirish».</p>
<p class="note">Bu baho emas: belgi «tekshiring» degan ishora. Xato ko‘rsangiz, kartadan xabar bering.</p>`,
 src:[["Cabells Predatory Reports (Wikipedia)","https://en.wikipedia.org/wiki/Cabells%27_Predatory_Reports"],["OAK: g‘irrom jurnallar","https://oak.uz/pages/6395"],["Think. Check. Submit.","https://thinkchecksubmit.org"]]});
GUIDES.push({id:"recommend",c:"sel",d:"2026-12-02",t:["Maqolaga jurnal topish: atlas tavsiyasi qanday ishlaydi","Подбор журнала: как работает рекомендатель атласа","Journal matching: how the atlas recommender works"],
 s:["JANE va JournalFinder’dan farqi: barcha nashriyotlar, brauzerda.","Отличие от JANE и JournalFinder: все издатели, в браузере.","Unlike JANE/JournalFinder: all publishers, in-browser."],
 b:`<p>Nashriyotlarning vositalari (Elsevier JournalFinder, Springer Nature Journal Suggester, Wiley, Taylor &amp; Francis, IEEE) faqat o‘z jurnallarini tavsiya qiladi; JANE PubMed bilan cheklangan. Atlas tavsiyasi barcha nashriyotlardagi 31 mingdan ortiq jurnalni qamraydi.</p>
<ol><li>Matningiz so‘zlarga ajratiladi, umumiy so‘zlar olib tashlanadi.</li><li>Har jurnal uchun mavzular (OpenAlex), Scopus/WoS sohalari, nom va «aims» bilan solishtiriladi; kam uchraydigan so‘zlar (IDF) ko‘proq vazn oladi.</li><li>Kvartil natijani biroz ko‘taradi, «Yuqori xavf» — pasaytiradi.</li><li>Filtrlar: faqat OAK’da aktiv, Scopus/WoS, bepul nashr, joriy filtrlar ichida.</li></ol>
<p>Hisob brauzerda bajariladi — matningiz serverga yuborilmaydi. Natijani har doim jurnalning «Aims &amp; Scope» sahifasi bilan tekshiring.</p>`,
 src:[["Elsevier JournalFinder","https://journalfinder.elsevier.com/"],["Springer Nature Journal Suggester","https://journalsuggester.springer.com/"],["JANE","https://jane.biosemantics.org/"]]});
GUIDES.push({id:"experience",c:"sub",d:"2026-12-02",t:["Mualliflar tajribasi: haqiqiy taqriz muddatlari","Опыт авторов: реальные сроки рецензирования","Author experiences: real review times"],
 s:["SciRev g‘oyasi asosida, moderatsiya va maxfiylik bilan.","По идее SciRev, с модерацией и приватностью.","Based on the SciRev idea, moderated and private."],
 b:`<p>SciRev’da mualliflar yakuniy qarordan keyin jurnal haqida so‘rovnoma to‘ldiradi: birinchi raund muddati, umumiy vaqt, taqrizsiz rad etish vaqti, taqrizlar soni, sifat va natija. O‘zbekiston va MDH jurnallari uchun bunday ma’lumot deyarli yo‘q — atlas shu bo‘shliqni to‘ldiradi.</p>
<ul><li>Kirgan foydalanuvchi jurnal kartasida «Tajribamni qo‘shish»ni bosadi va sanalarni kiritadi.</li><li>Moderator tasdiqlaydi; kartada faqat medianalar va natijalar soni ko‘rinadi.</li><li>Ism va izoh hech qachon ommaga chiqmaydi; yozuvni o‘zingiz o‘chira olasiz.</li></ul>`,
 src:[["SciRev","https://scirev.org/"],["Huisman & Smits, Scientometrics 2017","https://doi.org/10.1007/s11192-017-2310-5"]]});
document.addEventListener("click",e=>{const f=e.target.closest("[data-gofaq]");if(!f)return;e.preventDefault();setTab("a");renderGuides();const x=$("#faq");if(x)x.scrollIntoView({block:"start"})});

document.addEventListener("input",e=>{if(e.target.id==="recText")REC_TXT=e.target.value});
GUIDES.push(
 {id:"cover-letter",c:"sub",d:"2026-12-02",t:["Cover letter (ilova xat) qanday yoziladi","Как написать сопроводительное письмо","Writing a cover letter"],s:["Tuzilma, nimani yozish va nimadan qochish.","Структура, что писать и чего избегать.","Structure, what to include and avoid."],
  b:`<ol><li><b>Murojaat:</b> bosh muharrir nomi (jurnal saytidan).</li><li><b>Maqola:</b> nomi, turi (original, review, short communication).</li><li><b>Yangilik:</b> 2–3 jumlada asosiy natija va nima uchun aynan shu jurnal auditoriyasiga mos ekani (jurnalning «Aims &amp; Scope»iga havola qiling).</li><li><b>Deklaratsiyalar:</b> maqola boshqa joyda ko‘rib chiqilmayapti; barcha mualliflar rozi; manfaatlar to‘qnashuvi va moliyalashtirish.</li><li><b>Ixtiyoriy:</b> tavsiya etilgan yoki istisno qilinadigan taqrizchilar (sababi bilan).</li></ol><p>Bir sahifadan oshmasin; annotatsiyani so‘zma-so‘z takrorlamang; boshqa jurnalga yozilgan xatni nomini o‘zgartirib qayta yubormang.</p>`,src:[["COPE","https://publicationethics.org"]]},
 {id:"reviewers",c:"sub",d:"2026-12-02",t:["Taqrizchilarga qanday javob berish kerak","Как отвечать рецензентам","Responding to reviewers"],s:["Javob xati tuzilmasi va odob.","Структура ответа и этика.","Response letter structure and etiquette."],
  b:`<ul><li>Har bir izohni alohida ko‘chiring va ostiga javob yozing: nima o‘zgartirildi va qayerda (bet/qator).</li><li>Rozi bo‘lmasangiz — dalil va manba bilan, hurmat bilan tushuntiring.</li><li>Matndagi o‘zgarishlarni rang yoki «track changes» bilan belgilang (jurnal talabiga qarab).</li><li>Muddatga e’tibor bering; ulgurmasangiz, muharrirdan oldindan uzaytirish so‘rang.</li><li>Atlasdagi «Mualliflar tajribasi» blokida jurnalda odatda nechta raund bo‘lishini ko‘ring.</li></ul>`,src:[["COPE: peer review","https://publicationethics.org"]]},
 {id:"preprint",c:"sub",d:"2026-12-02",t:["Preprint: jurnalga yuborishdan oldin e’lon qilsa bo‘ladimi","Препринт: можно ли публиковать до подачи","Preprints before submission"],s:["arXiv va boshqalar; jurnal siyosatini tekshirish.","arXiv и др.; проверка политики журнала.","arXiv etc.; checking journal policy."],
  b:`<p>Ko‘p nashriyotlar preprintga ruxsat beradi, lekin har bir jurnal siyosati alohida. Yuborishdan oldin jurnalning mualliflar qoidalarida «preprint» bo‘limini o‘qing. Matematika, fizika va informatika uchun arXiv keng tarqalgan. Preprint DOI oladi, lekin OAK va ilmiy kengash uchun jurnal maqolasi o‘rnini bosmaydi.</p>`,src:[["arXiv","https://arxiv.org"]]},
 {id:"retraction",c:"chk",d:"2026-12-02",t:["Retraction (maqolani qaytarib olish) nima","Что такое ретракция","What is a retraction"],s:["Sabablar, oqibatlar va tekshirish.","Причины, последствия и проверка.","Reasons, consequences and checks."],
  b:`<p>Retraction — nashr etilgan maqolani rasmiy qaytarib olish: plagiat, soxta ma’lumot, takroriy nashr yoki jiddiy xato sabab bo‘ladi. Maqola saytda «RETRACTED» belgisi bilan qoladi. Iqtibos keltirishdan oldin manbani tekshiring: Crossref va Retraction Watch ma’lumotlar bazasi qaytarib olingan maqolalarni qayd etadi. COPE ko‘rsatmalari jurnallar uchun tartibni belgilaydi.</p>`,src:[["COPE Retraction guidelines","https://publicationethics.org"],["Retraction Watch","https://retractionwatch.com"],["Crossref","https://www.crossref.org"]]},
 {id:"proceedings",c:"sel",d:"2026-12-02",t:["Konferensiya to‘plamlari: Scopus’da indekslanadimi","Сборники конференций: индексируются ли в Scopus","Conference proceedings in Scopus"],s:["Seriyani tekshirish va OAK uchun ahamiyati.","Проверка серии и значение для ВАК.","Checking the series and OAK relevance."],
  b:`<p>Scopus konferensiya materiallarini ham indekslaydi, lekin faqat qamrovdagi seriyalar (masalan, nashriyotning proceedings seriyasi) uchun. «Scopus’da indekslanadi» degan va’dani seriya nomi yoki ISSN bo‘yicha atlasda yoki SCImago’da tekshiring: «Scopus ✕» yoki «Yuqori xavf» belgisi bo‘lsa, ehtiyot bo‘ling. Himoya uchun konferensiya tezislarining hisobga olinishi amaldagi nizomga bog‘liq — «Qonunchilik» bo‘limiga qarang.</p>`,src:[["SCImago","https://www.scimagojr.com"]]});
