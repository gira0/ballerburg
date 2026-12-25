// A plan of the player's castle on a flat canvas (P8.6ai), large enough for a finger: it shows what stands where and how
// damaged it is, and a press chooses a building or a place. Plain colours of the port's own, no game art.
import { castleGridToWorld } from '../castles.js';
import { fullDurability } from '../damage.js';
import { castleOf, pieceName, type Game } from '../play.js';
import { GRID_COLS, GRID_ROWS, footprint } from '../removal.js';
import type { PickedPlace } from '../render/matchScene.js';
import { TYPE_PALACE, cellCentre, type SimCastle } from '../sim/state.js';
import type { MatchControls } from './matchControls.js';

/** Pixels of the canvas per square of the castle's grid. */
export const PLAN_CELL = 20;
export const PLAN_SIZE: readonly [number, number] = [GRID_ROWS * PLAN_CELL, GRID_COLS * PLAN_CELL];

/** What lies under a point of the plan, given as shares of its width and height. */
export function planPlace(castle: SimCastle, side: number, x: number, y: number): PickedPlace | undefined {
  const b = x * GRID_ROWS, c = y * GRID_COLS;
  if (b < 0 || c < 0 || b >= GRID_ROWS || c >= GRID_COLS) return undefined;
  const cell = castle.cells[castle.cellGrid[Math.floor(b) * GRID_COLS + Math.floor(c)]!];
  if (!cell) return { at: castleGridToWorld(castle.start, b, c) };
  return { side, cell: castle.cells.indexOf(cell), at: cellCentre(cell) };
}

/** Green for a sound building, over yellow to red for one that falls. */
export const planColour = (durability: number, full: number): string =>
  `hsl(${Math.round(120 * Math.min(1, durability / Math.max(1, full)))} 45% 42%)`;

export function drawPlan(to: CanvasRenderingContext2D, game: Game, controls: MatchControls | undefined): void {
  const castle = castleOf(game, game.me), s = PLAN_CELL;
  const square = (b: number, c: number, size: number, rim = 1): void => to.fillRect(b * s + rim, c * s + rim, size * s - 2 * rim, size * s - 2 * rim);
  to.clearRect(0, 0, ...PLAN_SIZE);
  for (const cell of castle.cells) {
    if (!cell) continue;
    const size = footprint(cell.type) || 1;
    to.fillStyle = planColour(cell.durability, fullDurability(cell.type));
    square(cell.b, cell.c, size);
    if (cell.type !== TYPE_PALACE) continue;
    to.fillStyle = '#ffffffb0';
    square(cell.b, cell.c, size, size * s * 0.3);
  }
  to.fillStyle = '#10131a';
  for (const w of castle.weapons) if (w && !w.flight) square(w.b, w.c, footprint(w.type) || 1, 5);
  for (const { b, c, size, colour: [r, g, blue, a] } of controls?.marks() ?? []) {
    to.fillStyle = `rgb(${r * 255} ${g * 255} ${blue * 255} / ${a})`;
    square(b, c, size, 0);
    if (controls!.placing) continue;
    to.strokeStyle = '#ffd21f';
    to.lineWidth = 3;
    to.strokeRect(b * s + 1, c * s + 1, size * s - 2, size * s - 2);
  }
}

/** Calls `tap` and `hover` with what the pointer is on, and names it in the canvas's tooltip. */
export function mountPlan(canvas: HTMLCanvasElement, on: {
  game(): Game | null;
  tap(place: PickedPlace, pointer: string, shift: boolean): void;
  hover(place: PickedPlace | undefined): void;
}): void {
  [canvas.width, canvas.height] = PLAN_SIZE;
  const under = (e: MouseEvent): PickedPlace | undefined => {
    const game = on.game(), box = canvas.getBoundingClientRect();
    return game === null ? undefined
      : planPlace(castleOf(game, game.me), game.me, (e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height);
  };
  let pointer = 'mouse';
  canvas.addEventListener('pointerdown', (e) => { pointer = e.pointerType; });
  canvas.addEventListener('click', (e) => {
    const place = under(e);
    if (place) on.tap(place, pointer, e.shiftKey);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const place = under(e), game = on.game();
    const cell = place?.cell === undefined ? undefined : castleOf(game!, game!.me).cells[place.cell];
    canvas.title = cell ? `${pieceName(cell.type)} ${cell.durability}/${fullDurability(cell.type)}` : '';
    on.hover(place);
  });
  // Browsers send a leaving mouse some time after a tap too: the place that a finger chose stays.
  canvas.addEventListener('pointerleave', () => { if (pointer === 'mouse') on.hover(undefined); });
}
