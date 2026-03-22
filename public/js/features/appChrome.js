(function attachLanShareAppChrome(global) {
  function createLanShareAppChrome() {
    const body = global.document.body;
    const header = global.document.querySelector('#appHeader');
    let bound = false;

    function refresh() {
      if (!header) {
        return;
      }

      const shouldCompact = global.scrollY > 36;
      body.classList.toggle('app-chrome-compact', shouldCompact);
    }

    function bind() {
      if (bound) {
        refresh();
        return;
      }

      bound = true;
      global.addEventListener('scroll', refresh, { passive: true });
      refresh();
    }

    return {
      bind,
      refresh,
    };
  }

  global.createLanShareAppChrome = createLanShareAppChrome;
}(window));
