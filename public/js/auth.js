/*
 * auth.js — kirish va ro'yxatdan o'tish (bitta sahifada ikkita rejim).
 *
 * auth.html?mode=register  — ro'yxatdan o'tish rejimida ochiladi
 * auth.html?next=checkout.html%3Fid%3D2 — muvaffaqiyatli kirgandan keyin shu sahifaga qaytaradi
 */

let mode = param('mode') === 'register' ? 'register' : 'login';
const next = param('next') || 'my-courses.html';

const form = document.getElementById('authForm');
const errorEl = document.getElementById('formError');
const submitBtn = document.getElementById('submitBtn');

// Allaqachon kirgan bo'lsa — bu sahifa kerak emas
if (Auth.isLoggedIn()) location.replace(next);

function setMode(newMode) {
  mode = newMode;
  const isRegister = mode === 'register';
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.mode === mode));
  document.getElementById('nameField').classList.toggle('hidden', !isRegister);
  document.getElementById('authTitle').textContent = isRegister ? 'Akkaunt yarating' : 'Xush kelibsiz!';
  document.getElementById('authSubtitle').textContent = isRegister
    ? "Ro'yxatdan o'ting va kurslarni sotib oling"
    : 'Kurslaringizni davom ettirish uchun tizimga kiring';
  submitBtn.textContent = isRegister ? "Ro'yxatdan o'tish" : 'Kirish';
  document.getElementById('password').autocomplete = isRegister ? 'new-password' : 'current-password';
  errorEl.textContent = '';
}

document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => setMode(tab.dataset.mode));
});

// Frontend tekshiruvi — foydalanuvchiga tezkor javob berish uchun.
// (Server ham baribir tekshiradi, chunki frontendni chetlab o'tish mumkin.)
function validate(data) {
  if (mode === 'register' && data.name.length < 2) return "Ismingizni kiriting";
  if (!/^\S+@\S+\.\S+$/.test(data.email)) return "Email manzil noto'g'ri";
  if (data.password.length < 6) return "Parol kamida 6 ta belgidan iborat bo'lsin";
  return null;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault(); // forma sahifani qayta yuklamasin — o'zimiz fetch orqali yuboramiz

  const data = {
    // form.elements.name — chunki form.name formaning o'z "name" atributini qaytaradi
    name: form.elements.name.value.trim(),
    email: form.elements.email.value.trim(),
    password: form.elements.password.value,
  };

  const problem = validate(data);
  if (problem) { errorEl.textContent = problem; return; }

  submitBtn.disabled = true;
  errorEl.textContent = '';
  try {
    const url = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
    const { token, user } = await API.post(url, data);
    Auth.save(token, user); // tokenni brauzerda saqlaymiz
    location.href = next;
  } catch (err) {
    errorEl.textContent = err.message;
    submitBtn.disabled = false;
  }
});

setMode(mode);
