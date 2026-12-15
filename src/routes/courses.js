/*
 * routes/courses.js — kurslar katalogi (hamma uchun ochiq API).
 */
const express = require('express');
const store = require('../store');
const { allCourses, findCourse, courseSummary, publicCourse, normalize } = require('../courses');

const router = express.Router();

// Faqat nashr qilingan kurslar koʻrinadi (admin "yashirgan" kurslar katalogda chiqmaydi)
function visibleCourses() {
  return allCourses().filter((c) => c.published !== false);
}

// GET /api/courses?q=python&category=Dasturlash&level=Oʻrta&sort=price-asc
router.get('/courses', (req, res) => {
  const q = normalize(req.query.q);
  const { category = '', level = '', sort = 'popular' } = req.query;

  const list = visibleCourses().filter((c) => {
    const text = normalize(`${c.title} ${c.short} ${c.category}`);
    return (!q || text.includes(q))
      && (!category || c.category === category)
      && (!level || normalize(c.level) === normalize(level));
  });

  const sorters = {
    'price-asc': (a, b) => a.price - b.price,
    'price-desc': (a, b) => b.price - a.price,
    rating: (a, b) => b.rating - a.rating,
    popular: (a, b) => b.students - a.students,
  };
  list.sort(sorters[sort] || sorters.popular);

  res.json(list.map(courseSummary));
});

// GET /api/categories — kategoriyalar endi maʼlumotdan olinadi (frontendda qoʻlda yozilmaydi)
router.get('/categories', (req, res) => {
  res.json([...new Set(visibleCourses().map((c) => c.category))]);
});

// GET /api/stats — bosh sahifadagi raqamlar haqiqiy maʼlumotdan hisoblanadi
router.get('/stats', (req, res) => {
  const courses = visibleCourses();
  const students = courses.reduce((sum, c) => sum + c.students, 0) + store.get().users.length;
  const rating = courses.reduce((sum, c) => sum + c.rating, 0) / (courses.length || 1);
  res.json({ courses: courses.length, students, rating: Math.round(rating * 10) / 10 });
});

// GET /api/courses/3
router.get('/courses/:id', (req, res) => {
  const course = findCourse(req.params.id);
  if (!course || (course.published === false && req.user?.role !== 'admin')) {
    return res.status(404).json({ error: 'Kurs topilmadi' });
  }
  res.json(publicCourse(course));
});

module.exports = router;
