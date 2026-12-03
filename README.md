# Jurnallar atlasi

[![CI](https://github.com/Mahmudbey/Jurnal/actions/workflows/ci.yml/badge.svg)](https://github.com/Mahmudbey/Jurnal/actions/workflows/ci.yml)
[![Deploy site](https://github.com/Mahmudbey/Jurnal/actions/workflows/pages.yml/badge.svg)](https://github.com/Mahmudbey/Jurnal/actions/workflows/pages.yml)
[![Sync OAK data](https://github.com/Mahmudbey/Jurnal/actions/workflows/sync.yml/badge.svg)](https://github.com/Mahmudbey/Jurnal/actions/workflows/sync.yml)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Site](https://img.shields.io/badge/sayt-mahmudbey.github.io%2FJurnal-0071e3.svg)](https://mahmudbey.github.io/Jurnal/)

OAK (Oliy attestatsiya komissiyasi) ro‘yxatidagi jurnallar, Scopus va Web of Science jurnallari, OAK qarorlari reestri va nashrlarni tekshirish vositasi — bitta ochiq saytda.

**Sayt:** https://mahmudbey.github.io/Jurnal/ · **Ma’lumot:** [`data/jurnal_data.json`](data/jurnal_data.json) · **Qarorlar:** [`data/decisions.json`](data/decisions.json)

## Imkoniyatlar

| Bo‘lim | Nima qiladi |
|---|---|
| Jurnallar | 31 900 jurnal: OAK holati (shifr bo‘yicha), Scopus/WoS indekslari, kvartil, APC, sayt, e-pochta; filtrlar, saralash, Excel/CSV/JSON eksport |
| Tekshiruv | ISSN yoki nomlar ro‘yxatini (.txt, .csv, .bib, .ris fayldan ham) maqola sanasi va shifr bo‘yicha tekshiradi; HTML/CSV hisobot |
| Qarorlar | OAK Rayosati qarorlari: raqam, sana, e’lon havolasi, kiritilgan/chiqarilgan jurnallar |
| Ogohlantirishlar | OAK e’lon qilgan “g‘irrom” va Scopus’dan chiqarilgan jurnallar belgisi |
| Ishonchlilik | Har bir yozuvda tekshirish darajasi (A/B/C), manba, versiya, iqtibos matni, sana bo‘yicha holat |
| Kabinet (ixtiyoriy) | Kirish (e-pochta havolasi / GitHub), saralanganlar, saqlangan tekshiruvlar, shaxsiy fayllar, xato haqida xabar |
| Real vaqt | Ma’lumot yangilanganda ochiq sahifalar avtomatik yangilanadi (Supabase Realtime) |
| Topshirishdan oldin | Qabul qilinadigan formatlar (Word / LaTeX / PDF / RTF; .docm emas), LaTeX klassi va shablon, topshirish tizimi, mualliflar yo‘riqnomasi, taqriz turi, litsenziya, plagiat va waiver siyosati, tayyorlash ro‘yxati |
| Jarayon muddatlari | Bosqichlar bo‘yicha min–median–max (80% oraliq): qabul qilindi → 1-qaror → tasdiqlandi → onlayn → bosma son; Tez / O‘rtacha / Sekin / Juda sekin filtri va oy slayderi |
| Scopus / SCImago | CiteScore, CiteScore Tracker, SNIP, qamrov yillari, Scopus sohalari; Scopus Source sahifasi, SCImago sahifasi va SJR vidjeti |
| Ulashish | Filtrlar havolada saqlanadi, jurnal havolasi, ma’lumotni / jadvalni (TSV) nusxalash, chop etish / PDF, xato haqida GitHub orqali xabar |
| PWA / RSS | Telefonga o‘rnatish, oflayn kesh, `api/decisions.xml` (OAK qarorlari RSS) |
| API | `api/meta.json`, `api/oak.json` (statik) va Supabase REST: `rpc/search_journals` |

## Qanday ishlaydi

```
oak.uz API + OAK rasmiy ro‘yxati ──► GitHub Actions (har dushanba) ──► data/*.json (git tarixi = versiyalar)
                                           │                                   │
                                           ▼                                   ▼
                                   Supabase (Postgres, Auth,           GitHub Pages (statik sayt,
                                   Storage, Realtime)  ◄────────────── bepul *.github.io domen)
```


## Mahalliy ishga tushirish

```bash
pip install -r requirements.txt pytest
python scripts/sync.py            # rasmiy manbalardan yangilash (internet kerak)
python -m pytest -q tests         # testlar
python scripts/build_site.py && python -m http.server -d _site 8000
```

## Ma’lumot manbalari

| Manba | Maydonlar | Yangilanish |
|---|---|---|
| OAK rasmiy ro‘yxati (oak.uz/pages/31738), e’lonlar (oak.uz/page/23), ogohlantirishlar (pages/6395, 28517) | OAK holati, shifrlar, qarorlar | har hafta |
| SCImago Journal Rank | kvartil, SJR, H-index | yillik |
| Elsevier Scopus Serial Title API | CiteScore, SNIP, qamrov, sohalar | har hafta (25 kundan eskilari) |
| OpenAlex | maqolalar/yil, APC, OA | har hafta (kesh) |
| Crossref REST API | chiqish chastotasi; maqola sanalaridan jarayon muddatlari | har hafta ~2 500–3 000 jurnal |
| DOAJ (CC0 CSV) | taqriz turi, nashrgacha hafta, yo‘riqnoma havolasi, litsenziya, waiver | har hafta |
| MDPI jurnal sahifalari | birinchi qarorgacha / nashrgacha median | har hafta |
| Nashriyot yo‘riqnomalari (`data/publishers.json`) | qabul qilinadigan formatlar, shablonlar | qo‘lda, manba havolasi bilan |

GitHub sozlamalari: **Secrets → `SCOPUS_API_KEY`** (Scopus kaliti; saytga hech qachon chiqmaydi), ixtiyoriy **Variables → `CROSSREF_MAILTO`, `OPENALEX_MAILTO`**. Web of Science ma’lumoti uchun Clarivate Web of Science Journals API kaliti kerak (ilova nomi emas). Hech qanday ma’lumot o‘ylab topilmaydi: har bir o‘zgarish manba havolasi bilan `data/changes/` ga yoziladi. Yakuniy qaror ilmiy kengash va OAK tomonidan qabul qilinadi.

## Litsenziya

© 2026 M. M. Bobokandov. [Apache License 2.0](LICENSE): erkin foydalanish, o‘zgartirish va tarqatish mumkin, lekin [NOTICE](NOTICE) va muallif nomi saqlanishi shart; “Jurnallar atlasi” nomi litsenziyaga kirmaydi. exaly.com maydonlari — CC BY-SA 4.0.

## Ishlab chiqish
Interfeys manbasi `web/src/` da: `index.template.html`, `styles.css`, `js/NN-*.js` (tartib bo‘yicha birlashtiriladi).
`web/index.html` qo‘lda tahrirlanmaydi, u yig‘iladi:
```bash
npm ci
npm run build       # web/index.html (siqilgan)
npm run build:dev   # o‘qiladigan versiya
npm run check       # CI: web/index.html manbaga mosmi
python scripts/build_site.py   # _site/ (GitHub Pages)
```
Reja: `ROADMAP.md`.
