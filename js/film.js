// The company film in "Om oss": a cover with one play button. A press anywhere on the film plays or
// pauses it. Without scripts it is a plain video with the controls of the browser.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.BlomqvistFilm = factory();
})(typeof window !== 'undefined' ? window : this, function () {
  function createFilm(video) {
    video.controls = false;
    return {
      toggle() {
        if (!video.paused) return video.pause();
        const playing = video.play();
        if (playing && playing.catch) playing.catch(() => {}); // paused again before it had started
      },
      leave() { if (!video.paused) video.pause(); },
      ended() { video.load(); }, // back to the poster
    };
  }

  function attachFilm(figure) {
    const video = figure.querySelector('video');
    const button = figure.querySelector('.film-play');
    const film = createFilm(video);

    function show(playing) {
      figure.classList.toggle('is-playing', playing);
      button.setAttribute('aria-label', playing ? 'Pausa filmen' : 'Spela filmen');
    }
    button.addEventListener('click', film.toggle);
    video.addEventListener('playing', () => show(true)); // the button stays until there is something to see
    video.addEventListener('pause', () => show(false));
    video.addEventListener('ended', film.ended);
    figure.classList.add('is-ready');

    new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) film.leave(); }).observe(video);
  }

  return { createFilm, attachFilm };
});
