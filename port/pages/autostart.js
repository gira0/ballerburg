// Added to the battle page of the hosted site only (scripts/pages.mjs): the game has no "Start match" button, so a match
// chosen in the menu starts by itself once the 3D picture and the files are there.
// A match chosen in the menu is loading: nothing of the page is shown before the game's loading screen is gone.
if (location.search) document.documentElement.dataset.loading = '';
addEventListener('load', () => {
  if (!location.search) return;
  const start = document.getElementById('start');
  const restart = document.getElementById('restart');
  const watch = new MutationObserver(go);
  function go() {
    if (start.disabled || !restart.disabled || !document.body.classList.contains('three')) return;
    watch.disconnect();
    start.click();
  }
  watch.observe(document.body, { subtree: true, attributes: true });
  go();
});
