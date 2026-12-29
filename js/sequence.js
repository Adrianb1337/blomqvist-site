// Scroll-driven sequence in "Hur vi jobbar": drawing -> billet -> milling -> finished part.
// Without JavaScript, or with reduced motion, the page shows the finished part and the plain list.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./motion-utils.js'));
  else root.BlomqvistSequence = factory(root.BlomqvistMotion);
})(typeof window !== 'undefined' ? window : this, function (motion) {
  const { clamp, ramp, follow } = motion;
  const FRAME_COUNT = 95;
  const STEPS = 4;
  const FADE = [0.17, 0.27]; // drawing gives way to the billet
  const CUT = [0.25, 0.95]; // frames play
  const FLOOD = [0.76, 0.92]; // the ground turns yellow under the finished part

  function stateAt(progress) {
    const p = clamp(progress);
    const part = ramp(p, ...FADE);
    return {
      step: Math.min(STEPS - 1, Math.floor(p * STEPS)),
      drawing: 1 - part,
      part,
      frame: Math.round(ramp(p, ...CUT) * (FRAME_COUNT - 1)),
      flood: ramp(p, ...FLOOD),
    };
  }

  function nearestLoaded(loaded, index) {
    for (let d = 0; d < loaded.length; d++) {
      if (loaded[index - d]) return index - d;
      if (loaded[index + d]) return index + d;
    }
    return -1;
  }

  // Coarse first, so a fast scroller sees the whole story before it is smooth.
  function loadOrder(count, stride) {
    const order = [];
    for (let step = stride * 4; step >= stride; step /= 2) {
      for (let i = 0; i < count; i += step) if (!order.includes(i)) order.push(i);
    }
    return order;
  }

  function init(track) {
    const canvas = track.querySelector('canvas');
    const drawing = track.querySelector('.stage-drawing');
    const steps = Array.from(track.querySelectorAll('.step-list li'));
    const ctx = canvas.getContext('2d');
    const images = [];
    const loaded = new Array(FRAME_COUNT).fill(false);
    let shown = -1;
    let at = null;

    function paint(frame) {
      const index = nearestLoaded(loaded, frame);
      if (index < 0 || index === shown) return;
      shown = index;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(images[index], 0, 0, canvas.width, canvas.height);
    }

    function load() {
      const small = window.innerWidth <= 860 || (navigator.connection && navigator.connection.saveData);
      loadOrder(FRAME_COUNT, small ? 2 : 1).forEach((i) => {
        const img = new Image();
        img.onload = () => { loaded[i] = true; motion.wake(); };
        img.src = `img/seq/${String(i).padStart(2, '0')}.webp`;
        images[i] = img;
      });
    }

    track.classList.add('is-live');
    new IntersectionObserver((entries, observer) => {
      if (entries.some((e) => e.isIntersecting)) { observer.disconnect(); load(); }
    }, { rootMargin: '150% 0px' }).observe(track);

    motion.onFrame((dt) => {
      const box = track.getBoundingClientRect();
      const target = ramp(-box.top, 0, box.height - window.innerHeight);
      at = at === null ? target : follow(at, target, dt);
      const state = stateAt(at);
      drawing.style.opacity = state.drawing;
      canvas.style.opacity = state.part;
      track.style.setProperty('--progress', at.toFixed(4));
      track.style.setProperty('--flood', state.flood.toFixed(4));
      steps.forEach((li, i) => li.classList.toggle('is-active', i === state.step));
      paint(state.frame);
      return at !== target;
    });
  }

  return { FRAME_COUNT, stateAt, nearestLoaded, loadOrder, init };
});
