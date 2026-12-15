/*
 * routes/auth.js — roʻyxatdan oʻtish, kirish, chiqish, profil.
 */
const express = require('express');
const crypto = require('crypto');
const store = require('../store');
const auth = require('../auth');

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validName(name) {
  return name.length >= 2 && name.length <= 60;
}
function validPassword(p) {
  return p.length >= 6 && p.length <= 100;
}

router.post('/auth/register', (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  if (!validName(name)) return res.status(400).json({ error: 'Ism 2–60 ta belgidan iborat boʻlsin' });
  if (!EMAIL_RE.test(email) || email.length > 100) return res.status(400).json({ error: 'Email notoʻgʻri' });
  if (!validPassword(password)) return res.status(400).json({ error: 'Parol 6–100 ta belgidan iborat boʻlsin' });
  if (req.body.acceptTerms !== true) return res.status(400).json({ error: 'Ommaviy oferta va maxfiylik siyosatiga rozilik bering' });

  const db = store.get();
  if (db.users.some((u) => u.email === email)) {
    return res.status(409).json({ error: 'Bu email bilan allaqachon roʻyxatdan oʻtilgan' });
  }

  const { salt, hash } = auth.hashPassword(password);
  const user = {
    id: crypto.randomUUID(),
    name,
    email,
    role: auth.roleFor(email),
    passwordHash: hash,
    salt,
    acceptedTermsAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };
  db.users.push(user);
  store.save();

  auth.startSession(req, res, user);
  res.status(201).json({ user: auth.publicUser(user) });
});

router.post('/auth/login', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  const minutes = auth.isBlocked(req, email);
  if (minutes) {
    return res.status(429).json({ error: `Juda koʻp urinish. ${minutes} daqiqadan keyin qayta urinib koʻring` });
  }

  const user = store.get().users.find((u) => u.email === email);
  if (!user || !auth.verifyPassword(password, user)) {
    auth.registerFail(req, email);
    return res.status(401).json({ error: 'Email yoki parol notoʻgʻri' });
  }

  auth.clearFails(req, email);
  auth.startSession(req, res, user);
  res.json({ user: auth.publicUser(user) });
});

router.post('/auth/logout', (req, res) => {
  auth.endSession(req, res);
  res.json({ ok: true });
});

router.get('/auth/me', auth.requireAuth, (req, res) => {
  res.json({ user: auth.publicUser(req.user) });
});

// PATCH /api/profile — ismni oʻzgartirish
router.patch('/profile', auth.requireAuth, (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!validName(name)) return res.status(400).json({ error: 'Ism 2–60 ta belgidan iborat boʻlsin' });
  req.user.name = name;
  store.save();
  res.json({ user: auth.publicUser(req.user) });
});

// POST /api/profile/password — parolni oʻzgartirish (eski parol soʻraladi)
router.post('/profile/password', auth.requireAuth, (req, res) => {
  const current = String(req.body.currentPassword || '');
  const next = String(req.body.newPassword || '');
  if (!auth.verifyPassword(current, req.user)) return res.status(400).json({ error: 'Joriy parol notoʻgʻri' });
  if (!validPassword(next)) return res.status(400).json({ error: 'Yangi parol 6–100 ta belgidan iborat boʻlsin' });

  const { salt, hash } = auth.hashPassword(next);
  req.user.salt = salt;
  req.user.passwordHash = hash;
  store.save();
  res.json({ ok: true });
});

/*
 * PAROLNI TIKLASH ("Parolni unutdingizmi?") nega yoʻq:
 * buning uchun foydalanuvchi emailiga tiklash havolasi yuborish kerak, yaʼni email-servis
 * (masalan, SendGrid, Resend, Mailgun) ulanadi. Tartibi:
 *   1) POST /api/auth/forgot — tasodifiy token yaratiladi, 1 soatlik muddat bilan saqlanadi,
 *      emailga /reset.html?token=... havolasi yuboriladi;
 *   2) POST /api/auth/reset — token tekshiriladi va yangi parol oʻrnatiladi.
 * Email tasdiqlash ham xuddi shu mexanizm bilan ishlaydi.
 */

module.exports = router;
