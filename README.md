# Evrika! — onlayn kurslar platformasi

Web Programming fani uchun o'quv loyihasi. Skillbox kabi onlayn kurslar sotiladigan sayt.
**Frontend:** HTML, CSS, JavaScript (frameworksiz). **Backend:** Node.js + Express.

## Imkoniyatlar

- Bosh sahifa: mashhur kurslar, kategoriyalar, "Qanday o'qiysiz", "Biz haqimizda", FAQ
- Katalog: qidiruv, kategoriya va daraja bo'yicha filtr, saralash
- Kurs sahifasi: tavsif, dastur (modullar va darslar), o'qituvchi, narx
- Ro'yxatdan o'tish va kirish (parol hash qilinib saqlanadi)
- Kursni sotib olish (demo to'lov: Karta / Payme / Click)
- Shaxsiy kabinet: "Kurslarim" (progress bilan) va "Xaridlar tarixi"
- Dars o'tish sahifasi: darslar ro'yxati, video pleyer, "Bajarildi" tugmasi, progress
- Telefonga moslashgan (responsive) dizayn, 404 sahifa

## Kompyuterda ishga tushirish

1. [Node.js](https://nodejs.org) o'rnating (18 yoki undan yangi versiya).
2. Loyiha papkasida terminal oching va quyidagilarni yozing:
   ```
   npm install
   npm start
   ```
3. Brauzerda oching: http://localhost:3000

## Papka tuzilmasi

```
evrika/
├── server.js            ← backend: Express server va barcha API
├── package.json         ← loyiha ma'lumoti va kutubxonalar ro'yxati
├── data/
│   ├── courses.json     ← kurslar katalogi (shu yerda kurs qo'shiladi yoki o'zgartiriladi)
│   └── db.json          ← foydalanuvchilar, sessiyalar, xaridlar (server o'zi yaratadi)
└── public/              ← brauzerga beriladigan frontend
    ├── index.html       ← bosh sahifa
    ├── catalog.html     ← katalog
    ├── course.html      ← kurs sahifasi (?id=1)
    ├── auth.html        ← kirish / ro'yxatdan o'tish
    ├── checkout.html    ← to'lov (?id=1)
    ├── my-courses.html  ← shaxsiy kabinet
    ├── learn.html       ← dars o'tish (?course=1&lesson=m1l1)
    ├── 404.html
    ├── css/style.css    ← barcha uslublar
    ├── videos/          ← mp4 videolar uchun joy
    └── js/
        ├── common.js    ← umumiy kod: API, Auth, header/footer, kurs kartochkasi
        └── home.js, catalog.js, course.js, auth.js, checkout.js, my-courses.js, learn.js
```

## API

| Metod | Manzil | Vazifasi | Login kerakmi |
|---|---|---|---|
| GET | `/api/courses?q=&category=&level=&sort=` | Kurslar ro'yxati (filtr bilan) | Yo'q |
| GET | `/api/courses/:id` | Bitta kurs (video havolalarisiz) | Yo'q |
| POST | `/api/auth/register` | Ro'yxatdan o'tish | Yo'q |
| POST | `/api/auth/login` | Kirish | Yo'q |
| POST | `/api/auth/logout` | Chiqish | Ha |
| GET | `/api/auth/me` | Joriy foydalanuvchi | Ha |
| POST | `/api/purchases` | Kursni sotib olish | Ha |
| GET | `/api/my-courses` | Mening kurslarim + progress | Ha |
| GET | `/api/learn/:courseId` | Darslar va videolar (faqat sotib olganlarga) | Ha |
| POST | `/api/learn/:courseId/lessons/:lessonId/toggle` | Darsni bajarildi deb belgilash | Ha |

## Internetga joylash (deploy) — Render

1. https://github.com da yangi repository oching va loyiha fayllarini yuklang
   (`node_modules` va `data/db.json` yuklanmaydi, ular `.gitignore` da ko'rsatilgan).
2. https://render.com ga GitHub orqali kiring.
3. **New → Web Service** ni bosing va repository'ni tanlang.
4. Sozlamalar:
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Instance type: **Free**
5. **Deploy** ni bosing. Bir necha daqiqadan keyin sayt `https://<nom>.onrender.com` manzilida ochiladi.

> **Bilish kerak:** Render bepul tarifida server bir muddat ishlatilmasa "uxlaydi" va birinchi ochilishda
> taxminan 30–60 soniya kutiladi. Server qayta ishga tushganda `db.json` dagi ma'lumotlar
> (ro'yxatdan o'tganlar va xaridlar) o'chib ketishi mumkin. Taqdimot oldidan saytni bir marta ochib qo'ying.
> Ma'lumotlarni doimiy saqlash uchun keyingi qadam: haqiqiy ma'lumotlar bazasi (masalan, PostgreSQL yoki MongoDB Atlas).

## Video qo'shish

Hozir darslarda video o'rnida joy ko'rsatiladi. Video qo'shish uchun `data/courses.json` dagi
darsning `videoUrl` maydonini to'ldiring:

- **YouTube (eng oson):** videoni "Unlisted" qilib yuklang va havolasini yozing:
  `"videoUrl": "https://www.youtube.com/watch?v=XXXXXXXXXXX"`
- **O'z fayli:** mp4 faylni `public/videos/` ga qo'ying va yozing: `"videoUrl": "/videos/dars1.mp4"`
  (GitHub 100 MB dan katta fayllarni qabul qilmaydi).
- **Professional usul:** admin panel orqali yuklash, bulutli xotira (S3 / R2) va faqat
  sotib olganlarga vaqtinchalik havola berish. Batafsil izoh `public/js/learn.js` boshida.

## Haqiqiy to'lovni ulash

Hozir to'lov demo rejimda ishlaydi. Payme yoki Click ulash tartibi `server.js` dagi
`/api/purchases` oldidagi izohda yozilgan: merchant sifatida ro'yxatdan o'tish → xaridni "pending"
holatida yaratish → to'lov tizimi webhook yuborganda "paid" qilish.
