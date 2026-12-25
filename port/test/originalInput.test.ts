// The rest of the original's input (P8.5ma): placing ends without Shift, the last shot's aim, the weapon list order.
// Synthetic terrain and shots only.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { castleGridToWorld } from '../src/castles.js';
import { FLAG_COUNT, HEIGHT_COUNT } from '../src/collision.js';
import {
  HUMAN, castleOf, fireWeapon, lastShotAim, newGame, tickGame, weaponList, weaponsOf, type Game,
} from '../src/play.js';
import type { ShotTables } from '../src/shotPhysics.js';
import { NO_ELEVATION, barrel } from '../src/sim/state.js';
import { MatchControls } from '../src/ui/matchControls.js';

const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
const flat = () => ({ heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) });
const BARN = 18, WINDMILL = 25;
const game = (): Game => {
  const g = newGame(flat(), shots);
  castleOf(g, 1).rules = { ...castleOf(g, 1).rules, buildings: 0 };
  castleOf(g, HUMAN).wealth.gold = 30000;
  return g;
};

const placingType = (controls: MatchControls): number | undefined => controls.placing?.type;

/** Chooses the first place where the piece fits. */
function choosePlace(g: Game, controls: MatchControls): void {
  for (let b = 0; b < 32; b++) {
    for (let c = 0; c < 24; c++) {
      controls.point(castleGridToWorld(castleOf(g, HUMAN).start, b + 1, c + 1));
      if (controls.placing!.at && controls.marks().at(-1)!.colour[1] === 1) return;
    }
  }
  assert.fail('no free place');
}

test('placing ends after one piece, goes on with Shift, and ends when no other can be ordered', () => {
  const g = game();
  const controls = new MatchControls(g);
  controls.startPlacing(BARN);
  choosePlace(g, controls);
  assert.deepEqual(controls.confirm(), { ok: true });
  assert.equal(controls.placing, undefined, 'one piece without Shift');
  controls.startPlacing(BARN);
  choosePlace(g, controls);
  assert.deepEqual(controls.confirm(true), { ok: true });
  assert.equal(placingType(controls), BARN, 'Shift goes on');
  const { sim } = g.match;
  (sim.inputs.rules as { buildingLimit: number }).buildingLimit = castleOf(g, HUMAN).liveBuildings + 2 + 3;
  choosePlace(g, controls);
  assert.deepEqual(controls.confirm(true), { ok: true });
  assert.equal(controls.placing, undefined, 'the limit is reached');
  (sim.inputs.rules as { buildingLimit: number }).buildingLimit = 199;
});

test('a Windmühle ends placing even with Shift', () => {
  const g = game();
  const controls = new MatchControls(g);
  controls.startPlacing(WINDMILL);
  choosePlace(g, controls);
  assert.deepEqual(controls.confirm(true), { ok: true });
  assert.equal(controls.placing, undefined);
});

test('the weapon list runs from the newest weapon to the oldest', () => {
  const g = game();
  const list = weaponList(g).map((w) => w.slot);
  assert.deepEqual(list, castleOf(g, HUMAN).weaponOrder);
  assert.deepEqual([...list].reverse(), weaponsOf(g).map((w) => w.slot), 'the newest first, not by slot');
});

test('aiming back takes the last shot; before it, the first heading and power', () => {
  const g = game();
  const slot = weaponList(g)[0]!.slot;
  const castle = castleOf(g, HUMAN), w = castle.weapons[slot]!;
  const first = { heading: w.heading, elevation: w.elevation, power: w.power };
  assert.deepEqual(w.lastShot, { heading: first.heading, elevation: NO_ELEVATION, power: first.power });
  w.wantElevation = 30;
  // The button keeps the elevation, the key takes the empty field as it stands.
  assert.deepEqual(lastShotAim(g, slot, 'button'), { ...barrel(castle, { ...w, elevation: 30 }), power: first.power });
  assert.deepEqual(lastShotAim(g, slot, 'key'), { ...barrel(castle, { ...w, elevation: NO_ELEVATION }), power: first.power });
  w.wantElevation = first.elevation;

  tickGame(g, 40);
  const aim = { ...barrel(castle, { ...w, heading: (first.heading + 20) % 720 }), power: first.power - 3 };
  assert.deepEqual(fireWeapon(g, slot, aim), { ok: true });
  tickGame(g, 200);
  assert.deepEqual([w.lastShot.heading, w.lastShot.power], [(first.heading + 20) % 720, first.power - 3]);
  w.heading = 0;
  w.power = 9;
  assert.deepEqual(lastShotAim(g, slot, 'key'), aim);
});
