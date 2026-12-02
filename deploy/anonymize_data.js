const fs     = require('fs').promises;
const path   = require('path');
const crypto = require('crypto');

const ROOT        = path.join(__dirname, '..');
const DATA_DIR    = path.join(ROOT, 'data');
// Связки ник→аватар берём ИЗ РЕДАКТОРА, а не из deploy-репо —
// чтобы nicks.json / users.json никогда не попадали в git.
const SOURCE_DATA_DIR = process.env.SOURCE_DATA_DIR
    || DATA_DIR;
const NICKS_FILE  = path.join(SOURCE_DATA_DIR, 'nicks', 'nicks.json');
const USERS_FILE  = path.join(SOURCE_DATA_DIR, 'users.json');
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
// Объединённая карта nick → avatarName.
// Приоритет: users.json (UID-связки, свежие) > nicks.json (legacy).
// Ключи — в нижнем регистре: редактор пишет nicks.json как lower-case.
async function loadNickAvatarMap() {
    const map = {};

    // legacy
    try {
        const nicks = JSON.parse(await fs.readFile(NICKS_FILE, 'utf8'));
        for (const [k, v] of Object.entries(nicks)) {
            if (!k || !v) continue;
            map[String(k).trim().toLowerCase()] = v;
        }
    } catch (e) { console.warn('[!] nicks.json:', e.message); }

    // UID-база — перекрывает legacy
    try {
        const users = JSON.parse(await fs.readFile(USERS_FILE, 'utf8'));
        for (const u of Object.values(users)) {
            if (u && u.nick && u.avatarName) {
                map[String(u.nick).trim().toLowerCase()] = u.avatarName;
            }
        }
    } catch (e) { console.warn('[!] users.json:', e.message); }

    return map;
}
async function processFile(filePath, nickAvatar, avatars) {
    const txt  = await fs.readFile(filePath, 'utf8');
    const data = JSON.parse(txt);
    if (!Array.isArray(data.rows)) return;

    let masked = 0;
    for (const row of data.rows) {
        if (row.id) continue;   // ← уже анонимизировано, не трогаем
        const full = row.nick;
        if (!full) continue;

        const key = String(full).trim().toLowerCase();
        const avatarName = nickAvatar[key] || '';
        if (!avatarName) {
            console.warn(`   [?] нет аватара для: ${full}`);
        }
        row.id     = makeId(full);
        row.avatar = avatars[avatarName] || '';
        row.nick   = maskNick(full);
        masked++;
    }

    await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf8');
    console.log(`   ${path.basename(filePath)}: ${masked} строк`);
}

(async () => {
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