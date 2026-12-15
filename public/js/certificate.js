/*
 * certificate.js — kurs sertifikati (certificate.html?course=3).
 * Server kurs 100% tugatilganini tekshiradi. "PDF qilib saqlash" tugmasi brauzerning
 * chop etish oynasini ochadi — u yerda "Save as PDF" tanlanadi (CSS @media print bilan
 * sahifaning faqat sertifikat qismi chiqadi).
 */
(async function initCertificate() {
  if (!Auth.require()) return;
  const page = document.getElementById('main');
  const courseId = param('course');

  try {
    const cert = await API.get(`/api/certificate/${encodeURIComponent(courseId)}`);
    document.title = `Sertifikat: ${cert.courseTitle} — Evrika!`;
    page.innerHTML = `
      <div class="cert-actions no-print">
        <a href="/my-courses.html" class="muted">← Mening kurslarim</a>
        <button class="btn btn-primary" id="printBtn">PDF qilib saqlash</button>
      </div>
      <article class="certificate" aria-label="Sertifikat">
        <div class="cert-top"><span class="logo"><span class="logo-mark">E</span>Evrika!</span><span class="muted">${escapeHtml(cert.certificateId)}</span></div>
        <p class="cert-label">SERTIFIKAT</p>
        <p class="muted">Ushbu sertifikat shuni tasdiqlaydiki,</p>
        <h1 class="cert-name">${escapeHtml(cert.name)}</h1>
        <p class="muted">quyidagi onlayn kursni toʻliq tugatdi:</p>
        <h2 class="cert-course">«${escapeHtml(cert.courseTitle)}»</h2>
        <p class="muted">${cert.lessons} ta dars · Tugatilgan sana: ${formatDate(cert.completedAt)}</p>
        <div class="cert-bottom">
          <div><b>${escapeHtml(cert.teacher)}</b><br><span class="muted small">Kurs oʻqituvchisi</span></div>
          <div class="cert-seal">${icon('award')}</div>
        </div>
      </article>`;
    document.getElementById('printBtn').addEventListener('click', () => window.print());
  } catch (err) {
    if (err.status === 401) return Auth.require();
    // Kurs umuman sotib olinmagan boʻlsa — darslarga emas, kurs sahifasiga yoʻnaltiramiz
    const notOwned = /sotib olinmagan|topilmadi/i.test(err.message);
    page.innerHTML = `
      <div class="empty panel" style="margin:48px 0">
        <h1 class="h2">Sertifikat hali tayyor emas</h1>
        <p class="muted">${escapeHtml(err.message)}</p>
        ${notOwned
          ? `<a class="btn btn-primary" href="/course.html?id=${encodeURIComponent(courseId)}">Kurs sahifasiga oʻtish</a>`
          : `<a class="btn btn-primary" href="/learn.html?course=${encodeURIComponent(courseId)}">Darslarni davom ettirish</a>`}
      </div>`;
  }
})();
