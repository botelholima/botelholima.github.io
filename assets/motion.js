(() => {
  const root = document.documentElement;
  const effects = new Set();
  const easing = 'cubic-bezier(.22,.75,.25,1)';

  function allowsMotion() {
    return root.dataset.motion === 'full' && typeof Element.prototype.animate === 'function';
  }

  function enter(element, offset, delay = 0, duration = 540) {
    if (!allowsMotion()) return;
    const effect = element.animate([
      { opacity: .55, transform: `translateY(${offset}px)` },
      { opacity: 1, transform: 'translateY(0)' },
    ], { duration, delay, easing, fill: 'backwards' });

    effects.add(effect);
    effect.finished.then(() => effects.delete(effect), () => effects.delete(effect));
  }

  document.querySelectorAll('.hero-copy .eyebrow, .hero h1 > *, .hero-description, .hero-actions').forEach((element, index) => {
    enter(element, 15, index * 46, 690);
  });
  enter(document.getElementById('identidade'), 12, 20, 720);

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      let delay = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        if (!allowsMotion()) continue;
        enter(entry.target, 19, delay);
        delay = Math.min(delay + 48, 144);
      }
    }, { threshold: .12 });

    document.querySelectorAll('[data-reveal]').forEach((element) => {
      if (element.getBoundingClientRect().top >= window.innerHeight) observer.observe(element);
    });

    document.addEventListener('portal:filter', ({ detail }) => {
      const viewport = window.innerHeight;
      let delay = 0;
      for (const card of detail) {
        const { top, bottom } = card.getBoundingClientRect();
        if (top >= viewport) observer.observe(card);
        else if (bottom > 0) {
          observer.unobserve(card);
          enter(card, 11, delay, 370);
          delay = Math.min(delay + 42, 126);
        }
      }
    });
  }

  const diagram = document.querySelector('.identity-diagram');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  let pointerFrame = 0;

  function resetPointer() {
    cancelAnimationFrame(pointerFrame);
    pointerFrame = 0;
    for (const property of ['--light-x', '--light-y', '--mark-x', '--mark-y']) {
      diagram.style.removeProperty(property);
    }
  }

  diagram.addEventListener('pointermove', (event) => {
    if (!allowsMotion() || !finePointer.matches || root.dataset.contrast === 'high') return;
    cancelAnimationFrame(pointerFrame);
    pointerFrame = requestAnimationFrame(() => {
      const bounds = diagram.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width - .5;
      const y = (event.clientY - bounds.top) / bounds.height - .5;
      diagram.style.setProperty('--light-x', `${x * 44}px`);
      diagram.style.setProperty('--light-y', `${y * 36}px`);
      diagram.style.setProperty('--mark-x', `${x * 14}px`);
      diagram.style.setProperty('--mark-y', `${y * 12}px`);
    });
  }, { passive: true });

  diagram.addEventListener('pointerleave', resetPointer);
  document.addEventListener('portal:preferences', () => {
    if (allowsMotion() && root.dataset.contrast !== 'high') return;
    resetPointer();
    if (!allowsMotion()) effects.forEach(effect => effect.cancel());
  });
})();
