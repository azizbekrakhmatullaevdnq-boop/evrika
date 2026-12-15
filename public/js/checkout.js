/*
 * checkout.js — toʻlov sahifasi (checkout.html?id=3).
 *
 * Oqim (haqiqiy onlayn toʻlovga oʻxshab):
 *   1) promokod (ixtiyoriy) — /api/promo/check yangi narxni qaytaradi;
 *   2) "Toʻlash" — /api/orders buyurtmani "toʻlov kutilmoqda" holatida yaratadi;
 *   3) demo-shlyuz — /api/orders/:id/pay buyurtmani "toʻlangan" qiladi.
 * Haqiqiy toʻlov tizimi ulanganda 3-qadam oʻrniga foydalanuvchi Payme/Click sahifasiga oʻtadi.
 */
(async function initCheckout() {
  if (!Auth.require()) return;

  const page = document.getElementById('main');
  const id = param('id');

  let course;
  try {
    course = await API.get(`/api/courses/${encodeURIComponent(id)}`);
    const mine = await API.get('/api/my-courses');
    if (mine.some((m) => m.course.id === course.id)) return renderSuccess(true);
  } catch (err) {
    if (err.status === 401) return Auth.require();
    page.innerHTML = `<div class="container empty"><h1 class="h2">Xatolik</h1><p class="muted">${escapeHtml(err.message)}</p>
      <a class="btn btn-primary" href="/catalog.html">Katalogga</a></div>`;
    return;
  }

  document.title = `Toʻlov: ${course.title} — Evrika!`;
  const user = Auth.user();
  let promo = null; // { code, percent, amount }
  const total = () => (promo ? promo.amount : course.price);

  page.innerHTML = `
    <div class="container checkout">
      <div class="panel">
        <h1 class="h2">Buyurtmani rasmiylashtirish</h1>
        <p class="muted">Xaridor: <b>${escapeHtml(user.name)}</b> · ${escapeHtml(user.email)}</p>

        <form id="payForm" novalidate>
          <fieldset class="pay-methods">
            <legend class="h3">Toʻlov usuli</legend>
            <label class="pay-option"><input type="radio" name="method" value="card" checked>
              <span class="pay-logo" style="background:#14131a">${icon('card')}</span><span><b>Bank kartasi</b><br><span class="muted">Uzcard, Humo, Visa</span></span></label>
            <label class="pay-option"><input type="radio" name="method" value="payme">
              <span class="pay-logo" style="background:#00a5b5">P</span><span><b>Payme</b><br><span class="muted">Ilova orqali toʻlov</span></span></label>
            <label class="pay-option"><input type="radio" name="method" value="click">
              <span class="pay-logo" style="background:#0066ff">C</span><span><b>Click</b><br><span class="muted">Ilova orqali toʻlov</span></span></label>
          </fieldset>

          <div class="field">
            <label for="promo">Promokod</label>
            <div class="input-group">
              <input class="input" id="promo" placeholder="Masalan, EVRIKA10" maxlength="20" autocomplete="off">
              <button class="btn btn-outline" type="button" id="applyPromo">Qoʻllash</button>
            </div>
            <small class="muted" id="promoInfo" aria-live="polite"></small>
          </div>

          <label class="checkbox">
            <input type="checkbox" id="acceptTerms">
            <span><a href="/oferta.html" target="_blank">Ommaviy oferta</a> shartlariga roziman</span>
          </label>

          <div class="demo-note">${icon('lock')} <b>Demo rejim.</b> Bu oʻquv loyihasi: haqiqiy pul yechilmaydi va karta maʼlumotlari soʻralmaydi.</div>
          <p class="form-error" id="payError" role="alert" style="margin-top:12px"></p>
          <button class="btn btn-primary btn-lg btn-block" type="submit" id="payBtn"></button>
        </form>
      </div>

      <aside class="panel" aria-label="Buyurtma tarkibi">
        <div class="cover" style="${coverStyle(course)};border-radius:12px;height:120px">
          <span class="cover-icon" aria-hidden="true">${escapeHtml(course.icon)}</span><span class="badge">${escapeHtml(course.category)}</span>
        </div>
        <h2 class="h3" style="margin:16px 0">${escapeHtml(course.title)}</h2>
        <div id="summary"></div>
      </aside>
    </div>`;

  const payBtn = document.getElementById('payBtn');

  function renderSummary() {
    const rows = [];
    if (course.oldPrice && course.oldPrice > course.price) {
      rows.push(['Kurs narxi', formatPrice(course.oldPrice)]);
      rows.push(['Chegirma', `<span class="discount">−${formatPrice(course.oldPrice - course.price)}</span>`]);
    } else {
      rows.push(['Kurs narxi', formatPrice(course.price)]);
    }
    if (promo) rows.push([`Promokod ${escapeHtml(promo.code)} (−${promo.percent}%)`, `<span class="discount">−${formatPrice(course.price - promo.amount)}</span>`]);
    document.getElementById('summary').innerHTML =
      rows.map(([a, b]) => `<div class="summary-row"><span class="muted">${a}</span><span>${b}</span></div>`).join('') +
      `<div class="summary-row summary-total"><span>Jami</span><span>${formatPrice(total())}</span></div>`;
    payBtn.textContent = `${formatPrice(total())} toʻlash`;
  }

  document.getElementById('applyPromo').addEventListener('click', async () => {
    const code = document.getElementById('promo').value.trim();
    const info = document.getElementById('promoInfo');
    if (!code) {
      promo = null;
      info.textContent = 'Avval promokodni kiriting';
      info.className = 'error-text';
      document.getElementById('promo').focus();
      return renderSummary();
    }
    try {
      promo = await API.post('/api/promo/check', { courseId: course.id, code });
      info.textContent = `Promokod qoʻllandi: −${promo.percent}%`;
      info.className = 'success-text';
    } catch (err) {
      promo = null;
      info.textContent = err.message;
      info.className = 'error-text';
    }
    renderSummary();
  });

  // Promokod maydonida Enter bosilsa — toʻlov emas, promokod qoʻllanadi
  document.getElementById('promo').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      document.getElementById('applyPromo').click();
    }
  });

  document.getElementById('payForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorEl = document.getElementById('payError');
    if (!document.getElementById('acceptTerms').checked) {
      errorEl.textContent = 'Oferta shartlariga rozilik bering';
      return;
    }
    errorEl.textContent = '';
    payBtn.disabled = true;
    payBtn.textContent = "Toʻlov amalga oshirilmoqda...";

    try {
      // 1) buyurtma yaratiladi ("toʻlov kutilmoqda")
      const { order } = await API.post('/api/orders', {
        courseId: course.id,
        method: e.target.elements.method.value,
        promoCode: promo ? promo.code : undefined,
        acceptTerms: true,
      });
      // 2) toʻlov tizimi bilan ulanish taqlidi
      await new Promise((resolve) => setTimeout(resolve, 1200));
      // 3) demo-shlyuz toʻlovni tasdiqlaydi
      await API.post(`/api/orders/${order.id}/pay`);
      renderSuccess(false, order);
    } catch (err) {
      errorEl.textContent = err.message;
      payBtn.disabled = false;
      renderSummary();
    }
  });

  renderSummary();

  function renderSuccess(already, order) {
    page.innerHTML = `
      <div class="container success-box panel">
        <div class="success-icon">${icon('check')}</div>
        <h1 class="h2">${already ? 'Bu kurs sizda bor' : "Toʻlov muvaffaqiyatli!"}</h1>
        ${order ? `<p class="muted">Buyurtma raqami: <b>${escapeHtml(order.id)}</b> · ${formatPrice(order.amount)}</p>` : ''}
        <p class="muted">"${escapeHtml(course.title)}" kursi shaxsiy kabinetingizda. Birinchi darsdan boshlashingiz mumkin.</p>
        <div class="actions-row">
          <a class="btn btn-primary btn-lg" href="/learn.html?course=${course.id}">Kursni boshlash</a>
          <a class="btn btn-outline btn-lg" href="/my-courses.html">Mening kurslarim</a>
        </div>
      </div>`;
  }
})();
