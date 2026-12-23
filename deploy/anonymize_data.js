const fs     = require('fs').promises;
const path   = require('path');
const crypto = require('crypto');
const ROOT        = path.join(__dirname, '..');
const DATA_DIR    = path.join(ROOT, 'data');

// avatar_mappings.json — из папки сайта (куда скопирован copy_data.js)
const AVATAR_MAPPINGS_FILE = path.join(DATA_DIR, 'avatar_mappings.json');

// users.json и nicks.json — из папки редактора (приватные данные)
const SOURCE_DATA_DIR = process.env.SOURCE_DATA_DIR || DATA_DIR;
const NICKS_FILE = path.join(SOURCE_DATA_DIR, 'nicks', 'nicks.json');
const USERS_FILE = path.join(SOURCE_DATA_DIR, 'users.json');

const AVATARS_DIR = path.join(ROOT, 'avatars');
const FOLDERS     = ['deadly_assault', 'shiyui_defence'];
const IMAGE_EXT   = ['.png', '.jpg', '.jpeg', '.webp', '.gif'];

function maskNick(nick) {
  if (!nick) return '';
  const s = String(nick).trim();
  if (!s) return '';
  if (s.length === 1) return s[0].toUpperCase();
  return s[0].toUpperCase() + s[s.length - 1].toUpperCase();
}

function makeId(fullNick) {
  return crypto.createHash('sha256')
    .update(String(fullNick).trim().toLowerCase())
    .digest('hex')
    .slice(0, 8);
}

async function loadAvatarsMap() {
  const files = await fs.readdir(AVATARS_DIR);
  const map = {};
  for (const f of files) {
    if (!IMAGE_EXT.includes(path.extname(f).toLowerCase())) continue;
    const name = path.basename(f, path.extname(f));
    map[name] = `avatars/${encodeURIComponent(f)}`;
  }
  return map;
}

// Загрузка avatar_mappings.json (avatar_id → имя файла)
async function loadAvatarMappings() {
  try {
    const txt = await fs.readFile(AVATAR_MAPPINGS_FILE, 'utf8');
    const map = JSON.parse(txt);
    console.log(`   avatar_mappings.json: ${Object.keys(map).length} привязок`);
    return map;
  } catch (e) {
    console.warn('[!] avatar_mappings.json:', e.message);
    return {};
  }
}

// Объединённая карта nick → путь к аватарке
async function loadNickAvatarMap() {
  const map = {};
  const avatarMappings = await loadAvatarMappings();

  // 1. legacy nicks.json (ник → имя файла)
  try {
    const nicks = JSON.parse(await fs.readFile(NICKS_FILE, 'utf8'));
    for (const [k, v] of Object.entries(nicks)) {
      if (!k || !v) continue;
      map[String(k).trim().toLowerCase()] = v;
    }
    console.log(`   nicks.json (legacy): ${Object.keys(nicks).length} записей`);
  } catch (e) { console.warn('[!] nicks.json:', e.message); }

  // 2. users.json (UID → {nick, avatarId}) + avatar_mappings → перекрывает legacy
  try {
    const users = JSON.parse(await fs.readFile(USERS_FILE, 'utf8'));
    let uidCount = 0, mappedCount = 0;
    for (const [uid, u] of Object.entries(users)) {
      if (!u || !u.nick) continue;
      uidCount++;
      const lower = String(u.nick).trim().toLowerCase();
      // Приоритет: avatarId → avatarMappings
      if (u.avatarId && avatarMappings[String(u.avatarId)]) {
        map[lower] = avatarMappings[String(u.avatarId)];
        mappedCount++;
      } else if (u.avatarName) {
        // Fallback на старый avatarName
        map[lower] = u.avatarName;
        mappedCount++;
      }
    }
    console.log(`   users.json: ${uidCount} UID, из них ${mappedCount} с аватаркой`);
  } catch (e) { console.warn('[!] users.json:', e.message); }

  return map;
}

async function processFile(filePath, nickAvatar, avatars) {
  const txt  = await fs.readFile(filePath, 'utf8');
  const data = JSON.parse(txt);
  if (!Array.isArray(data.rows)) return;
  let masked = 0, noAvatar = 0, uidRemoved = 0;
  
  for (const row of data.rows) {
    if (row.id) continue;   // ← уже анонимизировано, не трогаем
    const full = row.nick;
    if (!full) continue;
    const key = String(full).trim().toLowerCase();
    const avatarName = nickAvatar[key] || '';
    if (!avatarName) {
      noAvatar++;
    }
    row.id     = makeId(full);
    row.avatar = avatars[avatarName] || '';
    row.nick   = maskNick(full);
    
    // === НОВОЕ: удаляем UID для анонимности ===
    if (row.uid !== undefined) {
      delete row.uid;
      uidRemoved++;
    }
    
    masked++;
  }
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf8');
  console.log(`   ${path.basename(filePath)}: ${masked} строк, без аватара: ${noAvatar}, UID удалено: ${uidRemoved}`);
}

(async () => {
  console.log(`Источник users/nicks: ${SOURCE_DATA_DIR}`);
  console.log(`avatar_mappings.json: ${AVATAR_MAPPINGS_FILE}`);
  console.log(`Цель (таблицы): ${DATA_DIR}\n`);
  
  const nickAvatar = await loadNickAvatarMap();
  const avatars    = await loadAvatarsMap();
  console.log(`Загружено аватарок: ${Object.keys(avatars).length}`);
  console.log(`Загружено связок ник→аватар: ${Object.keys(nickAvatar).length}`);
  
  for (const folder of FOLDERS) {
    const dir = path.join(DATA_DIR, folder);
    let files;
    try { files = await fs.readdir(dir); }
    catch { console.warn(`[!] Нет папки: ${dir}`); continue; }
    console.log(`\n[${folder}]`);
    for (const f of files) {
      if (!f.toLowerCase().endsWith('.json')) continue;
      if (/backup/i.test(f)) continue;
      await processFile(path.join(dir, f), nickAvatar, avatars);
    }
  }
  console.log('\n✅ Анонимизация завершена');
})().catch(e => { console.error(e); process.exit(1); });