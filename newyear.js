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
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();