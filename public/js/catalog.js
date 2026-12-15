/*
 * catalog.js — katalog sahifasi: qidiruv, filtr va saralash.
 *
 * Ishlash tartibi:
 *   1) URL'dagi parametrlar (?q=...&category=...) o'qiladi — bosh sahifadan kelgan qidiruv shu orqali ishlaydi;
 *   2) Har safar filtr o'zgarsa, load() serverga yangi so'rov yuboradi: /api/courses?q=..&category=..;
 *   3) URL ham yangilanadi, shunda sahifani yangilasangiz yoki linkni ulashsangiz filtrlar saqlanadi.
 */

const state = {
  q: param('q') || '',
  category: param('category') || '',
  level: param('level') || '',
  sort: param('sort') || 'popular',
};

const els = {
  search: document.getElementById('search'),
  level: document.getElementById('level'),
  sort: document.getElementById('sort'),
  chips: document.getElementById('categoryChips'),
  grid: document.getElementById('courses'),
  info: document.getElementById('resultsInfo'),
  empty: document.getElementById('empty'),
};

// Inputlarga boshlang'ich qiymatlarni qo'yamiz
els.search.value = state.q;
els.level.value = state.level;
els.sort.value = state.sort;

const CATEGORIES = ['Dasturlash', 'Dizayn', 'Marketing', 'Analitika', 'AI'];

function renderChips() {
  const all = [''].concat(CATEGORIES);
  els.chips.innerHTML = all
    .map((cat) => `<button class="chip ${state.category === cat ? 'active' : ''}" data-cat="${escapeHtml(cat)}">${cat || 'Barchasi'}</button>`)
    .join('');
}

// Holatni URL'ga yozish (sahifa qayta yuklanmaydi — history.replaceState)
function syncUrl() {
  const params = new URLSearchParams();
  Object.entries(state).forEach(([key, value]) => {
    if (value && !(key === 'sort' && value === 'popular')) params.set(key, value);
  });
  const query = params.toString();
  history.replaceState(null, '', query ? `?${query}` : location.pathname);
}

async function load() {
  syncUrl();
  renderChips();
  els.grid.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';

  const params = new URLSearchParams(state).toString();
  try {
    const courses = await API.get(`/api/courses?${params}`);
    els.grid.innerHTML = courses.map(courseCard).join('');
    els.info.textContent = `${courses.length} ta kurs topildi`;
    els.empty.classList.toggle('hidden', courses.length > 0);
  } catch (err) {
    els.grid.innerHTML = '';
    els.info.textContent = 'Xatolik: ' + err.message;
  }
}

// Debounce — har bir harf bosilganda emas, foydalanuvchi yozishni to'xtatgandan 300ms keyin qidiradi.
// Bu serverga ortiqcha so'rov yubormaslik uchun.
let searchTimer;
els.search.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.q = els.search.value.trim();
    load();
  }, 300);
});

els.level.addEventListener('change', () => { state.level = els.level.value; load(); });
els.sort.addEventListener('change', () => { state.sort = els.sort.value; load(); });

// Event delegation: har bir chipga alohida emas, ularning ota-elementiga bitta listener
els.chips.addEventListener('click', (e) => {
  const chip = e.target.closest('.chip');
  if (!chip) return;
  state.category = chip.dataset.cat;
  load();
});

document.getElementById('resetFilters').addEventListener('click', () => {
  Object.assign(state, { q: '', category: '', level: '', sort: 'popular' });
  els.search.value = '';
  els.level.value = '';
  els.sort.value = 'popular';
  load();
});

load();
