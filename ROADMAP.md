# Jurnallar atlasi — MVP yo‘l xaritasi (2026-12-01 tasdiqlangan)

## Qarorlar
| # | Qaror |
|---|---|
| Foydalanuvchilar | 1) tadqiqotchilar / doktorantlar → 2) ilmiy kengash va OAK ekspertlari → 3) universitetlar |
| Model | Freemium + institutsional obuna; hozircha barcha funksiyalar bepul, pullik qatlam uchun joy qoldiriladi |
| Domen | Hozircha `mahmudbey.github.io/Jurnal`; `.uz` domen keyin |
| Byudjet | $0 (GitHub Pages, Supabase free, GitHub Actions) → keyin kichik VPS |
| n8n | Hozircha yo‘q; foydasi aniq bo‘lsa qo‘shiladi |
| Kirish | Telegram Login + e-mail havola (Google keyin), Supabase Auth |
| Xabarnoma | Telegram bot `@jurnal1bot`; har bir foydalanuvchi hodisa turlari, jurnallar/shifrlar va chastotani o‘zi sozlaydi |
| Ma’lumot | Gibrid: ommaviy katalog statik `data.json` (CDN); foydalanuvchi ma’lumotlari, admin tahrirlari va ogohlantirishlar Supabase’da; tahrirlar `overrides` orqali katalogga qaytadi |
| Admin | Boshlang‘ich admin bmahmudbey@gmail.com; moderatorlar keyin; har bir tahrir audit jurnalida manba bilan |
| Dizayn | Hozirgi Apple uslubi, minimalizm, toza UI/UX; brend elementlari keyin |
| Kod | Modulli manba (`web/src/`), esbuild bilan bitta faylga yig‘iladi; faqat bepul vositalar |
| Statistika | Supabase’dagi anonim, cookie’siz hodisalar |
| Huquqiy | Mustaqil xizmat, operator M. M. Bobokandov, aloqa bmahmudbey@gmail.com; “yakuniy qaror OAK’da” disklaymeri |

## Bosqichlar
1. [x] Kodni modullarga bo‘lish + yig‘ish skripti + CI tekshiruvi (ko‘rinish o‘zgarmaydi)
2. [x] Foydalanish shartlari, Maxfiylik siyosati, disklaymer, Haqida / Metodologiya sahifalari
3. [x] Tekshiruv hisoboti: chop etishga tayyor PDF (rasmiy ko‘rinish, manbalar, sana)
4. [x] Dizayn sayqali, mobil versiya, ikonka
5. [x] Supabase sxemasi + RLS (Actions orqali migratsiya, `SUPABASE_ACCESS_TOKEN`)
6. [x] Kirish: e-mail havola, Telegram Login (Edge Function)
7. [x] Kuzatuv ro‘yxati, foydalanuvchi ogohlantirish sozlamalari, tekshiruv tarixi
8. [x] Ogohlantirish dvigateli: sinxronlashdan keyingi farqlar → Telegram (darhol / dayjest)
9. [x] Admin panel: xato hisobotlari, tahrir + audit, moderatorlar, statistika
10. [x] Telegram bot: `/start`, `/jurnal <ISSN|nom>`, kuzatuv, sozlamalar
11. Keyingi: Google kirish, AI tanlov, foydalanuvchi tajribasi (muddatlar), ochiq API, pullik rejalar, domen, VPS/n8n
