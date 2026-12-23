// What a castle looks like: plateau words to placed models (P8.4f), after FUN_00449a90 (buildings), FUN_0044a8b0
// (weapons), FUN_0044a2a0 and FUN_0044af70 (attached parts). Render units: 20 per terrain cell, y down.
import { castleGridToWorld, type CastleStart } from '../castles.js';
import { type RenderTables } from './exeTables.js';
import { WORLD_PER_UNIT } from './terrainMesh.js';

/** One entry of a castle: a building or weapon type at a cell of the castle's 32 x 24 grid, with quarter turns. */
export interface CastleItem {
  readonly type: number;
  readonly x: number;
  readonly y: number;
  readonly turn: number;
}

/** A castle as the 3D view takes it. Independent of the match code. */
export interface CastleInput {
  readonly player: number;
  readonly start: CastleStart;
  readonly items: readonly CastleItem[];
}

/** 3 x 4 matrix, row-major: rotation and translation of a model. */
export type Placement = readonly number[];

export interface PlacedModel {
  /** Path in Main.cpr, lower case, with backslashes. */
  readonly model: string;
  readonly at: Placement;
  /** Flat picture on the ground under a building. */
  readonly decal: boolean;
}

/** Types from here on are weapons. */
export const FIRST_WEAPON = 0x22;
/** Types up to here are walls and towers: a weapon on one stands on its top. */
const LAST_WALL = 14;

const B = 'objects\\buildings\\', O = 'objects\\objects\\', G = 'objects\\groundplanes\\';

/** Building models by type (store order of FUN_00431ae0, notes/P4.6f-object-type-names.md). 14 and 23 have none. */
const BUILDINGS: Readonly<Record<number, string>> = {
  0: 'mauerklein_0_z0', 1: 'mauerklein_1_z0', 2: 'mauerklein_2a_z0', 3: 'mauerklein_2b_z0', 4: 'mauerklein_3_z0',
  5: 'mauerklein_4_z0', 6: 'mauergross_0_z0', 7: 'mauergross_1_z0', 8: 'mauergross_2a_z0', 9: 'mauergross_2b_z0',
  10: 'mauergross_3_z0', 11: 'mauergross_4_z0', 12: 'turmklein_z0', 13: 'turmgross_z0', 15: 'burgtor_z0',
  16: 'lavakrater', 17: 'superwaffe', 18: 'bauernhaus_z0', 19: 'kneipe_z0', 20: 'steinmetz_z0', 21: 'pulverfabrik_z0',
  22: 'schmiede_z0', 24: 'schatzkammer_z0', 25: 'windmuehle_z0', 26: 'erfinder_z0', 27: 'magierturm_z0', 28: 'statue_z0',
  29: 'palast_z0',
};

/** Ground pictures by type (table 0x221d3c0, filled at 0x435037..0x435109). */
const GROUND: Readonly<Record<number, string>> = {
  16: 'lavafeld', 17: 'superwaffe', 18: 'bauernhaus', 19: 'kneipe', 20: 'steinmetz', 21: 'pulverfabrik', 22: 'schmiede',
  24: 'schatzkammer', 25: 'windmuehle', 26: 'erfinder', 27: 'magierturm', 28: 'statue', 29: 'palast',
  0x1f: 'hoellenorgel', 0x20: 'trebuchet',
};

/** Weapons that bring a ground picture as a building entry of their own (FUN_00406730). */
const WEAPON_GROUND: Readonly<Record<number, number>> = {
  0x22: 0x1f, 0x23: 0x1f, 0x24: 0x1f, 0x25: 0x1f, 0x26: 0x20, 0x2d: 0x20, 0x31: 0x20, 0x32: 0x20,
};

interface Part {
  readonly model: string;
  readonly at: readonly [number, number, number];
  /** Turn about the x axis (raises a barrel) and the z axis, radians. */
  readonly rx?: number;
  readonly rz?: number;
  readonly parts?: readonly Part[];
}
const part = (model: string, x: number, y: number, z: number, more: Omit<Part, 'model' | 'at'> = {}): Part =>
  ({ model, at: [x, y, z], ...more });

