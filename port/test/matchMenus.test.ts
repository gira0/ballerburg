import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLAG_COUNT, HEIGHT_COUNT } from '../src/collision.js';
import { FIRST_RESEARCH } from '../src/cpuPlannerTables.js';
import { HUMAN, castleOf, freshEvents, isOver, newGame, tickGame, type Game } from '../src/play.js';
import type { ShotTables } from '../src/shotPhysics.js';
import { hashSim } from '../src/sim/hash.js';
import { giveOrder } from '../src/sim/orders.js';
import { SPELL, SPELLS } from '../src/spells.js';
import { effectsText, enemiesOf, magicView, paintMagic, pressMagic } from '../src/ui/magicMenu.js';
import { buyMenu } from '../src/ui/matchControls.js';
import { pressResearch, researchView } from '../src/ui/researchMenu.js';

// Synthetic terrain and shots only (flat ground, no game bytes). The castles are the placeholders, without the two buildings.
const terrain = { heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) };
const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
const GENIUS = 0x1a, MAGE = 0x1b;
const DOUBLE_CANNON = 0x5d, FIRE_BALLISTA = 0x62;

/** A match whose player has gold and the finished buildings, and whose CPU does nothing. */
function game(...buildings: number[]): Game {
  const g = newGame(terrain, shots, 3);
  const me = castleOf(g, HUMAN);
  me.wealth.gold = 1900;
  for (const w of castleOf(g, 1).weapons) if (w) [w.state, w.countdown] = [2, 4000];
  for (const [i, type] of buildings.entries()) {
    assert.equal(giveOrder(g.match.sim, HUMAN, { k: 'build', type, b: 28, c: 1 + 4 * i }), undefined);
  }
  tickGame(g, 16 * 45);
  me.wealth.gold = 1900;
  freshEvents(g);
  return g;
}
const texts = (rows: readonly { text: string }[]): string[] => rows.map((r) => r.text);

test('without the buildings the menus say what is missing, and in Action they are away', () => {
  const g = game();
  assert.deepEqual(magicView(g, 1), { state: 'You need a Magierturm.', rows: [], targets: [{ side: 1, name: 'CPU' }] });
  assert.deepEqual(researchView(g), { state: 'You need a Universalgenie.', rows: [] });
  Object.assign(g.match.sim.inputs.rules, { action: true });
  assert.equal(magicView(g, 1), undefined);
  assert.equal(researchView(g), undefined);
});

test('the magic menu learns, cancels, casts and follows the rest', () => {
  const g = game(MAGE);
  const { magician } = g.match.sim.magic.players[HUMAN]!;
  assert.equal(magicView(g, 1)!.state, 'Your magician is ready.');
  assert.deepEqual(magicView(g, 1)!.rows.map((r) => r.key), [String(SPELL.RAIN), 'learn']);

  assert.equal(pressMagic(g, 'learn', 1).result.ok, true);
  assert.match(magicView(g, 1)!.state, /learns a new spell: 30 s/);
  assert.deepEqual(magicView(g, 1)!.rows.map((r) => [r.key, r.blocked !== undefined]), [[String(SPELL.RAIN), true], ['stop', false]]);
  assert.equal(pressMagic(g, 'stop', 1).result.ok, true);
  assert.equal(magicView(g, 1)!.state, 'Your magician is ready.');

  pressMagic(g, 'learn', 1);
  tickGame(g, 31 * 16);
  assert.equal(magicView(g, 1)!.rows.filter((r) => /^\d+$/.test(r.key)).length, 2);
  assert.ok(freshEvents(g).some((line) => line.startsWith('Your magician has learnt ')));

  assert.deepEqual(pressMagic(g, String(SPELL.RAIN), 1), { result: { ok: true }, done: 'Regenzauber: 300 gold.' });
  assert.match(magicView(g, 1)!.state, /rests: 60 s left/);
  assert.equal(pressMagic(g, String(SPELL.RAIN), 1).result.reason, 'Your magician is resting.');
  tickGame(g, 0x40 + 70); // it rains from the fourth second on
  assert.match(effectsText(g), /^Rain/);
  assert.equal(magician.spell, SPELL.RAIN);
});

