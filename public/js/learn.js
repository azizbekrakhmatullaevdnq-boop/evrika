/*
 * learn.js — dars o'tish sahifasi (learn.html?course=1&lesson=m2l1).
 *
 * Chap tomonda: modul va darslar ro'yxati, progress.
 * O'ng tomonda: video pleyer, "Bajarildi" tugmasi, oldingi/keyingi dars.
 *
 * Ma'lumot GET /api/learn/:courseId dan keladi. Server bu yerda tekshiradi:
 * kursni sotib olmagan foydalanuvchi 403 xato oladi va kurs sahifasiga qaytariladi.
 */

/* ===========================================================================
   VIDEO QANDAY QO'SHILADI (hozircha videolar yo'q — o'rnida "joy" ko'rsatiladi)

   Har bir dars data/courses.json faylida shunday turadi:
     { "id": "m1l1", "title": "Veb qanday ishlaydi", "duration": "12 daq", "videoUrl": "" }
   "videoUrl" bo'sh bo'lsa — joy (placeholder) chiqadi. To'ldirilsa — video o'ynaydi.

   1-USUL. YouTube (eng oson, tavsiya etiladi)
     - Videoni YouTube'ga "Unlisted" (havola orqali kirish) qilib yuklang;
     - Havolani videoUrl'ga yozing: "videoUrl": "https://www.youtube.com/watch?v=XXXXXXXXXXX"
     - Pastdagi renderPlayer() uni avtomatik <iframe> ga aylantiradi.

   2-USUL. O'z serverimizdan mp4 fayl
     - Faylni public/videos/ papkasiga qo'ying: public/videos/frontend-1.mp4
     - "videoUrl": "/videos/frontend-1.mp4" deb yozing — <video> tegi orqali o'ynaydi.
     - Kamchiligi: GitHub 100 MB dan katta faylni qabul qilmaydi, bepul hostingda joy kam.

   3-USUL. Haqiqiy platformalardagidek (professional)
     - Admin panel qilinadi, video "multer" kutubxonasi bilan serverga yuklanadi;
     - Fayl bulutli xotiraga (AWS S3, Cloudflare R2) yoki video servisga (Vimeo, Mux) saqlanadi;
     - Server faqat kursni sotib olganlarga vaqtinchalik "signed URL" beradi —
       shunda video havolasini boshqalarga tarqatib bo'lmaydi.
   =========================================================================== */

