(() => {
  'use strict';

  const preferences = window.botelhoPreferences;
  const appearance = document.getElementById('appearance');
  const appearanceToggle = document.getElementById('theme');
  const theme = document.getElementById('pref-theme');
  const text = document.getElementById('pref-font');
  const contrast = document.getElementById('pref-contrast');
  const motion = document.getElementById('pref-motion');
  const motionNote = document.getElementById('pref-motion-note');
  const menuToggle = document.getElementById('menu-toggle');
  const navigation = document.getElementById('site-nav');
  const links = [...navigation.querySelectorAll('a[href^="#"]')];
  const compact = window.matchMedia('(max-width: 860px)');
  let menuOpen = false;

  if (preferences) {
    function syncControls(settings) {
      theme.value = settings.themePreference;
      text.value = settings.text;
      contrast.checked = settings.contrast === 'high';
      motion.checked = settings.motion === 'full';
      motion.disabled = settings.systemReducedMotion;
      motionNote.hidden = !settings.systemReducedMotion;
      if (settings.systemReducedMotion) {
        motion.setAttribute('aria-describedby', motionNote.id);
      } else {
        motion.removeAttribute('aria-describedby');
      }
    }

    syncControls(preferences.snapshot());
    document.addEventListener('portal:preferences', (event) => syncControls(event.detail));
    theme.addEventListener('change', () => preferences.set('theme', theme.value));
    text.addEventListener('change', () => preferences.set('font', text.value));
    contrast.addEventListener('change', () => preferences.set('contrast', String(contrast.checked)));
    motion.addEventListener('change', () => preferences.set('motion', motion.checked ? 'on' : 'off'));
    document.getElementById('appearance-reset').addEventListener('click', preferences.reset);
    appearanceToggle.addEventListener('click', () => {
      if (appearance.hidden) {
        setMenu(false);
        setAppearance(true);
        theme.focus();
      } else {
        setAppearance(false);
      }
    });
    document.getElementById('appearance-close').addEventListener('click', () => closeAppearance(true));
    appearanceToggle.hidden = false;
  }

  function setAppearance(open) {
    appearance.hidden = !open;
    appearanceToggle.setAttribute('aria-expanded', String(open));
  }

  function closeAppearance(restoreFocus = false) {
    setAppearance(false);
    if (restoreFocus) appearanceToggle.focus();
  }

  function setMenu(open) {
    menuOpen = compact.matches && open;
    navigation.hidden = compact.matches && !menuOpen;
    menuToggle.hidden = !compact.matches;
    menuToggle.setAttribute('aria-expanded', String(menuOpen));
    menuToggle.setAttribute('aria-label', menuOpen ? 'Fechar menu' : 'Abrir menu');
  }

  function syncMenu() {
    const focusWasInNavigation = navigation.contains(document.activeElement);
    const focusWasOnToggle = document.activeElement === menuToggle;
    setMenu(false);
    if (compact.matches && focusWasInNavigation) {
      menuToggle.focus();
    } else if (!compact.matches && focusWasOnToggle) {
      (links.find((link) => link.hasAttribute('aria-current')) || links[0])?.focus();
    }
  }

  function updateCurrentLink() {
    const hash = window.location.hash || '#inicio';
    for (const link of links) {
      if (link.hash === hash) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    }
  }

  updateCurrentLink();
  window.addEventListener('hashchange', updateCurrentLink);
  syncMenu();
  if (typeof compact.addEventListener === 'function') {
    compact.addEventListener('change', syncMenu);
  } else {
    compact.addListener(syncMenu);
  }

  menuToggle.addEventListener('click', () => {
    closeAppearance();
    setMenu(!menuOpen);
    if (menuOpen) (links.find((link) => link.hasAttribute('aria-current')) || links[0])?.focus();
  });

  navigation.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || !menuOpen || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

    const destination = document.getElementById(link.hash.slice(1));
    setMenu(false);
    if (destination) {
      if (!destination.hasAttribute('tabindex')) destination.tabIndex = -1;
      requestAnimationFrame(() => destination.focus({ preventScroll: true }));
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;

    if (!appearance.hidden) {
      closeAppearance(true);
    } else if (menuOpen) {
      setMenu(false);
      menuToggle.focus();
    }
  });

  function closeOutside(target) {
    if (!appearance.hidden && !appearance.contains(target) && !appearanceToggle.contains(target)) {
      closeAppearance();
    }
    if (menuOpen && !navigation.contains(target) && !menuToggle.contains(target)) {
      setMenu(false);
    }
  }

  document.addEventListener('click', (event) => closeOutside(event.target));
  document.addEventListener('focusin', (event) => closeOutside(event.target));

  const filters = document.querySelector('.filters');
  const filterButtons = [...filters.querySelectorAll('button[data-filter]')];
  const groups = [...document.querySelectorAll('[data-product-group]')];
  const filterStatus = document.getElementById('filter-status');

  function filterProducts(selected) {
    const category = selected.dataset.filter;
    for (const button of filterButtons) {
      button.setAttribute('aria-pressed', String(button === selected));
    }

    let count = 0;
    for (const group of groups) {
      const visible = category === 'all' || group.dataset.productGroup === category;
      group.hidden = !visible;
      if (visible) count += group.querySelectorAll('[data-kind]').length;
    }

    filterStatus.textContent = count === 1 ? '1 projeto exibido' : `${count} projetos exibidos`;
  }

  for (const button of filterButtons) {
    button.addEventListener('click', () => filterProducts(button));
  }
  filters.hidden = false;
})();
