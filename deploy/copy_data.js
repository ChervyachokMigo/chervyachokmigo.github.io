const fs   = require('fs').promises;
const path = require('path');
const SOURCE_DATA_DIR = 'C:\\node_js\\zzz_da_2ch\\data';
const ROOT            = path.join(__dirname, '..');
const TARGET_DATA_DIR = path.join(ROOT, 'data');
const FOLDERS         = ['deadly_assault', 'shiyui_defence'];

function isBackup(name) {
  return /backup/i.test(name);
}

async function copyFolder(folder) {
  const src = path.join(SOURCE_DATA_DIR, folder);
  const dst = path.join(TARGET_DATA_DIR, folder);
  await fs.mkdir(dst, { recursive: true });
  let files;
  try { files = await fs.readdir(src); }
  catch { console.warn(`[!] Нет папки: ${src}`); return; }
  for (const f of files) {
    if (isBackup(f)) { console.log(`   skip backup: ${f}`); continue; }
    const srcFile = path.join(src, f);
    const dstFile = path.join(dst, f);
    const stat = await fs.stat(srcFile);
    if (stat.isDirectory()) continue;
    await fs.copyFile(srcFile, dstFile);
    console.log(`   copied: ${folder}/${f}`);
  }
}

async function copyAvatars() {
  const src = path.join(SOURCE_DATA_DIR, '..', 'avatars');
  const dst = path.join(ROOT, 'avatars');
  await fs.mkdir(dst, { recursive: true });
  let files;
  try { files = await fs.readdir(src); }
  catch { console.warn(`[!] Нет папки: ${src}`); return; }
  const IMAGE_EXT = ['.png', '.jpg', '.jpeg', '.webp', '.gif'];
  let copied = 0, skipped = 0;
  for (const f of files) {
    if (!IMAGE_EXT.includes(path.extname(f).toLowerCase())) continue;
    const srcFile = path.join(src, f);
    const dstFile = path.join(dst, f);
    try {
      const s1 = await fs.stat(srcFile);
      const s2 = await fs.stat(dstFile);
      if (s2.mtimeMs >= s1.mtimeMs) { skipped++; continue; }
    } catch (_) {}
    await fs.copyFile(srcFile, dstFile);
    copied++;
  }
  console.log(`   avatars: ${copied} новых, ${skipped} актуальных`);
}

// === НОВОЕ: копируем avatar_mappings.json (нужен для анонимизации) ===
// users.json НЕ копируем — он содержит приватные UID
async function copyCommonFiles() {
  const mappingsSrc = path.join(SOURCE_DATA_DIR, 'avatar_mappings.json');
  const mappingsDst = path.join(TARGET_DATA_DIR, 'avatar_mappings.json');
  try {
    await fs.copyFile(mappingsSrc, mappingsDst);
    console.log(`   copied: avatar_mappings.json`);
  } catch (e) {
    console.warn(`   [!] Не скопирован avatar_mappings.json: ${e.message}`);
  }
  
  // nicks.json — legacy, тоже нужен
  const nicksSrc = path.join(SOURCE_DATA_DIR, 'nicks', 'nicks.json');
  const nicksDst = path.join(TARGET_DATA_DIR, 'nicks', 'nicks.json');
  await fs.mkdir(path.dirname(nicksDst), { recursive: true });
  try {
    await fs.copyFile(nicksSrc, nicksDst);
    console.log(`   copied: nicks/nicks.json`);
  } catch (e) {
    console.warn(`   [!] Не скопирован nicks/nicks.json: ${e.message}`);
  }
}

(async () => {
  console.log(`Источник: ${SOURCE_DATA_DIR}`);
  console.log(`Цель:     ${TARGET_DATA_DIR}\n`);
  for (const folder of FOLDERS) {
    console.log(`[${folder}]`);
    await copyFolder(folder);
  }
  console.log('[avatars]');
  await copyAvatars();
  console.log('[common files]');
  await copyCommonFiles();
  console.log('\n✅ Копирование завершено');
})().catch(e => { console.error(e); process.exit(1); });