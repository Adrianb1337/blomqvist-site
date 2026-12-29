(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.BlomqvistMotion = factory();
})(typeof window !== 'undefined' ? window : this, function () {
  const clamp = (v) => Math.min(1, Math.max(0, v));

  function prefersReducedMotion(matchMediaFn) {
    if (typeof matchMediaFn !== 'function') return false;
    return !!matchMediaFn('(prefers-reduced-motion: reduce)').matches;
  }

  // Where v sits between from and to, as 0..1.
  function ramp(v, from, to) {
    if (to <= from) return v >= to ? 1 : 0;
    return clamp((v - from) / (to - from));
  }

  // One step of easing toward a target. Uses elapsed time, so 60 Hz and 120 Hz screens move alike.
  function follow(current, target, dt, tau = 110) {
    const next = current + (target - current) * (1 - Math.exp(-dt / tau));
    return Math.abs(target - next) < 0.0005 ? target : next;
  }

  // An element's trip through the viewport: 0 entering at the bottom, 0.5 centred, 1 gone at the top.
  function passage(top, height, scrollY, viewport) {
    return ramp(scrollY, top - viewport, top + height);
  }

  // One shared frame loop. A callback returns true while it still has somewhere to go;
  // when nobody does, the loop stops until the next scroll or resize.
  const callbacks = [];
  let running = false;
  let last = 0;
  function tick(now) {
    const dt = Math.min(64, now - last);
    last = now;
    let busy = false;
    callbacks.forEach((fn) => { if (fn(dt)) busy = true; });
    running = busy;
    if (busy) requestAnimationFrame(tick);
  }
  function wake() {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(tick);
  }
  function onFrame(fn) {
    if (!callbacks.length) {
      window.addEventListener('scroll', wake, { passive: true });
      window.addEventListener('resize', wake);
    }
    callbacks.push(fn);
    wake();
  }

  return { clamp, prefersReducedMotion, ramp, follow, passage, onFrame, wake };
});