(async function initLearn() {
  if (!Auth.require()) return;

  const page = document.getElementById('learnPage');
  const courseId = param('course');

  let course;
  let completed = []; // o'tilgan darslar id'lari
  let lessons = [];   // barcha darslar bitta tekis ro'yxatda (oldingi/keyingi uchun qulay)
  let current;        // hozir ochiq dars

  try {
    const data = await API.get(`/api/learn/${encodeURIComponent(courseId)}`);
    course = data.course;
    completed = data.completedLessons;
  } catch (err) {
    if (err.status === 403) {
      // Sotib olinmagan — kurs sahifasiga, u yerda "Sotib olish" tugmasi bor
      location.replace(`course.html?id=${encodeURIComponent(courseId)}`);
      return;
    }
    page.innerHTML = `<div class="container empty" style="grid-column:1/-1"><h2>Xatolik</h2>
      <p class="muted">${escapeHtml(err.message)}</p><a class="btn btn-primary" href="my-courses.html">Kabinetga</a></div>`;
    return;
  }

  document.title = `${course.title} — o'qish`;

  // Har bir darsga modul nomini ham qo'shib, tekis ro'yxat yasaymiz
  lessons = course.modules.flatMap((m, mi) =>
    m.lessons.map((l) => ({ ...l, moduleTitle: m.title, moduleIndex: mi }))
  );
  current = lessons.find((l) => l.id === param('lesson')) || lessons[0];

  page.innerHTML = `
    <aside class="learn-side">
      <a href="my-courses.html" class="muted">← Mening kurslarim</a>
      <h3>${escapeHtml(course.title)}</h3>
      <div class="progress"><div class="progress-bar" id="progressBar"></div></div>
      <small class="muted" id="progressText"></small>
      <div id="lessonList"></div>
    </aside>
    <section class="learn-main" id="lessonView"></section>`;

  // Chap tomondagi darslar ro'yxati
  function renderSidebar() {
    const percent = Math.round((completed.length / lessons.length) * 100);
    document.getElementById('progressBar').style.width = percent + '%';
    document.getElementById('progressText').textContent = `${completed.length} / ${lessons.length} dars · ${percent}%`;

    document.getElementById('lessonList').innerHTML = course.modules.map((m, mi) => `
      <div class="side-module">
        <div class="side-module-title">${mi + 1}-modul. ${escapeHtml(m.title)}</div>
        ${m.lessons.map((l) => `
          <a class="lesson-link ${l.id === current.id ? 'active' : ''} ${completed.includes(l.id) ? 'done' : ''}" data-id="${l.id}">
            <span class="check">✓</span>${escapeHtml(l.title)}<small>${escapeHtml(l.duration)}</small>
          </a>`).join('')}
      </div>`).join('');
  }

  // YouTube havolasidan video ID'sini ajratib olish
  function youtubeId(url) {
    const match = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([\w-]{11})/);
    return match ? match[1] : null;
  }

  function renderPlayer(lesson) {
    const url = lesson.videoUrl;
    if (!url) {
      // Video hali yuklanmagan — joy (placeholder)
      return `
        <div class="player">
          <div class="player-empty">
            <div class="play">▶</div>
            <b style="color:#fff">Video tez orada yuklanadi</b>
            <p style="margin:6px 0 0;font-size:.9rem">Bu darsning videosi hali qo'shilmagan. Video qo'shish yo'riqnomasi learn.js faylining boshida.</p>
          </div>
        </div>`;
    }
    const yt = youtubeId(url);
    if (yt) {
      return `<div class="player"><iframe src="https://www.youtube.com/embed/${yt}" title="${escapeHtml(lesson.title)}"
        allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>`;
    }
    return `<div class="player"><video src="${escapeHtml(url)}" controls preload="metadata"></video></div>`;
  }

  function renderLesson() {
    const index = lessons.indexOf(current);
    const prev = lessons[index - 1];
    const next = lessons[index + 1];
    const isDone = completed.includes(current.id);

    document.getElementById('lessonView').innerHTML = `
      ${renderPlayer(current)}
      <div class="lesson-bar">
        <div>
          <span class="muted">${current.moduleIndex + 1}-modul · ${escapeHtml(current.moduleTitle)} · ${index + 1}-dars</span>
          <h2>${escapeHtml(current.title)}</h2>
        </div>
        <button class="btn ${isDone ? 'btn-outline' : 'btn-primary'}" id="toggleDone">
          ${isDone ? '✓ Bajarilgan' : 'Bajarildi deb belgilash'}
        </button>
      </div>
      <div class="panel">
        <h3>Dars haqida</h3>
        <p class="muted" style="margin:0">Bu darsda "${escapeHtml(current.title)}" mavzusi o'rganiladi. Videoni ko'ring, keyin
        mavzuni mustahkamlash uchun mustaqil mashq qiling. Darsni tugatgach, "Bajarildi" tugmasini bosing — progressingiz kabinetda yangilanadi.</p>
      </div>
      <div class="lesson-nav">
        ${prev ? `<button class="btn btn-outline" data-go="${prev.id}">← Oldingi dars</button>` : '<span></span>'}
        ${next ? `<button class="btn btn-primary" data-go="${next.id}">Keyingi dars →</button>`
               : `<a class="btn btn-accent" href="my-courses.html">Kursni yakunlash 🎉</a>`}
      </div>`;

    document.getElementById('toggleDone').addEventListener('click', toggleDone);
  }

  // Darsni almashtirish: sahifa qayta yuklanmaydi, faqat URL va kontent yangilanadi
  function openLesson(id) {
    current = lessons.find((l) => l.id === id) || current;
    history.replaceState(null, '', `?course=${course.id}&lesson=${current.id}`);
    renderSidebar();
    renderLesson();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function toggleDone() {
    try {
      const res = await API.post(`/api/learn/${course.id}/lessons/${current.id}/toggle`);
      const wasDone = completed.includes(current.id);
      completed = res.completedLessons;
      toast(wasDone ? 'Belgi olib tashlandi' : 'Dars bajarildi ✓');
      // Bajarilgan bo'lsa — avtomatik keyingi darsga o'tamiz
      const next = lessons[lessons.indexOf(current) + 1];
      if (!wasDone && next) openLesson(next.id);
      else { renderSidebar(); renderLesson(); }
    } catch (err) {
      toast(err.message);
    }
  }

  // Event delegation: sidebar va pastki tugmalar bosilishini bitta joyda ushlaymiz
  page.addEventListener('click', (e) => {
    const link = e.target.closest('[data-id]');
    const go = e.target.closest('[data-go]');
    if (link) openLesson(link.dataset.id);
    if (go) openLesson(go.dataset.go);
  });

  renderSidebar();
  renderLesson();
})();
