/*
 * API testlari. Ishga tushirish: npm test
 * Node.js'ning o'zida bor test vositasi (node:test) ishlatiladi — qo'shimcha kutubxona kerak emas.
 * Har test ishga tushishida vaqtinchalik papkada yangi bo'sh baza yaratiladi.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const os = require('os');
const fs = require('fs');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'evrika-test-'));
process.env.ADMIN_EMAILS = 'boss@evrika.uz';
const app = require('../server');

let server;
let base;

before(async () => {
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

// Brauzerga o'xshab cookie'ni eslab qoladigan kichik mijoz
function client() {
  let cookie = '';
  return async (method, url, body) => {
    const res = await fetch(base + url, {
      method,
      headers: { 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) cookie = setCookie.split(';')[0];
    return { status: res.status, body: await res.json().catch(() => null), headers: res.headers };
  };
}

const user = { name: 'Test', email: 'test@evrika.uz', password: 'secret123', acceptTerms: true };

test('kurslar ro\'yxati va qidiruv (apostrof turlaridan qat\'i nazar)', async () => {
  const api = client();
  const all = await api('GET', '/api/courses');
  assert.equal(all.status, 200);
  assert.ok(all.body.length >= 6);
  const a = await api('GET', '/api/courses?q=' + encodeURIComponent("sun'iy"));
  const b = await api('GET', '/api/courses?q=' + encodeURIComponent('sunʼiy'));
  assert.equal(a.body.length, 1);
  assert.equal(b.body.length, 1);
});

test('ro\'yxatdan o\'tish: oferta roziligisiz mumkin emas, cookie httpOnly', async () => {
  const api = client();
  const bad = await api('POST', '/api/auth/register', { ...user, acceptTerms: false });
  assert.equal(bad.status, 400);
  const ok = await api('POST', '/api/auth/register', user);
  assert.equal(ok.status, 201);
  assert.match(ok.headers.get('set-cookie'), /HttpOnly/i);
  assert.equal(ok.body.user.passwordHash, undefined, 'parol xeshi tashqariga chiqmasligi kerak');
  const me = await api('GET', '/api/auth/me');
  assert.equal(me.body.user.email, user.email);
});

test('5 ta xato urinishdan keyin login bloklanadi', async () => {
  const api = client();
  for (let i = 0; i < 5; i++) {
    const r = await api('POST', '/api/auth/login', { email: 'x@evrika.uz', password: 'wrong' });
    assert.equal(r.status, 401);
  }
  const blocked = await api('POST', '/api/auth/login', { email: 'x@evrika.uz', password: 'wrong' });
  assert.equal(blocked.status, 429);
});

test('xarid oqimi: promokod -> pending -> paid -> darslar -> sertifikat', async () => {
  const api = client();
  await api('POST', '/api/auth/login', { email: user.email, password: user.password });

  const locked = await api('GET', '/api/learn/6');
  assert.equal(locked.status, 403, 'sotib olinmagan kurs yopiq bo\'lishi kerak');

  const promo = await api('POST', '/api/promo/check', { courseId: 6, code: 'evrika10' });
  assert.equal(promo.body.percent, 10);

  const created = await api('POST', '/api/orders', { courseId: 6, method: 'click', promoCode: 'EVRIKA10', acceptTerms: true });
  assert.equal(created.status, 201);
  assert.equal(created.body.order.status, 'pending');
  assert.equal(created.body.order.amount, 711000);

  const stillLocked = await api('GET', '/api/learn/6');
  assert.equal(stillLocked.status, 403, 'to\'lanmagan buyurtma kursni ochmasligi kerak');

  const paid = await api('POST', `/api/orders/${created.body.order.id}/pay`);
  assert.equal(paid.body.order.status, 'paid');

  const learn = await api('GET', '/api/learn/6');
  assert.equal(learn.status, 200);
  const lessons = learn.body.course.modules.flatMap((m) => m.lessons);

  const early = await api('GET', '/api/certificate/6');
  assert.equal(early.status, 403);

  for (const l of lessons) await api('POST', `/api/learn/6/lessons/${l.id}/toggle`);
  const cert = await api('GET', '/api/certificate/6');
  assert.equal(cert.status, 200);
  assert.equal(cert.body.name, user.name);

  const again = await api('POST', '/api/orders', { courseId: 6, method: 'card', acceptTerms: true });
  assert.equal(again.status, 409);
});

test('admin API: oddiy foydalanuvchiga yopiq, admin uchun ochiq', async () => {
  const student = client();
  await student('POST', '/api/auth/login', { email: user.email, password: user.password });
  assert.equal((await student('GET', '/api/admin/stats')).status, 403);

  const admin = client();
  await admin('POST', '/api/auth/register', { name: 'Boss', email: 'boss@evrika.uz', password: 'admin123', acceptTerms: true });
  const stats = await admin('GET', '/api/admin/stats');
  assert.equal(stats.status, 200);
  assert.equal(stats.body.paidOrders, 1);

  const hidden = await admin('PATCH', '/api/admin/courses/1', { published: false });
  assert.equal(hidden.body.published, false);
  const catalog = await student('GET', '/api/courses');
  assert.ok(!catalog.body.some((c) => c.id === 1), 'yashirilgan kurs katalogda chiqmasligi kerak');
  await admin('PATCH', '/api/admin/courses/1', { published: true });
});

test('profil: ism va parolni o\'zgartirish', async () => {
  const api = client();
  await api('POST', '/api/auth/login', { email: user.email, password: user.password });
  const renamed = await api('PATCH', '/api/profile', { name: 'Yangi Ism' });
  assert.equal(renamed.body.user.name, 'Yangi Ism');
  const wrong = await api('POST', '/api/profile/password', { currentPassword: 'nope', newPassword: 'newpass1' });
  assert.equal(wrong.status, 400);
  const ok = await api('POST', '/api/profile/password', { currentPassword: user.password, newPassword: 'newpass1' });
  assert.equal(ok.status, 200);
});

test('xavfsizlik sarlavhalari, SEO va 404', async () => {
  const res = await fetch(base + '/course.html?id=3');
  assert.match(res.headers.get('content-security-policy'), /default-src 'self'/);
  assert.match(await res.text(), /<title>UI\/UX dizayner — Evrika!<\/title>/);
  assert.equal((await fetch(base + '/sitemap.xml')).status, 200);
  assert.equal((await fetch(base + '/yoq-sahifa')).status, 404);
  assert.equal((await fetch(base + '/api/yoq')).status, 404);
});
