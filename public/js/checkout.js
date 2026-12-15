/*
 * checkout.js — to'lov sahifasi (checkout.html?id=3).
 *
 * DEMO TO'LOV: haqiqiy pul yechilmaydi. "To'lash" bosilganda serverga
 * POST /api/purchases yuboriladi va server xaridni darhol "to'langan" deb saqlaydi.
 * Haqiqiy to'lov tizimi qanday ulanishi server.js ichida izohlab yozilgan.
 */
(async function initCheckout() {
  if (!Auth.require()) return; // login qilinmagan bo'lsa — login sahifasiga

  const page = document.getElementById('checkoutPage');
  const id = param('id');

  let course;
  try {
    course = await API.get(`/api/courses/${encodeURIComponent(id)}`);
    const mine = await API.get('/api/my-courses');
    if (mine.some((m) => m.course.id === course.id)) {
      return renderSuccess(course, true); // allaqachon sotib olingan
    }
  } catch (err) {
    page.innerHTML = `<div class="container empty"><h2>Xatolik</h2><p class="muted">${escapeHtml(err.message)}</p>
      <a class="btn btn-primary" href="catalog.html">Katalogga</a></div>`;
    return;
  }

  document.title = `To'lov: ${course.title} — Evrika!`;
  const user = Auth.user();

  page.innerHTML = `
    <div class="container checkout">
      <div class="panel">
        <h1 style="font-size:2rem">Buyurtmani rasmiylashtirish</h1>
        <p class="muted">Xaridor: <b>${escapeHtml(user.name)}</b> · ${escapeHtml(user.email)}</p>

        <h3 style="margin-top:24px">To'lov usuli</h3>
        <form id="payForm">
          <div class="pay-methods">
            <label class="pay-option"><input type="radio" name="method" value="card" checked>
              <span class="pay-logo" style="background:#14131a">💳</span><div><b>Bank kartasi</b><br><span class="muted">Uzcard, Humo, Visa</span></div></label>
            <label class="pay-option"><input type="radio" name="method" value="payme">
              <span class="pay-logo" style="background:#00a5b5">P</span><div><b>Payme</b><br><span class="muted">Ilova orqali to'lov</span></div></label>
            <label class="pay-option"><input type="radio" name="method" value="click">
              <span class="pay-logo" style="background:#0066ff">C</span><div><b>Click</b><br><span class="muted">Ilova orqali to'lov</span></div></label>
          </div>
          <div class="demo-note">⚠️ <b>Demo rejim.</b> Bu o'quv loyihasi: haqiqiy pul yechilmaydi va karta ma'lumotlari so'ralmaydi.</div>
          <p class="form-error" id="payError" style="margin-top:12px"></p>
          <button class="btn btn-primary btn-lg btn-block" type="submit" id="payBtn">${formatPrice(course.price)} to'lash</button>
        </form>
      </div>

      <aside class="panel">
        <div class="cover" style="${coverStyle(course)};border-radius:12px;height:120px">
          <span class="cover-icon">${escapeHtml(course.icon)}</span><span class="badge">${escapeHtml(course.category)}</span>
        </div>
        <h3 style="margin:16px 0">${escapeHtml(course.title)}</h3>
        <div class="summary-row"><span class="muted">Kurs narxi</span><span>${formatPrice(course.oldPrice)}</span></div>
        <div class="summary-row"><span class="muted">Chegirma</span><span class="discount">−${formatPrice(course.oldPrice - course.price)}</span></div>
        <div class="summary-row summary-total"><span>Jami</span><span>${formatPrice(course.price)}</span></div>
      </aside>
    </div>`;

  const form = document.getElementById('payForm');
  const payBtn = document.getElementById('payBtn');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const method = form.elements.method.value; // tanlangan radio tugma qiymati
    payBtn.disabled = true;
    payBtn.textContent = "To'lov amalga oshirilmoqda...";

    // To'lov tizimi bilan bog'lanish taassurotini berish uchun qisqa kutish (demo)
    await new Promise((resolve) => setTimeout(resolve, 1200));

    try {
      await API.post('/api/purchases', { courseId: course.id, method });
      renderSuccess(course, false);
    } catch (err) {
      document.getElementById('payError').textContent = err.message;
      payBtn.disabled = false;
      payBtn.textContent = `${formatPrice(course.price)} to'lash`;
    }
  });

  function renderSuccess(c, already) {
    page.innerHTML = `
      <div class="container success-box panel">
        <div class="success-icon">✓</div>
        <h1 style="font-size:2rem">${already ? 'Bu kurs sizda bor' : "To'lov muvaffaqiyatli!"}</h1>
        <p class="muted">"${escapeHtml(c.title)}" kursi shaxsiy kabinetingizga qo'shildi. Birinchi darsdan boshlashingiz mumkin.</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:24px">
          <a class="btn btn-primary btn-lg" href="learn.html?course=${c.id}">Kursni boshlash</a>
          <a class="btn btn-outline btn-lg" href="my-courses.html">Mening kurslarim</a>
        </div>
      </div>`;
  }
})();
