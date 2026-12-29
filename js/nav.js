(function (global) {
  function initNav(toggleButton, navEl) {
    toggleButton.addEventListener('click', function () {
      var isOpen = navEl.classList.toggle('is-open');
      toggleButton.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });

    var links = navEl.querySelectorAll('a[href^="#"]');
    for (var i = 0; i < links.length; i++) {
      links[i].addEventListener('click', function () {
        navEl.classList.remove('is-open');
        toggleButton.setAttribute('aria-expanded', 'false');
      });
    }
  }

  global.BlomqvistNav = { initNav: initNav };
})(typeof window !== 'undefined' ? window : this);
