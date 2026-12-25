// The style sheet of the game's battle screen (battleHud.ts), for every page that shows it.

const STYLE = `
.gamehud { position: absolute; left: 0; top: 0; transform-origin: 0 0; pointer-events: none; z-index: 1; user-select: none; -webkit-user-select: none;
  color: #ffeb9b; }
.gamehud div, .gamehud canvas, .gamehud button { position: absolute; }
.gamehud .group { left: 0; top: 0; width: 0; height: 0; }
.gamehud .top { left: calc(50% - 512px); }
.gamehud .bottom { left: calc(50% - 512px); top: calc(100% - 768px); }
.gamehud .compass { left: calc(100% - 1024px); }
.gamehud .right { left: calc(100% - 26px); width: 207px; pointer-events: auto; top: calc(100% - 768px); }
/* The entries slide one after the other, each along a quarter of a sine (0x45b450). */
.gamehud .right > button, .gamehud .left > button { transition: transform 256ms cubic-bezier(0.39, 0.575, 0.565, 1) var(--wait); }
.gamehud .right:hover > button, .gamehud .right:focus-within > button { transform: translateX(-182px); }
.gamehud .right:not(:hover, :focus-within) canvas, .gamehud .right button:disabled canvas { visibility: hidden; }
.gamehud .left { left: -182px; top: calc(100% - 768px); pointer-events: auto; }
.gamehud .left:hover > button, .gamehud .left:focus-within > button, .gamehud .left.open > button { transform: translateX(182px); }
/* Locked entries: their picture at half brightness, which the text must not take on. */
.gamehud .left > button.locked { background-image: none; cursor: default; }
.gamehud .left > button.locked::before { content: ''; position: absolute; inset: 0; z-index: -1; background-image: var(--sheet); background-position: inherit; filter: brightness(0.502); }
@media (prefers-reduced-motion: reduce) { .gamehud .right > button, .gamehud .left > button { transition: none; } }
.gamehud .stone { left: 0; top: calc(100% - 224px); width: 100%; height: 224px; background-position: center 0; pointer-events: auto; }
.gamehud .bottom > div, .gamehud .bottom > div > div { pointer-events: none; }
.gamehud .line { pointer-events: none; }
.gamehud .line.over, .gamehud button:enabled:hover:not(:active, .chosen, .locked) .line:not(.fixed) { display: none; }
.gamehud button:enabled:hover:not(:active, .chosen) .line.over { display: block; }
.gamehud button { margin: 0; padding: 0; border: 0; background-color: transparent; background-repeat: no-repeat; pointer-events: auto; cursor: pointer; }
.gamehud button:hover { filter: brightness(1.2); }
.gamehud button:active { filter: brightness(0.85); }
.gamehud button:disabled { filter: grayscale(1) brightness(0.65); cursor: default; }
.gamehud button.looks { background-position: var(--up); filter: none; }
.gamehud button.looks:hover { background-position: var(--over); }
.gamehud button.looks:active, .gamehud button.looks.chosen { background-position: var(--down); }
.gamehud button.looks:disabled { background-position: var(--off); }
.gamehud canvas { pointer-events: none; }
.gamehud canvas[data-hud$="Map"] { pointer-events: auto; cursor: crosshair; }
.gamehud .window { pointer-events: auto; }
`;

export function addHudStyle(): void {
  if (document.getElementById('hudStyle')) return;
  const style = document.createElement('style');
  style.id = 'hudStyle';
  style.textContent = STYLE;
  document.head.append(style);
}