const FLAG = B + 'flagge_frame00';
/** The parts FUN_0044a2a0 hangs on a building. */
const BUILDING_PARTS: Readonly<Record<number, readonly Part[]>> = {
  15: [part(FLAG, 0, -26, 0)],
  24: [part(FLAG, 0, -2.99, 0)],
  25: [part(`${B}windmuehle_spitze_z0`, 0, 0, 0, { parts: [part(`${B}windrad_z0`, 0, -12.291, -4.327)] })],
  27: [part(`${B}diamant`, 0, 0, 0)],
  29: [part(FLAG, -3.7, -24.85, 5.16)],
};

/** Weapon models and the parts FUN_0044af70 hangs on them, at rest and loaded. */
const WEAPONS: Readonly<Record<number, { readonly body: string; readonly rx?: number; readonly parts: readonly Part[] }>> = {
  0x22: { body: 'katapult_gestell', parts: [
    part(`${O}katapult_drehachse`, 0, -1.07, 0.338), part(`${O}katapult_drehkranz`, 0, -0.273, -1.485),
    part(`${O}katapult_balken`, 0, -1.07, 0.336, { parts: [part(`${O}stein1`, 0, 0.4, -2.4)] })] },
  0x23: { body: 'feuerkatapult_gestell', parts: [
    part(`${O}feuerkatapult_drehachse`, 0, -1.07, 0.338), part(`${O}feuerkatapult_drehkranz`, 0, -0.273, -1.485),
    part(`${O}feuerkatapult_balken`, 0, -1.07, 0.336, { parts: [part(`${O}flammentopf`, 0, 0.4, -2.4)] })] },
  0x24: { body: 'langerfritz_gestell', parts: [
    part(`${O}langerfritz_drehkranz`, 0, -1.863, -0.03),
    part(`${O}langerfritz_balken`, 0.022, -2.9, 2.007, { parts: [part(`${O}stein1`, 0, 0.5, -3.8),
      part(`${O}stein1`, 0, 0.8, -4.55), part(`${O}stein1`, 0, 1.2, -5.3)] })] },
  0x25: { body: 'heissegina_gestell', parts: [
    part(`${O}heissegina_drehkranz`, 0, -1.04, -0.489),
    part(`${O}heissegina_balken`, 0, 0.066, 2.691, { parts: [part(`${O}flammentopf`, 0, -0.95, -5.74)] })] },
  0x26: { body: 'trebuchet_gestell', parts: [
    part(`${O}trebuchet_drehkranz`, 0, -1.436, 1.76),
    part(`${O}trebuchet_balken`, 0, -5.779, 1.76, { parts: [part(`${O}stein1`, 0.14, 3.64, -6.35),
      part(`${O}stein1`, -0.27, 3.41, -6.04), part(`${O}stein1`, 0.12, 3.4, -5.97), part(`${O}stein1`, -0.21, 3.47, -6.48),
      part(`${O}stein1`, -0.05, 3.06, -6.31), part(`${O}trebuchet_kiste`, 0, -1.3, 2.04)] })] },
  0x2b: { body: 'ballista_gestell', parts: [part(`${O}ballista_schlitten`, 0, -1.58, 0, { parts: [
    part(`${O}ballista_drehkreuz`, 0, 0, -1.52),
    part(`${O}ballista_haken`, 0, -0.1, -0.8, { parts: [part(`${O}ballista_geschoss`, 0, 0, 1.34)] })] })] },
  0x2c: { body: 'feuerballista_gestell', parts: [part(`${O}feuerballista_schlitten`, 0, -1.58, 0, { parts: [
    part(`${O}feuerballista_drehkreuz`, 0, 0, -1.52),
    part(`${O}feuerballista_haken`, 0, -0.1, -0.8, { parts: [part(`${O}ballista_geschoss`, 0, 0, 1.34)] })] })] },
  0x2d: { body: 'atlantischeballista_grundkoerper', parts: [
    part(`${O}atlantischeballista_rad1`, -0.627, -0.68, -2.593), part(`${O}atlantischeballista_rad2`, 0.627, -0.68, -2.593),
    part(`${O}atlantischeballista_rad3`, 0.627, -0.68, 2.126), part(`${O}atlantischeballista_rad4`, -0.627, -0.68, 2.126),
    part(`${O}atlantischeballista_schiene`, 0, -1.33, -2.05, { rx: 0.13, parts: [
      part(`${O}atlantischeballista_drehkranz`, 0, -0.15, 0.43),
      part(`${O}atlantischeballista_schlitten`, 0, -0.13, -0.5, { parts: [
        part(`${O}atlantischeballista_geschoss`, -0.28, -0.28, 3.04),
        part(`${O}atlantischeballista_geschoss`, -0.1, -0.28, 3.04, { rz: 4 }),
        part(`${O}atlantischeballista_geschoss`, 0.1, -0.28, 3.04, { rz: 2 }),
        part(`${O}atlantischeballista_geschoss`, 0.28, -0.28, 3.04, { rz: 0.8 })] })] })] },
  0x2e: { body: 'kanone_gestell', parts: [part(`${O}kanone_drehkranz`, 0, -0.996, 0.042),
    part(`${O}kanone_rohr`, 0, -0.994, 0.042, { rx: 0.36 })] },
  0x2f: { body: 'doppelkanone_gestell', parts: [part(`${O}doppelkanone_rohr`, 0, -0.9, 0, { rx: 0.36 })] },
  0x30: { body: 'raketenwerfermkii_plattform', parts: [part(`${O}raketenwerfermkii_gefaess`, 0, -1.489, -0.02, { rx: 1.1,
    parts: [part(`${O}raketemkii`, 0, 0, 0.3)] })] },
  0x31: { body: 'dickeluise_gestell', parts: [part(`${O}dickeluise_drehrad`, 1.5, -1.82, 0.06),
    part(`${O}dickeluise_rohr`, 0, -1.82, 0.06, { rx: 0.56 })] },
  0x32: { body: 'hoellenorgel_gestell', rx: 0.3, parts: [part(`${O}hoellenorgel_raeder`, 0, -1.27, -0.28),
    ...[0, 1.2566, 2.5133, 3.7699, 5.0265].map((rz) => part(`${O}hoellenorgel_kanone`, 0, -2.219, 2.8, { rz }))] },
  0x33: { body: 'raketenwerfer_gestell', parts: [part(`${O}raketenwerfer_drehkranz`, 0, -1.244, 0),
    part(`${O}raketenwerfer_gefaess`, 0, -1.244, 0, { rx: 1.1, parts: [part(`${O}rakete`, 0, 0, 0.3)] })] },
  0x34: { body: 'zeppelin_gondel', parts: [
    part(`${O}zeppelin_hoehenruderl`, 1.5, -4.455, -7.145), part(`${O}zeppelin_hoehenruderr`, -1.5, -4.455, -7.145),
    part(`${O}zeppelin_seitenruderu`, 0, -2.936, -7.133), part(`${O}zeppelin_seitenrudero`, 0, -6.2, -7.152),
    part(`${O}zeppelin_ballon`, 0, -4.36, -1.245), part(`${O}zeppelin_propeller`, 1.45, -0.445, -0.78),
    part(`${O}zeppelin_propeller`, -1.45, -0.445, -0.78)] },
};

