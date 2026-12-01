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
    const changed = selected.getAttribute('aria-pressed') !== 'true';
    const visibleCards = [];
    for (const button of filterButtons) {
      button.setAttribute('aria-pressed', String(button === selected));
    }

    let count = 0;
    for (const group of groups) {
      const visible = category === 'all' || group.dataset.productGroup === category;
      group.hidden = !visible;
      if (visible) {
        const cards = group.querySelectorAll('[data-kind]');
        count += cards.length;
        if (changed) visibleCards.push(...cards);
      }
    }

    if (changed) document.dispatchEvent(new CustomEvent('portal:filter', { detail: visibleCards }));
    filterStatus.textContent = count === 1 ? '1 projeto exibido' : `${count} projetos exibidos`;
  }

  for (const button of filterButtons) {
    button.addEventListener('click', () => filterProducts(button));
  }
  filters.hidden = false;

  const spotlight = document.querySelector('.spotlight');
  const tabList = spotlight.querySelector('.spotlight-tabs');
  const panelArea = spotlight.querySelector('.spotlight-panels');
  const rotationControl = spotlight.querySelector('.spotlight-rotation');
  const progress = spotlight.querySelector('.spotlight-progress');
  const progressBar = progress.firstElementChild;
  const projectTabs = Array.from(tabList.querySelectorAll('[role="tab"]'));
  const projectPanels = projectTabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
  const rotationDuration = 18000;
  const canObserve = 'IntersectionObserver' in window;
  let activeProject = 0;
  let wantsRotation = true;
  let sectionVisible = false;
  let pointerOverPanel = false;
  let timer = null;
  let deadline = 0;
  let remaining = rotationDuration;
  let progressAnimation = null;

  function stopRotationClock() {
    if (timer !== null) {
      remaining = Math.max(0, deadline - performance.now());
      window.clearTimeout(timer);
      timer = null;
    }
    progressAnimation?.cancel();
    progressAnimation = null;
    progressBar.style.transform = `scaleX(${1 - remaining / rotationDuration})`;
  }

  function syncRotation() {
    const rotationAvailable = canObserve && document.documentElement.dataset.motion === 'full';
    rotationControl.hidden = !rotationAvailable;
    progress.hidden = !rotationAvailable;
    rotationControl.textContent = wantsRotation ? 'Pausar' : 'Retomar';
    rotationControl.setAttribute('aria-label', wantsRotation ? 'Pausar a troca automática de projetos' : 'Retomar a troca automática de projetos');

    if (!rotationAvailable || !wantsRotation || !sectionVisible || pointerOverPanel || document.hidden) {
      stopRotationClock();
      return;
    }
    if (timer !== null) return;

    if (typeof progressBar.animate === 'function') {
      progressAnimation = progressBar.animate([
        { transform: progressBar.style.transform },
        { transform: 'scaleX(1)' },
      ], { duration: remaining, fill: 'forwards' });
    }
    deadline = performance.now() + remaining;
    timer = window.setTimeout(() => {
      timer = null;
      showProject((activeProject + 1) % projectTabs.length);
    }, remaining);
  }

  function showProject(index) {
    stopRotationClock();
    activeProject = index;
    remaining = rotationDuration;
    progressBar.style.transform = 'scaleX(0)';
    projectTabs.forEach((tab, position) => {
      const active = index === position;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      projectPanels[position].toggleAttribute('inert', !active);
      projectPanels[position].setAttribute('aria-hidden', String(!active));
    });
    syncRotation();
  }

  function selectProject(index) {
    wantsRotation = false;
    showProject(index);
  }

  projectTabs.forEach((tab, index) => {
    const panel = projectPanels[index];
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.tabIndex = 0;
    tab.addEventListener('click', () => selectProject(index));
  });

  tabList.addEventListener('keydown', (event) => {
    const index = projectTabs.indexOf(event.target);
    if (index === -1) return;

    const destinations = {
      ArrowLeft: (index + projectTabs.length - 1) % projectTabs.length,
      ArrowRight: (index + 1) % projectTabs.length,
      Home: 0,
      End: projectTabs.length - 1,
    };
    const next = destinations[event.key];
    if (!Number.isInteger(next)) return;

    event.preventDefault();
    selectProject(next);
    projectTabs[next].focus();
  });

  rotationControl.addEventListener('click', () => {
    wantsRotation = !wantsRotation;
    rotationControl.focus({ preventScroll: true });
    syncRotation();
  });

  spotlight.addEventListener('focusin', (event) => {
    if (tabList.contains(event.target) || panelArea.contains(event.target)) {
      wantsRotation = false;
      syncRotation();
    }
  });

  panelArea.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse') return;
    pointerOverPanel = true;
    syncRotation();
  });
  panelArea.addEventListener('pointerleave', (event) => {
    if (event.pointerType !== 'mouse') return;
    pointerOverPanel = false;
    syncRotation();
  });

  if (canObserve) {
    const threshold = .24;
    const observer = new IntersectionObserver(([entry]) => {
      sectionVisible = entry.isIntersecting && entry.intersectionRatio >= threshold;
      syncRotation();
    }, { threshold });
    observer.observe(panelArea);
  }
  document.addEventListener('visibilitychange', syncRotation);
  document.addEventListener('portal:preferences', syncRotation);

  panelArea.dataset.enhanced = '';
  showProject(0);
  tabList.hidden = false;
})();
