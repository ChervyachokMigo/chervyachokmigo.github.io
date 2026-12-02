const fs   = require('fs').promises;
const path = require('path');

// ⚠️ Поменяй на путь к папке редактора таблиц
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

(async () => {
    console.log(`Источник: ${SOURCE_DATA_DIR}`);
    console.log(`Цель:     ${TARGET_DATA_DIR}\n`);
    for (const folder of FOLDERS) {
        console.log(`[${folder}]`);
        await copyFolder(folder);
    }
    console.log('[avatars]');
    await copyAvatars();
    console.log('\n✅ Копирование завершено');
})().catch(e => { console.error(e); process.exit(1); });