function multiply(a: Placement, b: Placement): Placement {
  const out: number[] = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      let sum = c === 3 ? a[4 * r + 3]! : 0;
      for (let k = 0; k < 3; k++) sum += a[4 * r + k]! * b[4 * k + c]!;
      out.push(sum);
    }
  }
  return out;
}

const cs = (a: number): [number, number] => [Math.cos(a), Math.sin(a)];
function place(x: number, y: number, z: number): Placement { return [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z]; }
function turnX(a: number): Placement { const [c, s] = cs(a); return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]; }
function turnY(a: number): Placement { const [c, s] = cs(a); return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]; }
function turnZ(a: number): Placement { const [c, s] = cs(a); return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]; }

function addParts(out: PlacedModel[], parent: Placement, parts: readonly Part[]): void {
  for (const p of parts) {
    let at = multiply(parent, place(...p.at));
    if (p.rx) at = multiply(at, turnX(p.rx));
    if (p.rz) at = multiply(at, turnZ(p.rz));
    out.push({ model: `${p.model}.7do`, at, decal: false });
    if (p.parts) addParts(out, at, p.parts);
  }
}

/** Where a castle entry stands: its centre in render units on the castle ground, turned with the castle. */
function itemPlace(castle: CastleInput, item: CastleItem, size: number, y: number): Placement {
  const [x, z] = castleGridToWorld(castle.start, item.x + size / 2, item.y + size / 2);
  return multiply(place(x / WORLD_PER_UNIT, y, z / WORLD_PER_UNIT), turnY(((item.turn + castle.start.type) & 3) * Math.PI / 2));
}

