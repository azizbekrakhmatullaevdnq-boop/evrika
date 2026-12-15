/*
 * course.js — bitta kurs sahifasi (course.html?id=3).
 *
 * Bitta HTML shablon barcha kurslar uchun ishlaydi: id URL'dan olinadi,
 * ma'lumot /api/courses/:id dan keladi va sahifa JavaScript orqali chiziladi.
 * Agar foydalanuvchi kursni allaqachon sotib olgan bo'lsa, "Sotib olish" o'rniga
 * "O'qishni davom ettirish" tugmasi chiqadi.
 */
(async function initCourse() {
  const page = document.getElementById('coursePage');
  const id = param('id');

  try {
    const course = await API.get(`/api/courses/${encodeURIComponent(id)}`);
    document.title = `${course.title} — Evrika!`;

    // Sotib olinganmi? Faqat login qilingan bo'lsa tekshiramiz
    let owned = false;
    if (Auth.isLoggedIn()) {
      try {
        const mine = await API.get('/api/my-courses');
        owned = mine.some((m) => m.course.id === course.id);
      } catch {}
    }

    const discount = Math.round((1 - course.price / course.oldPrice) * 100);
    const buyButton = owned
      ? `<a class="btn btn-primary btn-block btn-lg" href="learn.html?course=${course.id}">O'qishni davom ettirish</a>
         <p class="muted" style="text-align:center;margin:10px 0 0"><span class="badge badge-success">✓ Kurs sizda bor</span></p>`
      : `<a class="btn btn-primary btn-block btn-lg" href="checkout.html?id=${course.id}">Sotib olish</a>`;

    page.innerHTML = `
      <section class="course-hero" style="${coverStyle(course)}">
        <div class="container">
          <div>
            <div class="breadcrumbs"><a href="index.html">Bosh sahifa</a> / <a href="catalog.html">Kurslar</a> / <a href="catalog.html?category=${encodeURIComponent(course.category)}">${escapeHtml(course.category)}</a></div>
            <span class="badge">${escapeHtml(course.level)}</span>
            <h1 style="margin-top:14px">${escapeHtml(course.title)}</h1>
            <p class="lead">${escapeHtml(course.short)}</p>
            <div class="meta">
              <span>★ ${course.rating} reyting</span>
              <span>👥 ${course.students} o'quvchi</span>
              <span>⏱ ${escapeHtml(course.duration)}</span>
              <span>📚 ${course.modules.length} modul, ${course.lessonsCount} dars</span>
            </div>
          </div>
          <aside class="buy-box">
            <span class="discount">−${discount}% chegirma</span>
            <div><span class="price">${formatPrice(course.price)}</span></div>
            <div class="old-price" style="margin-bottom:18px">${formatPrice(course.oldPrice)}</div>
            ${buyButton}
            <ul>
              <li>Darslarga umrbod kirish</li>
              <li>${course.lessonsCount} ta video dars</li>
              <li>Progressni kuzatish</li>
              <li>Amaliy topshiriqlar</li>
            </ul>
          </aside>
        </div>
      </section>

      <div class="container course-content">
        <div>
          <h2>Kurs haqida</h2>
          <p class="muted">${escapeHtml(course.description)}</p>

          <h2 style="margin-top:40px">Nimalarni o'rganasiz</h2>
          <ul class="learn-list">
            ${course.whatYouLearn.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}
          </ul>

          <h2 style="margin-top:40px">Kurs dasturi</h2>
          ${course.modules.map((m, i) => `
            <details class="module" ${i === 0 ? 'open' : ''}>
              <summary>${i + 1}. ${escapeHtml(m.title)} <span>${m.lessons.length} dars</span></summary>
              <ul>
                ${m.lessons.map((l) => `<li>${escapeHtml(l.title)} <span>${escapeHtml(l.duration)}</span></li>`).join('')}
              </ul>
            </details>`).join('')}
        </div>
        <div>
          <h2>O'qituvchi</h2>
          <div class="panel">
            <div class="teacher">
              <span class="avatar avatar-lg">${escapeHtml(initials(course.teacher.name))}</span>
              <div><b>${escapeHtml(course.teacher.name)}</b><br><span class="muted">${escapeHtml(course.teacher.role)}</span></div>
            </div>
            <p class="muted" style="margin:16px 0 0">${escapeHtml(course.teacher.bio)}</p>
          </div>
        </div>
      </div>`;
  } catch (err) {
    page.innerHTML = `
      <div class="container empty">
        <div class="empty-icon">😕</div>
        <h2>Kurs topilmadi</h2>
        <p class="muted">${escapeHtml(err.message)}</p>
        <a class="btn btn-primary" href="catalog.html">Katalogga qaytish</a>
      </div>`;
  }
})();
