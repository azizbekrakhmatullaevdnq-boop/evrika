/*
 * common.js — barcha sahifalarda ishlatiladigan umumiy kod.
 * Har bir HTML sahifa avval shu faylni, keyin oʻzining JS faylini ulaydi.
 *
 * Ichida:
 *   SITE     — sayt sozlamalari (kontaktlar) bir joyda
 *   API      — backend bilan gaplashish (fetch) + server "uygʻonishi" haqida xabar
 *   Auth     — kim kirganini bilish (sessiya httpOnly cookieʼda, bu yerda faqat ism va rol)
 *   icon()   — SVG ikonkalar (emoji oʻrniga)
 *   Yordamchi funksiyalar — narx, sana, XSS himoyasi, URL parametrlari
 *   Header / Footer, courseCard()
 */

// ---------------------------------------------------------------------------
// Sayt sozlamalari — kontaktlarni faqat shu yerda oʻzgartirish kifoya
// ---------------------------------------------------------------------------
const SITE = {
  name: 'Evrika!',
  phone: '+998 90 123 45 67', // TODO: haqiqiy raqam
  email: 'info@evrika.uz', // TODO: haqiqiy pochta
  telegram: '', // haqiqiy kanal boʻlsa shu yerga yozing, masalan 'https://t.me/kanal_nomi'
  city: "Toshkent, Oʻzbekiston",
};

// ---------------------------------------------------------------------------
// API — serverga soʻrov yuborish uchun bitta funksiya.
// Sessiya cookieʼda: brauzer uni oʻzi yuboradi, JavaScript tokenni koʻrmaydi ham.
// ---------------------------------------------------------------------------
const API = {
  async request(url, { method = 'GET', body } = {}) {
    // Renderʼning bepul serveri "uxlab" qolsa, birinchi javob 30–60 soniya kelmasligi mumkin.
    // 2.5 soniyadan oshsa, foydalanuvchiga nima boʻlayotganini aytamiz.
    const slowTimer = setTimeout(() => Banner.show("Server uygʻonmoqda, bu 1 daqiqagacha choʻzilishi mumkin..."), 2500);
    let res;
    try {
      res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new Error("Internet aloqasini tekshiring");
    } finally {
      clearTimeout(slowTimer);
      Banner.hide();
    }
    const data = await res.json().catch(() => ({}));

    // Sessiya tugagan boʻlsa (yoki server qayta ishga tushgan boʻlsa) — mahalliy maʼlumotni tozalaymiz
    if (res.status === 401) Auth.clear();

    if (!res.ok) {
      const error = new Error(data.error || 'Server xatosi');
      error.status = res.status;
      throw error;
    }
    return data;
  },
  get(url) { return this.request(url); },
  post(url, body) { return this.request(url, { method: 'POST', body: body || {} }); },
  patch(url, body) { return this.request(url, { method: 'PATCH', body: body || {} }); },
};

// Sahifa tepasidagi ingichka xabar tasmasi
const Banner = {
  show(text) {
    let el = document.getElementById('banner');
    if (!el) {
      el = document.createElement('div');
      el.id = 'banner';
      el.className = 'banner';
      el.setAttribute('role', 'status');
      document.body.prepend(el);
    }
    el.textContent = text;
    el.classList.add('show');
  },
  hide() {
    const el = document.getElementById('banner');
    if (el) el.classList.remove('show');
  },
};

// ---------------------------------------------------------------------------
// Auth — localStorageʼda endi token YOʻQ (u httpOnly cookieʼda).
// Bu yerda faqat header chizish uchun ism va rol saqlanadi. Haqiqiy tekshiruv serverda.
// ---------------------------------------------------------------------------
const Auth = {
  user() {
    try { return JSON.parse(localStorage.getItem('user')); } catch { return null; }
  },
  save(user) { localStorage.setItem('user', JSON.stringify(user)); },
  clear() { localStorage.removeItem('user'); },
  isLoggedIn() { return Boolean(this.user()); },
  isAdmin() { return this.user()?.role === 'admin'; },
  // Faqat login qilganlar uchun sahifalarda chaqiriladi
  require() {
    if (!this.isLoggedIn()) {
      const next = encodeURIComponent(location.pathname + location.search);
      location.href = `/auth.html?next=${next}`;
      return false;
    }
    return true;
  },
  // Serverdan joriy holatni olib, mahalliy nusxani yangilaydi (masalan, ism oʻzgargan boʻlsa)
  async refresh() {
    if (!this.isLoggedIn()) return;
    try {
      const { user } = await API.get('/api/auth/me');
      this.save(user);
    } catch {
      this.clear();
    }
    renderHeader();
  },
  async logout() {
    try { await API.post('/api/auth/logout'); } catch {}
    this.clear();
    location.href = '/';
  },
};

