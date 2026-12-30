// Added to the battle page of the hosted site only (scripts/pages.mjs). A match chosen in the menu is loading: nothing
// of the page is shown before the game's loading screen is gone. The start itself is src/hostedPage.ts startWhenReady().
if (location.search) document.documentElement.dataset.loading = '';
