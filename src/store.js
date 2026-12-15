/*
 * store.js — maʼlumotlarni saqlash qatlami.
 *
 * Butun "baza" bitta obyektda xotirada (RAM) turadi — oʻqish juda tez.
 * Oʻzgarish boʻlganda save() chaqiriladi va obyekt db.json fayliga yoziladi.
 *
 * Avvalgi versiyadagi muammolar va ularning yechimi:
 *   1) Har soʻrovda faylni sinxron oʻqish (readFileSync) serverni toʻxtatib qoʻyardi.
 *      -> Endi fayl faqat ishga tushganda bir marta oʻqiladi.
 *   2) Ikki soʻrov bir vaqtda yozsa, fayl buzilishi mumkin edi.
 *      -> Yozishlar navbatga (queue) qoʻyiladi va "atomik" bajariladi: avval vaqtinchalik
 *         faylga yoziladi, keyin rename qilinadi. Yarim yozilgan fayl hech qachon qolmaydi.
 *
 * DATA_DIR muhit oʻzgaruvchisi orqali faylni boshqa papkaga (masalan, Renderʼning doimiy
 * diskiga) koʻchirish mumkin. Keyinchalik haqiqiy bazaga (PostgreSQL) oʻtish uchun faqat
 * shu faylni almashtirish kifoya — qolgan kod get() va save() dan foydalanadi.
 */
const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const SEED_FILE = path.join(__dirname, '..', 'data', 'courses.json');

let db = null;
let queue = Promise.resolve();

function emptyDb() {
  return {
    users: [],
    sessions: [],
    orders: [],
    // Kurslar birinchi ishga tushishda courses.json dan nusxalanadi,
    // keyin admin panel orqali oʻzgartiriladi
    courses: JSON.parse(fs.readFileSync(SEED_FILE, 'utf8')),
    promoCodes: [
      { code: 'EVRIKA10', percent: 10, active: true },
      { code: 'STUDENT20', percent: 20, active: true },
    ],
  };
}

function load() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(DB_FILE)) {
    db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    // Eski versiyadagi faylda yangi boʻlimlar boʻlmasa — qoʻshib qoʻyamiz (migratsiya)
    const fresh = emptyDb();
    for (const key of Object.keys(fresh)) if (!db[key]) db[key] = fresh[key];
  } else {
    db = emptyDb();
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
  }
  return db;
}

function get() {
  if (!db) load();
  return db;
}

function save() {
  const snapshot = JSON.stringify(db, null, 2);
  queue = queue
    .then(async () => {
      const tmp = DB_FILE + '.tmp';
      await fs.promises.writeFile(tmp, snapshot);
      await fs.promises.rename(tmp, DB_FILE);
    })
    .catch((err) => console.error('Bazaga yozishda xato:', err));
  return queue;
}

module.exports = { get, save, load, DB_FILE };