// ---------------------------------------------------------------------------
// SVG ikonkalar — emoji oʻrniga. Har qanday qurilmada bir xil koʻrinadi.
// ---------------------------------------------------------------------------
const ICONS = {
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>',
  level: '<path d="M4 20V14M10 20V9M16 20V4"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  check: '<path d="m5 12 5 5L20 7"/>',
  play: '<path d="M8 5v14l11-7z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  award: '<circle cx="12" cy="9" r="6"/><path d="m8.5 14-1.5 7 5-3 5 3-1.5-7"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  card: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/>',
  task: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
};
function icon(name, cls = '') {
  return `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`;
}

// ---------------------------------------------------------------------------
// Yordamchi funksiyalar
// ---------------------------------------------------------------------------
function formatPrice(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + " soʻm";
}

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  const pad = (x) => String(x).padStart(2, '0');
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
}

// XSS himoyasi: foydalanuvchi kiritgan matnni HTML ichiga qoʻyishdan oldin "zararsizlantiramiz"
function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}

function param(name) {
  return new URLSearchParams(location.search).get(name);
}

function initials(name) {
  return String(name || '?').trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
}

function discountPercent(c) {
  return c.oldPrice && c.oldPrice > c.price ? Math.round((1 - c.price / c.oldPrice) * 100) : 0;
}

const PAY_LABELS = { card: 'Bank kartasi', payme: 'Payme', click: 'Click' };
const STATUS_LABELS = {
  paid: '<span class="badge badge-success">Toʻlangan</span>',
  pending: '<span class="badge badge-warn">Toʻlov kutilmoqda</span>',
};

