/* ───────── v4: guides library, legislation, "verified" badge, card view, compare ───────── */

/* ── "Verified" (Tekshirilgan): set by moderators in admin.html (field vf = {d, c:[checks], by}) ── */
const VF_CHECKS={issn:["ISSN Portal’da ISSN tasdiqlandi","ISSN подтверждён в ISSN Portal","ISSN confirmed in ISSN Portal"],
 site:["Rasmiy sayt va tahririyat tekshirildi","Проверены официальный сайт и редакция","Official site and editorial board checked"],
 oak:["OAK ro‘yxatidagi holat va shifrlar solishtirildi","Статус и шифры сверены с перечнем ВАК","OAK status and field codes matched"],
 ix:["Indeks rasmiy bazada tasdiqlandi (Scopus/SJR/MJL)","Индексация подтверждена в официальной базе (Scopus/SJR/MJL)","Indexing confirmed in the official database (Scopus/SJR/MJL)"],
 apc:["APC va topshirish shartlari jurnal saytidan olindi","APC и условия подачи сверены с сайтом журнала","APC and submission terms taken from the journal site"]};
function isVf(j){return !!(j&&j.vf&&j.vf.d)}
function vfTag(j){return isVf(j)?`<span class="tag vf" title="${esc(tr(["Moderator qo‘lda tekshirgan","Проверено модератором вручную","Checked by a moderator"])+" · "+j.vf.d)}">✓ ${esc(t("vfL"))}</span>`:""}
function vfCard(j){
  if(!isVf(j))return "";const v=j.vf,src=(j.ovr||[]).find(o=>o.f==="vf");
  return `<div class="card vfcard"><h3>✓ ${esc(t("vfL"))} <span class="note">${esc(v.d)}</span></h3><ul class="vfl">${(v.c||[]).map(k=>VF_CHECKS[k]?`<li>${esc(VF_CHECKS[k][LI()])}</li>`:"").join("")}</ul>${src&&src.src?`<p class="note"><a href="${esc(safeUrl(src.src))}" target="_blank" rel="noopener">${tr(["Tekshiruv manbasi","Источник проверки","Verification source"])}</a></p>`:""}<p class="note">${tr(["Belgi sanadagi holatni bildiradi; yuborishdan oldin jurnal saytini qayta ko‘ring.","Отметка отражает состояние на дату проверки; перед подачей проверьте сайт журнала.","The badge reflects the state on that date; re-check the journal site before submitting."])}</p></div>`;
}

