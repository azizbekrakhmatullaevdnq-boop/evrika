/*
 * common.js — barcha sahifalarda ishlatiladigan umumiy kod.
 * Har bir HTML sahifa avval shu faylni, keyin o'zining JS faylini ulaydi.
 *
 * Ichida:
 *   API      — backend bilan gaplashish (fetch)
 *   Auth     — login holatini saqlash (localStorage)
 *   Yordamchi funksiyalar — narx formati, XSS himoyasi, URL parametrlari
 *   Header / Footer — har sahifaga bir xil menyu va pastki qism chizish
 *   courseCard() — kurs kartochkasi HTML'i
 */

// ---------------------------------------------------------------------------
// API — serverga so'rov yuborish uchun bitta funksiya
// ---------------------------------------------------------------------------
const API = {
  async request(url, { method = 'GET', body } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    const token = Auth.token();
    // Login qilingan bo'lsa, tokenni sarlavhada yuboramiz — server bizni shu orqali taniydi
    if (token) headers.Authorization = 'Bearer ' + token;

    const res = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));

    // Token eskirgan bo'lsa (masalan, server qayta ishga tushgan) — chiqib ketamiz
    if (res.status === 401 && token) Auth.clear();

    if (!res.ok) {
      const error = new Error(data.error || 'Server xatosi');
      error.status = res.status;
      throw error;
    }
    return data;
  },
  get(url) { return this.request(url); },
  post(url, body) { return this.request(url, { method: 'POST', body: body || {} }); },
};

// ---------------------------------------------------------------------------
// Auth — token va foydalanuvchi ma'lumotini brauzer xotirasida (localStorage) saqlaymiz.
// Sahifa yangilansa ham foydalanuvchi tizimda qoladi.
// ---------------------------------------------------------------------------
const Auth = {
  token() { return localStorage.getItem('token'); },
  user() {
    try { return JSON.parse(localStorage.getItem('user')); } catch { return null; }
  },
  save(token, user) {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  },
  isLoggedIn() { return Boolean(this.token()); },
  // Faqat login qilganlar uchun sahifalarda chaqiriladi.
  // Login qilinmagan bo'lsa — login sahifasiga yuboradi va keyin shu yerga qaytaradi (?next=)
  require() {
    if (!this.isLoggedIn()) {
      const next = encodeURIComponent(location.pathname + location.search);
      location.href = `auth.html?next=${next}`;
      return false;
    }
    return true;
  },
  async logout() {
    try { await API.post('/api/auth/logout'); } catch {}
    this.clear();
    location.href = 'index.html';
  },
};

// ---------------------------------------------------------------------------
// Yordamchi funksiyalar
// ---------------------------------------------------------------------------