function toast(message) {
  let el = document.querySelector('.toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.remove('show'), 2600);
}

function coverStyle(course) {
  return `background: linear-gradient(135deg, ${course.colors[0]}, ${course.colors[1]})`;
}

function courseCard(c) {
  const discount = discountPercent(c);
  return `
    <a class="card" href="/course.html?id=${c.id}">
      <div class="cover" style="${coverStyle(c)}">
        <span class="cover-icon" aria-hidden="true">${escapeHtml(c.icon)}</span>
        <span class="badge">${escapeHtml(c.category)}</span>
        ${discount ? `<span class="badge badge-sale">−${discount}%</span>` : ''}
      </div>
      <div class="card-body">
        <h3>${escapeHtml(c.title)}</h3>
        <p>${escapeHtml(c.short)}</p>
        <div class="meta">
          <span>${icon('clock')}${escapeHtml(c.duration)}</span>
          <span>${icon('book')}${c.lessonsCount} dars</span>
          <span>${icon('level')}${escapeHtml(c.level)}</span>
        </div>
        <div class="price-row">
          <span class="price">${formatPrice(c.price)}</span>
          ${discount ? `<span class="old-price">${formatPrice(c.oldPrice)}</span>` : ''}
          <span class="rating">${icon('star', 'icon-star')}${c.rating}</span>
        </div>
      </div>
    </a>`;
}

// ---------------------------------------------------------------------------
// Header va Footer. Linklar "/" bilan boshlanadi (absolyut) — shunda istalgan
// manzilda (masalan, 404 sahifada /a/b/c) ham toʻgʻri ishlaydi.
// ---------------------------------------------------------------------------
function renderHeader() {
  const el = document.getElementById('header');
  if (!el) return;
  const user = Auth.user();
  const page = location.pathname.split('/').pop() || 'index.html';
  const current = (p) => (page === p ? 'aria-current="page"' : '');

  const actions = user
    ? `<a class="btn btn-outline" href="/my-courses.html">Mening kurslarim</a>
       <div class="dropdown">
         <button class="user-chip" id="userMenuBtn" aria-haspopup="true" aria-expanded="false">
           <span class="avatar">${escapeHtml(initials(user.name))}</span>
           <span class="user-name">${escapeHtml(user.name)}</span>${icon('chevron')}
         </button>
         <div class="dropdown-menu" id="userMenu" role="menu">
           <div class="dropdown-head"><b>${escapeHtml(user.name)}</b><small>${escapeHtml(user.email)}</small></div>
           <a role="menuitem" href="/my-courses.html">Mening kurslarim</a>
           <a role="menuitem" href="/my-courses.html?tab=orders">Xaridlar tarixi</a>
           <a role="menuitem" href="/my-courses.html?tab=settings">Profil sozlamalari</a>
           ${user.role === 'admin' ? '<a role="menuitem" href="/admin.html">Admin panel</a>' : ''}
           <button role="menuitem" id="logoutBtn">Chiqish</button>
         </div>
       </div>`
    : `<a class="btn btn-ghost" href="/auth.html">Kirish</a>
       <a class="btn btn-primary" href="/auth.html?mode=register">Roʻyxatdan oʻtish</a>`;

  el.className = 'header';
  el.innerHTML = `
    <a class="skip-link" href="#main">Asosiy kontentga oʻtish</a>
    <div class="container header-inner">
      <a href="/" class="logo" aria-label="Evrika! bosh sahifa"><span class="logo-mark">E</span>Evrika!</a>
      <button class="burger" aria-label="Menyuni ochish" aria-expanded="false" aria-controls="mainNav">${icon('menu')}</button>
      <div class="nav-wrap" id="mainNav">
        <nav class="nav" aria-label="Asosiy menyu">
          <a href="/catalog.html" ${current('catalog.html')}>Kurslar</a>
          <a href="/#how">Qanday oʻqiysiz</a>
          <a href="/#about">Biz haqimizda</a>
          <a href="/#faq">Savollar</a>
        </nav>
        <div class="header-actions">${actions}</div>
      </div>
    </div>`;

  // Mobil menyu: ochish/yopish, link bosilganda va Esc bosilganda yopiladi
  const burger = el.querySelector('.burger');
  const setOpen = (open) => {
    el.classList.toggle('open', open);
    document.body.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Menyuni yopish' : 'Menyuni ochish');
    burger.innerHTML = icon(open ? 'close' : 'menu');
  };
  burger.addEventListener('click', () => setOpen(!el.classList.contains('open')));
  el.querySelectorAll('.nav-wrap a').forEach((a) => a.addEventListener('click', () => setOpen(false)));

  // Profil menyusi (dropdown)
  const menuBtn = el.querySelector('#userMenuBtn');
  const menu = el.querySelector('#userMenu');
  if (menuBtn) {
    const setMenu = (open) => {
      menu.classList.toggle('show', open);
      menuBtn.setAttribute('aria-expanded', String(open));
    };
    menuBtn.addEventListener('click', (e) => { e.stopPropagation(); setMenu(!menu.classList.contains('show')); });
    document.addEventListener('click', (e) => { if (!menu.contains(e.target)) setMenu(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { setMenu(false); setOpen(false); } });
  } else {
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
  }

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
          <a href="/" class="logo"><span class="logo-mark">E</span>Evrika!</a>
          <p>Zamonaviy kasblarni onlayn oʻrganish platformasi.</p>
        </div>
        <div>
          <h2 class="footer-title">Yoʻnalishlar</h2>
          <a href="/catalog.html?category=Dasturlash">Dasturlash</a>
          <a href="/catalog.html?category=Dizayn">Dizayn</a>
          <a href="/catalog.html?category=Marketing">Marketing</a>
          <a href="/catalog.html?category=Analitika">Analitika</a>
        </div>
        <div>
          <h2 class="footer-title">Platforma</h2>
          <a href="/catalog.html">Barcha kurslar</a>
          <a href="/my-courses.html">Mening kurslarim</a>
          <a href="/#faq">Savollar</a>
          <a href="/oferta.html">Ommaviy oferta</a>
          <a href="/privacy.html">Maxfiylik siyosati</a>
        </div>
        <div>
          <h2 class="footer-title">Aloqa</h2>
          <a href="tel:${SITE.phone.replace(/\s/g, '')}">${SITE.phone}</a>
          <a href="mailto:${SITE.email}">${SITE.email}</a>
          ${SITE.telegram ? `<a href="${SITE.telegram}" target="_blank" rel="noopener">Telegram</a>` : ''}
          <span class="footer-text">${SITE.city}</span>
        </div>
      </div>
      <div class="footer-bottom">© ${new Date().getFullYear()} Evrika!. Web Programming fani boʻyicha oʻquv loyihasi.</div>
    </div>`;
}

document.addEventListener('DOMContentLoaded', () => {
  renderHeader();
  renderFooter();
  Auth.refresh(); // fonda sessiyani tekshiramiz
});
