/*
 * home.js — bosh sahifa: raqamlar, kategoriyalar va eng mashhur 3 ta kurs.
 * Uch soʻrov bir vaqtda (parallel) yuboriladi — Promise.all ularni birga kutadi.
 */
(async function initHome() {
  const grid = document.getElementById('popularCourses');
  try {
    const [courses, categories, stats] = await Promise.all([
      API.get('/api/courses?sort=popular'),
      API.get('/api/categories'),
      API.get('/api/stats'),
    ]);

    grid.innerHTML = courses.slice(0, 3).map(courseCard).join('');
    grid.removeAttribute('aria-busy');

    // Raqamlar endi qoʻlda yozilmaydi — serverdagi maʼlumotdan hisoblanadi
    document.getElementById('statStudents').textContent = stats.students.toLocaleString('ru-RU').replace(/,/g, ' ') + '+';
    document.getElementById('statCourses').textContent = stats.courses;
    document.getElementById('statRating').innerHTML = `${stats.rating} ${icon('star', 'icon-star')}`;

    document.getElementById('heroCategories').innerHTML = categories
      .map((cat) => `<a class="chip" href="/catalog.html?category=${encodeURIComponent(cat)}">${escapeHtml(cat)}</a>`)
      .join('');
  } catch (err) {
    grid.innerHTML = `<p class="muted">Kurslarni yuklab boʻlmadi: ${escapeHtml(err.message)}</p>`;
  }
})();
