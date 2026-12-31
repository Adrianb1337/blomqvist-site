// The company film in "Om oss": a cover with one play button. A press anywhere on the film plays or
// pauses it. Without scripts it is a plain video with the controls of the browser.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.BlomqvistFilm = factory();
})(typeof window !== 'undefined' ? window : this, function () {
  function createFilm(video, changed = () => {}) {
    // still, starting (pressed, nothing to see yet), playing, or browser (its own controls took over)
    let state = 'still';
    function set(next) { state = next; changed(state); }
    video.controls = false;

    return {
      state: () => state,
      toggle() {
        if (state === 'playing') return video.pause();
        if (state === 'starting') return; // an impatient second press must not cancel the first
        set('starting');
        const playing = video.play();
        if (playing && playing.catch) playing.catch((error) => {
          if (error.name === 'AbortError') return; // paused before it had started
          video.controls = true;
          set('browser');
        });
      },
      playing() { if (state !== 'browser') set('playing'); },
      paused() { if (state !== 'browser') set('still'); },
      leave() { if (!video.paused) video.pause(); },
      ended() { video.load(); this.paused(); }, // back to the poster
    };
  }

  function attachFilm(figure) {
    const video = figure.querySelector('video');
    const button = figure.querySelector('.film-play');
    const film = createFilm(video, (state) => {
      figure.classList.toggle('is-starting', state === 'starting');
      figure.classList.toggle('is-playing', state === 'playing');
      figure.classList.toggle('is-ready', state !== 'browser');
      button.setAttribute('aria-label', state === 'playing' ? 'Pausa filmen' : 'Spela filmen');
    });
    button.addEventListener('click', film.toggle);
    video.addEventListener('playing', film.playing);
    video.addEventListener('pause', film.paused);
    video.addEventListener('ended', () => film.ended());
    figure.classList.add('is-ready');

    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) video.preload = 'metadata'; // a head start on slow connections
      else film.leave();
    }).observe(video);
  }

  return { createFilm, attachFilm };
});
