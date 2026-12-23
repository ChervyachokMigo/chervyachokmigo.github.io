(function () {
    'use strict';

    const STORAGE_KEY = 'ny_enabled';
    let enabled = true;

    function applyEnabled(val) {
        enabled = !!val;
        document.documentElement.classList.toggle('new-year', enabled);

        const btn = document.querySelector('.ny-toggle');
        if (btn) {
            btn.textContent = enabled ? '❄' : '☀';
            btn.title = enabled
                ? 'Выключить зимний режим'
                : 'Включить зимний режим';
            btn.classList.toggle('off', !enabled);
        }
        try { localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0'); } catch (e) {}
    }

    function createToggleButton() {
        if (document.querySelector('.ny-toggle')) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ny-toggle';
        btn.addEventListener('click', () => applyEnabled(!enabled));
        document.body.appendChild(btn);
    }

    function init() {
        createToggleButton();

        let stored = null;
        try { stored = localStorage.getItem(STORAGE_KEY); } catch (e) {}

        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const initial = stored === '0' ? false : (stored === '1' ? true : !reduced);
        applyEnabled(initial);

        initClickBurst();
        initDateGreeting();
        initCursorTrail();
        initSnowman(); 
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();


function initClickBurst() {
    const SYMBOLS = ['❄', '❅', '❆', '✦'];
    document.addEventListener('click', (e) => {
        // зимняя тема выключена — всплеск не нужен
        if (!document.documentElement.classList.contains('new-year')) return;

        // не мешаем кликам по интерактивным элементам
        if (e.target.closest('a, button, input, textarea, select, label, [contenteditable]')) return;
        // не мешаем выделению текста
        const sel = window.getSelection();
        if (sel && sel.toString().length > 0) return;

        const burst = document.createElement('div');
        burst.className = 'ny-burst';
        burst.style.left = e.clientX + 'px';
        burst.style.top = e.clientY + 'px';

        for (let i = 0; i < 8; i++) {
            const f = document.createElement('span');
            f.textContent = SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)];
            const angle = (Math.PI * 2 * i) / 8 + Math.random() * 0.5;
            const dist = 40 + Math.random() * 50;
            f.style.setProperty('--tx', Math.cos(angle) * dist + 'px');
            f.style.setProperty('--ty', Math.sin(angle) * dist + 'px');
            f.style.animationDelay = (Math.random() * 80) + 'ms';
            f.style.fontSize = (0.85 + Math.random() * 0.5) + 'em';
            burst.appendChild(f);
        }
        document.body.appendChild(burst);
        setTimeout(() => burst.remove(), 950);
    });
}

function initDateGreeting() {
    const now = new Date();
    const m = now.getMonth();   // 0–11
    const d = now.getDate();
    let greeting = null;

    if (m === 11) {                     // декабрь
        if (d === 31)      greeting = '🎆 С Новым годом, зюзик! Пусть ранг растёт!';
        else if (d === 1)  greeting = '❄ Зима пришла — снег пошёл';
    } else if (m === 0) {               // январь
        if (d === 1)       greeting = '🎆 С Новым годом!';
        else if (d === 7)  greeting = '🌟 С Рождеством!';
        else if (d <= 6)   greeting = '✨ Праздники продолжаются';
    }

    if (!greeting) return;

    // Не показывать чаще раза в день
    const key = 'ny_greeting_' + now.getFullYear() + '_' + (m + 1) + '_' + d;
    try {
        if (localStorage.getItem(key) === '1') return;
        localStorage.setItem(key, '1');
    } catch (e) {}

    setTimeout(() => {
        if (typeof showToast === 'function') showToast(greeting);
    }, 1400);
}

/* ---------- Шлейф-снежинки за курсором ---------- */
function initCursorTrail() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    const SYMBOLS = ['❄', '❅', '❆'];
    let lastX = 0, lastY = 0, lastTime = 0;
    const MIN_DIST = 28;
    const MIN_TIME = 60;

    document.addEventListener('mousemove', (e) => {
        if (!document.documentElement.classList.contains('new-year')) return;

        const now = performance.now();
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < MIN_DIST && now - lastTime < MIN_TIME) return;
        lastX = e.clientX;
        lastY = e.clientY;
        lastTime = now;

        const f = document.createElement('span');
        f.className = 'ny-trail';
        f.textContent = SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)];
        f.style.left = e.clientX + 'px';
        f.style.top = e.clientY + 'px';
        f.style.fontSize = (0.7 + Math.random() * 0.5) + 'em';
        f.style.setProperty('--tx', (Math.random() * 20 - 10) + 'px');
        f.style.setProperty('--ty', (20 + Math.random() * 20) + 'px');
        document.body.appendChild(f);
        setTimeout(() => f.remove(), 700);
    }, { passive: true });
}

