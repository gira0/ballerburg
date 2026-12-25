import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { FLAG_COUNT, HEIGHT_COUNT } from '../src/collision.js';
import { castleOf, newGame, type Game } from '../src/play.js';
import type { RenderTables } from '../src/render/exeTables.js';
import { LEADS_TO, pieceSpot, previewMatrix, previewModels, type PreviewPiece } from '../src/render/previewModel.js';
import { cutOut } from '../src/render/previewPainter.js';
import type { ShotTables } from '../src/shotPhysics.js';
import type { LevelRecord } from '../src/campaign/levelRecord.js';
import { COUNTER_GROUP } from '../src/removal.js';
import { SPELL, SPELLS } from '../src/spells.js';
import {
  BUILDING_ROWS, CANCEL_TEXT, LEARN_TEXT, RESEARCH_TEXTS, SPELL_TEXTS, WEAPON_ROWS, asksForTarget, buyEntries, rivalsOf, type BuyPage,
} from '../src/ui/buildMenu.js';

// The rows, locks and preview places of the original, from tools_src/build_window_vectors.py. Its castles are made up.
interface Case {
  readonly page: BuyPage; readonly gold: number; readonly account: number; readonly research: number; readonly known: number;
  readonly queen: number; readonly researching: number; readonly learning: number; readonly mayResearch: number; readonly mayArm: number;
  readonly mayBuild: number; readonly mostFarms: number; readonly wallMinutes: number; readonly magicStart: number; readonly clock: number;
  readonly zeppelins: number; readonly counts: Readonly<Record<string, readonly [number, number]>>;
  readonly rows: readonly (readonly [row: number, locked: boolean])[];
}
type Place = readonly [x: number, y: number, z: number, lean: number];
interface Golden {
  readonly texts: Readonly<Record<BuyPage, readonly (readonly [text: number, cost: number])[]>>;
  readonly cases: readonly Case[];
  readonly places: {
    readonly buildings: Readonly<Record<string, Place>>; readonly weapons: Readonly<Record<string, Place>>;
    readonly bookAlone: Place; readonly book: Place; readonly chest: Place;
    readonly research: Readonly<Record<string, readonly [model: number, kind: number, at: Place]>>; readonly signs: readonly number[];
  };
}
const golden = JSON.parse(readFileSync(fileURLToPath(new URL('../../../tools_src/golden/build_window.json', import.meta.url)), 'utf8')) as Golden;

const terrain = { heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) };
const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
const SIDE = 0, ZEPPELIN = 0x34, TRAMPOLIN_TEXT = 0xc0;

/** The made-up castle of a case, in a match with a level record. */
function gameOf(c: Case): Game {
  const g = newGame(terrain, shots, 3);
  const { sim } = g.match, castle = castleOf(g, SIDE);
  Object.assign(sim.inputs.rules, { goals: { chapter: 1, records: [{} as LevelRecord] } });
  sim.clock = c.clock;
  Object.assign(castle.wealth, { gold: c.gold, account: c.account });
  castle.research = c.research;
  castle.researching = c.researching;
  castle.rules = { ...castle.rules, buildings: c.mayBuild, weapons: c.mayArm, research: c.mayResearch, bigWeapon: c.queen,
    maxFarms: c.mostFarms, wallMinutes: c.wallMinutes };
  for (const [type, [done, building]] of Object.entries(c.counts)) {
    castle.finished[COUNTER_GROUP[Number(type)]!] = done;
    castle.building[COUNTER_GROUP[Number(type)]!] = building;
  }
  // The original's list does not ask for the Universalgenie: the button that opens it does.
  castle.finished[COUNTER_GROUP[0x1a]!] = 1;
  const gun = castle.weapons.find((w) => w !== undefined)!;
  castle.weapons.splice(0, castle.weapons.length, ...(c.zeppelins > 0 ? [{ ...gun, type: ZEPPELIN }] : []));
  Object.assign(sim.magic.players[SIDE]!.magician, { known: c.known, research: c.learning });
  sim.magic.delay[SIDE] = 10 * c.magicStart;
  return g;
}

test('texts and prices of every row are those of the original', () => {
  const { texts } = golden;
  assert.deepEqual(WEAPON_ROWS.map(([type, text]) => [text, type]), texts.weapons);
  // A plain wall is bought with the number of its shape with towers at both ends.
  const shape = new Map([[0x00, 0x05], [0x06, 0x0b]]);
  assert.deepEqual(BUILDING_ROWS.map(([type, text]) => [text, shape.get(type) ?? type]), texts.buildings.filter(([text]) => text !== TRAMPOLIN_TEXT));
  assert.deepEqual([...SPELL_TEXTS, LEARN_TEXT, CANCEL_TEXT], texts.magic.map(([text]) => text));
  assert.deepEqual([...RESEARCH_TEXTS, CANCEL_TEXT], texts.research.map(([text]) => text));
});

