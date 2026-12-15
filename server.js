/*
 * server.js — loyihaning backend qismi (Node.js + Express)
 *
 * Bu fayl ikki ishni bajaradi:
 *   1) public/ papkasidagi HTML, CSS, JS fayllarni brauzerga beradi (statik server);
 *   2) /api/... manzillarida JSON qaytaradigan API ishlaydi (kurslar, login, xarid, progress).
 *
 * Ma'lumotlar bazasi o'rniga 2 ta JSON fayl ishlatiladi:
 *   data/courses.json — kurslar katalogi (o'zgarmas kontent, qo'lda tahrirlanadi)
 *   data/db.json      — foydalanuvchilar, sessiyalar, xaridlar (server o'zi yozadi)
 */

const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto'); // Node.js ichida tayyor: parol hash va tasodifiy token uchun

const app = express();
// Render kabi hostinglar portni PORT o'zgaruvchisi orqali beradi, lokalda 3000 ishlatiladi
const PORT = process.env.PORT || 3000;

const COURSES_FILE = path.join(__dirname, 'data', 'courses.json');
const DB_FILE = path.join(__dirname, 'data', 'db.json');

// ---------------------------------------------------------------------------
// Middleware — har bir so'rovdan oldin ishlaydigan funksiyalar
// ---------------------------------------------------------------------------
app.use(express.json()); // so'rov tanasidagi JSON'ni req.body obyektiga aylantiradi
app.use(express.static(path.join(__dirname, 'public'))); // public/ dagi fayllarni beradi

// ---------------------------------------------------------------------------
// Ma'lumotlar bilan ishlash
// ---------------------------------------------------------------------------

// Kurslar server ishga tushganda bir marta o'qiladi
const courses = JSON.parse(fs.readFileSync(COURSES_FILE, 'utf8'));

// db.json ni o'qish. Fayl bo'lmasa — bo'sh baza yaratiladi
function readDB() {
  if (!fs.existsSync(DB_FILE)) {
    const empty = { users: [], sessions: [], purchases: [] };
    fs.writeFileSync(DB_FILE, JSON.stringify(empty, null, 2));
    return empty;
  }
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}

function writeDB(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

function findCourse(id) {
  return courses.find((c) => c.id === Number(id));
}

function countLessons(course) {
  return course.modules.reduce((sum, m) => sum + m.lessons.length, 0);
}

// Katalog kartochkasi uchun qisqa ma'lumot (modullarsiz)
function courseSummary(c) {
  const { modules, description, whatYouLearn, teacher, ...rest } = c;
  return { ...rest, lessonsCount: countLessons(c), modulesCount: modules.length };
}

// Kurs sahifasi uchun to'liq ma'lumot, LEKIN video havolalarisiz.
// Video havolasi faqat kursni sotib olganlarga /api/learn orqali beriladi.
function publicCourse(c) {
  return {
    ...c,
    lessonsCount: countLessons(c),
    modules: c.modules.map((m) => ({
      title: m.title,
      lessons: m.lessons.map((l) => ({ id: l.id, title: l.title, duration: l.duration })),
    })),
  };
}

// ---------------------------------------------------------------------------
// Parol xavfsizligi
// Parol hech qachon ochiq holda saqlanmaydi. scrypt algoritmi parol + "tuz" (salt)
// dan hash yasaydi. Login paytida kiritilgan parol qayta hash qilinib solishtiriladi.
// ---------------------------------------------------------------------------
function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function checkPassword(password, user) {
  const { hash } = hashPassword(password, user.salt);
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(user.passwordHash, 'hex'));
}

// Login muvaffaqiyatli bo'lsa, foydalanuvchiga tasodifiy token beriladi.
// Brauzer uni saqlab, keyingi so'rovlarda "Authorization: Bearer <token>" sarlavhasida yuboradi.
function createSession(db, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  db.sessions.push({ token, userId, createdAt: new Date().toISOString() });
  return token;
}

function safeUser(u) {
  return { id: u.id, name: u.name, email: u.email, createdAt: u.createdAt };
}

// requireAuth — himoyalangan API'lar oldidan ishlaydigan middleware.
// Token to'g'ri bo'lsa req.user ga foydalanuvchini qo'yadi, aks holda 401 qaytaradi.
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  const db = readDB();
  const session = token && db.sessions.find((s) => s.token === token);
  const user = session && db.users.find((u) => u.id === session.userId);
  if (!user) return res.status(401).json({ error: 'Avval tizimga kiring' });
  req.user = user;
  req.token = token;
  next();
}

