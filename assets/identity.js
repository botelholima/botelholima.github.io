(() => {
  const figure = document.getElementById('identidade');
  if (!figure) return;

  const steps = figure.querySelector('.identity-steps');
  const stepButtons = [...steps.querySelectorAll('[data-stage]')];
  const play = figure.querySelector('#identity-play');
  const playLabel = play.querySelector('span');
  const status = figure.querySelector('#identity-status');
  const copy = figure.querySelector('.identity-stage-copy');
  const captions = [...copy.querySelectorAll('[data-caption]')];
  const lastPhase = captions.length - 1;
  const progress = figure.querySelector('.identity-progress span');
  const phaseDurations = [2250, 2450, 2650, 2650];
  const exitDuration = 160;
  const rewindDuration = 440;
  const drawing = [...figure.querySelectorAll('[data-transition]')];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  const controls = {
    next: ['Próxima etapa', 'Mostrar próxima etapa sem animação'],
    pause: ['Pausar', 'Pausar a construção do símbolo'],
    resume: ['Continuar', 'Continuar a construção do símbolo'],
    play: ['Reproduzir', 'Reproduzir a construção do símbolo'],
  };

  let phase = lastPhase;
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
    return element.dataset.transition === 'draw'
      ? { opacity: style.opacity, strokeDashoffset: style.strokeDashoffset }
      : { opacity: style.opacity };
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
    const targetProgress = (next + 1) / captions.length;
    progress.style.setProperty('--progress', String(targetProgress));
    if (next < 0) {
      if (useAnimation) {
        const fade = { duration: rewindDuration, easing: 'ease-in-out' };
        drawing.forEach((element, index) => {
          const first = from[index];
          const kind = element.dataset.transition;
          let last = first;
          if (kind === 'shadow') last = readStroke(element);
          if (kind === 'draw') last = { ...first, opacity: '0' };
          effects.push(element.animate([first, last], fade));
        });
        effects.push(progress.animate([
          { transform: 'scaleX(1)' },
          { transform: 'scaleX(0)' },
        ], fade));
      }
      return;
    }

    stepButtons.forEach((button, index) => {
      button.setAttribute('aria-pressed', String(index === next));
      captions[index].setAttribute('aria-hidden', String(index !== next));
    });

    if (announce) {
      const caption = captions[next];
      status.textContent = `${stepButtons[next].textContent}. ${caption.querySelector('h3').textContent} ${caption.querySelector('p').textContent}`;
    }
    if (!useAnimation) return;

    const to = drawing.map(readStroke);
    const exits = drawing.map((element, index) => (
      element.dataset.transition === 'draw' && from[index].opacity !== '0' && to[index].opacity === '0'
    ));
    const drawDelay = exits.includes(true) ? exitDuration : 0;
    drawing.forEach((element, index) => {
      const first = from[index];
      const last = to[index];
      if (first.opacity === last.opacity && first.strokeDashoffset === last.strokeDashoffset) return;

      const kind = element.dataset.transition;
      if (exits[index]) {
        effects.push(element.animate([first, { ...first, opacity: '0' }], {
          duration: exitDuration,
          easing: 'ease-out',
        }));
        return;
      }

      if (kind === 'shadow') {
        effects.push(element.animate([first, last], {
          duration: 390,
          delay: next === lastPhase ? drawDelay + 620 : 0,
          fill: 'backwards',
          easing: 'ease-in-out',
        }));
        return;
      }

      const cut = kind === 'cut';
      effects.push(element.animate([first, last], {
        duration: cut ? 670 : (next === 0 ? 1070 : 820),
        delay: drawDelay + (next === lastPhase && cut ? 170 : Number(element.dataset.drawDelay || 0)),
        fill: 'backwards',
        easing: 'cubic-bezier(.22,.75,.27,1)',
      }));
    });
    effects.push(copy.animate([
      { opacity: .56, transform: 'translateY(6px)' },
      { opacity: 1, transform: 'translateY(0)' },
    ], { duration: 420, easing: 'cubic-bezier(.22,.75,.27,1)' }));
    if (sequenceActive) {
      effects.push(progress.animate([
        { transform: `scaleX(${next / captions.length})` },
        { transform: `scaleX(${targetProgress})` },
      ], { duration: phaseDurations[next], easing: 'linear' }));
    }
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
    if (phase === lastPhase) {
      renderPhase(-1);
      remaining = rewindDuration;
    } else {
      renderPhase(phase + 1);
      remaining = phaseDurations[phase];
    }
    syncPlayback();
  }

  function syncPlayback() {
    updateControl();
    if (!sequenceActive) return;

    if (!wantsPlayback || !visible || document.hidden) {
      clearTimer();
      effects.forEach(effect => {
        if (effect.playState === 'running' || effect.pending) effect.pause();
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
    remaining = phaseDurations[0];
    syncPlayback();
  }

  function handleEnvironment() {
    if (!allowsMotion()) {
      if (sequenceActive) renderPhase(lastPhase, { animate: false });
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
      renderPhase((phase + 1) % captions.length, { animate: false, announce: true });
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
