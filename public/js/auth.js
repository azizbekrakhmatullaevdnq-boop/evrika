/*
 * auth.js — kirish va roʻyxatdan oʻtish (bitta sahifada ikkita rejim).
 *
 * auth.html?mode=register  — roʻyxatdan oʻtish rejimida ochiladi
 * auth.html?next=/checkout.html?id=2 — muvaffaqiyatli kirgandan keyin shu sahifaga qaytaradi
 */

let mode = param('mode') === 'register' ? 'register' : 'login';

// Xavfsizlik: "next" faqat saytimiz ichidagi yoʻl boʻlishi mumkin ("/" bilan boshlanadi, "//" emas).
// Aks holda kimdir auth.html?next=https://yolgʻon-sayt.uz linkini tarqatib, foydalanuvchini
// loginʼdan keyin boshqa saytga yuborishi mumkin edi (open redirect).
const rawNext = param('next') || '';
const next = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/my-courses.html';

const form = document.getElementById('authForm');
const errorEl = document.getElementById('formError');
const submitBtn = document.getElementById('submitBtn');

if (Auth.isLoggedIn()) location.replace(next);

function setMode(newMode) {
  mode = newMode;
  const isRegister = mode === 'register';
  document.querySelectorAll('.tab').forEach((t) => {
    t.classList.toggle('active', t.dataset.mode === mode);
    t.setAttribute('aria-selected', String(t.dataset.mode === mode));
  });
  document.getElementById('nameField').classList.toggle('hidden', !isRegister);
  document.getElementById('termsField').classList.toggle('hidden', !isRegister);
  document.getElementById('forgotHint').classList.toggle('hidden', isRegister);
  document.getElementById('authTitle').textContent = isRegister ? 'Akkaunt yarating' : 'Xush kelibsiz!';
  document.getElementById('authSubtitle').textContent = isRegister
    ? "Roʻyxatdan oʻting va kurslarni sotib oling"
    : 'Kurslaringizni davom ettirish uchun tizimga kiring';
  submitBtn.textContent = isRegister ? "Roʻyxatdan oʻtish" : 'Kirish';
  document.getElementById('password').autocomplete = isRegister ? 'new-password' : 'current-password';
  errorEl.textContent = '';
}

document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => setMode(tab.dataset.mode));
});

// Frontend tekshiruvi — tezkor javob uchun. Server ham baribir tekshiradi.
function validate(data) {
  if (mode === 'register' && data.name.length < 2) return 'Ismingizni kiriting';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) return "Email manzil notoʻgʻri";
  if (data.password.length < 6) return "Parol kamida 6 ta belgidan iborat boʻlsin";
  if (mode === 'register' && !data.acceptTerms) return 'Oferta va maxfiylik siyosatiga rozilik bering';
  return null;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();

  const data = {
    // form.elements.name — chunki form.name formaning oʻz "name" atributini qaytaradi
    name: form.elements.name.value.trim(),
    email: form.elements.email.value.trim(),
    password: form.elements.password.value,
    acceptTerms: document.getElementById('acceptTerms').checked,
  };

  const problem = validate(data);
  if (problem) { errorEl.textContent = problem; return; }

  submitBtn.disabled = true;
  errorEl.textContent = '';
  try {
    const url = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
    // Server sessiya cookieʼsini oʻzi oʻrnatadi; biz faqat ism va rolni eslab qolamiz
    const { user } = await API.post(url, data);
    Auth.save(user);
    location.href = next;
  } catch (err) {
    errorEl.textContent = err.message;
    submitBtn.disabled = false;
  }
});

setMode(mode);
