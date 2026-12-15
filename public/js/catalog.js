/*
 * catalog.js — katalog sahifasi: qidiruv, filtr va saralash.
 *
 * Ishlash tartibi:
 *   1) URLʼdagi parametrlar (?q=...&category=...) oʻqiladi — bosh sahifadan kelgan qidiruv shu orqali ishlaydi;
 *   2) Har safar filtr oʻzgarsa, load() serverga yangi soʻrov yuboradi: /api/courses?q=..&category=..;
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

els.search.value = state.q;
els.level.value = state.level;
els.sort.value = state.sort;

// Kategoriyalar serverdan olinadi (/api/categories) — yangi kategoriya qoʻshilsa, oʻzi chiqadi
let categories = [];

function renderChips() {
  els.chips.innerHTML = [''].concat(categories)
    .map((cat) => `<button class="chip ${state.category === cat ? 'active' : ''}" aria-pressed="${state.category === cat}" data-cat="${escapeHtml(cat)}">${cat ? escapeHtml(cat) : 'Barchasi'}</button>`)
    .join('');
}

// Holatni URLʼga yozish (sahifa qayta yuklanmaydi — history.replaceState)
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
  els.grid.setAttribute('aria-busy', 'true');
  els.grid.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';

  try {
    const courses = await API.get(`/api/courses?${new URLSearchParams(state)}`);
    els.grid.innerHTML = courses.map(courseCard).join('');
    els.info.textContent = `${courses.length} ta kurs topildi`;
    els.empty.classList.toggle('hidden', courses.length > 0);
  } catch (err) {
    els.grid.innerHTML = '';
    els.info.textContent = 'Xatolik: ' + err.message;
  }
  els.grid.removeAttribute('aria-busy');
}

// Debounce — foydalanuvchi yozishni toʻxtatgandan 300ms keyin qidiradi (ortiqcha soʻrov yubormaslik uchun)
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

// Event delegation: har bir chipga emas, ularning ota-elementiga bitta listener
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

API.get('/api/categories')
  .then((list) => { categories = list; })
  .catch(() => {})
  .finally(load);
