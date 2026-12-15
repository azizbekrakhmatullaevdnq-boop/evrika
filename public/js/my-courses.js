/*
 * my-courses.js — shaxsiy kabinet.
 * Uchta tab: "Kurslarim" (progress, sertifikat), "Xaridlar tarixi", "Sozlamalar" (ism, parol).
 * my-courses.html?tab=orders kabi link toʻgʻridan-toʻgʻri kerakli tabni ochadi.
 */
(async function initCabinet() {
  if (!Auth.require()) return;

  const tabs = { courses: 'tab-courses', orders: 'tab-orders', settings: 'tab-settings' };

  function openTab(name) {
    if (!tabs[name]) name = 'courses';
    document.querySelectorAll('.tab').forEach((t) => {
      t.classList.toggle('active', t.dataset.tab === name);
      t.setAttribute('aria-selected', String(t.dataset.tab === name));
    });
    Object.entries(tabs).forEach(([key, id]) => document.getElementById(id).classList.toggle('hidden', key !== name));
    history.replaceState(null, '', name === 'courses' ? location.pathname : `?tab=${name}`);
  }
  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => openTab(t.dataset.tab)));
  openTab(param('tab'));

  function renderProfileHead() {
    const user = Auth.user();
    document.getElementById('profileHead').innerHTML = `
      <span class="avatar avatar-lg">${escapeHtml(initials(user.name))}</span>
      <div><h1>${escapeHtml(user.name)}</h1><span class="muted">${escapeHtml(user.email)}</span></div>
      <a class="btn btn-outline" href="/catalog.html" style="margin-left:auto">+ Yangi kurs</a>`;
    document.getElementById('profileName').value = user.name;
    document.getElementById('profileEmail').value = user.email;
  }
  renderProfileHead();

  const coursesTab = document.getElementById('tab-courses');
  const ordersTab = document.getElementById('tab-orders');

  const emptyHtml = `
    <div class="empty panel">
      <h2 class="h3">Hali kurs sotib olmagansiz</h2>
      <p class="muted">Katalogdan oʻzingizga mos kursni tanlang.</p>
      <a class="btn btn-primary" href="/catalog.html">Kurslarni koʻrish</a>
    </div>`;

  try {
    const [mine, orders] = await Promise.all([API.get('/api/my-courses'), API.get('/api/orders')]);

    coursesTab.innerHTML = mine.length ? mine.map((m) => {
      const c = m.course;
      const finished = m.progress === 100;
      const label = m.completed === 0 ? 'Boshlash' : finished ? "Qayta koʻrish" : 'Davom ettirish';
      return `
        <article class="my-course">
          <div class="cover" style="${coverStyle(c)}"><span class="cover-icon" aria-hidden="true">${escapeHtml(c.icon)}</span><span class="badge">${escapeHtml(c.category)}</span></div>
          <div class="info">
            <h2 class="h3">${escapeHtml(c.title)}</h2>
            <div class="meta"><span>${m.completed} / ${m.total} dars</span><span>${m.progress}% bajarildi</span>${finished ? '<span class="badge badge-success">Tugatildi</span>' : ''}</div>
            <div class="progress" role="progressbar" aria-valuenow="${m.progress}" aria-valuemin="0" aria-valuemax="100" aria-label="Kurs progressi"><div class="progress-bar" style="width:${m.progress}%"></div></div>
          </div>
          <div class="actions">
            <a class="btn btn-primary" href="/learn.html?course=${c.id}&lesson=${m.nextLessonId}">${label}</a>
            ${finished ? `<a class="btn btn-accent" href="/certificate.html?course=${c.id}">${icon('award')}Sertifikat</a>` : ''}
          </div>
        </article>`;
    }).join('') : emptyHtml;

    // Xaridlar tarixi: toʻlangan va "toʻlov kutilmoqda" buyurtmalar
    ordersTab.innerHTML = orders.length ? `
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th>Buyurtma</th><th>Kurs</th><th>Sana</th><th>Toʻlov</th><th>Summa</th><th>Holat</th></tr></thead>
          <tbody>
            ${orders.map((o) => `
              <tr>
                <td><b>${escapeHtml(o.id)}</b></td>
                <td><a href="/course.html?id=${o.courseId}">${escapeHtml(o.courseTitle)}</a></td>
                <td>${formatDate(o.paidAt || o.createdAt)}</td>
                <td>${PAY_LABELS[o.method] || escapeHtml(o.method)}</td>
                <td>${formatPrice(o.amount)}${o.promoCode ? `<br><small class="muted">${escapeHtml(o.promoCode)} −${o.discountPercent}%</small>` : ''}</td>
                <td>${STATUS_LABELS[o.status] || escapeHtml(o.status)}
                  ${o.status === 'pending' ? `<br><a class="small" href="/checkout.html?id=${o.courseId}">Toʻlovni yakunlash</a>` : ''}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>` : emptyHtml;
  } catch (err) {
    if (err.status === 401) return Auth.require();
    coursesTab.innerHTML = `<p class="muted">Xatolik: ${escapeHtml(err.message)}</p>`;
  }

  // --- Sozlamalar: ism ---
  document.getElementById('profileForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorEl = document.getElementById('profileError');
    errorEl.textContent = '';
    try {
      const { user } = await API.patch('/api/profile', { name: document.getElementById('profileName').value.trim() });
      Auth.save(user);
      renderProfileHead();
      renderHeader();
      toast('Profil saqlandi');
    } catch (err) {
      errorEl.textContent = err.message;
    }
  });

  // --- Sozlamalar: parol ---
  document.getElementById('passwordForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorEl = document.getElementById('passwordError');
    errorEl.textContent = '';
    const newPassword = document.getElementById('newPassword').value;
    if (newPassword.length < 6) { errorEl.textContent = "Yangi parol kamida 6 ta belgi boʻlsin"; return; }
    try {
      await API.post('/api/profile/password', {
        currentPassword: document.getElementById('currentPassword').value,
        newPassword,
      });
      e.target.reset();
      toast('Parol yangilandi');
    } catch (err) {
      errorEl.textContent = err.message;
    }
  });
})();