// 1490000 -> "1 490 000 so'm"
function formatPrice(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + " so'm";
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString('uz-UZ', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

// XSS himoyasi: foydalanuvchi kiritgan matnni HTML ichiga qo'yishdan oldin "zararsizlantiramiz".
// Masalan, ism o'rniga <script> yozilsa, u kod sifatida ishlamaydi, oddiy matn bo'lib ko'rinadi.
function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}

// URL'dan parametr olish: course.html?id=3 -> param('id') === "3"
function param(name) {
  return new URLSearchParams(location.search).get(name);
}

function initials(name) {
  return String(name || '?').trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
}

const PAY_LABELS = { card: 'Bank kartasi', payme: 'Payme', click: 'Click' };

// Kichik bildirishnoma (toast)
function toast(message) {
  let el = document.querySelector('.toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.remove('show'), 2600);
}

// Kurs muqovasi: rasm o'rniga gradient + belgi (rasm fayllari kerak emas)
function coverStyle(course) {
  return `background: linear-gradient(135deg, ${course.colors[0]}, ${course.colors[1]})`;
}

// Kurs kartochkasi (bosh sahifa va katalogda ishlatiladi)
function courseCard(c) {
  return `
    <a class="card" href="course.html?id=${c.id}">
      <div class="cover" style="${coverStyle(c)}">
        <span class="cover-icon">${escapeHtml(c.icon)}</span>
        <span class="badge">${escapeHtml(c.category)}</span>
      </div>
      <div class="card-body">
        <h3>${escapeHtml(c.title)}</h3>
        <p>${escapeHtml(c.short)}</p>
        <div class="meta">
          <span>⏱ ${escapeHtml(c.duration)}</span>
          <span>📚 ${c.lessonsCount} dars</span>
          <span>📈 ${escapeHtml(c.level)}</span>
        </div>
        <div class="price-row">
          <span class="price">${formatPrice(c.price)}</span>
          <span class="old-price">${formatPrice(c.oldPrice)}</span>
          <span class="rating">★ ${c.rating}</span>
        </div>
      </div>
    </a>`;
}

// ---------------------------------------------------------------------------
// Header va Footer — har bir sahifada <header id="header"> va <footer id="footer">
// bo'sh turadi, bu kod ularni to'ldiradi. Shunda menyuni bir joyda o'zgartirish kifoya.
// ---------------------------------------------------------------------------
function renderHeader() {
  const el = document.getElementById('header');
  if (!el) return;
  const user = Auth.user();
  const page = location.pathname.split('/').pop() || 'index.html';
  const active = (p) => (page === p ? 'active' : '');

  const actions = user
    ? `<a class="btn btn-outline" href="my-courses.html">Mening kurslarim</a>
       <span class="user-chip"><span class="avatar">${escapeHtml(initials(user.name))}</span></span>
       <button class="btn btn-ghost" id="logoutBtn">Chiqish</button>`
    : `<a class="btn btn-ghost" href="auth.html">Kirish</a>
       <a class="btn btn-primary" href="auth.html?mode=register">Ro'yxatdan o'tish</a>`;

  el.className = 'header';
  el.innerHTML = `
    <div class="container header-inner">
      <a href="index.html" class="logo"><span class="logo-mark">E</span>Evrika!</a>
      <nav class="nav">
        <a href="catalog.html" class="${active('catalog.html')}">Kurslar</a>
        <a href="index.html#how">Qanday o'qiysiz</a>
        <a href="index.html#about">Biz haqimizda</a>
        <a href="index.html#faq">Savollar</a>
      </nav>
      <div class="header-actions">${actions}</div>
      <button class="burger" aria-label="Menyu">☰</button>
    </div>`;

  el.querySelector('.burger').addEventListener('click', () => el.classList.toggle('open'));
  const logoutBtn = el.querySelector('#logoutBtn');
  if (logoutBtn) logoutBtn.addEventListener('click', () => Auth.logout());
}

function renderFooter() {
  const el = document.getElementById('footer');
  if (!el) return;
  el.className = 'footer';
  el.innerHTML = `
    <div class="container">
      <div class="footer-grid">
        <div>
          <a href="index.html" class="logo"><span class="logo-mark">E</span>Evrika!</a>
          <p>Zamonaviy kasblarni onlayn o'rganish platformasi. O'quv loyihasi.</p>
        </div>
        <div>
          <h4>Yo'nalishlar</h4>
          <a href="catalog.html?category=Dasturlash">Dasturlash</a>
          <a href="catalog.html?category=Dizayn">Dizayn</a>
          <a href="catalog.html?category=Marketing">Marketing</a>
          <a href="catalog.html?category=Analitika">Analitika</a>
        </div>
        <div>
          <h4>Platforma</h4>
          <a href="catalog.html">Barcha kurslar</a>
          <a href="my-courses.html">Mening kurslarim</a>
          <a href="index.html#faq">Savollar</a>
        </div>
        <div>
          <h4>Aloqa</h4>
          <a href="tel:+998901234567">+998 90 123 45 67</a>
          <a href="mailto:info@evrika.uz">info@evrika.uz</a>
          <a href="index.html#about">Toshkent, O'zbekiston</a>
        </div>
      </div>
      <div class="footer-bottom">© ${new Date().getFullYear()} Evrika!. Web Programming fani bo'yicha loyiha.</div>
    </div>`;
}

// Sahifa yuklanganda header va footer chiziladi
document.addEventListener('DOMContentLoaded', () => {
  renderHeader();
  renderFooter();
});
