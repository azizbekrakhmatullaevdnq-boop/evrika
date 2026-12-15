/*
 * routes/orders.js — buyurtma, promokod va (demo) toʻlov.
 *
 * Haqiqiy onlayn toʻlov qanday ishlaydi va bu yerda u qanday taqlid qilingan:
 *   1) POST /api/orders          — buyurtma "pending" (toʻlov kutilmoqda) holatida yaratiladi;
 *   2) foydalanuvchi toʻlov tizimi sahifasiga oʻtadi (Payme / Click / karta);
 *   3) toʻlov tizimi serverimizga xabar (webhook) yuboradi -> buyurtma "paid" boʻladi.
 * Bizda 2–3-qadam oʻrniga POST /api/orders/:id/pay ishlatiladi (demo-shlyuz).
 * Haqiqiy integratsiyada bu endpoint oʻrnini toʻlov tizimining imzolangan webhookʼi egallaydi.
 * Karta maʼlumotlari hech qachon bizning serverga kelmaydi.
 */
const express = require('express');
const store = require('../store');
const { requireAuth } = require('../auth');
const { findCourse, courseSummary, allLessons } = require('../courses');

const router = express.Router();
const PAYMENT_METHODS = ['card', 'payme', 'click'];

function findPromo(code) {
  const c = String(code || '').trim().toUpperCase();
  return c ? store.get().promoCodes.find((p) => p.code === c && p.active) : null;
}

function priceWithPromo(price, promo) {
  return promo ? Math.round(price * (1 - promo.percent / 100)) : price;
}

function hasPaid(userId, courseId) {
  return store.get().orders.some((o) => o.userId === userId && o.courseId === courseId && o.status === 'paid');
}

// POST /api/promo/check — promokodni oldindan tekshirish (narxni koʻrsatish uchun)
router.post('/promo/check', requireAuth, (req, res) => {
  const course = findCourse(req.body.courseId);
  if (!course) return res.status(404).json({ error: 'Kurs topilmadi' });
  const promo = findPromo(req.body.code);
  if (!promo) return res.status(404).json({ error: 'Promokod topilmadi yoki muddati tugagan' });
  res.json({ code: promo.code, percent: promo.percent, amount: priceWithPromo(course.price, promo) });
});

// POST /api/orders — buyurtma yaratish (toʻlov kutilmoqda)
router.post('/orders', requireAuth, (req, res) => {
  const course = findCourse(req.body.courseId);
  if (!course || course.published === false) return res.status(404).json({ error: 'Kurs topilmadi' });
  if (!PAYMENT_METHODS.includes(req.body.method)) return res.status(400).json({ error: 'Toʻlov usulini tanlang' });
  if (req.body.acceptTerms !== true) return res.status(400).json({ error: 'Ommaviy oferta shartlariga rozilik bering' });
  if (hasPaid(req.user.id, course.id)) return res.status(409).json({ error: 'Siz bu kursni allaqachon sotib olgansiz' });

  let promo = null;
  if (req.body.promoCode) {
    promo = findPromo(req.body.promoCode);
    if (!promo) return res.status(400).json({ error: 'Promokod topilmadi' });
  }

  // Shu kurs uchun toʻlanmagan buyurtma boʻlsa — yangisini yaratmay, oʻshani yangilaymiz
  const existing = store.get().orders.find((o) => o.userId === req.user.id && o.courseId === course.id && o.status === 'pending');
  if (existing) {
    Object.assign(existing, {
      price: course.price,
      promoCode: promo ? promo.code : null,
      discountPercent: promo ? promo.percent : 0,
      amount: priceWithPromo(course.price, promo),
      method: req.body.method,
    });
    store.save();
    return res.status(201).json({ order: existing });
  }

  const order = {
    id: 'EV-' + Date.now().toString(36).toUpperCase(),
    userId: req.user.id,
    courseId: course.id,
    price: course.price,
    promoCode: promo ? promo.code : null,
    discountPercent: promo ? promo.percent : 0,
    amount: priceWithPromo(course.price, promo),
    method: req.body.method,
    status: 'pending',
    createdAt: new Date().toISOString(),
    paidAt: null,
    completedLessons: [],
  };
  store.get().orders.push(order);
  store.save();
  res.status(201).json({ order });
});

// POST /api/orders/:id/pay — DEMO toʻlov shlyuzi: buyurtmani "toʻlangan" qiladi
router.post('/orders/:id/pay', requireAuth, (req, res) => {
  const order = store.get().orders.find((o) => o.id === req.params.id && o.userId === req.user.id);
  if (!order) return res.status(404).json({ error: 'Buyurtma topilmadi' });
  if (order.status === 'paid') return res.json({ order });
  if (hasPaid(req.user.id, order.courseId)) return res.status(409).json({ error: 'Kurs allaqachon sotib olingan' });

  order.status = 'paid';
  order.paidAt = new Date().toISOString();
  store.save();
  res.json({ order });
});

// GET /api/orders — xaridlar tarixi (toʻlangan va kutilayotganlar)
router.get('/orders', requireAuth, (req, res) => {
  const list = store.get().orders
    .filter((o) => o.userId === req.user.id)
    .map((o) => {
      const course = findCourse(o.courseId);
      const { completedLessons, ...rest } = o;
      return { ...rest, courseTitle: course ? course.title : 'Oʻchirilgan kurs' };
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(list);
});

// GET /api/my-courses — toʻlangan kurslar va progress
router.get('/my-courses', requireAuth, (req, res) => {
  const mine = store.get().orders
    .filter((o) => o.userId === req.user.id && o.status === 'paid')
    .map((o) => {
      const course = findCourse(o.courseId);
      if (!course) return null;
      const lessons = allLessons(course);
      const done = o.completedLessons.filter((id) => lessons.some((l) => l.id === id)).length;
      const next = lessons.find((l) => !o.completedLessons.includes(l.id)) || lessons[0];
      return {
        orderId: o.id,
        purchasedAt: o.paidAt,
        completed: done,
        total: lessons.length,
        progress: lessons.length ? Math.round((done / lessons.length) * 100) : 0,
        nextLessonId: next ? next.id : null,
        course: courseSummary(course),
      };
    })
    .filter(Boolean)
    .sort((a, b) => new Date(b.purchasedAt) - new Date(a.purchasedAt));
  res.json(mine);
});

module.exports = router;
module.exports.hasPaid = hasPaid;