/* ---------- Снеговик, ползущий по низу за мышкой ---------- */
function initSnowman() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (document.getElementById('nySnowman')) return;

    const snowman = document.createElement('div');
    snowman.id = 'nySnowman';
    snowman.className = 'ny-snowman';
    snowman.textContent = '⛄';
    snowman.setAttribute('role', 'button');
    snowman.setAttribute('aria-label', 'Снеговик (кликни — взорвётся)');
    snowman.title = 'Кликни — взорвётся, вернётся через минуту';
    document.body.appendChild(snowman);

    let currentX = window.innerWidth / 2;
    let targetX  = currentX;
    let lastTime = 0;
    let facing   = 1;
    let walking  = false;
    let exploded = false;
    let respawnTimer = null;

    const SPEED          = 22;
    const MIN_DIST       = 3;
    const FLIP_THRESHOLD = 20;
    const RESPAWN_MS     = 60 * 1000;   // 1 минута

    snowman.style.left = currentX + 'px';

    document.addEventListener('mousemove', (e) => {
        targetX = e.clientX;
    }, { passive: true });

    document.addEventListener('touchmove', (e) => {
        if (e.touches && e.touches[0]) targetX = e.touches[0].clientX;
    }, { passive: true });

    /* Взрыв: 18 снежинок разлетаются из позиции снеговика */
    function burstSnowman(x, y) {
        const SYMBOLS = ['❄', '❅', '❆', '✦', '✧', '⛄', '☃'];
        const burst = document.createElement('div');
        burst.className = 'ny-burst';
        burst.style.left = x + 'px';
        burst.style.top  = (window.innerHeight - 40) + 'px';

        for (let i = 0; i < 18; i++) {
            const f = document.createElement('span');
            f.textContent = SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)];
            const angle = (Math.PI * 2 * i) / 18 + Math.random() * 0.6;
            const dist  = 60 + Math.random() * 130;
            f.style.setProperty('--tx', Math.cos(angle) * dist + 'px');
            f.style.setProperty('--ty', (Math.sin(angle) * dist - 40) + 'px'); // вверх чуть больше
            f.style.animationDelay = (Math.random() * 80) + 'ms';
            f.style.fontSize = (1 + Math.random() * 1.2) + 'em';
            f.style.color = ['#e8f4f8', '#7ec8e3', '#ffffff', '#a8bcc8'][Math.floor(Math.random() * 4)];
            burst.appendChild(f);
        }
        document.body.appendChild(burst);
        setTimeout(() => burst.remove(), 1200);
    }

    snowman.addEventListener('click', (e) => {
        if (exploded) return;
        exploded = true;

        // Позиция для взрыва — центр снеговика
        const rect = snowman.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;

        snowman.classList.remove('walking');
        snowman.classList.add('exploding');
        burstSnowman(cx, cy);

        // Сразу прячем снеговика после анимации (450 мс)
        setTimeout(() => {
            snowman.classList.add('hidden');
            snowman.classList.remove('exploding');
        }, 460);

        // Возврат через минуту
        respawnTimer = setTimeout(() => {
            exploded = false;
            snowman.classList.remove('hidden');
            snowman.style.left = currentX + 'px';

            // Небольшой «выдох» при появлении
            snowman.classList.add('jump');
            setTimeout(() => snowman.classList.remove('jump'), 400);

            if (typeof showToast === 'function') {
                showToast('⛄ Снеговик вернулся');
            }
        }, RESPAWN_MS);
    });

    function loop(t) {
        if (!document.documentElement.classList.contains('new-year')) {
            snowman.style.display = 'none';
            requestAnimationFrame(loop);
            return;
        } else {
            snowman.style.display = '';
        }
        if (!lastTime) lastTime = t;
        const dt = Math.min((t - lastTime) / 1000, 0.1);
        lastTime = t;

        if (!exploded) {
            const diff = targetX - currentX;

            if (Math.abs(diff) > MIN_DIST) {
                const step = SPEED * dt;
                currentX += Math.sign(diff) * Math.min(step, Math.abs(diff));

                if (!walking) {
                    walking = true;
                    snowman.classList.add('walking');
                }

                if (Math.abs(diff) > FLIP_THRESHOLD) {
                    const newFacing = Math.sign(diff);
                    if (newFacing !== facing) {
                        facing = newFacing;
                        snowman.classList.toggle('flip', facing < 0);
                    }
                }
            } else if (walking) {
                walking = false;
                snowman.classList.remove('walking');
            }

            const minX = 20;
            const maxX = window.innerWidth - 60;
            if (currentX < minX) currentX = minX;
            if (currentX > maxX) currentX = maxX;

            snowman.style.left = currentX + 'px';
        }

        requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
}
