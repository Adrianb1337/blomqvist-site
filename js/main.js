document.addEventListener('DOMContentLoaded', function () {
  const nav = document.getElementById('site-nav');
  window.BlomqvistNav.initNav(document.getElementById('nav-toggle'), nav);
  window.BlomqvistContactForm.attachContactForm(document.getElementById('contact-form'));
  document.getElementById('footer-year').textContent = String(new Date().getFullYear());

  // A yellow marker sits behind the section being read, and slides to the link being pointed at.
  const links = Array.from(nav.querySelectorAll('a'));
  const marker = document.createElement('span');
  marker.className = 'nav-marker';
  marker.setAttribute('aria-hidden', 'true');
  nav.prepend(marker);
  function mark(link) {
    marker.classList.toggle('is-on', !!link);
    if (!link) return;
    marker.style.width = `${link.offsetWidth}px`;
    marker.style.transform = `translateX(${link.offsetLeft}px)`;
  }
  const current = () => links.find((a) => a.hasAttribute('aria-current'));
  links.forEach((a) => a.addEventListener('pointerenter', () => mark(a)));
  nav.addEventListener('pointerleave', () => mark(current()));
  window.addEventListener('resize', () => mark(current()));

  const spy = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).forEach((e) => {
      links.forEach((a) => {
        if (a.hash === `#${e.target.id}`) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
      mark(current());
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  document.querySelectorAll('main section[id]').forEach((section) => spy.observe(section));

  window.BlomqvistFilm.attachFilm(document.querySelector('.film'));

  const still = window.BlomqvistMotion.prefersReducedMotion(window.matchMedia.bind(window));
  if (still) return;
  window.BlomqvistSequence.init(document.getElementById('sequence'));
  window.BlomqvistPage.init();
});
