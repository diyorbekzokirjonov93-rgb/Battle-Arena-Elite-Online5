# BATTLE ARENA ELITE

Brauzerda ishlaydigan 3D birinchi shaxsdan lazer-teg arena o‘yini. Raqiblar va sheriklar — sun’iy intellekt (AI).
**Onlayn multiplayer yo‘q.**

## Ishga tushirish
**Eng oson yo‘l:** `dist/index.html` faylini Chrome yoki Edge’da oching. Hech narsa o‘rnatish shart emas.

**Ishlab chiqish uchun** (Node.js 20+):

    node server.mjs          # http://localhost:5173 (o‘rnatishsiz ishlaydi)
    npm install              # faqat build uchun (esbuild)
    npm run build            # dist/index.html yaratadi
    npm run preview

**Telefonda:** kompyuter va telefon bitta Wi-Fi’da bo‘lsin, `node server.mjs` chiqargan manzilni telefonda oching,
MOBILE MODE tanlang va telefonni gorizontal tuting.

## O‘yin qoidalari
- Rejimlar: 1v1, 2v2, 3v3. Jamoalar: KOBALT (ko‘k), AMBER (to‘q sariq).
- Xaritalar: Sanoat bazasi, Cho‘l forposti, O‘rmon lageri.
- Raund 3 / 5 / 10 daqiqa; 1 raund yoki 3 raunddan eng yaxshisi.
- Nokaut = 1 ochko. Markaziy halqani 5 soniya yolg‘iz ushlash = 1 ochko.
- Maqsad ochko: 1v1 — 15, 2v2 — 20, 3v3 — 25.
- Qurilma: 20 impuls, quvvatlash 1.5 s. Tanaga 20, boshga 34.
- Qalqon: 3 s davomida zararni 80% kamaytiradi (12 s kutish). Tezlik: 4 s (14 s kutish).
- Qayta tug‘ilish: 3 s, so‘ng 2 s himoya.

## Boshqaruv
| Desktop | Amal |
|---|---|
| W A S D / sichqoncha | yurish / kamera |
| Chap / o‘ng tugma | impuls / nishon |
| Shift, Space, C | yugurish, sakrash, o‘tirish |
| Q, E, R | qalqon, tezlik, quvvatlash |
| Tab, Esc yoki P | hisob, pauza |

Mobil: chapda joystik, o‘ng tomonni surib kamera, tugmalar: IMPULS, NISHON, SAKRASH, O‘TIRISH, YUGURISH,
QALQON, TEZLIK, QUVVAT, HISOB, pauza.

## Tuzilma
    src/core        renderer (WebGL2), geometriya, matematika, o‘yin sikli, sozlamalar
    src/maps        uchta xarita va ularni quruvchi
    src/characters  protsedurali inson modeli va animatsiyalar
    src/player      harakat va to‘qnashuv
    src/gameplay    jang qoidalari, raundlar
    src/ai          yo‘l topish (A*) va bot xatti-harakati
    src/desktop, src/mobile   boshqaruv
    src/ui, src/audio, src/effects
    public/         kelajakdagi model/tekstura/audio fayllari uchun (hozir bo‘sh)

## Sinov
`npm test` (Playwright va Chrome kerak): 3 rejim × 3 xarita, menyular, klaviatura, sichqoncha,
uch xil ekran o‘lchamida ko‘p barmoqli sensor sinovi.

## Cheklovlar
- **Three.js va Vite ishlatilmagan**: yaratilgan muhitda paket o‘rnatish o‘chirilgan edi. Buning o‘rniga o‘z WebGL2 rendereri va esbuild.
- Personajlar va jihozlar **protsedurali** (kod bilan yasalgan); tashqi GLTF/GLB modellar yo‘q va yuklagich ham yo‘q. Fotorealistik emas.
- Ovozlar Web Audio bilan sintez qilingan, tekstura fayllari yo‘q (shader naqshlari).
- Ambient occlusion soddalashtirilgan (yerga yaqin soyalash).
- AI faqat yer sathida yuradi; platforma va zinalarga chiqmaydi.
- Onlayn rejim uchun asos bor: har bir o‘yinchi `intent` obyekti orqali boshqariladi (`src/player/actor.js`),
  uni tarmoqdan ham to‘ldirish mumkin. Haqiqiy onlayn uchun server, sinxronlash va zararni serverda hisoblash kerak.
- Real telefon va videokartada FPS o‘lchanmagan; sinovlar dasturiy rendererda o‘tgan. Sekin bo‘lsa LOW tanlang.
- Ba’zi ichki oynalarda (preview) sichqoncha qulflanmaydi: tugmani bosib turib suring yoki faylni to‘g‘ridan-to‘g‘ri oching.

## Yangi: profil, tanga va Magazine
Birinchi kirishda nickname so‘raladi. Eliminatsiya: 20 tanga (+10 ketma-ketlik, maks. 70). Match: g‘alaba 150, boshqa natija 40.
Magazine: 4 qurol, har biriga 5 skin. Kod: src/core/profile.js. Test: node tests/profile.mjs

Zombie Mode, Inventory, Character, Leaderboard (shu qurilmada), tugmalar muharriri (CUSTOMIZE CONTROLS), FPS ko‘rsatkichi (Sozlamalar → Grafika).
Ishga tushirish: npm install; npm run dev; npm run build. Internetsiz: Battle-Arena-Elite-ONE-FILE.html faylini brauzerda oching.

## Military Base
100 NPC (telefonda 60), 4 kishilik jamoalar. F yoki OLISH / MINISH: mashina va buyumlar. G yoki GRANATA: granata. Mashinada: W/S gaz-orqaga, A/D rul, Space tormoz.
Test: node tests/profile.mjs. npm test uchun Playwright va Chrome kerak.

## Yakuniy qo‘shimchalar
X / QUROL: qurol almashtirish. Z / YOTISH. G / GRANATA (Magazine’da 50 tanga). Character: kaska, niqob, ko‘zoynak, qo‘lqop, etik.
O‘rnatish: npm install (internet kerak, package-lock.json shunda yaratiladi). npm run dev, npm run build.
Test: node tests/profile.mjs; npm test (Chrome: CHROME=<yo‘l>).

## 3D do‘kon
Magazine va Character: 3D ko‘rish (suring, g‘ildirak yoki ikki barmoq bilan zoom), sinab ko‘rish, xarid. Test: node tests/shop.cjs (CHROME=<yo‘l>).

## Online multiplayer
Lokal: `npm install && npm run build && npm start` → http://localhost:3000
Render: loyihani GitHub’ga yuklang → Render’da New → Blueprint → repo’ni tanlang (render.yaml). HTTPS/WSS avtomatik.
Netlify: `src/net/config.js` ga `wss://...onrender.com` yozing, `npm run build`, `dist/` ni yuklang; Render’da ALLOWED_ORIGIN = Netlify manzili.
Cheklovlar: ovozli chat, online Zombie/Base/mashina/loot/granata yo‘q; server devor orqali otishni tekshirmaydi.

## Yangi imkoniyatlar
V / OPTIKA — optik nishongoh. Military Base: E — sumkani ochish, H — aptechka, jamoa belgilari va jadvali (mobilda 60 NPC, kompyuterda 100).
Test: `node tests/extras.cjs` (CHROME=brauzer yo‘li).
