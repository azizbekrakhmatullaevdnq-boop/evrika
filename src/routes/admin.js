/*
 * routes/admin.js — administrator paneli uchun API.
 * Hammasi requireAdmin bilan himoyalangan: oddiy oʻquvchi 403 xato oladi.
 */
const express = require('express');
const store = require('../store');
const { requireAdmin, publicUser } = require('../auth');
const { findCourse, courseSummary } = require('../courses');

const router = express.Router();
router.use('/admin', requireAdmin);

// GET /api/admin/stats — umumiy koʻrsatkichlar
router.get('/admin/stats', (req, res) => {
  const db = store.get();
  const paid = db.orders.filter((o) => o.status === 'paid');
  res.json({
    users: db.users.length,
    courses: db.courses.length,
    paidOrders: paid.length,
    pendingOrders: db.orders.filter((o) => o.status === 'pending').length,
    revenue: paid.reduce((sum, o) => sum + o.amount, 0),
  });
});

router.get('/admin/orders', (req, res) => {
  const db = store.get();
  const list = db.orders
    .map((o) => {
      const user = db.users.find((u) => u.id === o.userId);
      const course = findCourse(o.courseId);
      const { completedLessons, ...rest } = o;
      return { ...rest, userName: user?.name, userEmail: user?.email, courseTitle: course?.title };
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(list);
});

router.get('/admin/users', (req, res) => {
  const db = store.get();
  res.json(db.users.map((u) => ({
    ...publicUser(u),
    courses: db.orders.filter((o) => o.userId === u.id && o.status === 'paid').length,
  })));
});

router.get('/admin/courses', (req, res) => {
  res.json(store.get().courses.map(courseSummary));
});

// Kurs maydonlarini tekshirish (yaratish va tahrirlash uchun umumiy)
const LEVELS = ["Boshlangʻich", "Oʻrta", 'Yuqori'];
function readCourseFields(body, partial) {
  const out = {};
  const str = (key, min, max) => {
    if (body[key] === undefined) { if (!partial) throw new Error(`"${key}" maydoni kerak`); return; }
    const v = String(body[key]).trim();
    if (v.length < min || v.length > max) throw new Error(`"${key}" ${min}–${max} belgidan iborat boʻlsin`);
    out[key] = v;
  };
  const num = (key, min, max, optional) => {
    if (body[key] === undefined) { if (!partial && !optional) throw new Error(`"${key}" maydoni kerak`); return; }
    if (optional && (body[key] === null || body[key] === '')) { out[key] = null; return; }
    const v = Number(body[key]);
    if (!Number.isFinite(v) || v < min || v > max) throw new Error(`"${key}" notoʻgʻri qiymat`);
    out[key] = Math.round(v);
  };
  str('title', 3, 80);
  str('category', 2, 30);
  str('duration', 1, 20);
  str('short', 10, 200);
  num('price', 0, 100000000);
  num('oldPrice', 0, 100000000, true);
  if (body.level !== undefined) {
    if (!LEVELS.includes(body.level)) throw new Error('Daraja notoʻgʻri');
    out.level = body.level;
  } else if (!partial) out.level = LEVELS[0];
  if (body.published !== undefined) out.published = Boolean(body.published);
  if (out.oldPrice !== undefined && out.oldPrice !== null && out.price !== undefined && out.oldPrice <= out.price) {
    out.oldPrice = null; // eski narx yangisidan katta boʻlmasa — chegirma koʻrsatilmaydi
  }
  return out;
}

// PATCH /api/admin/courses/3 — kursni tahrirlash (narx, nom, nashr qilish/yashirish)
router.patch('/admin/courses/:id', (req, res) => {
  const course = findCourse(req.params.id);
  if (!course) return res.status(404).json({ error: 'Kurs topilmadi' });
  try {
    Object.assign(course, readCourseFields(req.body, true));
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
  store.save();
  res.json(courseSummary(course));
});

// POST /api/admin/courses — yangi kurs (bitta kirish darsi bilan; darslar keyin qoʻshiladi)
router.post('/admin/courses', (req, res) => {
  let fields;
  try {
    fields = readCourseFields(req.body, false);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
  const db = store.get();
  const course = {
    id: Math.max(0, ...db.courses.map((c) => c.id)) + 1,
    ...fields,
    oldPrice: fields.oldPrice ?? null,
    rating: 5,
    students: 0,
    icon: fields.title.slice(0, 2).toUpperCase(),
    colors: ['#5b3df5', '#9b7bff'],
    description: fields.short,
    whatYouLearn: [],
    forWhom: [],
    teacher: { name: 'Evrika jamoasi', role: 'Oʻqituvchi', bio: 'Maʼlumot tez orada qoʻshiladi.' },
    published: fields.published ?? false, // yangi kurs avval yashirin turadi
    modules: [{ title: 'Kirish', homework: '', lessons: [{ id: 'm1l1', title: 'Kursga kirish', duration: '5 daq', videoUrl: '' }] }],
  };
  db.courses.push(course);
  store.save();
  res.status(201).json(courseSummary(course));
});

module.exports = router;
