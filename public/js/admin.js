/*
 * admin.js — administrator paneli.
 * Faqat admin rolidagi foydalanuvchi ochadi (server 403 qaytaradi, frontend ham tekshiradi).
 * Admin kim ekanini server ADMIN_EMAILS muhit oʻzgaruvchisi orqali belgilaydi.
 *
 * Imkoniyatlar: umumiy statistika; kurs narxi/nomini tahrirlash; kursni yashirish/nashr qilish;
 * yangi kurs qoʻshish; buyurtmalar va foydalanuvchilar roʻyxati.
 */
(async function initAdmin() {
  if (!Auth.require()) return;
  const main = document.getElementById('main');

  const tabs = ['courses', 'orders', 'users'];
  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((x) => {
      x.classList.toggle('active', x === t);
      x.setAttribute('aria-selected', String(x === t));
    });
    tabs.forEach((name) => document.getElementById(`tab-${name}`).classList.toggle('hidden', name !== t.dataset.tab));
  }));

  async function loadStats() {
    const s = await API.get('/api/admin/stats');
    document.getElementById('adminStats').innerHTML = `
      <div class="stat"><b>${s.users}</b><span>foydalanuvchi</span></div>
      <div class="stat"><b>${s.paidOrders}</b><span>toʻlangan buyurtma</span></div>
      <div class="stat"><b>${s.pendingOrders}</b><span>toʻlov kutilmoqda</span></div>
      <div class="stat"><b>${formatPrice(s.revenue)}</b><span>tushum</span></div>`;
  }

  // ---------------- Kurslar ----------------
  async function loadCourses() {
    const courses = await API.get('/api/admin/courses');
    document.getElementById('tab-courses').innerHTML = `
      <div class="section-head" style="margin-top:8px">
        <p class="muted" style="margin:0">Narxni oʻzgartirib "Saqlash"ni bosing. Yashirilgan kurs katalogda koʻrinmaydi.</p>
        <button class="btn btn-primary" id="newCourseBtn">+ Yangi kurs</button>
      </div>
      <form class="panel hidden" id="newCourseForm" novalidate style="margin-bottom:20px">
        <h2 class="h3">Yangi kurs</h2>
        <div class="form-grid">
          <div class="field"><label for="ncTitle">Nomi</label><input class="input" id="ncTitle" name="title" maxlength="80"></div>
          <div class="field"><label for="ncCategory">Kategoriya</label><input class="input" id="ncCategory" name="category" maxlength="30" placeholder="Dasturlash"></div>
          <div class="field"><label for="ncLevel">Daraja</label><select class="input" id="ncLevel" name="level"><option>Boshlangʻich</option><option>Oʻrta</option><option>Yuqori</option></select></div>
          <div class="field"><label for="ncDuration">Davomiyligi</label><input class="input" id="ncDuration" name="duration" maxlength="20" placeholder="3 oy"></div>
          <div class="field"><label for="ncPrice">Narx (soʻm)</label><input class="input" id="ncPrice" name="price" type="number" min="0"></div>
          <div class="field"><label for="ncOld">Eski narx (ixtiyoriy)</label><input class="input" id="ncOld" name="oldPrice" type="number" min="0"></div>
        </div>
        <div class="field"><label for="ncShort">Qisqa tavsif</label><input class="input" id="ncShort" name="short" maxlength="200"></div>
        <p class="form-error" id="ncError" role="alert"></p>
        <button class="btn btn-primary" type="submit">Kursni yaratish</button>
        <small class="muted">Yangi kurs yashirin holatda yaratiladi.</small>
      </form>
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th>Kurs</th><th>Narx</th><th>Eski narx</th><th>Holat</th><th></th></tr></thead>
          <tbody>
            ${courses.map((c) => `
              <tr data-id="${c.id}">
                <td><b>${escapeHtml(c.title)}</b><br><small class="muted">${escapeHtml(c.category)} · ${c.lessonsCount} dars · ${c.students} oʻquvchi</small></td>
                <td><label class="sr-only" for="price-${c.id}">Narx</label><input class="input input-sm" id="price-${c.id}" name="price" type="number" min="0" value="${c.price}"></td>
                <td><label class="sr-only" for="old-${c.id}">Eski narx</label><input class="input input-sm" id="old-${c.id}" name="oldPrice" type="number" min="0" value="${c.oldPrice ?? ''}" placeholder="—"></td>
                <td><label class="switch"><input type="checkbox" name="published" ${c.published !== false ? 'checked' : ''}><span>${c.published !== false ? 'Nashr etilgan' : 'Yashirin'}</span></label></td>
                <td class="nowrap"><button class="btn btn-outline btn-sm" data-save="${c.id}">Saqlash</button>
                  <a class="btn btn-ghost btn-sm" href="/course.html?id=${c.id}" target="_blank">Koʻrish</a></td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>`;

    document.getElementById('newCourseBtn').addEventListener('click', () => {
      document.getElementById('newCourseForm').classList.toggle('hidden');
    });

    document.getElementById('newCourseForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target.elements;
      const body = {
        title: f.title.value, category: f.category.value, level: f.level.value, duration: f.duration.value,
        price: f.price.value, oldPrice: f.oldPrice.value || null, short: f.short.value,
      };
      try {
        await API.post('/api/admin/courses', body);
        toast('Kurs yaratildi');
        await Promise.all([loadCourses(), loadStats()]);
      } catch (err) {
        document.getElementById('ncError').textContent = err.message;
      }
    });
  }

  // Saqlash tugmalari uchun bitta listener (event delegation)
  document.getElementById('tab-courses').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-save]');
    if (!btn) return;
    const row = btn.closest('tr');
    const get = (name) => row.querySelector(`[name="${name}"]`);
    btn.disabled = true;
    try {
      await API.patch(`/api/admin/courses/${btn.dataset.save}`, {
        price: get('price').value,
        oldPrice: get('oldPrice').value || null,
        published: get('published').checked,
      });
      toast('Saqlandi');
      await loadCourses();
    } catch (err) {
      toast(err.message);
      btn.disabled = false;
    }
  });

  // ---------------- Buyurtmalar ----------------
  async function loadOrders() {
    const orders = await API.get('/api/admin/orders');
    document.getElementById('tab-orders').innerHTML = orders.length ? `
      <div class="table-wrap"><table class="table">
        <thead><tr><th>Buyurtma</th><th>Xaridor</th><th>Kurs</th><th>Sana</th><th>Summa</th><th>Holat</th></tr></thead>
        <tbody>${orders.map((o) => `
          <tr>
            <td><b>${escapeHtml(o.id)}</b><br><small class="muted">${PAY_LABELS[o.method] || ''}</small></td>
            <td>${escapeHtml(o.userName)}<br><small class="muted">${escapeHtml(o.userEmail)}</small></td>
            <td>${escapeHtml(o.courseTitle)}</td>
            <td>${formatDate(o.paidAt || o.createdAt)}</td>
            <td>${formatPrice(o.amount)}${o.promoCode ? `<br><small class="muted">${escapeHtml(o.promoCode)}</small>` : ''}</td>
            <td>${STATUS_LABELS[o.status] || escapeHtml(o.status)}</td>
          </tr>`).join('')}</tbody>
      </table></div>` : '<div class="empty panel"><p class="muted">Hali buyurtmalar yoʻq</p></div>';
  }

  // ---------------- Foydalanuvchilar ----------------
  async function loadUsers() {
    const users = await API.get('/api/admin/users');
    document.getElementById('tab-users').innerHTML = `
      <div class="table-wrap"><table class="table">
        <thead><tr><th>Ism</th><th>Email</th><th>Rol</th><th>Kurslar</th><th>Roʻyxatdan oʻtgan</th></tr></thead>
        <tbody>${users.map((u) => `
          <tr>
            <td><b>${escapeHtml(u.name)}</b></td>
            <td>${escapeHtml(u.email)}</td>
            <td>${u.role === 'admin' ? '<span class="badge badge-soft">Admin</span>' : 'Oʻquvchi'}</td>
            <td>${u.courses}</td>
            <td>${formatDate(u.createdAt)}</td>
          </tr>`).join('')}</tbody>
      </table></div>`;
  }

  try {
    await Promise.all([loadStats(), loadCourses(), loadOrders(), loadUsers()]);
  } catch (err) {
    if (err.status === 401) return Auth.require();
    main.innerHTML = `
      <div class="empty panel" style="margin:48px 0">
        <h1 class="h2">Kirish taqiqlangan</h1>
        <p class="muted">${escapeHtml(err.message)}</p>
        <a class="btn btn-primary" href="/">Bosh sahifaga</a>
      </div>`;
  }
})();
