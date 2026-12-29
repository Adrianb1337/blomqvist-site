// Page motion: headings that rise word by word, pictures that drift inside their frames,
// the hero sinking behind the first sheet, reason cards that stack, a statement that fills in.
// Nothing here runs with reduced motion, and the page is complete without it.
(function (global) {
  const { ramp, follow, passage, onFrame, wake } = global.BlomqvistMotion;
  const all = (selector) => Array.from(document.querySelectorAll(selector));

  // Wrap whole words, so the text reads and wraps as before.
  function splitWords(el) {
    const words = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((node) => {
      const parts = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach((part) => {
        if (!part.trim()) { parts.append(part); return; }
        const outer = document.createElement('span');
        const inner = document.createElement('span');
        outer.className = 'word';
        inner.textContent = part;
        inner.style.setProperty('--i', words.length);
        outer.append(inner);
        parts.append(outer);
        words.push(outer);
      });
      node.replaceWith(parts);
    });
    return words;
  }

  function revealOnce(elements, margin) {
    const observer = new IntersectionObserver((entries) => {
      entries.filter((e) => e.isIntersecting).forEach((e) => {
        e.target.classList.remove('is-waiting');
        observer.unobserve(e.target);
      });
    }, { rootMargin: margin });
    elements.forEach((el) => { el.classList.add('is-waiting'); observer.observe(el); });
  }

  function init() {
    all('[data-rise]').forEach(splitWords);
    revealOnce(all('[data-rise]'), '0px 0px -12% 0px');
    revealOnce(all('[data-reveal], [data-frame]').filter((el) => el.getBoundingClientRect().top > innerHeight), '0px 0px -8% 0px');

    const hero = document.querySelector('.hero-inner');
    const pictures = all('[data-frame]').map((frame) => ({ frame, img: frame.querySelector('img'), at: null }));
    const stack = document.querySelector('.reasons');
    const cards = Array.from(stack.children);
    const fill = document.querySelector('[data-fill]');
    const fillWords = splitWords(fill);
    fill.classList.add('is-filling');

    // Positions are read once per layout change, never while scrolling.
    let box;
    function measure() {
      const top = (el) => el.getBoundingClientRect().top + scrollY;
      const gap = parseFloat(getComputedStyle(stack).rowGap) || 0;
      let y = top(stack);
      box = {
        vh: innerHeight,
        hero: hero.offsetHeight,
        pictures: pictures.map(({ frame }) => [top(frame), frame.offsetHeight]),
        fill: [top(fill), fill.offsetHeight],
        cards: cards.map((card) => {
          const style = getComputedStyle(card);
          const c = { top: y, height: card.offsetHeight, stick: style.position === 'sticky' ? parseFloat(style.top) : null };
          y += card.offsetHeight + gap;
          return c;
        }),
      };
      wake();
    }
    measure();
    new ResizeObserver(measure).observe(document.body);

    onFrame((dt) => {
      const y = scrollY;
      let busy = false;

      if (y < box.hero) hero.style.transform = `translate3d(0, ${(y * 0.28).toFixed(1)}px, 0)`;

      pictures.forEach((p, i) => {
        const target = passage(...box.pictures[i], y, box.vh);
        p.at = p.at === null ? target : follow(p.at, target, dt);
        if (p.at !== target) busy = true;
        p.img.style.setProperty('--drift', (p.at * 2 - 1).toFixed(4));
      });

      cards.forEach((card, i) => {
        const next = box.cards[i + 1];
        const self = box.cards[i];
        if (!next || self.stick === null) { card.style.transform = ''; return; }
        const covered = ramp(y, next.top - self.stick - self.height, next.top - next.stick);
        card.style.transform = covered ? `scale(${(1 - covered * 0.06).toFixed(4)})` : '';
      });

      const lit = ramp(y, box.fill[0] - box.vh * 0.82, box.fill[0] + box.fill[1] - box.vh * 0.5) * fillWords.length;
      fillWords.forEach((word, i) => word.classList.toggle('is-lit', i < lit));
      return busy;
    });
  }

  global.BlomqvistPage = { init };
})(window);
