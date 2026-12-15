/*
 * home.js — bosh sahifa.
 * Serverdan kurslarni olib, eng mashhur 3 tasini va kategoriya tugmalarini chizadi.
 */
(async function initHome() {
  const grid = document.getElementById('popularCourses');
  try {
    // API kurslarni mashhurlik bo'yicha saralangan holda qaytaradi
    const courses = await API.get('/api/courses?sort=popular');

    grid.innerHTML = courses.slice(0, 3).map(courseCard).join('');
    document.getElementById('statCourses').textContent = courses.length;

    // Takrorlanmaydigan kategoriyalar ro'yxati (Set — faqat unikal qiymatlar saqlaydi)
    const categories = [...new Set(courses.map((c) => c.category))];
    document.getElementById('heroCategories').innerHTML = categories
      .map((cat) => `<a class="chip" href="catalog.html?category=${encodeURIComponent(cat)}">${escapeHtml(cat)}</a>`)
      .join('');
  } catch (err) {
    grid.innerHTML = `<p class="muted">Kurslarni yuklab bo'lmadi: ${escapeHtml(err.message)}</p>`;
  }
})();
