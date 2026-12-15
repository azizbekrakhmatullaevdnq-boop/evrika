/*
 * server.js — Evrika! backendining kirish nuqtasi (Node.js + Express).
 *
 * Bu fayl serverni "yigʻadi":
 *   1) xavfsizlik sarlavhalari va JSON oʻqish (middleware);
 *   2) cookie orqali foydalanuvchini aniqlash (loadUser);
 *   3) API routerlari — har bir mavzu alohida faylda: src/routes/*.js;
 *   4) SEO: kurs sahifasi uchun meta-teglar, sitemap.xml, robots.txt;
 *   5) public/ papkasidagi frontend fayllar va 404 sahifa.
 *
 * Loyiha tuzilmasi:
 *   src/store.js    — maʼlumotlarni saqlash (db.json)
 *   src/auth.js     — parol, sessiya, cookie, rollar, urinishlar limiti
 *   src/courses.js  — kurslar uchun yordamchi funksiyalar
 *   src/routes/     — API: courses, auth, orders, learn, admin
 */
const express = require('express');
const path = require('path');
const fs = require('fs');
const store = require('./src/store');
const { loadUser } = require('./src/auth');
const { findCourse } = require('./src/courses');

const app = express();
const PUBLIC_DIR = path.join(__dirname, 'public');

store.load();

// Render soʻrovlarni proksi orqali uzatadi. Bu sozlama tufayli req.secure (HTTPS)
// va req.ip (haqiqiy IP — urinishlar limiti uchun) toʻgʻri aniqlanadi.
app.set('trust proxy', 1);
app.disable('x-powered-by'); // server texnologiyasini oshkor qilmaymiz

// ---------------------------------------------------------------------------
// Xavfsizlik sarlavhalari (helmet kutubxonasi qiladigan ishning soddalashtirilgani)
// ---------------------------------------------------------------------------
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff', // brauzer fayl turini "taxmin" qilmasin
    'X-Frame-Options': 'DENY', // saytni boshqa saytga iframe qilib qoʻyib boʻlmaydi (clickjacking)
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    // CSP: qaysi manbalardan skript, shrift, video yuklash mumkinligi roʻyxati
    'Content-Security-Policy': [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data: https:",
      "media-src 'self' https:",
      'frame-src https://www.youtube.com https://www.youtube-nocookie.com',
      "connect-src 'self'",
      "frame-ancestors 'none'",
    ].join('; '),
  });
  next();
});

app.use(express.json({ limit: '20kb' })); // juda katta soʻrovlarni qabul qilmaymiz
app.use(loadUser);

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------
app.use('/api', require('./src/routes/courses'));
app.use('/api', require('./src/routes/auth'));
app.use('/api', require('./src/routes/orders'));
app.use('/api', require('./src/routes/learn'));
app.use('/api', require('./src/routes/admin'));
app.use('/api', (req, res) => res.status(404).json({ error: 'API manzili topilmadi' }));

// JSON notoʻgʻri yuborilsa yoki kutilmagan xato boʻlsa — server yiqilmaydi, tushunarli javob beradi
app.use('/api', (err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Soʻrov formati notoʻgʻri' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Soʻrov hajmi juda katta' });
  console.error(err);
  res.status(500).json({ error: 'Serverda xatolik yuz berdi' });
});

// ---------------------------------------------------------------------------
// SEO
// ---------------------------------------------------------------------------
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Kurs sahifasi JavaScript bilan chiziladi, Google va Telegram esa JSʼni har doim ham bajarmaydi.
// Shuning uchun serverning oʻzi HTMLʼga kurs nomi va tavsifini (title, og-teglar) qoʻyib beradi.
const courseTemplate = fs.readFileSync(path.join(PUBLIC_DIR, 'course.html'), 'utf8');
app.get('/course.html', (req, res) => {
  const course = findCourse(req.query.id);
  if (!course || course.published === false) return res.send(courseTemplate);
  const title = escapeHtml(`${course.title} — Evrika!`);
  const desc = escapeHtml(course.short);
  const html = courseTemplate
    .replace(/<title>.*?<\/title>/, `<title>${title}</title>`)
    .replace(/<meta name="description" content=".*?">/, `<meta name="description" content="${desc}">`)
    .replace(/<meta property="og:title" content=".*?">/, `<meta property="og:title" content="${title}">`)
    .replace(/<meta property="og:description" content=".*?">/, `<meta property="og:description" content="${desc}">`);
  res.send(html);
});

app.get('/robots.txt', (req, res) => {
  const base = `${req.protocol}://${req.get('host')}`;
  res.type('text/plain').send(
    `User-agent: *\nDisallow: /api/\nDisallow: /admin.html\nDisallow: /my-courses.html\nDisallow: /learn.html\nDisallow: /checkout.html\nSitemap: ${base}/sitemap.xml\n`
  );
});

app.get('/sitemap.xml', (req, res) => {
  const base = `${req.protocol}://${req.get('host')}`;
  const pages = ['/', '/catalog.html', '/oferta.html', '/privacy.html'].concat(
    store.get().courses.filter((c) => c.published !== false).map((c) => `/course.html?id=${c.id}`)
  );
  const urls = pages.map((p) => `  <url><loc>${base}${p.replace(/&/g, '&amp;')}</loc></url>`).join('\n');
  res.type('application/xml').send(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
  );
});

// ---------------------------------------------------------------------------
// Frontend fayllar va 404
// ---------------------------------------------------------------------------
app.use(express.static(PUBLIC_DIR));
app.use((req, res) => res.status(404).sendFile(path.join(PUBLIC_DIR, '404.html')));

// Server faqat toʻgʻridan-toʻgʻri ishga tushirilganda tinglaydi.
// Testlar esa appʼni import qilib, oʻzlari ishga tushiradi.
if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => console.log(`Evrika! ishga tushdi: http://localhost:${PORT}`));
}

module.exports = app;
