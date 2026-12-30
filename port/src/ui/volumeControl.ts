// The master volume, always at hand: a round knob at the left edge that unfolds into a slider, in the metal and bronze
// of the game's menus. The port's own; the original has only the three sliders of its options.
import { settings, type SettingsStore } from '../settings.js';

const STYLE = `
#volume { position: fixed; left: 8px; top: 140px; z-index: 2147483000; display: flex; align-items: center; user-select: none;
  font: 600 14px "Verdana", sans-serif; color: #241c12; }
#volume button { width: 40px; height: 40px; padding: 0; border-radius: 50%; cursor: pointer; display: grid; place-items: center;
  border: 3px solid #7a5a34; background: radial-gradient(circle at 35% 30%, #f2efea, #9a938a 60%, #5d574f);
  box-shadow: 0 0 0 1px #2a1d0e, 0 2px 6px #000a, inset 0 1px 2px #fff9; }
#volume button:hover, #volume button:focus-visible { border-color: #c99a55; outline: none; }
#volume svg { width: 22px; height: 22px; fill: #2b2318; }
#volume .bar { display: flex; align-items: center; gap: 8px; height: 30px; margin-left: -10px; padding: 0 12px 0 18px;
  border: 2px solid #7a5a34; border-left: 0; border-radius: 0 15px 15px 0; order: 1;
  background: linear-gradient(#d9d3cc, #a89f97 45%, #8d847c 55%, #b9b1a9); box-shadow: 0 2px 6px #000a, inset 0 1px 0 #fff9; }
#volume .bar[hidden] { display: none; }
#volume button { position: relative; z-index: 1; }
#volume input { appearance: none; width: 130px; height: 10px; margin: 0; border-radius: 5px; border: 1px solid #3a2c1a; cursor: pointer;
  background: linear-gradient(90deg, #f0d469 var(--at), #2b2620 var(--at)); }
#volume input::-webkit-slider-thumb { appearance: none; width: 16px; height: 20px; border-radius: 5px; border: 2px solid #6b4d2a;
  background: linear-gradient(#f4f1ec, #8f877e); }
#volume input::-moz-range-thumb { width: 12px; height: 16px; border-radius: 5px; border: 2px solid #6b4d2a; background: linear-gradient(#f4f1ec, #8f877e); }
#volume output { min-width: 3ch; text-align: right; }
`;

const SPEAKER = 'M3 9v6h4l5 5V4L7 9H3z';
const WAVES = 'M15 8.5a4.5 4.5 0 0 1 0 7v-2a2.6 2.6 0 0 0 0-3zM15 4a8.5 8.5 0 0 1 0 16v-2a6.5 6.5 0 0 0 0-12z';
const MUTED = 'M15 9l2 2 2-2 1.5 1.5-2 1.5 2 1.5L19 15l-2-2-2 2-1.5-1.5 2-1.5-2-1.5z';

export function mountVolume(store: SettingsStore = settings): void {
  const style = document.createElement('style');
  style.textContent = STYLE;
  const root = document.createElement('div');
  root.id = 'volume';
  root.innerHTML = `<button type="button" aria-label="Volume" aria-expanded="false" title="Volume">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SPEAKER}"/><path/></svg></button>
    <div class="bar" hidden><input type="range" min="0" max="100" step="5" aria-label="Volume"><output></output></div>`;
  const button = root.querySelector('button')!;
  const icon = root.querySelectorAll('path')[1]!;
  const bar = root.querySelector<HTMLDivElement>('.bar')!;
  const input = root.querySelector('input')!;
  const output = root.querySelector('output')!;

  const open = (yes: boolean): void => {
    bar.hidden = !yes;
    button.setAttribute('aria-expanded', String(yes));
  };
  button.addEventListener('click', () => open(Boolean(bar.hidden)));
  input.addEventListener('input', () => store.update({ volume: Number(input.value) }));
  // After the mouse the keys belong to the game again.
  input.addEventListener('pointerup', () => input.blur());
  button.addEventListener('pointerup', () => button.blur());
  // The arrow keys move the slider, not the weapon.
  root.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') open(false);
  });
  root.addEventListener('keyup', (e) => e.stopPropagation());
  document.addEventListener('pointerdown', (e) => { if (!root.contains(e.target as Node)) open(false); });
  store.follow((s) => {
    input.value = String(s.volume);
    input.style.setProperty('--at', `${s.volume}%`);
    output.textContent = `${s.volume}`;
    icon.setAttribute('d', s.volume === 0 ? MUTED : WAVES);
  });
  document.head.append(style);
  document.body.append(root);
}
