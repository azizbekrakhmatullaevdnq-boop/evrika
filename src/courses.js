/*
 * courses.js — kurslar bilan ishlash uchun yordamchi funksiyalar (bir nechta routerda ishlatiladi).
 */
const store = require('./store');

function allCourses() {
  return store.get().courses;
}

function findCourse(id) {
  return allCourses().find((c) => c.id === Number(id));
}

function allLessons(course) {
  return course.modules.flatMap((m) => m.lessons);
}

function countLessons(course) {
  return allLessons(course).length;
}

// Katalog kartochkasi uchun qisqa koʻrinish
function courseSummary(c) {
  const { modules, description, whatYouLearn, teacher, forWhom, ...rest } = c;
  return { ...rest, lessonsCount: countLessons(c), modulesCount: modules.length };
}

// Kurs sahifasi uchun: video havolalarisiz (ular faqat sotib olganlarga beriladi)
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

// Qidiruv uchun matnni bir xil koʻrinishga keltirish:
// foydalanuvchi oʻzbekcha harfni o', o‘, oʻ yoki o` deb yozishi mumkin — hammasini bitta qilamiz
function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[ʻʼ‘’`']/g, "'")
    .trim();
}

module.exports = { allCourses, findCourse, allLessons, countLessons, courseSummary, publicCourse, normalize };
