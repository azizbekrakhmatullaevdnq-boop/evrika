/*
 * auth.js — autentifikatsiya: parollar, sessiyalar, cookie, urinishlar limiti, rollar.
 */
const crypto = require('crypto');
const store = require('./store');

const COOKIE_NAME = 'evrika_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // sessiya 30 kun amal qiladi

// Admin boʻladigan email(lar). Renderʼda ADMIN_EMAILS muhit oʻzgaruvchisi orqali beriladi.
const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || 'admin@evrika.uz')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

// ---------------------------------------------------------------------------
// Parollar: scrypt + tasodifiy "tuz" (salt). Ochiq parol hech qayerda saqlanmaydi.
// ---------------------------------------------------------------------------
function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password, user) {
  const { hash } = hashPassword(password, user.salt);
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(user.passwordHash, 'hex'));
}

// Token bazada ochiq emas, SHA-256 xeshi holida saqlanadi.
// Baza fayli tarqalib ketsa ham, undagi maʼlumot bilan tizimga kirib boʻlmaydi.
function tokenHash(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function roleFor(email) {
  return ADMIN_EMAILS.includes(email) ? 'admin' : 'student';
}

// ---------------------------------------------------------------------------
// Sessiyalar va cookie
// Token endi localStorageʼda emas, httpOnly cookieʼda saqlanadi:
//   httpOnly — JavaScript cookieʼni oʻqiy olmaydi (XSS boʻlsa ham token oʻgʻirlanmaydi);
//   sameSite=lax — boshqa saytdan yuborilgan POST soʻrovlarga cookie qoʻshilmaydi (CSRF himoyasi);
//   secure — faqat HTTPS orqali yuboriladi (Renderʼda).
// ---------------------------------------------------------------------------
function startSession(req, res, user) {
  const db = store.get();
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  db.sessions.push({ tokenHash: tokenHash(token), userId: user.id, createdAt: now, expiresAt: now + SESSION_TTL_MS });
  // Muddati oʻtgan sessiyalarni tozalab turamiz, baza cheksiz oʻsmasin
  db.sessions = db.sessions.filter((s) => s.expiresAt > now);
  store.save();

  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: req.secure,
    maxAge: SESSION_TTL_MS,
    path: '/',
  });
}

function endSession(req, res) {
  const token = readCookie(req, COOKIE_NAME);
  if (token) {
    const db = store.get();
    db.sessions = db.sessions.filter((s) => s.tokenHash !== tokenHash(token));
    store.save();
  }
  res.clearCookie(COOKIE_NAME, { path: '/' });
}

// Cookie sarlavhasini oʻzimiz oʻqiymiz (qoʻshimcha kutubxonasiz)
function readCookie(req, name) {
  const header = req.headers.cookie || '';
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

// Har soʻrovda ishlaydi: cookie boʻlsa, foydalanuvchini topib req.user ga qoʻyadi
function loadUser(req, res, next) {
  const token = readCookie(req, COOKIE_NAME);
  if (token) {
    const db = store.get();
    const session = db.sessions.find((s) => s.tokenHash === tokenHash(token) && s.expiresAt > Date.now());
    const user = session && db.users.find((u) => u.id === session.userId);
    if (user) {
      user.role = roleFor(user.email); // rol har safar ADMIN_EMAILS boʻyicha aniqlanadi
      req.user = user;
    }
  }
  next();
}

function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Avval tizimga kiring' });
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Avval tizimga kiring' });
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Bu boʻlim faqat administrator uchun' });
  next();
}

function publicUser(u) {
  return { id: u.id, name: u.name, email: u.email, role: u.role, createdAt: u.createdAt };
}

// ---------------------------------------------------------------------------
// Login urinishlarini cheklash (brute force himoyasi)
// Bir IP + email juftligi uchun 15 daqiqada 5 ta xato urinishdan keyin bloklanadi.
// ---------------------------------------------------------------------------
const attempts = new Map();
const MAX_ATTEMPTS = 5;
const BLOCK_MS = 15 * 60 * 1000;

function attemptKey(req, email) {
  return `${req.ip}|${email}`;
}

function isBlocked(req, email) {
  const a = attempts.get(attemptKey(req, email));
  if (!a) return 0;
  if (a.blockedUntil && a.blockedUntil > Date.now()) return Math.ceil((a.blockedUntil - Date.now()) / 60000);
  return 0;
}

function registerFail(req, email) {
  const key = attemptKey(req, email);
  const a = attempts.get(key) || { count: 0 };
  a.count += 1;
  if (a.count >= MAX_ATTEMPTS) {
    a.blockedUntil = Date.now() + BLOCK_MS;
    a.count = 0;
  }
  attempts.set(key, a);
}

function clearFails(req, email) {
  attempts.delete(attemptKey(req, email));
}

module.exports = {
  hashPassword,
  verifyPassword,
  roleFor,
  startSession,
  endSession,
  loadUser,
  requireAuth,
  requireAdmin,
  publicUser,
  isBlocked,
  registerFail,
  clearFails,
};
