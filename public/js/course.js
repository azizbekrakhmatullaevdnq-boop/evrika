/*
 * course.js — bitta kurs sahifasi (course.html?id=3).
 *
 * Bitta HTML shablon barcha kurslar uchun ishlaydi: id URLʼdan olinadi,
 * maʼlumot /api/courses/:id dan keladi va sahifa JavaScript orqali chiziladi.
 * (Google uchun title va tavsifni server oʻzi HTMLʼga qoʻyib beradi — server.js ga qarang.)
 */

// Barcha kurslar uchun umumiy savollar
const COURSE_FAQ = [
  ['Darslar qachon boʻladi?', 'Darslar oldindan yozib olingan — istalgan vaqtda, istalgan qurilmada koʻrasiz.'],
  ['Kursga qancha vaqt ajratish kerak?', 'Haftasiga 4–6 soat ajratsangiz, kursni koʻrsatilgan muddatda tugatasiz.'],
  ['Kurs tugagach nima olaman?', 'Barcha darslarni tugatganingizdan keyin kabinetda sertifikat ochiladi.'],
  ['Pulni qaytarish mumkinmi?', 'Ha, toʻlovdan keyin 14 kun ichida, kursning 20% dan kam qismini oʻtgan boʻlsangiz. Batafsil — ommaviy ofertada.'],
];

(async function initCourse() {
  const page = document.getElementById('main');
  const id = param('id');

  try {
    const course = await API.get(`/api/courses/${encodeURIComponent(id)}`);
    document.title = `${course.title} — Evrika!`;

    // Sotib olinganmi? Faqat login qilingan boʻlsa tekshiramiz
    let owned = false;
    if (Auth.isLoggedIn()) {
      try {
        const mine = await API.get('/api/my-courses');
        owned = mine.some((m) => m.course.id === course.id);
      } catch {}
    }

    const discount = discountPercent(course);
    const monthly = Math.ceil(course.price / 12 / 1000) * 1000; // 12 oyga boʻlib toʻlash taxmini
    const buyButton = owned
      ? `<a class="btn btn-primary btn-block btn-lg" href="/learn.html?course=${course.id}">Oʻqishni davom ettirish</a>
         <p class="center" style="margin:10px 0 0"><span class="badge badge-success">${icon('check')} Kurs sizda bor</span></p>`
      : `<a class="btn btn-primary btn-block btn-lg" href="/checkout.html?id=${course.id}">Sotib olish</a>`;

    const list = (items) => items.map((x) => `<li>${icon('check')}<span>${escapeHtml(x)}</span></li>`).join('');

    page.innerHTML = `
      <section class="course-hero" style="${coverStyle(course)}">
        <div class="container">
          <div>
            <nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/">Bosh sahifa</a> / <a href="/catalog.html">Kurslar</a> / <a href="/catalog.html?category=${encodeURIComponent(course.category)}">${escapeHtml(course.category)}</a></nav>
            <span class="badge">${escapeHtml(course.level)}</span>
            <h1 style="margin-top:14px">${escapeHtml(course.title)}</h1>
            <p class="lead">${escapeHtml(course.short)}</p>
            <div class="meta">
              <span>${icon('star')}${course.rating} reyting</span>
              <span>${icon('users')}${course.students} oʻquvchi</span>
              <span>${icon('clock')}${escapeHtml(course.duration)}</span>
              <span>${icon('book')}${course.modules.length} modul, ${course.lessonsCount} dars</span>
            </div>
          </div>
          <aside class="buy-box" aria-label="Narx va xarid">
            ${discount ? `<span class="discount">−${discount}% chegirma</span>` : ''}
            <div><span class="price">${formatPrice(course.price)}</span></div>
            ${discount ? `<div class="old-price">${formatPrice(course.oldPrice)}</div>` : ''}
            <p class="muted small" style="margin:8px 0 18px">yoki 12 oyga boʻlib: oyiga ~${formatPrice(monthly)}</p>
            ${buyButton}
            <ul class="check-list">
              <li>${icon('check')}<span>Darslarga umrbod kirish</span></li>
              <li>${icon('check')}<span>${course.lessonsCount} ta video dars</span></li>
              <li>${icon('check')}<span>Uy vazifalari va progress</span></li>
              <li>${icon('check')}<span>Kurs oxirida sertifikat</span></li>
            </ul>
          </aside>
        </div>
      </section>

      <div class="container course-content">
        <div>
          <section>
            <h2>Kurs haqida</h2>
            <p class="muted">${escapeHtml(course.description)}</p>
          </section>

          ${course.forWhom?.length ? `
          <section class="course-section">
            <h2>Kurs kimlar uchun</h2>
            <div class="for-whom">${course.forWhom.map((x, i) => `<div class="for-card"><span class="num">0${i + 1}</span><p>${escapeHtml(x)}</p></div>`).join('')}</div>
          </section>` : ''}

          ${course.whatYouLearn?.length ? `
          <section class="course-section">
            <h2>Nimalarni oʻrganasiz</h2>
            <ul class="learn-list">${list(course.whatYouLearn)}</ul>
          </section>` : ''}

          <section class="course-section">
            <h2>Oʻqish qanday oʻtadi</h2>
            <div class="format-grid">
              <div class="format-item">${icon('play')}<b>Video darslar</b><p>Qisqa darslar, istalgan vaqtda koʻrasiz</p></div>
              <div class="format-item">${icon('task')}<b>Uy vazifalari</b><p>Har modul oxirida amaliy topshiriq</p></div>
              <div class="format-item">${icon('level')}<b>Progress</b><p>Kabinetda qancha oʻtganingiz koʻrinadi</p></div>
              <div class="format-item">${icon('award')}<b>Sertifikat</b><p>Kursni tugatgach beriladi</p></div>
            </div>
          </section>

          <section class="course-section">
            <h2>Kurs dasturi</h2>
            ${course.modules.map((m, i) => `
              <details class="module" ${i === 0 ? 'open' : ''}>
                <summary>${i + 1}. ${escapeHtml(m.title)} <span>${m.lessons.length} dars</span></summary>
                <ul>${m.lessons.map((l) => `<li>${escapeHtml(l.title)} <span>${escapeHtml(l.duration)}</span></li>`).join('')}</ul>
              </details>`).join('')}
          </section>

          <section class="course-section">
            <h2>Kurs boʻyicha savollar</h2>
            <div class="faq">${COURSE_FAQ.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>
          </section>
        </div>
        <div>
          <h2>Oʻqituvchi</h2>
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
        <h1 class="h2">Kurs topilmadi</h1>
        <p class="muted">${escapeHtml(err.message)}</p>
        <a class="btn btn-primary" href="/catalog.html">Katalogga qaytish</a>
      </div>`;
  }
})();