test('every spell can be cast from the menu, and its effect shows', () => {
  const want: Partial<Record<number, RegExp>> = {
    [SPELL.SHIELD]: /Shields: You against stones\./, [SPELL.METAL_SHIELD]: /Shields: You against guns\./, [SPELL.RAIN]: /Rain/,
    [SPELL.FOG]: /Fog\./, [SPELL.STORM]: /Storm\./, [SPELL.ROYAL_SHIELD]: /Shields: You/, [SPELL.HELL_SPRINGS]: /Lava craters: CPU \d/,
  };
  for (const { id, queen, name, target } of SPELLS) {
    const g = game(MAGE);
    const { sim } = g.match;
    sim.magic.players[HUMAN]!.magician.known = 1 << (id - 0x6e);
    sim.magic.players[HUMAN]!.queen = queen ?? 0;
    sim.magic.players[1]!.queen = ((queen ?? 0) + 1) & 3;
    const { rows } = magicView(g, 1)!;
    assert.equal(rows.find((r) => r.key === String(id))?.blocked, undefined, name);
    assert.ok(target !== 'directed' || magicView(g, undefined)!.rows[0]!.blocked === 'Choose an enemy castle.');
    assert.equal(pressMagic(g, String(id), 1).result.ok, true, name);
    tickGame(g, 0x40 + 100);
    const text = effectsText(g);
    if (want[id]) assert.match(text, want[id]!, name);
    else assert.equal(text, '', name);
    if (isOver(g)) continue;
    let marks = 0;
    paintMagic({ fillStyle: '', strokeStyle: '', lineWidth: 0, fillRect: () => { marks += 1; }, beginPath() {}, arc() {}, stroke() { marks += 1; } }, g);
    assert.equal(marks > 0, /Shields|craters/.test(text), name);
  }
});

test('the research menu shows what comes next, and cancelling gives half the price back', () => {
  const g = game(GENIUS);
  const me = castleOf(g, HUMAN);
  me.rules.research = 0xf177f;
  me.research = 0;
  me.wealth.gold = 700;
  const names = (): string[] => texts(researchView(g)!.rows).map((t) => t.split(',')[0]!);
  assert.deepEqual(names(), ['Splitterschutz', 'Feuerschutz', 'Zielgenauigkeit', 'Langer Fritz', 'Heiße Gina', 'Doppelkanone', 'Feuerballista',
    'Zeppelin', 'Raketenwerfer II', 'Waffenausbau I', 'Mauerausbau']);
  const poor = researchView(g)!.rows.filter((r) => r.blocked).map((r) => r.text.split(',')[0]);
  assert.ok(poor.includes('Doppelkanone') && !poor.includes('Mauerausbau'));
  me.wealth.gold = 1900;
  assert.equal(buyMenu(g).some((b) => b.type === 0x2f), false, 'the Doppelkanone is not known');

  assert.equal(pressResearch(g, String(DOUBLE_CANNON)).result.ok, true);
  assert.match(researchView(g)!.state, /^Doppelkanone: \d+ s left/);
  assert.ok(researchView(g)!.rows.every((r) => (r.blocked === undefined) === (r.key === 'stop')));
  tickGame(g, 3);
  const { gold } = me.wealth;
  assert.deepEqual(pressResearch(g, 'stop'), { result: { ok: true }, done: 'Research cancelled: Doppelkanone, 400 gold back.' });
  tickGame(g, 1);
  tickGame(g, 1);
  assert.ok(me.wealth.gold >= gold + 400 && me.wealth.gold < gold + 440, `${gold} to ${me.wealth.gold}`);
  assert.equal(researchView(g)!.state, 'Your Universalgenie is free.');

  assert.equal(pressResearch(g, String(DOUBLE_CANNON)).result.ok, true);
  tickGame(g, 16 * 31);
  assert.ok(freshEvents(g).includes('Doppelkanone: research done.'));
  assert.equal(buyMenu(g).some((b) => b.type === 0x2f), true);
  assert.ok(!names().includes('Doppelkanone'));
  me.research |= 1 << (FIRE_BALLISTA - FIRST_RESEARCH);
  assert.ok(!names().includes('Feuerballista'));
});

test('looking at the menus does not change the match', () => {
  const g = game(MAGE, GENIUS);
  const before = hashSim(g.match.sim);
  magicView(g, 1);
  researchView(g);
  effectsText(g);
  assert.deepEqual(enemiesOf(g), [1]);
  assert.equal(hashSim(g.match.sim), before);
});
