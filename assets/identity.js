(() => {
  const figure = document.getElementById('identidade');
  if (!figure) return;

  const phases = [
    {
      title: 'O desenho começa no frasco.',
      description: 'A forma do Erlenmeyer representa a experimentação no desenvolvimento de software.',
    },
    {
      title: 'B e L ganham forma.',
      description: 'A haste e a base definem o L e preparam os ângulos do B.',
    },
    {
      title: 'O código desenha o B.',
      description: 'As diagonais reproduzem o gesto do sinal de maior (>) e completam o B.',
    },
    {
      title: 'Tudo se encaixa.',
      description: 'Os recortes entrelaçam os traços do laboratório, das iniciais e do código em um único símbolo.',
    },
  ];

  const steps = figure.querySelector('.identity-steps');
  const stepButtons = [...steps.querySelectorAll('[data-stage]')];
  const play = figure.querySelector('#identity-play');
  const playLabel = play.querySelector('span');
  const title = figure.querySelector('#identity-title');
  const description = figure.querySelector('#identity-description');
  const count = figure.querySelector('#identity-count');
  const status = figure.querySelector('#identity-status');
  const copy = figure.querySelector('.identity-stage-copy');
  const drawing = [...figure.querySelectorAll('[data-transition]')];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  const controls = {
    next: ['Próxima etapa', 'Mostrar próxima etapa sem animação'],
    pause: ['Pausar', 'Pausar a construção do símbolo'],
    resume: ['Continuar', 'Continuar a construção do símbolo'],
    play: ['Reproduzir', 'Reproduzir a construção do símbolo'],
  };

  let phase = 3;
  let effects = [];
  let entered = false;
  let visible = false;
  let sequenceActive = false;
  let wantsPlayback = false;
  let timer = null;
  let deadline = 0;
  let remaining = 0;

  function allowsMotion() {
    return document.documentElement.dataset.motion !== 'reduce' && !reduced.matches;
  }

  function readStroke(element) {
    const style = getComputedStyle(element);
    return element.dataset.transition === 'cut'
      ? { opacity: style.opacity }
      : { opacity: style.opacity, strokeDashoffset: style.strokeDashoffset };
  }

  function clearEffects() {
    effects.forEach(effect => effect.cancel());
    effects = [];
  }

  function renderPhase(next, { animate = true, announce = false } = {}) {
    const useAnimation = animate && allowsMotion() && typeof figure.animate === 'function';
    // Read the current strokes first so manual changes can continue from a paused frame.
    const from = useAnimation ? drawing.map(readStroke) : [];
    clearEffects();

    phase = next;
    figure.dataset.phase = String(next);
    if (next < 0) return;

    const detail = phases[next];
    title.textContent = detail.title;
    description.textContent = detail.description;
    count.textContent = `0${next + 1} / 04`;
    stepButtons.forEach((button, index) => {
      button.setAttribute('aria-pressed', String(index === next));
    });

    if (announce) {
      status.textContent = `${stepButtons[next].textContent}. ${detail.title} ${detail.description}`;
    }
    if (!useAnimation) return;

    const to = drawing.map(readStroke);
    drawing.forEach((element, index) => {
      const first = from[index];
      const last = to[index];
      if (first.opacity === last.opacity && first.strokeDashoffset === last.strokeDashoffset) return;

      const cut = element.dataset.transition === 'cut';
      effects.push(element.animate([first, last], {
        duration: cut ? 660 : 880,
        delay: next === 3 && cut ? 130 : 0,
        fill: 'backwards',
        easing: 'cubic-bezier(.22,.75,.27,1)',
      }));
    });
    effects.push(copy.animate([
      { opacity: .62, transform: 'translateY(3px)' },
      { opacity: 1, transform: 'translateY(0)' },
    ], { duration: 300, easing: 'ease-out' }));
  }

  function updateControl() {
    let mode = 'play';
    if (!allowsMotion()) mode = 'next';
    else if (wantsPlayback) mode = 'pause';
    else if (sequenceActive) mode = 'resume';

    play.dataset.control = mode === 'resume' ? 'play' : mode;
    playLabel.textContent = controls[mode][0];
    play.setAttribute('aria-label', controls[mode][1]);
  }

  function clearTimer() {
    if (timer === null) return;

    remaining = Math.max(0, deadline - performance.now());
    window.clearTimeout(timer);
    timer = null;
  }

  function stopSequence() {
    clearTimer();
    sequenceActive = false;
    wantsPlayback = false;
    remaining = 0;
  }

  function playNext() {
    timer = null;
    if (phase === 3) {
      stopSequence();
      updateControl();
      return;
    }

    renderPhase(phase + 1);
    remaining = phase === 3 ? 1200 : 3100;
    syncPlayback();
  }

  function syncPlayback() {
    updateControl();
    if (!sequenceActive) return;

    if (!wantsPlayback || !visible || document.hidden) {
      clearTimer();
      effects.forEach(effect => {
        if (effect.playState === 'running') effect.pause();
      });
      return;
    }

    if (timer !== null) return;
    effects.forEach(effect => {
      if (effect.playState === 'paused') effect.play();
    });
    deadline = performance.now() + remaining;
    timer = window.setTimeout(playNext, remaining);
  }

  function startSequence() {
    entered = true;
    sequenceActive = true;
    wantsPlayback = true;
    renderPhase(-1, { animate: false });
    renderPhase(0);
    remaining = 3100;
    syncPlayback();
  }

  function handleEnvironment() {
    if (!allowsMotion()) {
      if (sequenceActive) renderPhase(3, { animate: false });
      else clearEffects();
      stopSequence();
      updateControl();
      return;
    }

    if (!entered && visible && !document.hidden) startSequence();
    else syncPlayback();
  }

  stepButtons.forEach((button, index) => {
    button.addEventListener('click', () => {
      entered = true;
      stopSequence();
      renderPhase(index, { announce: true });
      updateControl();
    });
  });

  play.addEventListener('click', () => {
    entered = true;
    if (!allowsMotion()) {
      renderPhase((phase + 1) % phases.length, { animate: false, announce: true });
      return;
    }

    if (!sequenceActive) startSequence();
    else {
      wantsPlayback = !wantsPlayback;
      syncPlayback();
    }
  });

  document.addEventListener('portal:preferences', handleEnvironment);
  document.addEventListener('visibilitychange', handleEnvironment);
  if (reduced.addEventListener) reduced.addEventListener('change', handleEnvironment);
  else reduced.addListener(handleEnvironment);

  play.hidden = false;
  steps.hidden = false;
  updateControl();

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= .18;
      handleEnvironment();
    }, { threshold: [.18] });
    observer.observe(figure);
  } else {
    visible = true;
    handleEnvironment();
  }
})();