// ---------------------------------------------------------------------------
// API: KURSLAR (hamma uchun ochiq)
// ---------------------------------------------------------------------------

// GET /api/courses?q=python&category=Dasturlash&level=Boshlang'ich&sort=price-asc
app.get('/api/courses', (req, res) => {
  const { q = '', category = '', level = '', sort = 'popular' } = req.query;
  const search = q.trim().toLowerCase();

  let list = courses.filter((c) => {
    const matchesSearch =
      !search ||
      c.title.toLowerCase().includes(search) ||
      c.short.toLowerCase().includes(search) ||
      c.category.toLowerCase().includes(search);
    const matchesCategory = !category || c.category === category;
    const matchesLevel = !level || c.level === level;
    return matchesSearch && matchesCategory && matchesLevel;
  });

  if (sort === 'price-asc') list.sort((a, b) => a.price - b.price);
  else if (sort === 'price-desc') list.sort((a, b) => b.price - a.price);
  else if (sort === 'rating') list.sort((a, b) => b.rating - a.rating);
  else list.sort((a, b) => b.students - a.students); // popular

  res.json(list.map(courseSummary));
});

// GET /api/courses/3 — bitta kurs
app.get('/api/courses/:id', (req, res) => {
  const course = findCourse(req.params.id);
  if (!course) return res.status(404).json({ error: 'Kurs topilmadi' });
  res.json(publicCourse(course));
});

// ---------------------------------------------------------------------------
// API: AUTENTIFIKATSIYA
// ---------------------------------------------------------------------------

app.post('/api/auth/register', (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  // Server tomonida tekshiruv (frontend tekshiruvini chetlab o'tish mumkin, shuning uchun bu shart)
  if (name.length < 2) return res.status(400).json({ error: 'Ism kamida 2 ta harf bo\'lsin' });
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Email noto\'g\'ri' });
  if (password.length < 6) return res.status(400).json({ error: 'Parol kamida 6 ta belgi bo\'lsin' });

  const db = readDB();
  if (db.users.some((u) => u.email === email)) {
    return res.status(409).json({ error: 'Bu email bilan allaqachon ro\'yxatdan o\'tilgan' });
  }

  const { salt, hash } = hashPassword(password);
  const user = {
    id: crypto.randomUUID(),
    name,
    email,
    passwordHash: hash,
    salt,
    createdAt: new Date().toISOString(),
  };
  db.users.push(user);
  const token = createSession(db, user.id);
  writeDB(db);

  res.status(201).json({ token, user: safeUser(user) });
});

app.post('/api/auth/login', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  const db = readDB();
  const user = db.users.find((u) => u.email === email);
  // Qaysi biri xato ekanini aytmaymiz — bu xavfsizroq
  if (!user || !checkPassword(password, user)) {
    return res.status(401).json({ error: 'Email yoki parol noto\'g\'ri' });
  }

  const token = createSession(db, user.id);
  writeDB(db);
  res.json({ token, user: safeUser(user) });
});

app.post('/api/auth/logout', requireAuth, (req, res) => {
  const db = readDB();
  db.sessions = db.sessions.filter((s) => s.token !== req.token);
  writeDB(db);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: safeUser(req.user) });
});

// ---------------------------------------------------------------------------
// API: XARID (DEMO TO'LOV)
//
// Hozir to'lov "demo": tugma bosilganda xarid darhol "paid" (to'langan) bo'ladi.
// Haqiqiy to'lov (Payme / Click / Uzum) ulash uchun:
//   1) To'lov tizimida merchant (sotuvchi) sifatida ro'yxatdan o'tiladi, kalitlar olinadi;
//   2) Bu endpoint xaridni "pending" holatida yaratib, foydalanuvchini to'lov sahifasiga yo'naltiradi;
//   3) To'lov tizimi serverimizga webhook (callback) yuboradi — o'shanda holat "paid" qilinadi
//      va kurs ochiladi. Kartaning raqami hech qachon bizning serverga kelmaydi.
// ---------------------------------------------------------------------------
const PAYMENT_METHODS = ['card', 'payme', 'click'];