for (const page of ['buildings', 'weapons', 'magic', 'research'] as const) {
  test(`the ${page} list has the rows and locks of the original in 60 castles`, () => {
    const cases = golden.cases.filter((c) => c.page === page);
    assert.equal(cases.length, 60);
    cases.forEach((c, n) => {
      const want = c.rows.map(([row, locked]) => [golden.texts[page][row]![0], locked]);
      assert.deepEqual(buyEntries(gameOf(c).match.sim, SIDE, page).map((e) => [e.text, e.locked]), want, `castle ${n}`);
    });
  });
}

test('in Action the lists are empty', () => {
  const g = newGame(terrain, shots, 3);
  Object.assign(g.match.sim.inputs.rules, { action: true });
  for (const page of ['buildings', 'weapons', 'magic', 'research'] as const) assert.deepEqual(buyEntries(g.match.sim, SIDE, page), []);
});

test('only directed spells ask for a castle, and only standing enemies can be chosen', () => {
  const asking = SPELLS.filter(({ id }) => asksForTarget(String(id))).map(({ id }) => id);
  // The original's table (0x482280) also has 0x78, which no match offers.
  assert.deepEqual(asking, [0x72, 0x73, 0x76, 0x77]);
  assert.equal(asksForTarget('learn'), false);
  const { sim } = newGame(terrain, shots, 3).match;
  assert.deepEqual([rivalsOf(sim, 0), rivalsOf(sim, 1)], [[1], [0]]);
  sim.castles[1]!.lost = true;
  assert.deepEqual(rivalsOf(sim, 0), []);
});

/** Where a model of a preview stands. */
const placeOf = (piece: PreviewPiece): number[] => {
  const { at } = previewModels(piece, 0, {} as RenderTables)[0]!;
  return [at[3]!, at[7]!, at[11]!, Math.asin(Math.abs(at[6]!))].map((v) => Math.round(v * 1e4) / 1e4);
};

test('previews stand where the original puts them', () => {
  const { places } = golden;
  for (const [type, at] of [...Object.entries(places.buildings), ...Object.entries(places.weapons)]) {
    assert.deepEqual([...pieceSpot(Number(type)) ?? [], 0.3], at, `type ${type}`);
  }
  assert.deepEqual([...pieceSpot(0x35)!, 0.3], places.chest);
  assert.deepEqual(placeOf({ kind: 'spell', id: 0 }), places.bookAlone);
  assert.deepEqual(placeOf({ kind: 'spell', id: SPELL.RAIN }), places.book);
  const OWN = 2;
  for (const [id, [model, kind, at]] of Object.entries(places.research)) {
    if (kind !== OWN) assert.equal(LEADS_TO.get(Number(id)), model, `research ${id}`);
    else assert.deepEqual(placeOf({ kind: 'research', id: Number(id) }), at, `research ${id}`);
  }
});

test('each spell shows its kind of sign over the book, and only the rings turn', () => {
  const signs = ['genereller_zauber', 'gezielter_zauber', 'koeniglicher_zauber'];
  golden.places.signs.forEach((sign, i) => {
    const early = previewModels({ kind: 'spell', id: 0x6e + i }, 0, {} as RenderTables);
    const late = previewModels({ kind: 'spell', id: 0x6e + i }, 1, {} as RenderTables);
    assert.ok(early[1]!.model.includes(signs[sign]!), `spell ${i}`);
    assert.deepEqual(late.map((m, k) => !m.at.every((v, j) => v === early[k]!.at[j])), [false, false, true, true, true]);
  });
});

test('the view matrix puts a point where the original draws it', () => {
  const box = [236, 154, 552, 366] as const;
  const m = previewMatrix(box);
  const [x, y, z] = [-10.3, -1.5, 80];
  const at = (row: number): number => m[row]! * x + m[4 + row]! * y + m[8 + row]! * z + m[12 + row]!;
  const px = box[0] + (box[2] * (at(0) / at(3) + 1)) / 2, py = box[1] + (box[3] * (1 - at(1) / at(3))) / 2;
  assert.ok(Math.abs(px - (512 + (1024 * x) / z)) < 1e-3, String(px));
  assert.ok(Math.abs(py - (384 + (1024 * y) / z)) < 1e-3, String(py));
});

test('cutting out turns two renders into colour and cover, the right way up', () => {
  // One pixel wide, two high; the lower one (first in the renders) is half covered by grey, the upper one empty.
  const model = new Uint8Array([50, 50, 50, 255, 0, 0, 0, 255]);
  const shape = new Uint8Array([127, 127, 127, 255, 255, 255, 255, 255]);
  const out = new Uint8ClampedArray(8);
  cutOut(model, shape, 1, 2, out);
  assert.deepEqual([...out], [0, 0, 0, 0, 100, 100, 100, 128]);
});
