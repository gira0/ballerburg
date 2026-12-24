// The options form (P8.5i), on its own page (web/options.html) and as a box over a match page, so that a match
// goes on where it was. The values live in settings.ts.

import { ACTIONS, DEFAULTS, DETAILS, bindKey, canBind, keyName, settings, type Action, type Detail } from '../settings.js';
import { VOLUME_STEPS } from '../sounds.js';
import { MAX_COMMENT_LEVEL } from '../speech.js';

const SLIDERS = [
  ['effects', 'Effects', VOLUME_STEPS],
  ['music', 'Music', VOLUME_STEPS],
  ['speech', 'Speech', VOLUME_STEPS],
  ['comments', 'Comments of your advisors', MAX_COMMENT_LEVEL],
] as const;

const DETAIL_NAMES: Readonly<Record<Detail, string>> = { low: 'Low (fastest)', medium: 'Medium', high: 'High' };

const STYLE = `
  .options fieldset { border: 1px solid #555; border-radius: 4px; margin: 0.8rem 0; }
  .options label { display: flex; justify-content: space-between; align-items: center; gap: 1rem; margin: 0.4rem 0; }
  .options input[type=range] { width: 11rem; }
  .options button, .options select { font: inherit; min-height: 2.75rem; }
  .options .keys button { min-width: 6rem; margin: 0; }
  .options p { margin: 0.4rem 0; font-size: 0.9rem; }
  dialog.options { background: #22252b; color: #e6e6e6; border: 1px solid #555; border-radius: 6px;
    width: min(26rem, calc(100vw - 2rem)); max-height: calc(100dvh - 2rem); box-sizing: border-box; overflow-y: auto; }
`;

/** Fills `root` with the form and keeps it up to date. */
export function mountOptions(root: HTMLElement): void {
  const style = document.createElement('style');
  style.textContent = STYLE;
  const form = document.createElement('div');
  form.innerHTML = `
    <fieldset><legend>Sound</legend>
      ${SLIDERS.map(([name, label, max]) =>
    `<label>${label} <input type="range" data-option="${name}" min="0" max="${max}" step="1"></label>`).join('')}
      <p>Music at 0 plays the level's atmosphere.</p></fieldset>
    <fieldset><legend>Picture</legend>
      <label>Detail of the 3D picture <select data-option="detail">
        ${DETAILS.map((d) => `<option value="${d}">${DETAIL_NAMES[d]}</option>`).join('')}</select></label></fieldset>
    <fieldset class="keys"><legend>Keys</legend>
      ${Object.entries(ACTIONS).map(([action, a]) =>
    `<label>${a.label} <button type="button" data-key="${action}"></button></label>`).join('')}
      <p data-hint role="status"></p></fieldset>
    <button type="button" data-reset>Back to the defaults</button>
    <p>Kept in this browser.</p>`;
  root.classList.add('options');
  root.append(style, form);

  let waiting: Action | undefined; // the action that takes the next key
  const hint = form.querySelector<HTMLElement>('[data-hint]')!;
  const inputs = [...form.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-option]')];
  const keyButtons = [...form.querySelectorAll<HTMLButtonElement>('[data-key]')];

  function show(): void {
    const now = settings.current;
    for (const input of inputs) input.value = String(now[input.dataset.option as 'effects' | 'detail']);
    for (const button of keyButtons) {
      const action = button.dataset.key as Action;
      button.textContent = action === waiting ? 'press a key' : keyName(now.keys[action]);
    }
    hint.textContent = waiting
      ? `Press the new key for "${ACTIONS[waiting].label}", or Escape to keep it.`
      : 'Click a key to change it. Enter also fires, Escape goes back, and the number pad works as in the original.';
  }

  for (const input of inputs) {
    input.addEventListener('input', () => {
      const name = input.dataset.option!;
      settings.update({ [name]: name === 'detail' ? input.value : Number(input.value) });
    });
  }
  for (const button of keyButtons) {
    button.addEventListener('click', () => {
      waiting = button.dataset.key as Action;
      show();
    });
    button.addEventListener('blur', () => {
      if (waiting === button.dataset.key) {
        waiting = undefined;
        show();
      }
    });
  }
  form.querySelector('[data-reset]')!.addEventListener('click', () => settings.update(DEFAULTS));
  // In the capture phase on the window, so that the key does nothing else on the page.
  window.addEventListener('keydown', (e) => {
    if (waiting === undefined || e.key === 'Tab') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const action = waiting;
    if (e.key === 'Escape') waiting = undefined;
    else if (canBind(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      waiting = undefined;
      settings.update({ keys: bindKey(settings.current.keys, action, e.key) });
    }
    show();
  }, true);

  settings.follow(show);
}

export interface OptionsBox {
  /** True while the box is over the page. */
  readonly open: boolean;
}

/** Adds an "Options" button to `panel`. It opens the form over the page; keys do nothing behind it. */
export function mountOptionsButton(panel: HTMLElement): OptionsBox {
  const button = document.createElement('button');
  button.type = 'button';
  button.id = 'optionsBtn';
  button.textContent = 'Options';
  const box = document.createElement('dialog');
  const body = document.createElement('div');
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = 'Close';
  box.append(body, close);
  mountOptions(body);
  box.classList.add('options');
  panel.append(button);
  document.body.append(box);
  button.addEventListener('click', () => box.showModal());
  close.addEventListener('click', () => box.close());
  // After the form's own key listener. The browser still works the controls and closes the box on Escape.
  window.addEventListener('keydown', (e) => {
    if (box.open) e.stopImmediatePropagation();
  }, true);
  return { get open() { return box.open; } };
}