app.post('/api/purchases', requireAuth, (req, res) => {
  const course = findCourse(req.body.courseId);
  const method = req.body.method;
  if (!course) return res.status(404).json({ error: 'Kurs topilmadi' });
  if (!PAYMENT_METHODS.includes(method)) return res.status(400).json({ error: 'To\'lov usulini tanlang' });

  const db = readDB();
  const already = db.purchases.find((p) => p.userId === req.user.id && p.courseId === course.id);
  if (already) return res.status(409).json({ error: 'Siz bu kursni allaqachon sotib olgansiz' });

  const purchase = {
    id: 'ORD-' + Date.now().toString().slice(-8),
    userId: req.user.id,
    courseId: course.id,
    amount: course.price,
    method,
    status: 'paid',
    createdAt: new Date().toISOString(),
    completedLessons: [], // o'quvchining progressi shu yerda saqlanadi
  };
  db.purchases.push(purchase);
  writeDB(db);

  res.status(201).json({ purchase });
});

// GET /api/my-courses — foydalanuvchi sotib olgan kurslar + progress
app.get('/api/my-courses', requireAuth, (req, res) => {
  const db = readDB();
  const mine = db.purchases
    .filter((p) => p.userId === req.user.id)
    .map((p) => {
      const course = findCourse(p.courseId);
      const total = countLessons(course);
      const done = p.completedLessons.length;
      // Keyingi o'tilmagan darsni topamiz — "Davom ettirish" tugmasi o'sha yerga olib boradi
      const allLessons = course.modules.flatMap((m) => m.lessons);
      const next = allLessons.find((l) => !p.completedLessons.includes(l.id)) || allLessons[0];
      return {
        orderId: p.id,
        amount: p.amount,
        method: p.method,
        status: p.status,
        purchasedAt: p.createdAt,
        completed: done,
        total,
        progress: Math.round((done / total) * 100),
        nextLessonId: next.id,
        course: courseSummary(course),
      };
    })
    .sort((a, b) => new Date(b.purchasedAt) - new Date(a.purchasedAt));
  res.json(mine);
});

// ---------------------------------------------------------------------------
// API: O'QISH (faqat kursni sotib olganlar uchun)
// ---------------------------------------------------------------------------

// Yordamchi: foydalanuvchi shu kursni sotib olganmi?
function getPurchase(db, userId, courseId) {
  return db.purchases.find((p) => p.userId === userId && p.courseId === Number(courseId));
}

// GET /api/learn/3 — kursning to'liq ma'lumoti (video havolalari bilan) + progress
app.get('/api/learn/:courseId', requireAuth, (req, res) => {
  const course = findCourse(req.params.courseId);
  if (!course) return res.status(404).json({ error: 'Kurs topilmadi' });

  const purchase = getPurchase(readDB(), req.user.id, course.id);
  if (!purchase) return res.status(403).json({ error: 'Bu kursni ko\'rish uchun uni sotib oling' });

  res.json({ course, completedLessons: purchase.completedLessons });
});

// POST /api/learn/3/lessons/m1l2/toggle — darsni "bajarildi" / "bajarilmadi" qilish
app.post('/api/learn/:courseId/lessons/:lessonId/toggle', requireAuth, (req, res) => {
  const course = findCourse(req.params.courseId);
  if (!course) return res.status(404).json({ error: 'Kurs topilmadi' });

  const lessonExists = course.modules.some((m) => m.lessons.some((l) => l.id === req.params.lessonId));
  if (!lessonExists) return res.status(404).json({ error: 'Dars topilmadi' });

  const db = readDB();
  const purchase = getPurchase(db, req.user.id, course.id);
  if (!purchase) return res.status(403).json({ error: 'Kurs sotib olinmagan' });

  const id = req.params.lessonId;
  if (purchase.completedLessons.includes(id)) {
    purchase.completedLessons = purchase.completedLessons.filter((x) => x !== id);
  } else {
    purchase.completedLessons.push(id);
  }
  writeDB(db);
  res.json({ completedLessons: purchase.completedLessons });
});

// ---------------------------------------------------------------------------
// 404 — mavjud bo'lmagan manzillar
// ---------------------------------------------------------------------------
app.use('/api', (req, res) => res.status(404).json({ error: 'API manzili topilmadi' }));
app.use((req, res) => res.status(404).sendFile(path.join(__dirname, 'public', '404.html')));

app.listen(PORT, () => {
  console.log(`Server ishga tushdi: http://localhost:${PORT}`);
});
