(() => {
  'use strict';

  const root = document.documentElement;
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const darkMode = window.matchMedia('(prefers-color-scheme: dark)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefix = 'botelho-';
  const defaults = {
    theme: 'system',
    font: 'normal',
    contrast: 'false',
    motion: 'on',
  };
  const allowed = {
    theme: ['light', 'dark', 'system'],
    font: ['normal', 'large', 'larger'],
    contrast: ['true', 'false'],
    motion: ['on', 'off'],
  };
  const names = Object.keys(defaults);
  let preferences = read();

  function read() {
    const values = { ...defaults };
    try {
      for (const name of names) {
        const value = localStorage.getItem(prefix + name);
        if (allowed[name].includes(value)) {
          values[name] = value;
        }
      }
    } catch {
      // Preferences still work for the current visit if storage is unavailable.
    }
    return values;
  }

  function snapshot() {
    const systemTheme = darkMode.matches ? 'dark' : 'light';
    const systemReducedMotion = reducedMotion.matches;
    return {
      theme: preferences.theme === 'system' ? systemTheme : preferences.theme,
      themePreference: preferences.theme,
      text: preferences.font,
      contrast: preferences.contrast === 'true' ? 'high' : 'default',
      motion: systemReducedMotion || preferences.motion === 'off' ? 'reduce' : 'full',
      systemReducedMotion,
    };
  }

  function apply() {
    const settings = snapshot();
    for (const name of ['theme', 'text', 'contrast', 'motion']) {
      if (root.dataset[name] !== settings[name]) {
        root.dataset[name] = settings[name];
      }
    }
    if (themeColor) {
      themeColor.content = settings.theme === 'dark' ? '#100f1b' : '#f8f8fc';
    }
    document.dispatchEvent(new CustomEvent('portal:preferences', { detail: settings }));
  }

  function set(name, value) {
    if (!names.includes(name) || !allowed[name].includes(value)) return;

    preferences[name] = value;
    try {
      localStorage.setItem(prefix + name, value);
    } catch {
      // Keep the choice in memory if it cannot be saved.
    }
    apply();
  }

  function reset() {
    preferences = { ...defaults };
    try {
      for (const name of names) {
        localStorage.removeItem(prefix + name);
      }
    } catch {
      // Restore the defaults in memory if storage is unavailable.
    }
    apply();
  }

  window.botelhoPreferences = { snapshot, set, reset };
  root.classList.add('js');
  apply();

  for (const query of [darkMode, reducedMotion]) {
    if (typeof query.addEventListener === 'function') {
      query.addEventListener('change', apply);
    } else {
      query.addListener(apply);
    }
  }

  window.addEventListener('storage', (event) => {
    if (event.key === null || names.some((name) => event.key === prefix + name)) {
      preferences = read();
      apply();
    }
  });
})();
