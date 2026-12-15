/*
 * my-courses.js — shaxsiy kabinet.
 * Ikki tab: "Kurslarim" (progress bilan) va "Xaridlar tarixi" (jadval).
 * Ma'lumot bitta so'rovdan keladi: GET /api/my-courses
 */
(async function initCabinet() {
  if (!Auth.require()) return;

  const user = Auth.user();
  document.getElementById('profileHead').innerHTML = `
    <span class="avatar avatar-lg">${escapeHtml(initials(user.name))}</span>
    <div><h1>${escapeHtml(user.name)}</h1><span class="muted">${escapeHtml(user.email)}</span></div>
    <a class="btn btn-outline" href="catalog.html" style="margin-left:auto">+ Yangi kurs</a>`;

  // Tablarni almashtirish
  document.querySelectorAll('.tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t === tab));
      document.getElementById('tab-courses').classList.toggle('hidden', tab.dataset.tab !== 'courses');
      document.getElementById('tab-orders').classList.toggle('hidden', tab.dataset.tab !== 'orders');
    });
  });

  const coursesTab = document.getElementById('tab-courses');
  const ordersTab = document.getElementById('tab-orders');

  try {
    const mine = await API.get('/api/my-courses');

    if (mine.length === 0) {
      const emptyHtml = `
        <div class="empty panel">
          <div class="empty-icon">📚</div>
          <h3>Hali kurs sotib olmagansiz</h3>
          <p class="muted">Katalogdan o'zingizga mos kursni tanlang.</p>
          <a class="btn btn-primary" href="catalog.html">Kurslarni ko'rish</a>
        </div>`;
      coursesTab.innerHTML = emptyHtml;
      ordersTab.innerHTML = emptyHtml;
      return;
    }

    // Kurslarim — har biri progress chizig'i bilan
    coursesTab.innerHTML = mine.map((m) => {
      const c = m.course;
      const finished = m.progress === 100;
      const label = m.completed === 0 ? 'Boshlash' : finished ? "Qayta ko'rish" : 'Davom ettirish';
      return `
        <div class="my-course">
          <div class="cover" style="${coverStyle(c)}"><span class="cover-icon">${escapeHtml(c.icon)}</span><span class="badge">${escapeHtml(c.category)}</span></div>
          <div class="info">
            <h3>${escapeHtml(c.title)}</h3>
            <div class="meta"><span>${m.completed} / ${m.total} dars</span><span>${m.progress}% bajarildi</span>${finished ? '<span class="badge badge-success">Tugatildi 🎉</span>' : ''}</div>
            <div class="progress"><div class="progress-bar" style="width:${m.progress}%"></div></div>
          </div>
          <div class="actions">
            <a class="btn btn-primary" href="learn.html?course=${c.id}&lesson=${m.nextLessonId}">${label}</a>
          </div>
        </div>`;
    }).join('');

    // Xaridlar tarixi
    ordersTab.innerHTML = `
      <table class="table">
        <thead><tr><th>Buyurtma</th><th>Kurs</th><th>Sana</th><th>To'lov</th><th>Summa</th><th>Holat</th></tr></thead>
        <tbody>
          ${mine.map((m) => `
            <tr>
              <td><b>${escapeHtml(m.orderId)}</b></td>
              <td><a href="course.html?id=${m.course.id}">${escapeHtml(m.course.title)}</a></td>
              <td>${formatDate(m.purchasedAt)}</td>
              <td>${PAY_LABELS[m.method] || escapeHtml(m.method)}</td>
              <td>${formatPrice(m.amount)}</td>
              <td><span class="badge badge-success">To'langan</span></td>
            </tr>`).join('')}
        </tbody>
      </table>`;
  } catch (err) {
    coursesTab.innerHTML = `<p class="muted">Xatolik: ${escapeHtml(err.message)}</p>`;
    if (err.status === 401) Auth.require();
  }
})();