export interface CastleScene {
  readonly models: PlacedModel[];
  /** Entries without a known model (types 14 and 23 and anything past 0x34), by type. */
  readonly unknown: ReadonlyMap<number, number>;
}

/** All models of a castle whose ground lies at `ground` (y, down, render units; the height at its start cell). */
export function castleScene(castle: CastleInput, ground: number, tables: Pick<RenderTables, 'sizes' | 'wallHeights'>): CastleScene {
  const models: PlacedModel[] = [];
  const unknown = new Map<number, number>();
  const sizeOf = (type: number): number => {
    const n = tables.sizes[type];
    if (n === undefined) throw new RangeError(`no footprint for type ${type}`);
    return n;
  };
  const decal = (item: CastleItem, type: number): void => {
    const name = GROUND[type];
    if (name) models.push({ model: `${G}${name}_groundplane.7do`, at: itemPlace(castle, item, sizeOf(type), ground), decal: true });
  };
  const wallUnder = (item: CastleItem): CastleItem | undefined => castle.items.find((b) => {
    const n = b.type <= LAST_WALL ? sizeOf(b.type) : 0;
    return item.x >= b.x && item.x < b.x + n && item.y >= b.y && item.y < b.y + n;
  });
  for (const item of castle.items) {
    const weapon = WEAPONS[item.type], building = BUILDINGS[item.type];
    if (weapon) {
      const wall = wallUnder(item);
      const y = ground - (wall ? tables.wallHeights[wall.type]! / WORLD_PER_UNIT : 0);
      // A weapon's own turn is not used: at rest it looks along the castle (FUN_0044a8b0).
      let at = itemPlace(castle, { ...item, turn: 0 }, sizeOf(item.type), y);
      if (weapon.rx) at = multiply(at, turnX(weapon.rx));
      models.push({ model: `${O}${weapon.body}.7do`, at, decal: false });
      addParts(models, at, weapon.parts);
      const plane = WEAPON_GROUND[item.type];
      if (plane !== undefined) decal(item, plane);
    } else if (building) {
      const at = itemPlace(castle, item, sizeOf(item.type), ground);
      models.push({ model: `${B}${building}.7do`, at, decal: false });
      addParts(models, at, BUILDING_PARTS[item.type] ?? []);
      decal(item, item.type);
    } else {
      unknown.set(item.type, (unknown.get(item.type) ?? 0) + 1);
    }
  }
  return { models, unknown };
}

const NO_PLATEAU = 255;
/** Offset of the four plateau ids in a level record (Lv*.odn). */
const PLATEAU_IDS = 0xac;

/** The words of a plateau list: type, cell and quarter turns; 0xffffffff ends it, 0xfffffffe is skipped. */
export function parsePlateau(b: Uint8Array): CastleItem[] {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const items: CastleItem[] = [];
  for (let p = 0; p + 4 <= b.length; p += 4) {
    const w = v.getUint32(p, true);
    if (w === 0xffffffff) return items;
    if (w !== 0xfffffffe) items.push({ type: (w >>> 16) & 0x3f, x: (w >>> 10) & 0x1f, y: (w >>> 4) & 0x1f, turn: w & 3 });
  }
  throw new RangeError('plateau list has no end');
}

/** Level (byte 0) and plateau id per player (null: no castle) of a level record. */
export function parseLevelRecord(b: Uint8Array): { level: number; plateaus: (number | null)[] } {
  if (b.length < PLATEAU_IDS + 4) throw new RangeError('level record too short');
  return { level: b[0]!, plateaus: [...b.subarray(PLATEAU_IDS, PLATEAU_IDS + 4)].map((id) => (id === NO_PLATEAU ? null : id)) };
}
