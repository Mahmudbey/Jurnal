# Jurnallar atlasi

OAK (Oliy attestatsiya komissiyasi) ro‘yxatidagi jurnallar, Scopus va Web of Science jurnallari, OAK qarorlari reestri va nashrlarni tekshirish vositasi — bitta ochiq saytda.

**Sayt:** https://mahmudbey.github.io/jurnallar-atlasi/ · **Ma’lumot:** [`data/jurnal_data.json`](data/jurnal_data.json) · **Qarorlar:** [`data/decisions.json`](data/decisions.json)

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
| API | `api/meta.json`, `api/oak.json` (statik) va Supabase REST: `rpc/search_journals` |

## Qanday ishlaydi

```
oak.uz API + OAK rasmiy ro‘yxati ──► GitHub Actions (har dushanba) ──► data/*.json (git tarixi = versiyalar)
                                           │                                   │
                                           ▼                                   ▼
                                   Supabase (Postgres, Auth,           GitHub Pages (statik sayt,
                                   Storage, Realtime)  ◄────────────── bepul *.github.io domen)
```

Batafsil: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · O‘rnatish: [docs/SETUP.md](docs/SETUP.md) · Ma’lumot formati: [docs/DATA.md](docs/DATA.md)

## Mahalliy ishga tushirish

```bash
pip install -r requirements.txt pytest
python scripts/sync.py            # rasmiy manbalardan yangilash (internet kerak)
python -m pytest -q tests         # testlar
python scripts/build_site.py && python -m http.server -d _site 8000
```

## Ma’lumot manbalari

OAK rasmiy ro‘yxati (oak.uz/pages/31738), OAK e’lonlari (oak.uz/page/23), OAK ogohlantirishlari (oak.uz/pages/6395, 28517), SCImago Journal Rank. Hech qanday ma’lumot o‘ylab topilmaydi: har bir o‘zgarish manba havolasi bilan `data/changes/` ga yoziladi. Yakuniy qaror ilmiy kengash va OAK tomonidan qabul qilinadi.

## Litsenziya

Kod — MIT ([LICENSE](LICENSE)). Ma’lumotlar rasmiy ochiq manbalardan olingan; tuzilgan to‘plam — CC BY 4.0 (manbani ko‘rsating: “Jurnallar atlasi”).
