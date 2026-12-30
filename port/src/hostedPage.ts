// What a page of the hosted site does with the server's files: hands them to its file inputs, and says when it is
// waiting for some.
import { browserStore, wantedFiles, type Slot } from './fileShelf.js';
import { hostedFiles, loadingFiles, watchLoading } from './hostedBundle.js';
import type { LoadingScreen } from './ui/loadingScreen.js';

/** Fills the inputs; false when the server offers no files. */
export async function useHostedFiles(
  inputs: Partial<Record<Slot, HTMLInputElement>>, screen?: LoadingScreen,
): Promise<boolean> {
  const files = await hostedFiles('../bundle/');
  if (!files) return false;
  // The picture comes while the page takes the rest; without it the screen stays black.
  void screen?.dress(files).catch((e: Error) => console.warn(`loading screen: ${e.message}`));
  showLoading();
  // Copies that an earlier visit kept in the browser (the whole bundle) are of no use any more.
  await browserStore().clear().catch(() => {});
  for (const [slot, input] of Object.entries(inputs) as [Slot, HTMLInputElement][]) {
    let chosen = wantedFiles(slot, files).map(({ file }) => file);
    if (slot === 'exe') chosen = chosen.filter((file) => /(^|\/)Ballerburg\.exe$/i.test(file.webkitRelativePath)).slice(0, 1);
    if (chosen.length === 0) continue;
    // Not through a DataTransfer: the input must hand out these very objects.
    Object.defineProperty(input, 'files', { value: chosen, configurable: true });
    input.dispatchEvent(new CustomEvent('change', { bubbles: true, detail: 'hosted' }));
  }
  return true;
}

/** A small "Loading" note while files are on their way for more than a moment. */
function showLoading(): void {
  const note = document.createElement('div');
  note.setAttribute('role', 'status');
  note.textContent = 'Loading ...';
  note.style.cssText = 'position:fixed;right:.6rem;bottom:.6rem;z-index:2147483000;padding:.4rem .8rem;background:#1b1d22;color:#fff;pointer-events:none';
  let timer: ReturnType<typeof setTimeout> | undefined;
  watchLoading((pending) => {
    if (pending === 0) {
      clearTimeout(timer);
      timer = undefined;
      note.remove();
    } else timer ??= setTimeout(() => document.body.append(note), 400);
  });
}

/**
 * The game has no "Start match" button: a match chosen in the menu starts by itself once the 3D picture and the files
 * are there. Where the browser would keep it silent, it starts at the player's click instead.
 */
export function startWhenReady(screen: LoadingScreen): void {
  const start = document.getElementById('start') as HTMLButtonElement;
  const restart = document.getElementById('restart') as HTMLButtonElement;
  let ready = false;
  const watch = new MutationObserver(go);
  function go(): void {
    if (ready || start.disabled || !restart.disabled || !document.body.classList.contains('three')) return;
    ready = true;
    watch.disconnect();
    // The match says its first line at once: what that needs (the speech tables of the EXE) has to be there.
    void quiet().then(soundAllowed).then((yes) => (yes ? start.click() : screen.ask(() => start.click())));
  }
  watch.observe(document.body, { subtree: true, attributes: true });
  go();
}

/** Settles once no file has been on its way for a moment. */
function quiet(): Promise<void> {
  return new Promise((done) => {
    let calm = 0;
    const timer = setInterval(() => {
      calm = loadingFiles() === 0 ? calm + 1 : 0;
      if (calm < 3) return;
      clearInterval(timer);
      done();
    }, 200);
  });
}

/** Whether the browser lets this page play sound already: a refused context never gets to run. */
async function soundAllowed(): Promise<boolean> {
  const context = new AudioContext();
  const allowed = await Promise.race([
    context.resume().then(() => true, () => false),
    new Promise<boolean>((done) => setTimeout(() => done(false), 500)),
  ]);
  void context.close();
  return allowed;
}
