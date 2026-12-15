# Evrika! — onlayn kurslar platformasi

Web Programming fani uchun oʻquv loyihasi. Skillbox kabi onlayn kurslar sotiladigan sayt.
**Frontend:** HTML, CSS, JavaScript (frameworksiz). **Backend:** Node.js + Express.

Jonli versiya: https://evrika-vtyj.onrender.com

## Imkoniyatlar

**Oʻquvchi uchun**
- Katalog: qidiruv (`o'`, `oʻ`, `o‘` yozuvlarini bir xil tushunadi), kategoriya, daraja, saralash
- Kurs sahifasi: kimlar uchun, nimalarni oʻrganasiz, oʻqish formati, dastur, FAQ, oʻqituvchi
- Roʻyxatdan oʻtish (oferta roziligi bilan), kirish, chiqish
- Xarid: promokod (`EVRIKA10`, `STUDENT20`) → buyurtma "toʻlov kutilmoqda" → demo toʻlov → "toʻlangan"
- Kabinet: kurslarim (progress), xaridlar tarixi, profil sozlamalari (ism, parol)
- Dars sahifasi: darslar roʻyxati, video pleyer (YouTube yoki mp4), modul uy vazifasi, progress
- Kurs tugagach sertifikat (PDF qilib saqlash mumkin)

**Administrator uchun** (`/admin.html`)
- Statistika: foydalanuvchilar, buyurtmalar, tushum
- Kurs narxini oʻzgartirish, kursni yashirish/nashr qilish, yangi kurs qoʻshish
- Buyurtmalar va foydalanuvchilar roʻyxati

## Xavfsizlik

- Parollar `scrypt` + salt bilan xeshlanadi, ochiq saqlanmaydi
- Sessiya `httpOnly` + `SameSite=Lax` + `Secure` cookieʼda (JavaScript tokenni koʻrmaydi → XSSʼdan himoya)
- Bazada token emas, uning SHA-256 xeshi saqlanadi; sessiya 30 kunda tugaydi
- Login: 5 ta xato urinishdan keyin 15 daqiqa bloklanadi (brute force himoyasi)
- Xavfsizlik sarlavhalari: CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy
- Barcha kiritmalar serverda tekshiriladi, soʻrov hajmi 20 KB bilan cheklangan
- Frontendda `escapeHtml()` (XSS), loginʼdan keyingi yoʻnaltirish faqat sayt ichida (open redirect himoyasi)
- Video havolalari faqat kursni sotib olganlarga beriladi; admin API faqat admin roliga ochiq

## Ishga tushirish

```
npm install
npm start          # http://localhost:3000
npm test           # API testlari (7 ta)
```

Muhit oʻzgaruvchilari (ixtiyoriy):

| Oʻzgaruvchi | Vazifasi | Standart |
|---|---|---|
| `PORT` | Server porti | 3000 |
| `ADMIN_EMAILS` | Admin boʻladigan email(lar), vergul bilan | `admin@evrika.uz` |
| `DATA_DIR` | `db.json` saqlanadigan papka | `data/` |

Admin boʻlish uchun `ADMIN_EMAILS` dagi email bilan roʻyxatdan oʻting.

## Papka tuzilmasi

```
evrika/
├── server.js              ← serverni yigʻadi: middleware, routerlar, SEO, statik fayllar
├── src/
│   ├── store.js           ← maʼlumotlarni saqlash (xotira + atomik yozish db.json ga)
│   ├── auth.js            ← parol, sessiya, cookie, rollar, urinishlar limiti
│   ├── courses.js         ← kurslar uchun yordamchi funksiyalar
│   └── routes/            ← API: courses, auth, orders, learn, admin
├── data/courses.json      ← boshlangʻich kurslar (birinchi ishga tushishda bazaga nusxalanadi)
├── tests/api.test.js      ← avtomatik testlar
└── public/                ← frontend
    ├── *.html             ← 12 ta sahifa (index, catalog, course, auth, checkout, my-courses,
    │                        learn, certificate, admin, oferta, privacy, 404)
    ├── css/style.css
    └── js/                ← common.js (umumiy) + har sahifaning oʻz fayli
```

## API

| Metod | Manzil | Vazifasi | Kim uchun |
|---|---|---|---|
| GET | `/api/courses?q=&category=&level=&sort=` | Kurslar roʻyxati | Hamma |
| GET | `/api/courses/:id` | Bitta kurs | Hamma |
| GET | `/api/categories`, `/api/stats` | Kategoriyalar, raqamlar | Hamma |
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` | Kirish/chiqish | Hamma |
| GET | `/api/auth/me` | Joriy foydalanuvchi | Login |
| PATCH | `/api/profile` | Ismni oʻzgartirish | Login |
| POST | `/api/profile/password` | Parolni oʻzgartirish | Login |
| POST | `/api/promo/check` | Promokodni tekshirish | Login |
| POST | `/api/orders` | Buyurtma yaratish (pending) | Login |
| POST | `/api/orders/:id/pay` | Demo toʻlov (paid) | Login |
| GET | `/api/orders`, `/api/my-courses` | Xaridlar, kurslarim | Login |
| GET | `/api/learn/:courseId` | Darslar va videolar | Sotib olgan |
| POST | `/api/learn/:courseId/lessons/:lessonId/toggle` | Darsni belgilash | Sotib olgan |
| GET | `/api/certificate/:courseId` | Sertifikat | Kursni tugatgan |
| GET/PATCH/POST | `/api/admin/...` | Statistika, kurslar, buyurtmalar, foydalanuvchilar | Admin |

## Deploy (Render)

GitHub repo → Render → Web Service: Build `npm install`, Start `npm start`, Free tarif.

> **Cheklov:** Render bepul tarifida server uxlab qoladi (birinchi ochilish ~50 soniya) va qayta
> ishga tushganda `db.json` tozalanadi. Doimiy saqlash uchun `src/store.js` ni PostgreSQL bilan
> almashtirish yoki `DATA_DIR` ni doimiy diskka yoʻnaltirish kerak.

## Video qoʻshish

`data/courses.json` (yoki keyinchalik admin panel) dagi darsning `videoUrl` maydoni:
- YouTube: `"videoUrl": "https://www.youtube.com/watch?v=XXXXXXXXXXX"`
- Oʻz fayli: mp4 ni `public/videos/` ga qoʻyib, `"videoUrl": "/videos/dars1.mp4"`

Batafsil izoh `public/js/learn.js` boshida.

## Haqiqiy toʻlov

Hozir demo. Payme/Click ulanganda `POST /api/orders/:id/pay` oʻrniga toʻlov tizimining imzolangan
webhookʼi buyurtmani "paid" qiladi. Batafsil — `src/routes/orders.js` boshidagi izoh.