/* ── list / card view ── */
let VIEWMODE="list";try{VIEWMODE=localStorage.getItem("oakView")||"list"}catch(e){}
function applyView(){const l=$("#list");if(l)l.classList.toggle("grid",VIEWMODE==="grid");document.querySelectorAll(".viewseg button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.view===VIEWMODE)))}

/* ── compare (up to 3) ── */
const CMP=new Set();try{for(const id of JSON.parse(localStorage.getItem("oakCmp")||"[]"))CMP.add(id)}catch(e){}
function saveCmp(){try{localStorage.setItem("oakCmp",JSON.stringify([...CMP]))}catch(e){}}
function toggleCmp(id){if(CMP.has(id))CMP.delete(id);else{if(CMP.size>=3){toast(tr(["Ko‘pi bilan 3 ta jurnal solishtiriladi","Можно сравнить не более 3 журналов","Up to 3 journals can be compared"]));return}CMP.add(id)}saveCmp();document.querySelectorAll(`[data-cmp="${CSS.escape(id)}"]`).forEach(b=>b.setAttribute("aria-pressed",String(CMP.has(id))));renderCmpTray()}
function renderCmpTray(){
  const el=$("#cmpTray");if(!el)return;const js=[...CMP].map(id=>DATA.find(j=>j.id===id)).filter(Boolean);
  if(!js.length){el.hidden=true;return}el.hidden=false;
  el.innerHTML=`<div class="wrap cmpin"><span class="note">${tr(["Solishtirish","Сравнение","Compare"])} (${js.length}/3):</span>${js.map(j=>`<span class="chip">${esc(j.n.length>38?j.n.slice(0,36)+"…":j.n)}<button data-cmpx="${esc(j.id)}" aria-label="remove">✕</button></span>`).join("")}<span class="grow"></span><button class="btn" data-cmpclear>${tr(["Tozalash","Очистить","Clear"])}</button><button class="btn pri" data-cmpopen ${js.length<2?"disabled":""}>${tr(["Solishtirish","Сравнить","Compare"])}</button></div>`;
}
function openCmp(){
  const js=[...CMP].map(id=>DATA.find(j=>j.id===id)).filter(Boolean);if(js.length<2)return;
  const yes="✓",no="—";
  const R=[[tr(["Kvartil","Квартиль","Quartile"]),j=>j.q?`<span class="q ${j.q}">${j.q}</span>`:no],
   ["SJR",j=>j.sjr??no],["CiteScore",j=>j.cs??no],["SNIP",j=>j.snip??no],["H-index",j=>j.h??no],
   [tr(["exaly 2-yillik impakt","exaly 2-летний импакт","exaly 2-year impact"]),j=>j.ex&&j.ex.i2!=null?j.ex.i2:no],
   [tr(["Indekslar","Индексы","Indexing"]),j=>(j.ix||[]).map(esc).join(", ")||no],
   ["OAK",j=>j.st==="r"?tr(["chiqarilgan","исключён","removed"]):(j._activeCodes||[]).length?j._activeCodes.join(", "):no],
   ["APC",j=>apcHTML(j)],
   [tr(["Taqriz","Рецензирование","Peer review"]),j=>esc(j.rv&&j.rv!=="?"?j.rv:no)],
   [tr(["Chastota","Периодичность","Frequency"]),j=>esc(freqText(j)||no)],
   [tr(["1-qarorgacha (nashriyot)","До 1-го решения (издатель)","To 1st decision (publisher)"]),j=>j.fd?esc(dur(j.fd.d)):no],
   [tr(["Topshirish → nashr","Подача → публикация","Submission → publication"]),j=>j.pt?esc(dur(j.pt[1])+(j.pt[0]!==j.pt[2]?" ("+rng(j.pt)+")":"")):no],
   [tr(["Formatlar","Форматы","Formats"]),j=>{const p=P(j);return p?["word","tex","pdf","rtf"].filter(f=>p.fmt[f]).map(f=>f+(p.fmt[f]==="j"?"*":"")).join(", "):no}],
   [tr(["Nashriyot","Издатель","Publisher"]),j=>esc(j.pub||no)],[tr(["Mamlakat","Страна","Country"]),j=>esc(j.co||no)],
   ["ISSN",j=>esc([j.ip,j.ie].filter(Boolean).join(", ")||no)],
   [t("vfL"),j=>isVf(j)?yes+" "+esc(j.vf.d):no],
   [tr(["Sayt","Сайт","Site"]),j=>j.site?`<a href="${esc(safeUrl(j.site))}" target="_blank" rel="noopener">↗</a>`:no]];
  $("#cmpTitle").textContent=tr(["Jurnallarni solishtirish","Сравнение журналов","Compare journals"]);
  $("#cmpBody").innerHTML=`<div class="tbl"><table class="cmpt"><thead><tr><th></th>${js.map(j=>`<th><a href="#j-${esc(encodeURIComponent(j.id))}" data-cmpgo="${esc(j.id)}">${esc(j.n)}</a></th>`).join("")}</tr></thead><tbody>${R.map(([lab,f])=>`<tr><th>${esc(lab)}</th>${js.map(j=>`<td>${f(j)}</td>`).join("")}</tr>`).join("")}</tbody></table></div><p class="note">* ${tr(["nashriyot qoidasi jurnalga bog‘liq","правило издателя зависит от журнала","depends on the journal"])}</p>`;
  const d=$("#cmpDlg");if(d.showModal)d.showModal();else d.setAttribute("open","");
  if(window.CLOUD&&CLOUD.log)try{CLOUD.log("compare",js.map(j=>j.id).join(","))}catch(e){}
}

/* ── guides library ── */
const GCATS={sel:["Jurnal tanlash","Выбор журнала","Choosing a journal"],chk:["Tekshirish va xavflar","Проверка и риски","Checks & risks"],met:["Ko‘rsatkichlar","Показатели","Metrics"],sub:["Topshirish va nashr","Подача и публикация","Submission & publication"],law:["Himoya va qoidalar","Защита и правила","Defence & rules"],atl:["Atlasdan foydalanish","Как пользоваться атласом","Using the atlas"]};
const GUIDES=[
 {id:"oak-list",c:"sel",d:"2026-12-02",t:["OAK ro‘yxatidan ixtisoslik bo‘yicha jurnal topish","Как найти журнал ВАК по своей специальности","Finding an OAK journal for your field"],
  s:["Shifr, aktiv holat va sana: maqola hisoblanishi uchun nimalarni tekshirish kerak.","Шифр, активный статус и дата: что проверить, чтобы статья засчиталась.","Field code, active status and date: what to check so the article counts."],
  b:`<ol><li>Ixtisosligingiz shifrining birinchi ikki raqami — <b>fan tarmog‘i</b> (masalan, 01 — fizika-matematika). «Jurnallar» bo‘limida <b>Fan tarmog‘i</b> filtridan shu kodni tanlang.</li>
<li><b>Holat: aktiv</b> qoldiring. Jurnal OAK ro‘yxatida bo‘lishi yetarli emas: u aynan <b>sizning tarmog‘ingiz bo‘yicha</b> aktiv bo‘lishi kerak. Jurnal kartasidagi «OAK holati» jadvalida har bir shifr uchun kiritilgan va chiqarilgan sanalar ko‘rsatiladi.</li>
<li>Maqola chop etilgan sana jurnal shu tarmoqda aktiv bo‘lgan davrga to‘g‘ri kelishi kerak. Chiqarilgan sanadan keyingi sonlar odatda hisobga olinmaydi — ilmiy kengashda tasdiqlang.</li>
<li>Rasmiy manba — oak.uz’dagi ro‘yxat. Atlas uni har sinxronlashda solishtiradi; nomuvofiqlik ko‘rsangiz, kartadagi «Xato haqida xabar» tugmasidan foydalaning.</li></ol>`,
  src:[["OAK: ilmiy nashrlar ro‘yxati","https://oak.uz/pages/31738"],["OAK e’lonlari","https://oak.uz/page/23"]]},
 {id:"abc",c:"sel",d:"2026-12-02",t:["Xalqaro bazalarning A, B, C toifalari","Категории международных баз A, B, C","International database categories A, B, C"],
  s:["10.06.2026 dan qaysi bazalar tan olinadi va qaysilari mustaqil mezon emas.","Какие базы признаются с 10.06.2026 и какие больше не являются самостоятельным критерием.","Which databases count from 10 June 2026 and which no longer do on their own."],
  b:`<p>OAK Rayosatining 2026-yil 10-iyundagi qaroriga ko‘ra xalqaro bazalar uch toifaga ajratilgan: <b>A</b> — xalqaro iqtibos va tahliliy bazalar (Web of Science, Scopus, JCR), <b>B</b> — ixtisoslashgan referativ-bibliografik bazalar (AGRIS, CAS, GeoRef, PubMed, Compendex), <b>C</b> — ijtimoiy-gumanitar bibliografik bazalar.</p>
<p>Shu sanadan Index Copernicus, ResearchGate, CrossRef, DOAJ, SCImago va boshqa 15 ta platformada ko‘rinish o‘zi mustaqil mezon hisoblanmaydi. To‘liq jadval — «Bazalar va OAK talablari» bo‘limida.</p>
<p>Amaliy qoida: xalqaro jurnal OAK ro‘yxatida alohida bo‘lmasa, uning A/B/C bazada <b>hozir</b> indekslanayotganini rasmiy baza orqali tekshiring (Scopus Sources, SCImago, MJL).</p>`,
  src:[["OAK, 10.06.2026","https://oak.uz/pages/30577"]]},
 {id:"predatory",c:"chk",d:"2026-12-02",t:["Yirtqich va «klon» jurnallarni qanday aniqlash mumkin","Как распознать хищнические и «клонированные» журналы","Spotting predatory and hijacked journals"],
  s:["Belgilar, tekshirish tartibi va OAK ogohlantirishlari.","Признаки, порядок проверки и предупреждения ВАК.","Warning signs, a check routine and OAK warnings."],
  b:`<ul><li>Bir necha kunda «taqriz» va kafolatlangan nashr va’dasi; maqola qabul qilinmasdan to‘lov so‘rash.</li>
<li>Bir-biriga aloqasi yo‘q juda keng sohalar, noaniq tahrir hay’ati, manzil yo‘q.</li>
<li>Soxta «impakt-faktorlar» (Global Impact Factor, SJIF, ICV va h.k.) — bular JIF emas.</li>
<li><b>Klon sayt</b>: asl jurnal nomi va ISSN’i ko‘chirilgan, domen boshqa. Domenni SCImago yoki Scopus’dagi jurnal sahifasida ko‘rsatilgan rasmiy sayt bilan solishtiring.</li></ul>
<p><b>Tekshirish tartibi:</b> 1) ISSN’ni ISSN Portal’da toping; 2) indeksni Scopus Sources / SCImago / MJL’da tasdiqlang; 3) OAK’ning «g‘irrom» jurnallar ro‘yxati va ogohlantirishlarini ko‘ring; 4) «Think. Check. Submit.» nazorat ro‘yxatidan o‘ting. Atlasning «Tekshiruv» bo‘limi 1–3-bandlarni bir joyda bajaradi.</p>`,
  src:[["OAK: ilmiy «g‘irrom» jurnallar","https://oak.uz/pages/6395"],["OAK ogohlantirishi, 19.02.2026","https://oak.uz/pages/28517"],["ISSN Portal","https://portal.issn.org"],["Think. Check. Submit.","https://thinkchecksubmit.org"]]},
 {id:"discontinued",c:"chk",d:"2026-12-02",t:["Jurnal Scopus’dan chiqarilsa, maqolam nima bo‘ladi?","Журнал исключён из Scopus: что будет со статьёй?","A journal was dropped from Scopus: what happens to my article?"],
  s:["Avval indekslangan maqolalar qoladi, yangilari qo‘shilmaydi.","Ранее проиндексированное остаётся, новое не добавляется.","Indexed content stays; new articles are not added."],
  b:`<p>Elsevier qoidasiga ko‘ra jurnal qamrovi to‘xtatilganda Scopus’dagi mavjud maqolalar saqlanadi, lekin yangi maqolalar qo‘shilmaydi. Juda og‘ir axloqiy buzilish holatlarida esa avval indekslangan kontent ham olib tashlanishi mumkin.</p>
<p>Shuning uchun maqola <b>chiqarilish sanasidan oldin</b> Scopus’da paydo bo‘lgan bo‘lishi muhim. Atlas kartasida «Scopus ✕» belgisi va «qamrov to‘xtagan bo‘lishi mumkin» ogohlantirishi shu holatni bildiradi. OAK 19.02.2026 da Scopus’ning 2026-yil yanvar holatidagi chiqarilganlar ro‘yxatini e’lon qilgan.</p>
<p>Amaliy qadam: maqolangizni Scopus’da DOI yoki nomi bo‘yicha toping; topilmasa va jurnal chiqarilgan bo‘lsa, ilmiy kengash bilan maslahatlashing.</p>`,
  src:[["Elsevier: The guardians of Scopus","https://www.elsevier.com/connect/the-guardians-of-scopus"],["Scopus content policy","https://www.elsevier.com/products/scopus/content/content-policy-and-selection"],["OAK, 19.02.2026","https://oak.uz/pages/28517"]]},
 {id:"metrics",c:"met",d:"2026-12-02",t:["Kvartil, CiteScore, SJR va JIF: farqi nimada","Квартиль, CiteScore, SJR и JIF: в чём разница","Quartile, CiteScore, SJR and JIF: the differences"],
  s:["Nega bitta jurnal SCImago’da Q1, Scopus’da Q2 bo‘lishi mumkin.","Почему журнал может быть Q1 в SCImago и Q2 в Scopus.","Why a journal can be Q1 in SCImago and Q2 in Scopus."],
  b:`<ul><li><b>JIF</b> (Clarivate, WoS): 2 yillik oyna; maxrajda faqat maqola va sharhlar.</li><li><b>CiteScore</b> (Scopus): 4 yillik oyna; 5 hujjat turi; kvartil persentil bo‘yicha (Q1 = 75–99).</li><li><b>SJR</b> (SCImago): 3 yillik oyna; iqtiboslar manba obro‘siga qarab vaznlanadi; 313 kategoriya ichida kvartil.</li><li><b>SNIP</b> (CWTS): 3 yil; soha iqtibos odatiga qarab normallashtiriladi.</li></ul>
<p>Kvartillar farq qilishining asosiy sabablari: oyna, hujjat turlari, kategoriyalar, kvartil qoidasi, bir nechta kategoriya, chegaradagi jurnallar va yangilanish vaqti. OAK va ilmiy kengash qaysi manbani talab qilishini oldindan aniqlang.</p>
<p>To‘liq metodologiya va manbalar — «Haqida» sahifasidagi «Jurnal ko‘rsatkichlari» bo‘limida. Atlasdagi exaly ko‘rsatkichlari mustaqil indeks, JIF emas.</p>`,
  src:[["Atlas: metodologiya","legal/about.html#metrics"],["SCImago Help","https://www.scimagojr.com/help.php"],["What is CiteScore?","https://www.elsevier.support/scopus/answer/what-is-citescore"]]},
 {id:"issn",c:"chk",d:"2026-12-02",t:["ISSN va eISSN: haqiqiyligini tekshirish","ISSN и eISSN: как проверить подлинность","ISSN and eISSN: checking they are real"],
  s:["Bosma va elektron ISSN, ISSN Portal va keng tarqalgan xatolar.","Печатный и электронный ISSN, ISSN Portal и частые ошибки.","Print vs electronic ISSN, ISSN Portal and common pitfalls."],
  b:`<p>ISSN — 8 xonali raqam (XXXX-XXXX, oxirgisi X bo‘lishi mumkin). Bosma (p-ISSN) va elektron (e-ISSN) versiyalar alohida raqam oladi. Bazalar jurnalni ikkalasidan biri bo‘yicha topishi mumkin, shuning uchun atlas ikkalasini ham tekshiradi.</p>
<ul><li>ISSN Portal’da raqam, nom va nashr mamlakati mos kelishini tekshiring.</li><li>Jurnal saytidagi ISSN bazadagi bilan mos kelmasa — bu klon belgisi bo‘lishi mumkin.</li><li>Ba’zi saytlar «ISSN berilgan» deb hali tasdiqlanmagan (provisional) raqamni ko‘rsatadi; holatini portalda ko‘ring.</li></ul>`,
  src:[["ISSN Portal","https://portal.issn.org"],["ISSN International Centre","https://www.issn.org"]]},
 {id:"apc",c:"sub",d:"2026-12-02",t:["APC, Open Access va gibrid jurnallar","APC, открытый доступ и гибридные журналы","APC, open access and hybrid journals"],
  s:["Qachon to‘lov kerak, «diamond» OA va obuna jurnali farqi.","Когда нужна оплата; diamond OA и подписные журналы.","When you pay; diamond OA vs subscription journals."],
  b:`<ul><li><b>Gold OA (APC)</b>: maqola hamma uchun ochiq, xarajatni muallif yoki tashkilot to‘laydi.</li><li><b>Diamond OA</b>: ochiq va mualliflardan to‘lov olinmaydi.</li><li><b>Obuna / gibrid</b>: chop etish bepul; ochiq kirishni xohlasangiz — ixtiyoriy pullik variant.</li></ul>
<p>Atlasda «APC» filtri shu toifalarni ajratadi; summa jurnal yoki DOAJ ma’lumotidan olinadi va valyuta ko‘rsatiladi. To‘lovni faqat maqola <b>qabul qilingandan keyin</b>, rasmiy hisob-faktura orqali qiling. DOAJ’da ro‘yxatdan o‘tgan OA jurnallar ma’lumoti CC0 litsenziyasida ochiq.</p>`,
  src:[["DOAJ","https://doaj.org"]]},
 {id:"formats",c:"sub",d:"2026-12-02",t:["Qaysi formatda yuborish kerak: Word, LaTeX, PDF","В каком формате подавать: Word, LaTeX, PDF","Which file format to submit: Word, LaTeX, PDF"],
  s:["Nashriyot qoidalari va .docm nega xavfli.","Правила издателей и почему .docm рискован.","Publisher rules and why .docm is risky."],
  b:`<p>Atlasning «Format» filtri yirik nashriyotlarning rasmiy mualliflar sahifalariga asoslanadi (Elsevier, Springer Nature, Taylor & Francis, Wiley, MDPI, IEEE, SAGE, OUP, CUP, De Gruyter, IOP, Frontiers). Belgi * — «jurnalga bog‘liq».</p>
<ul><li>Ko‘pchilik Word (.docx) va LaTeX’ni qabul qiladi; LaTeX odatda .tex + .cls/.sty + .bib ZIP ko‘rinishida.</li><li>Ayrimlari birinchi topshiriq uchun bitta PDF’ni yetarli deb biladi (masalan, IOP), ba’zilari PDF’ni qabul qilmaydi (SAGE, MDPI, Frontiers).</li><li><b>.docm</b> (makrosli Word) hech bir nashriyot ro‘yxatida yo‘q; .docx sifatida saqlang.</li></ul>
<p>Har doim jurnalning o‘z «Guide for authors» sahifasi ustun turadi — kartadagi «Yo‘riqnoma» havolasidan foydalaning.</p>`,
  src:[["Elsevier LaTeX instructions","https://www.elsevier.com/researcher/author/policies-and-guidelines/latex-instructions"],["Wiley ReX file types","https://rex-docs.atypon.com/wiley-rex/author_portal/c_auth_faq_upload-supported-file-types.html"]]},
 {id:"timeline",c:"sub",d:"2026-12-02",t:["Nashr qancha vaqt oladi: atlasdagi «Jarayon» qanday hisoblanadi","Сколько ждать публикации: как считается «Процесс»","How long publication takes: how “Process” is computed"],
  s:["Crossref sanalari, DOAJ va noaniqlik oralig‘i.","Даты Crossref, DOAJ и интервал неопределённости.","Crossref dates, DOAJ and the uncertainty range."],
  b:`<p>Atlas jurnalning so‘nggi maqolalaridagi Crossref sanalaridan foydalanadi: <i>received → accepted → online</i>. Natija mediana va 10–90% oraliq sifatida ko‘rsatiladi. Kamida 8 ta maqola bo‘lmasa, «ko‘rib chiqish + ishlab chiqarish» yig‘indisi yoki DOAJ’da jurnal e’lon qilgan o‘rtacha haftalar olinadi.</p>
<p>Tezlik sinflari: <b>Tez</b> ≤ 3 oy, <b>O‘rtacha</b> 3–6 oy, <b>Sekin</b> 6–12 oy, <b>Juda sekin</b> &gt; 12 oy. Bu o‘tgan maqolalar bo‘yicha baho: qayta ishlash soni va tahririyat yuklamasiga qarab sizning holatingiz farq qilishi mumkin.</p>`,
  src:[["Crossref REST API","https://www.crossref.org/documentation/retrieve-metadata/rest-api/"],["DOAJ","https://doaj.org"]]},
 {id:"orcid",c:"sub",d:"2026-12-02",t:["ORCID va DOI: nima uchun kerak","ORCID и DOI: зачем они нужны","ORCID and DOI: why you need them"],
  s:["Muallif identifikatori va maqolaning doimiy havolasi.","Идентификатор автора и постоянная ссылка на статью.","Author identifier and a persistent article link."],
  b:`<p><b>ORCID</b> — muallifning bepul doimiy identifikatori: ism yozilishi har xil bo‘lsa ham ishlaringiz bitta profilga bog‘lanadi. Ko‘p jurnallar topshirishda ORCID so‘raydi.</p>
<p><b>DOI</b> — maqolaning doimiy raqamli identifikatori (masalan, 10.xxxx/...). DOI bor maqolani doi.org orqali topish va Scopus’da indekslanganini tekshirish oson. DOI berilgani jurnal indekslanganini anglatmaydi.</p>`,
  src:[["ORCID","https://orcid.org"],["DOI Foundation","https://www.doi.org"]]},
 {id:"reform2027",c:"law",d:"2026-12-02",t:["2027-yil 1-yanvardan ilmiy darajalar berishdagi o‘zgarishlar (PF-98)","Изменения в присуждении учёных степеней с 1 января 2027 (УП-98)","Changes to degree awarding from 1 January 2027 (Decree PF-98)"],
  s:["Bekor qilinadigan bosqichlar, o‘tish davri va loyiha holatidagi talablar.","Отменяемые этапы, переходный период и требования из проекта.","Abolished steps, the transition and draft requirements."],
  b:`<p>Prezidentning 2026-yil 26-maydagi PF-98-son Farmoni bilan 2027-yil 1-yanvardan quyidagilar bekor qilinadi: chet tili malakaviy imtihoni (mustaqil izlanuvchilar bundan mustasno), mavzuni OAK’da ro‘yxatdan o‘tkazish va himoya haqida OAK orqali e’lon berish, yetakchi tashkilotda muhokama, avtoreferatni chop etish, amaliyotga joriy etish xulosasi, OAK ekspert kengashi ekspertizasi va ilmiy kengash qarorini OAK’da tasdiqlash.</p>
<p><b>O‘tish davri:</b> 2027-yil 1-yanvarga qadar OAK himoya e’lonini bergan va himoya o‘tkazilgan izlanuvchilarga daraja eski tartibda beriladi. OAK Rayosatining 29.10.2026 dagi 391/2-son qaroriga ko‘ra amaldagi tartibda e’lon uchun hujjatlar 13-noyabrgacha qabul qilingan, e’lonlar 30-noyabrda yakunlangan.</p>
<p>OAK Fanlar akademiyasi tizimiga o‘tkazildi; 2027-yildan ilmiy kengashlar reyting asosida baholanadi.</p>
<p class="note"><b>Diqqat:</b> yangi «Ilmiy darajalar berish tartibi to‘g‘risida»gi nizom hozircha <b>loyiha</b>. Matbuotda keltirilgan raqamlar (masalan, PhD uchun kamida 8 ta ilmiy ish, dissertatsiya hajmi PhD — 120 bet, DSc — 200 bet) yakuniy emas. Tasdiqlangan matnni lex.uz va oak.uz’da kuting.</p>`,
  src:[["PF-98, lex.uz","https://lex.uz/docs/8236688"],["norma.uz sharhi","https://norma.uz/oz/qonunchilikda_yangi/ilmiy_kadrlar_tayerlash_tizimi_isloh_qilinmoqda"],["talimxabarlari.uz: 391/2-son qaror","https://talimxabarlari.uz/82580/"]]},
 {id:"verified",c:"atl",d:"2026-12-02",t:["«Tekshirilgan» belgisi nimani anglatadi","Что означает отметка «Проверено»","What the “Verified” badge means"],
  s:["Moderator qaysi bandlarni qo‘lda tasdiqlaydi.","Какие пункты модератор подтверждает вручную.","Which items a moderator confirms by hand."],
  b:`<p>Belgini faqat moderator qo‘yadi, va faqat quyidagi bandlarning barchasi tekshirilganda: ISSN Portal’da ISSN; rasmiy sayt va tahririyat; OAK ro‘yxatidagi holat va shifrlar; indeksning rasmiy bazadagi tasdig‘i; APC va topshirish shartlari. Har bir belgi yonida tekshiruv sanasi va manba havolasi turadi; tuzatishlar audit jurnaliga yoziladi.</p>
<p>Belgi sanadagi holatni bildiradi. Belgisi yo‘q jurnal «yomon» degani emas — u avtomatik manbalar asosida ko‘rsatiladi. «Faqat tekshirilganlar» filtri «Qo‘shimcha» bo‘limida.</p>`,src:[]},
 {id:"compare",c:"atl",d:"2026-12-02",t:["Jurnallarni solishtirish, kartalar ko‘rinishi va eksport","Сравнение журналов, режим карточек и экспорт","Comparing journals, card view and export"],
  s:["3 ta jurnalni yonma-yon ko‘rish va ro‘yxatni yuklab olish.","Сравнение до 3 журналов и выгрузка списка.","Side-by-side for up to 3 journals and list export."],
  b:`<ul><li>Ro‘yxatdagi <b>⇄</b> tugmasi bilan 3 tagacha jurnalni tanlang, pastdagi paneldan «Solishtirish»ni bosing: kvartil, SJR, CiteScore, APC, muddat, formatlar va boshqa maydonlar yonma-yon chiqadi.</li>
<li>Asboblar panelidagi ☰ / ▦ tugmalari ro‘yxat va kartalar ko‘rinishini almashtiradi; tanlov brauzerda saqlanadi.</li>
<li>«Eksport» — Excel, CSV, JSON yoki filtrlar havolasi. Ma’lumot Apache 2.0 asosida; exaly maydonlari CC BY-SA 4.0.</li></ul>`,src:[]}
];
let GQ="",GC="";
function guidesHTML(){
  const li=LI(),q=GQ.toLowerCase();
  const list=GUIDES.filter(g=>(!GC||g.c===GC)&&(!q||(g.t.join(" ")+" "+g.s.join(" ")+" "+g.b).toLowerCase().includes(q)));
  const note=L!=="uz"?`<p class="note">${tr(["","Полный текст руководств пока на узбекском; названия и краткое содержание переведены.","Full guide text is in Uzbek for now; titles and summaries are translated."])}</p>`:"";
  return `<div class="glib"><h2>${esc(t("tabA"))}</h2><p class="lead">${tr(["Jurnal tanlash, tekshirish va topshirish bo‘yicha qisqa, manbali qo‘llanmalar. Har birida sana va manbalar ko‘rsatilgan.","Короткие руководства с источниками: выбор, проверка и подача. У каждого указаны дата и источники.","Short, sourced guides on choosing, checking and submitting. Each shows its date and sources."])}</p>${note}
  <div class="gbar"><input id="gq" type="search" placeholder="${esc(tr(["Qo‘llanmalardan qidirish…","Поиск по руководствам…","Search guides…"]))}" value="${esc(GQ)}"><div class="gcats"><button data-gc="" aria-pressed="${!GC}">${tr(["Barchasi","Все","All"])} (${GUIDES.length})</button>${Object.entries(GCATS).map(([k,v])=>`<button data-gc="${k}" aria-pressed="${GC===k}">${esc(v[li])} (${GUIDES.filter(g=>g.c===k).length})</button>`).join("")}</div></div>
  <div class="glist">${list.map(g=>`<details class="card guide" id="g-${g.id}"><summary><span class="gcat">${esc(GCATS[g.c][li])}</span><b>${esc(g.t[li])}</b><span class="note">${esc(g.s[li])}</span></summary><div class="gbody">${g.b}${g.src.length?`<p class="gsrc"><b>${tr(["Manbalar","Источники","Sources"])}:</b> ${g.src.map(s=>`<a href="${esc(s[1])}" target="_blank" rel="noopener">${esc(s[0])}</a>`).join(" · ")}</p>`:""}<p class="note">${tr(["Yangilangan","Обновлено","Updated"])}: ${esc(g.d.split("-").reverse().join("."))} · <a href="#g-${g.id}" data-glink="${g.id}">${tr(["havola","ссылка","link"])}</a></p></div></details>`).join("")||`<p class="note">${tr(["Hech narsa topilmadi","Ничего не найдено","Nothing found"])}</p>`}</div></div>`;
}
function renderGuides(){
  const el=$("#docA");if(!el)return;let lib=el.querySelector(".glib");
  if(!lib){lib=document.createElement("div");el.prepend(lib);
    const main=document.createElement("details");main.className="card guide mainguide";
    const nodes=[...el.childNodes].filter(n=>n!==lib&&!(n.classList&&n.classList.contains("ai")));
    main.innerHTML=`<summary><span class="gcat">${esc(GCATS.sel[LI()])}</span><b>${tr(["Asosiy yo‘riqnoma: jurnal tanlashdan yuborishgacha","Основная памятка: от выбора журнала до подачи","Core guide: from choosing a journal to submitting"])}</b></summary>`;
    const body=document.createElement("div");body.className="gbody";nodes.forEach(n=>body.appendChild(n));main.appendChild(body);lib.after(main)}
  const tmp=document.createElement("div");tmp.innerHTML=guidesHTML();lib.replaceWith(tmp.firstElementChild);
  const h=location.hash.match(/^#g-([\w-]+)$/);if(h){const d=document.getElementById("g-"+h[1]);if(d){d.open=true;setTimeout(()=>d.scrollIntoView({block:"start"}),60)}}
}

/* ── legislation ── */
const LAWT={law:["Qonun","Закон","Law"],dec:["Prezident farmoni","Указ Президента","Presidential decree"],res:["Vazirlar Mahkamasi qarori","Постановление Кабмина","Cabinet resolution"],oak:["OAK Rayosati qarori","Решение Президиума ВАК","OAK Presidium decision"],drf:["Loyiha","Проект","Draft"]};
const LAWS=[["ok","Amalda","Действует","In force"],["tr","O‘tish davri: 31.12.2026 gacha","Переходный период: до 31.12.2026","Transition: until 31.12.2026"],["dr","Loyiha (kuchga kirmagan)","Проект (не вступил в силу)","Draft (not in force)"]];
const LAW=[
 {k:"dec",n:"PF-98",d:"2026-05-26",st:"ok",t:["“Yangi avlod ilmiy kadrlarini tayyorlash va ularni attestatsiya qilish tizimini takomillashtirish to‘g‘risida”","«О совершенствовании системы подготовки и аттестации научных кадров нового поколения»","On improving the training and attestation of a new generation of research staff"],
  s:["2027-yil 1-yanvardan himoyadagi bir qator bosqichlar bekor qilinadi; OAK Fanlar akademiyasi tizimiga o‘tkaziladi; ilmiy kengashlar reytingi joriy etiladi.","С 1 января 2027 отменяется ряд этапов защиты; ВАК переводится в систему Академии наук; вводится рейтинг учёных советов.","From 1 Jan 2027 several defence steps are abolished; the OAK moves under the Academy of Sciences; a rating of scientific councils is introduced."],u:"https://lex.uz/docs/8236688",g:"reform2027"},
 {k:"law",n:"O‘RQ-576",d:"2019-10-29",st:"ok",t:["“Ilm-fan va ilmiy faoliyat to‘g‘risida”gi Qonun","Закон «О науке и научной деятельности»","Law on Science and Scientific Activity"],
  s:["Ilm-fan va ilmiy faoliyat sohasidagi munosabatlarni tartibga soluvchi asosiy qonun.","Основной закон, регулирующий отношения в сфере науки и научной деятельности.","The core law governing science and research activity."],u:"https://lex.uz/docs/4571490"},
 {k:"oak",n:"239/4 (AV 2894)",d:"2017-05-31",st:"tr",t:["Ilmiy darajalar berish tartibi to‘g‘risidagi nizom","Положение о порядке присуждения учёных степеней","Regulation on the procedure for awarding scientific degrees"],
  s:["Amaldagi nizom (Adliya vazirligida 23.06.2017 da ro‘yxatdan o‘tgan). 2027-yil 1-yanvargacha e’lon berilgan va o‘tkazilgan himoyalar shu tartibda ko‘riladi.","Действующее положение (зарегистрировано Минюстом 23.06.2017). Защиты, объявленные и проведённые до 1 января 2027, рассматриваются по нему.","Current regulation (registered by the Ministry of Justice on 23.06.2017). Defences announced and held before 1 Jan 2027 follow it."],u:"https://lex.uz/docs/3244217"},
 {k:"res",n:"304",d:"2017-05-22",st:"ok",t:["“Oliy ta’limdan keyingi ta’lim tizimini yanada takomillashtirish chora-tadbirlari to‘g‘risida”","«О мерах по дальнейшему совершенствованию системы послевузовского образования»","On further improving postgraduate education"],
  s:["Doktorantura va oliy ta’limdan keyingi ta’lim tizimi, davlat talablari.","Система докторантуры и послевузовского образования, государственные требования.","Doctoral and postgraduate education system and state requirements."],u:"https://lex.uz/docs/3213410"},
 {k:"oak",n:"391/2",d:"2026-10-29",st:"ok",t:["Amaldagi tartibda himoya e’lonlarini yakunlash to‘g‘risida","О завершении объявлений о защитах по действующему порядку","On closing defence announcements under the current procedure"],
  s:["E’lon uchun hujjatlar 13.11.2026 gacha qabul qilingan, OAK saytidagi e’lonlar 30.11.2026 da yakunlangan; e’lon qilingan himoyalar 31.12.2026 gacha o‘tkaziladi.","Документы для объявлений принимались до 13.11.2026, объявления на сайте ВАК завершены 30.11.2026; объявленные защиты проводятся до 31.12.2026.","Documents accepted until 13.11.2026; announcements on the OAK site closed on 30.11.2026; announced defences are held by 31.12.2026."],u:"https://talimxabarlari.uz/82580/",un:"talimxabarlari.uz"},
 {k:"oak",n:"10.06.2026",d:"2026-06-10",st:"ok",t:["Xalqaro bazalar toifalari (A, B, C)","Категории международных баз (A, B, C)","International database categories (A, B, C)"],
  s:["Dissertatsiya natijalari uchun tan olinadigan xalqaro bazalar A/B/C toifalariga ajratildi; 15 ta platforma mustaqil mezon emas.","Признаваемые международные базы разделены на категории A/B/C; 15 платформ больше не самостоятельный критерий.","Recognised international databases grouped into A/B/C; 15 platforms no longer count on their own."],u:"https://oak.uz/pages/30577",g:"abc"},
 {k:"oak",n:"19.02.2026",d:"2026-02-19",st:"ok",t:["Shubhali nashrlar haqida ogohlantirish va Scopus’dan chiqarilganlar ro‘yxati","Предупреждение о сомнительных изданиях и список исключённых из Scopus","Warning on questionable outlets and the Scopus discontinued list"],
  s:["Scopus’ning 2026-yil yanvar holatidagi chiqarilgan manbalari ro‘yxati e’lon qilindi.","Опубликован список источников, исключённых из Scopus, по состоянию на январь 2026.","Scopus discontinued sources as of January 2026 published."],u:"https://oak.uz/pages/28517",g:"discontinued"},
 {k:"oak",n:"352/4",d:"2024-04-01",st:"ok",t:["16 ta xalqaro nashriyot va bazani ro‘yxatdan chiqarish","Исключение 16 международных издательств и баз","Removal of 16 international publishers and databases"],
  s:["Ro‘yxatdan 16 ta xalqaro nashriyot va baza chiqarildi.","Из перечня исключены 16 международных издательств и баз.","16 international publishers and databases removed from the list."],u:"https://oak.uz/pages/17522"},
 {k:"drf",n:"—",d:"2026-11",st:"dr",t:["Ilmiy darajalar berish tartibi to‘g‘risidagi yangi nizom (loyiha)","Новое положение о порядке присуждения учёных степеней (проект)","New regulation on awarding scientific degrees (draft)"],
  s:["PF-98 asosida tayyorlangan, 2027-yil 1-yanvardan kuchga kiritish rejalashtirilgan. Raqamlar (ilmiy ishlar soni, hajm) yakuniy emas.","Подготовлен на основе УП-98, планируется ввести с 1 января 2027. Цифры (число работ, объём) не окончательные.","Prepared under PF-98, planned for 1 Jan 2027. Figures (number of papers, length) are not final."],u:"https://talimxabarlari.uz/82888/",un:"talimxabarlari.uz",g:"reform2027"}
];
let LK="";
function renderLaw(){
  const el=$("#docL");if(!el)return;const li=LI();
  const rows=LAW.filter(x=>!LK||x.k===LK).sort((a,b)=>b.d.localeCompare(a.d));
  el.innerHTML=`<h2>${esc(t("tabL"))}</h2><p class="lead">${tr(["Ilmiy darajalar, OAK ro‘yxati va nashr talablariga oid asosiy hujjatlar. Har biri rasmiy matnga (lex.uz yoki oak.uz) havola bilan; rasmiy matn topilmaganda manba alohida ko‘rsatilgan.","Основные документы об учёных степенях, перечне ВАК и требованиях к публикациям. Ссылки на официальный текст (lex.uz или oak.uz); если его нет, источник указан отдельно.","Key documents on degrees, the OAK list and publication requirements, linked to the official text (lex.uz or oak.uz); where none was found, the source is named."])}</p>
  <div class="gcats"><button data-lk="" aria-pressed="${!LK}">${tr(["Barchasi","Все","All"])} (${LAW.length})</button>${Object.entries(LAWT).map(([k,v])=>LAW.some(x=>x.k===k)?`<button data-lk="${k}" aria-pressed="${LK===k}">${esc(v[li])}</button>`:"").join("")}</div>
  <div class="laws">${rows.map(x=>{const s=LAWS.find(z=>z[0]===x.st);return `<div class="card law"><div class="lawh"><span class="tag">${esc(LAWT[x.k][li])}</span><span class="tag lst ${x.st}">${esc(s[li+1])}</span><span class="note">${esc(x.n)} · ${esc(x.d.split("-").reverse().join("."))}</span></div><h3>${esc(x.t[li])}</h3><p>${esc(x.s[li])}</p><p class="note"><a href="${esc(x.u)}" target="_blank" rel="noopener">${x.un?esc(x.un)+" ("+tr(["matbuot manbasi","источник СМИ","press source"])+")":esc(x.u.replace("https://",""))} ↗</a>${x.g?` · <a href="#g-${x.g}" data-gopen="${x.g}">${tr(["Qo‘llanma","Руководство","Guide"])}</a>`:""}</p></div>`}).join("")}</div>
  <p class="note">${tr(["Bu ro‘yxat ma’lumot uchun; huquqiy kuchga faqat lex.uz va oak.uz’dagi rasmiy matn ega. Tekshirilgan sana: 02.12.2026.","Список справочный; юридическую силу имеет только официальный текст на lex.uz и oak.uz. Проверено: 02.12.2026.","For information only; only the official text on lex.uz and oak.uz is legally binding. Checked: 02.12.2026."])}</p>`;
}

/* ── wiring ── */
const _renderDocs=renderDocs;renderDocs=function(){_renderDocs();renderGuides();if(!$("#tab-l").hidden)renderLaw()};
const _renderList=renderList;renderList=function(){_renderList();applyView();renderCmpTray()};
const _applyLang=typeof applyLang==="function"?applyLang:null;if(_applyLang)applyLang=function(){_applyLang();if($("#tab-l")&&!$("#tab-l").hidden)renderLaw();renderCmpTray()};
document.addEventListener("click",e=>{
  const v=e.target.closest(".viewseg button");if(v){VIEWMODE=v.dataset.view;try{localStorage.setItem("oakView",VIEWMODE)}catch(x){}applyView();return}
  const c=e.target.closest("[data-cmp]");if(c){e.stopPropagation();e.preventDefault();toggleCmp(c.dataset.cmp);return}
  const cx=e.target.closest("[data-cmpx]");if(cx){toggleCmp(cx.dataset.cmpx);return}
  if(e.target.closest("[data-cmpclear]")){[...CMP].forEach(id=>CMP.delete(id));saveCmp();document.querySelectorAll("[data-cmp]").forEach(b=>b.setAttribute("aria-pressed","false"));renderCmpTray();return}
  if(e.target.closest("[data-cmpopen]")){openCmp();return}
  if(e.target.closest("#cmpClose")){$("#cmpDlg").close?$("#cmpDlg").close():$("#cmpDlg").removeAttribute("open");return}
  const cg=e.target.closest("[data-cmpgo]");if(cg){e.preventDefault();$("#cmpDlg").close&&$("#cmpDlg").close();openDetail(cg.dataset.cmpgo);return}
  const gc=e.target.closest("[data-gc]");if(gc){GC=gc.dataset.gc;renderGuides();return}
  const lk=e.target.closest("[data-lk]");if(lk){LK=lk.dataset.lk;renderLaw();return}
  const go=e.target.closest("[data-gopen]");if(go){e.preventDefault();setTab("a");GC="";GQ="";renderGuides();const d=document.getElementById("g-"+go.dataset.gopen);if(d){d.open=true;d.scrollIntoView({block:"start"})}return}
  const gl=e.target.closest("[data-glink]");if(gl){e.preventDefault();const u=location.origin+location.pathname+"#g-"+gl.dataset.glink;try{navigator.clipboard.writeText(u);toast(tr(["Havola nusxalandi","Ссылка скопирована","Link copied"]))}catch(x){}return}
},true);
document.addEventListener("input",e=>{if(e.target.id==="gq"){GQ=e.target.value;const pos=e.target.selectionStart;renderGuides();const n=$("#gq");if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch(x){}}}});
document.addEventListener("keydown",e=>{const c=e.target.closest&&e.target.closest("[data-cmp]");if(c&&(e.key==="Enter"||e.key===" "))e.stopPropagation()},true);
window.addEventListener("hashchange",()=>{if(/^#g-/.test(location.hash)){setTab("a");renderGuides()}});
if(/^#g-/.test(location.hash))setTimeout(()=>{setTab("a");renderGuides()},0);

/* ── home link + site-relative links (domain-independent on the deployed site) ── */
function goHome(){
  try{if(typeof closeDrawer==="function")closeDrawer()}catch(e){}
  const d=$("#cmpDlg");if(d&&d.open&&d.close)d.close();
  const r=$("#resetAll");if(r)r.click();
  setTab("j");try{history.replaceState(null,"",location.pathname)}catch(e){}
  window.scrollTo({top:0,behavior:"smooth"});
}
document.addEventListener("click",e=>{const h=e.target.closest("#homeLink");if(!h)return;if(e.metaKey||e.ctrlKey||e.shiftKey||e.button===1)return;e.preventDefault();goHome()});
(function siteLinks(){
  const base=(window.ATLAS_CONFIG||{}).siteUrl;if(!base)return; // artifact copy keeps absolute links
  const OLD="https://mahmudbey.github.io/Jurnal/";
  const fix=root=>root.querySelectorAll('a[href^="'+OLD+'"]').forEach(a=>a.setAttribute("href","./"+a.getAttribute("href").slice(OLD.length)));
  fix(document);new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes)if(n.nodeType===1)fix(n)}).observe(document.body,{childList:true,subtree:true});
})();
