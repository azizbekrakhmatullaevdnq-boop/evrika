/*
 * learn.js — dars oʻtish sahifasi (learn.html?course=1&lesson=m2l1).
 *
 * Chap tomonda: modul va darslar roʻyxati, progress.
 * Oʻng tomonda: video pleyer, "Bajarildi" tugmasi, oldingi/keyingi dars.
 *
 * Maʼlumot GET /api/learn/:courseId dan keladi. Server bu yerda tekshiradi:
 * kursni sotib olmagan foydalanuvchi 403 xato oladi va kurs sahifasiga qaytariladi.
 */

/* ===========================================================================
   VIDEO QANDAY QOʻSHILADI (hozircha videolar yoʻq — oʻrnida "joy" koʻrsatiladi)

   Har bir dars data/courses.json faylida shunday turadi:
     { "id": "m1l1", "title": "Veb qanday ishlaydi", "duration": "12 daq", "videoUrl": "" }
   "videoUrl" boʻsh boʻlsa — joy (placeholder) chiqadi. Toʻldirilsa — video oʻynaydi.

   1-USUL. YouTube (eng oson, tavsiya etiladi)
     - Videoni YouTubeʼga "Unlisted" (havola orqali kirish) qilib yuklang;
     - Havolani videoUrlʼga yozing: "videoUrl": "https://www.youtube.com/watch?v=XXXXXXXXXXX"
     - Pastdagi renderPlayer() uni avtomatik <iframe> ga aylantiradi.

   2-USUL. Oʻz serverimizdan mp4 fayl
     - Faylni public/videos/ papkasiga qoʻying: public/videos/frontend-1.mp4
     - "videoUrl": "/videos/frontend-1.mp4" deb yozing — <video> tegi orqali oʻynaydi.
     - Kamchiligi: GitHub 100 MB dan katta faylni qabul qilmaydi, bepul hostingda joy kam.

   3-USUL. Haqiqiy platformalardagidek (professional)
     - Admin panel qilinadi, video "multer" kutubxonasi bilan serverga yuklanadi;
     - Fayl bulutli xotiraga (AWS S3, Cloudflare R2) yoki video servisga (Vimeo, Mux) saqlanadi;
     - Server faqat kursni sotib olganlarga vaqtinchalik "signed URL" beradi —
       shunda video havolasini boshqalarga tarqatib boʻlmaydi.
   =========================================================================== */

(async function initLearn() {
  if (!Auth.require()) return;

  const page = document.getElementById('main');
  const courseId = param('course');

  let course;
  let completed = []; // oʻtilgan darslar idʼlari
  let lessons = [];   // barcha darslar bitta tekis roʻyxatda (oldingi/keyingi uchun qulay)
  let current;        // hozir ochiq dars

  try {
    const data = await API.get(`/api/learn/${encodeURIComponent(courseId)}`);
    course = data.course;
    completed = data.completedLessons;
  } catch (err) {
    if (err.status === 403) {
      // Sotib olinmagan — kurs sahifasiga, u yerda "Sotib olish" tugmasi bor
      location.replace(`/course.html?id=${encodeURIComponent(courseId)}`);
      return;
    }
    page.innerHTML = `<div class="container empty" style="grid-column:1/-1"><h2>Xatolik</h2>
      <p class="muted">${escapeHtml(err.message)}</p><a class="btn btn-primary" href="/my-courses.html">Kabinetga</a></div>`;
    return;
  }

  document.title = `${course.title} — oʻqish`;

  // Har bir darsga modul nomini ham qoʻshib, tekis roʻyxat yasaymiz
  lessons = course.modules.flatMap((m, mi) =>
    m.lessons.map((l) => ({ ...l, moduleTitle: m.title, moduleIndex: mi }))
  );
  current = lessons.find((l) => l.id === param('lesson')) || lessons[0];

  page.innerHTML = `
    <aside class="learn-side">
      <a href="/my-courses.html" class="muted">← Mening kurslarim</a>
      <h1 class="h3">${escapeHtml(course.title)}</h1>
      <div class="progress" role="progressbar" aria-label="Kurs progressi" aria-valuemin="0" aria-valuemax="100" id="progress"><div class="progress-bar" id="progressBar"></div></div>
      <small class="muted" id="progressText"></small>
      <nav id="lessonList" aria-label="Darslar roʻyxati"></nav>
    </aside>
    <section class="learn-main" id="lessonView"></section>`;

  // Chap tomondagi darslar roʻyxati
  function renderSidebar() {
    const percent = Math.round((completed.length / lessons.length) * 100);
    document.getElementById('progressBar').style.width = percent + '%';
    document.getElementById('progress').setAttribute('aria-valuenow', percent);
    document.getElementById('progressText').textContent = `${completed.length} / ${lessons.length} dars · ${percent}%`;

    document.getElementById('lessonList').innerHTML = course.modules.map((m, mi) => `
      <div class="side-module">
        <div class="side-module-title">${mi + 1}-modul. ${escapeHtml(m.title)}</div>
        ${m.lessons.map((l) => `
          <button type="button" class="lesson-link ${l.id === current.id ? 'active' : ''} ${completed.includes(l.id) ? 'done' : ''}" data-id="${l.id}"
            ${l.id === current.id ? 'aria-current="true"' : ''} aria-label="${escapeHtml(l.title)}${completed.includes(l.id) ? ', bajarilgan' : ''}">
            <span class="check" aria-hidden="true">${icon('check')}</span><span class="lesson-title">${escapeHtml(l.title)}</span><small>${escapeHtml(l.duration)}</small>
          </button>`).join('')}
      </div>`).join('');
  }

  // YouTube havolasidan video IDʼsini ajratib olish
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
            <div class="play">${icon('play')}</div>
            <b style="color:#fff">Video tez orada yuklanadi</b>
            <p style="margin:6px 0 0;font-size:.9rem">Bu darsning videosi hali qoʻshilmagan. Video qoʻshish yoʻriqnomasi learn.js faylining boshida.</p>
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
    const module = course.modules[current.moduleIndex];
    const isLastInModule = module.lessons[module.lessons.length - 1].id === current.id;
    const allDone = completed.length === lessons.length;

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
      ${isLastInModule && module.homework ? `
      <div class="panel homework">
        <h3>${icon('task')} Modul uy vazifasi</h3>
        <p class="muted" style="margin:0">${escapeHtml(module.homework)}</p>
      </div>` : ''}
      <div class="panel">
        <h3>Dars haqida</h3>
        <p class="muted" style="margin:0">Bu darsda "${escapeHtml(current.title)}" mavzusi oʻrganiladi. Videoni koʻring, keyin
        mavzuni mustahkamlash uchun mustaqil mashq qiling. Darsni tugatgach, "Bajarildi" tugmasini bosing — progressingiz kabinetda yangilanadi.</p>
      </div>
      <div class="lesson-nav">
        ${prev ? `<button class="btn btn-outline" data-go="${prev.id}">← Oldingi dars</button>` : '<span></span>'}
        ${next ? `<button class="btn btn-primary" data-go="${next.id}">Keyingi dars →</button>`
               : allDone
                 ? `<a class="btn btn-accent" href="/certificate.html?course=${course.id}">${icon('award')}Sertifikatni olish</a>`
                 : `<a class="btn btn-outline" href="/my-courses.html">Kabinetga qaytish</a>`}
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
      // Bajarilgan boʻlsa — avtomatik keyingi darsga oʻtamiz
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
