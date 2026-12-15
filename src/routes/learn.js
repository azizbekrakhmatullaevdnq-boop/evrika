/*
 * routes/learn.js — darslar, progress va sertifikat (faqat kursni sotib olganlar uchun).
 */
const express = require('express');
const store = require('../store');
const { requireAuth } = require('../auth');
const { findCourse, allLessons } = require('../courses');

const router = express.Router();

// Foydalanuvchining shu kurs boʻyicha toʻlangan buyurtmasi (progress shu yerda saqlanadi)
function paidOrder(userId, courseId) {
  return store.get().orders.find((o) => o.userId === userId && o.courseId === Number(courseId) && o.status === 'paid');
}

router.get('/learn/:courseId', requireAuth, (req, res) => {
  const course = findCourse(req.params.courseId);
  if (!course) return res.status(404).json({ error: 'Kurs topilmadi' });
  const order = paidOrder(req.user.id, course.id);
  if (!order) return res.status(403).json({ error: 'Bu kursni koʻrish uchun uni sotib oling' });
  res.json({ course, completedLessons: order.completedLessons });
});

router.post('/learn/:courseId/lessons/:lessonId/toggle', requireAuth, (req, res) => {
  const course = findCourse(req.params.courseId);
  if (!course) return res.status(404).json({ error: 'Kurs topilmadi' });
  if (!allLessons(course).some((l) => l.id === req.params.lessonId)) {
    return res.status(404).json({ error: 'Dars topilmadi' });
  }
  const order = paidOrder(req.user.id, course.id);
  if (!order) return res.status(403).json({ error: 'Kurs sotib olinmagan' });

  const id = req.params.lessonId;
  order.completedLessons = order.completedLessons.includes(id)
    ? order.completedLessons.filter((x) => x !== id)
    : [...order.completedLessons, id];
  if (order.completedLessons.length === allLessons(course).length && !order.completedAt) {
    order.completedAt = new Date().toISOString(); // kurs tugatilgan sana — sertifikat uchun
  }
  store.save();
  res.json({ completedLessons: order.completedLessons });
});

// GET /api/certificate/3 — kurs 100% tugatilgan boʻlsa, sertifikat maʼlumoti
router.get('/certificate/:courseId', requireAuth, (req, res) => {
  const course = findCourse(req.params.courseId);
  const order = course && paidOrder(req.user.id, course.id);
  if (!order) return res.status(403).json({ error: 'Kurs sotib olinmagan' });

  const total = allLessons(course).length;
  const done = order.completedLessons.length;
  if (done < total) {
    return res.status(403).json({ error: `Sertifikat kurs toʻliq tugatilgandan keyin beriladi (${done}/${total})` });
  }
  res.json({
    certificateId: 'CERT-' + order.id.replace('EV-', ''),
    name: req.user.name,
    courseTitle: course.title,
    teacher: course.teacher.name,
    lessons: total,
    completedAt: order.completedAt || new Date().toISOString(),
  });
});

module.exports = router;
