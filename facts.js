(function () {
    'use strict';

    const factEl = document.getElementById('fact');
    const categoryEl = document.getElementById('category');
    const nextBtn = document.getElementById('nextBtn');

    const CACHE_KEY = 'facts_cache_v1';
    const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 часа

    let data = [];
    let lastFactId = null;

    /* ---------- Кеш ---------- */
    function readCache() {
        try {
            const raw = localStorage.getItem(CACHE_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || !parsed.data || !parsed.ts) return null;
            if (Date.now() - parsed.ts > CACHE_TTL) return null;
            return parsed.data;
        } catch (e) {
            return null;
        }
    }

    function writeCache(dataArr) {
        try {
            localStorage.setItem(CACHE_KEY, JSON.stringify({
                ts: Date.now(),
                data: dataArr
            }));
        } catch (e) { /* переполнен / недоступен — игнорируем */ }
    }

    /* ---------- Утилиты ---------- */
    function pickRandom(arr) {
        return arr[Math.floor(Math.random() * arr.length)];
    }

    function showRandomFact() {
        if (!data.length) return;

        const validCategories = data.filter(c => Array.isArray(c.facts) && c.facts.length > 0);
        if (!validCategories.length) {
            factEl.innerHTML = '<span class="status error">Факты не найдены 😔</span>';
            return;
        }

        const category = pickRandom(validCategories);

        let fact = pickRandom(category.facts);
        let attempts = 0;
        while (category.facts.length > 1 && fact.id === lastFactId && attempts < 5) {
            fact = pickRandom(category.facts);
            attempts++;
        }
        lastFactId = fact.id;

        categoryEl.textContent = category.category || '';
        factEl.textContent = fact.text || '';

        // Перезапуск анимации
        factEl.style.animation = 'none';
        void factEl.offsetWidth;
        factEl.style.animation = '';
    }

    /* ---------- Загрузка ---------- */
    async function loadFacts() {
        const cached = readCache();
        if (cached) {
            data = cached;
            showRandomFact();
            return;
        }

        try {
            const res = await fetch('facts.json');
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const json = await res.json();
            data = Array.isArray(json.data) ? json.data : [];
            writeCache(data);
            showRandomFact();
        } catch (err) {
            console.error(err);
            categoryEl.textContent = '';
            factEl.innerHTML = '<span class="status error">Не удалось загрузить факты 😔</span>';
        }
    }

    /* ---------- Инициализация ---------- */
    loadFacts();
    nextBtn.addEventListener('click', showRandomFact);
})();