(() => {
  const preview = document.getElementById('lab-preview');
  const controls = document.getElementById('lab-controls');
  if (!preview || !controls) return;

  const weight = controls.querySelector('#identity-weight');
  const weightValue = controls.querySelector('#identity-weight-val');
  const ends = controls.querySelector('#identity-round');
  const brand = controls.querySelector('[name="lab-palette"][value="brand"]');
  const reset = controls.querySelector('#identity-reset');
  const status = controls.querySelector('#lab-status');

  function updatePreview() {
    const value = weight.valueAsNumber;
    const bold = ends.value === 'bold';
    const palette = controls.querySelector('[name="lab-palette"]:checked') || brand;
    weightValue.value = String(value);
    preview.dataset.palette = palette.value;
    preview.dataset.round = ends.value;
    preview.style.setProperty('--lab-weight', String(value + (bold ? 2 : 0)));
    preview.style.setProperty('--lab-cut', String(value + (bold ? 12 : 9)));
    preview.style.setProperty('--lab-cap', ends.value === 'soft' ? 'butt' : 'round');
  }

  weight.addEventListener('input', updatePreview);
  ends.addEventListener('change', updatePreview);
  controls.querySelectorAll('[name="lab-palette"]').forEach(radio => {
    radio.addEventListener('change', updatePreview);
  });

  reset.addEventListener('click', () => {
    weight.value = weight.defaultValue;
    ends.selectedIndex = [...ends.options].findIndex(option => option.defaultSelected);
    brand.checked = true;
    updatePreview();
    status.textContent = 'Acabamento original restaurado.';
  });

  controls.addEventListener('input', () => { status.textContent = ''; });
  controls.addEventListener('change', () => { status.textContent = ''; });
  controls.hidden = false;
  updatePreview();
})();
