// What a castle looks like: plateau words to placed models (P8.4f), after FUN_00449a90 (buildings), FUN_0044a8b0
// (weapons), FUN_0044a2a0 and FUN_0044af70 (attached parts). Render units: 20 per terrain cell, y down.
// State that changes in a match (damage, building, aim, shots) comes in through CastleItem (P8.4fc to P8.4fe).
import { castleGridToWorld, type CastleStart } from '../castles.js';
import { FULL_DURABILITY } from '../damage.js';
import { constructionStage, damagedModel, damageStage, durabilityShare, RUIN_LIST, ruinOf, ruinTurnsWithBuilding,
  shadowModel } from './damageLooks.js';
import { type RenderTables } from './exeTables.js';
import { AT_REST, FLAG_PICTURES, STILL, weaponPose, type MotionState, type WeaponPose } from './motion.js';
import { WORLD_PER_UNIT } from './terrainMesh.js';

/**
 * One entry of a castle: a building or weapon type at a cell of the castle's 32 x 24 grid, with quarter turns. The
 * optional fields are its state in a match; without them it is whole, finished, loaded and looks straight ahead.
 */
export interface CastleItem {
  readonly type: number;
  readonly x: number;
  readonly y: number;
  readonly turn: number;
  /** Buildings: durability left, in the units of damage.ts (FULL_DURABILITY). */
  readonly durability?: number;
  /** Share of the building time still to go, 1 (just begun) to 0 (finished). A weapon only shows whether it is finished. */
  readonly unbuilt?: number;
  /** Only the ruin is left. */
  readonly destroyed?: boolean;
  /** Weapons: degrees turned from straight ahead (the aim order's direction). */
  readonly aim?: number;
  /** Ballistas: degrees of the aim order's elevation. The game shows other weapons always at the same angle. */
  readonly elevation?: number;
  /** Weapons: ticks since the last shot; leave it out for a weapon that has not fired. */
  readonly sinceShot?: number;
  /** Zeppelin and treasure chest: where they are, in place of the cell. */
  readonly flight?: Flight;
}

/** World units and y down as in the match; the heading counts from straight ahead of a castle of type 1. */
export interface Flight {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Degrees, 0 to 360. */
  readonly heading: number;
  readonly propellersOn: boolean;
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
  readonly layer: Layer;
  /** Brightness of a flash, 0..1. */
  readonly glow?: number;
  /** The castle of a ground picture or shadow: only the nearest castle shows them. */
  readonly side?: number;
}

/** Marks the ground pictures and shadows of a castle as its own. */
export const flatOf = (side: number, models: readonly PlacedModel[]): PlacedModel[] =>
  models.map((m) => (m.layer === 'ground' || m.layer === 'shadow' ? { ...m, side } : m));

/**
 * How a model is drawn: a flat picture on the ground under a building, a shadow already flattened onto the ground, a
 * solid model, windows lit at night, or a muzzle flash.
 */
export type Layer = 'ground' | 'shadow' | 'solid' | 'windows' | 'flash';

/** Types from here on are weapons. */
export const FIRST_WEAPON = 0x22;
/** Types up to here are walls and towers: a weapon on one stands on its top. */
const LAST_WALL = 14;

const B = 'objects\\buildings\\', O = 'objects\\objects\\', G = 'objects\\groundplanes\\', S = 'objects\\shadows\\';
const LIGHTS = 'objects\\lightobjects\\', ALIEN_LIGHTS = 'objects\\lightobjectsalien\\';
const GATE = 15, TREASURY = 24, WINDMILL = 25, MAGICIAN = 27, PALACE = 29;
/** Types with lit windows at night (tables 0x221d8c8 and 0x221d840). */
const LIT = [15, 18, 19, 20, 21, 22, 26, 27, 29];
/** Buildings without a shadow model: lava crater and super weapon. */
const NO_SHADOW = [16, 17];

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

/** The building entry under a weapon that brings no ground picture. */
const WEAPON_BASE = 30;
/** Weapons that bring a ground picture as a building entry of their own (FUN_00406730). */
const WEAPON_GROUND: Readonly<Record<number, number>> = {
  0x22: 0x1f, 0x23: 0x1f, 0x24: 0x1f, 0x25: 0x1f, 0x26: 0x20, 0x2d: 0x20, 0x31: 0x20, 0x32: 0x20,
};

/**
 * arm: swings with the shot; level: hangs on an arm and stays upright; drum and crank: wind the weapon back; string:
 * slides along its rail; ammo: gone until reloaded; flash: muzzle fire; barrel: one of the organ gun's.
 */
type Role = 'arm' | 'level' | 'drum' | 'crank' | 'string' | 'ammo' | 'flash' | 'barrel' | 'rail' | 'propeller';

interface Part {
  readonly model: string;
  readonly at: readonly [number, number, number];
  /** Turn about the x axis (raises a barrel) and the z axis, radians. */
  readonly rx?: number;
  readonly rz?: number;
  readonly role?: Role;
  /** Size of a flash across. */
  readonly width?: number;
  readonly parts?: readonly Part[];
}
const part = (model: string, x: number, y: number, z: number, more: Omit<Part, 'model' | 'at'> = {}): Part =>
  ({ model, at: [x, y, z], ...more });
/** Muzzle fire, `width` wide. */
const flash = (x: number, y: number, z: number, width: number): Part =>
  part('objects\\objects\\muendungsfeuer', x, y, z, { role: 'flash', width });

const flagModel = (picture: number): string => `${B}flagge_frame${String(Math.floor(picture)).padStart(2, '0')}`;
/** Where FUN_0044a2a0 hangs a flag, and the share of durability (in 256ths) from which it flies. */
const FLAGS: Readonly<Record<number, { readonly at: readonly [number, number, number]; readonly from: number }>> = {
  [GATE]: { at: [0, -26, 0], from: 0x80 },
  [TREASURY]: { at: [0, -2.99, 0], from: 0x80 },
  [PALACE]: { at: [-3.7, -24.85, 5.16], from: 0x9a },
};
/** Buildings with parts that move by themselves. */
export const SWAYING: ReadonlySet<number> = new Set([GATE, TREASURY, WINDMILL, MAGICIAN, PALACE]);
const SAILS_AT = [0, -12.291, -4.327] as const;

/**
 * Parts of weapons with a shadow (table 0x221d950). The fire catapult uses the shadows of the catapult, and small
 * weapons cast none.
 */
const WEAPON_SHADOWS = new Set(['katapult_gestell', 'katapult_drehachse', 'katapult_drehkranz', 'katapult_balken',
  'langerfritz_gestell', 'langerfritz_drehkranz', 'langerfritz_balken', 'heissegina_gestell', 'heissegina_drehkranz',
  'heissegina_balken', 'trebuchet_gestell', 'trebuchet_drehkranz', 'trebuchet_balken', 'trebuchet_kiste',
  'atlantischeballista_grundkoerper', 'dickeluise_gestell', 'dickeluise_drehrad', 'dickeluise_rohr',
  'hoellenorgel_gestell', 'hoellenorgel_raeder', 'hoellenorgel_kanone']);

/**
 * Weapon models and the parts FUN_0044af70 hangs on them, at rest and loaded. `role` names the parts that move after a
 * shot (FUN_0044f2a0).
 */
const WEAPONS: Readonly<Record<number, { readonly body: string; readonly rx?: number; readonly parts: readonly Part[] }>> = {
  0x22: { body: 'katapult_gestell', parts: [
    part(`${O}katapult_drehachse`, 0, -1.07, 0.338), part(`${O}katapult_drehkranz`, 0, -0.273, -1.485, { role: 'drum' }),
    part(`${O}katapult_balken`, 0, -1.07, 0.336, { role: 'arm', parts: [part(`${O}stein1`, 0, 0.4, -2.4, { role: 'ammo' })] })] },
  0x23: { body: 'feuerkatapult_gestell', parts: [
    part(`${O}feuerkatapult_drehachse`, 0, -1.07, 0.338), part(`${O}feuerkatapult_drehkranz`, 0, -0.273, -1.485, { role: 'drum' }),
    part(`${O}feuerkatapult_balken`, 0, -1.07, 0.336, { role: 'arm', parts: [part(`${O}flammentopf`, 0, 0.4, -2.4, { role: 'ammo' })] })] },
  0x24: { body: 'langerfritz_gestell', parts: [
    part(`${O}langerfritz_drehkranz`, 0, -1.863, -0.03, { role: 'drum' }),
    part(`${O}langerfritz_balken`, 0.022, -2.9, 2.007, { role: 'arm', parts: [part(`${O}stein1`, 0, 0.5, -3.8, { role: 'ammo' }),
      part(`${O}stein1`, 0, 0.8, -4.55, { role: 'ammo' }), part(`${O}stein1`, 0, 1.2, -5.3, { role: 'ammo' })] })] },
  0x25: { body: 'heissegina_gestell', parts: [
    part(`${O}heissegina_drehkranz`, 0, -1.04, -0.489, { role: 'drum' }),
    part(`${O}heissegina_balken`, 0, 0.066, 2.691, { role: 'arm', parts: [part(`${O}flammentopf`, 0, -0.95, -5.74, { role: 'ammo' })] })] },
  0x26: { body: 'trebuchet_gestell', parts: [
    part(`${O}trebuchet_drehkranz`, 0, -1.436, 1.76, { role: 'drum' }),
    part(`${O}trebuchet_balken`, 0, -5.779, 1.76, { role: 'arm', parts: [part(`${O}stein1`, 0.14, 3.64, -6.35, { role: 'ammo' }),
      part(`${O}stein1`, -0.27, 3.41, -6.04, { role: 'ammo' }), part(`${O}stein1`, 0.12, 3.4, -5.97, { role: 'ammo' }),
      part(`${O}stein1`, -0.21, 3.47, -6.48, { role: 'ammo' }),
      part(`${O}stein1`, -0.05, 3.06, -6.31, { role: 'ammo' }), part(`${O}trebuchet_kiste`, 0, -1.3, 2.04, { role: 'level' })] })] },
  0x2b: { body: 'ballista_gestell', parts: [part(`${O}ballista_schlitten`, 0, -1.58, 0, { role: 'rail', parts: [
    part(`${O}ballista_drehkreuz`, 0, 0, -1.52, { role: 'crank' }),
    part(`${O}ballista_haken`, 0, -0.1, -0.8, { role: 'string', parts: [part(`${O}ballista_geschoss`, 0, 0, 1.34, { role: 'ammo' })] })] })] },
  0x2c: { body: 'feuerballista_gestell', parts: [part(`${O}feuerballista_schlitten`, 0, -1.58, 0, { role: 'rail', parts: [
    part(`${O}feuerballista_drehkreuz`, 0, 0, -1.52, { role: 'crank' }),
    part(`${O}feuerballista_haken`, 0, -0.1, -0.8, { role: 'string', parts: [part(`${O}ballista_geschoss`, 0, 0, 1.34, { role: 'ammo' })] })] })] },
  0x2d: { body: 'atlantischeballista_grundkoerper', parts: [
    part(`${O}atlantischeballista_rad1`, -0.627, -0.68, -2.593), part(`${O}atlantischeballista_rad2`, 0.627, -0.68, -2.593),
    part(`${O}atlantischeballista_rad3`, 0.627, -0.68, 2.126), part(`${O}atlantischeballista_rad4`, -0.627, -0.68, 2.126),
    part(`${O}atlantischeballista_schiene`, 0, -1.33, -2.05, { rx: 0.13, parts: [
      part(`${O}atlantischeballista_drehkranz`, 0, -0.15, 0.43, { role: 'crank' }),
      part(`${O}atlantischeballista_schlitten`, 0, -0.13, -0.5, { role: 'string', parts: [
        part(`${O}atlantischeballista_geschoss`, -0.28, -0.28, 3.04, { role: 'ammo' }),
        part(`${O}atlantischeballista_geschoss`, -0.1, -0.28, 3.04, { role: 'ammo', rz: 4 }),
        part(`${O}atlantischeballista_geschoss`, 0.1, -0.28, 3.04, { role: 'ammo', rz: 2 }),
        part(`${O}atlantischeballista_geschoss`, 0.28, -0.28, 3.04, { role: 'ammo', rz: 0.8 })] })] })] },
  0x2e: { body: 'kanone_gestell', parts: [part(`${O}kanone_drehkranz`, 0, -0.996, 0.042),
    part(`${O}kanone_rohr`, 0, -0.994, 0.042, { rx: 0.36, parts: [flash(0, 0, 1.52, 0.3)] })] },
  0x2f: { body: 'doppelkanone_gestell', parts: [part(`${O}doppelkanone_rohr`, 0, -0.9, 0, { rx: 0.36,
    parts: [flash(0.25, 0, 1.5, 0.3), flash(-0.25, 0, 1.5, 0.3)] })] },
  0x30: { body: 'raketenwerfermkii_plattform', parts: [part(`${O}raketenwerfermkii_gefaess`, 0, -1.489, -0.02, { rx: 1.1,
    parts: [part(`${O}raketemkii`, 0, 0, 0.3, { role: 'ammo' })] })] },
  0x31: { body: 'dickeluise_gestell', parts: [part(`${O}dickeluise_drehrad`, 1.5, -1.82, 0.06),
    part(`${O}dickeluise_rohr`, 0, -1.82, 0.06, { rx: 0.56, parts: [flash(0, 0, 2.18, 1)] })] },
  0x32: { body: 'hoellenorgel_gestell', rx: 0.3, parts: [part(`${O}hoellenorgel_raeder`, 0, -1.27, -0.28),
    ...[0, 1.2566, 2.5133, 3.7699, 5.0265].map((rz) => part(`${O}hoellenorgel_kanone`, 0, -2.219, 2.8, { rz, role: 'barrel', parts: [flash(0, -0.57, 0.31, 0.3)] }))] },
  0x33: { body: 'raketenwerfer_gestell', parts: [part(`${O}raketenwerfer_drehkranz`, 0, -1.244, 0),
    part(`${O}raketenwerfer_gefaess`, 0, -1.244, 0, { rx: 1.1, parts: [part(`${O}rakete`, 0, 0, 0.3, { role: 'ammo' })] })] },
  0x34: { body: 'zeppelin_gondel', parts: [
    part(`${O}zeppelin_hoehenruderl`, 1.5, -4.455, -7.145), part(`${O}zeppelin_hoehenruderr`, -1.5, -4.455, -7.145),
    part(`${O}zeppelin_seitenruderu`, 0, -2.936, -7.133), part(`${O}zeppelin_seitenrudero`, 0, -6.2, -7.152),
    part(`${O}zeppelin_ballon`, 0, -4.36, -1.245), part(`${O}zeppelin_propeller`, 1.45, -0.445, -0.78, { role: 'propeller' }),
    part(`${O}zeppelin_propeller`, -1.45, -0.445, -0.78, { role: 'propeller' })] },
  0x35: { body: 'schatzkiste', parts: [] },
};
const ZEPPELIN = 0x34, DICKE_LUISE = 0x31;

export function multiply(a: Placement, b: Placement): Placement {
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
export function place(x: number, y: number, z: number): Placement { return [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z]; }
export function turnX(a: number): Placement { const [c, s] = cs(a); return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]; }
export function turnY(a: number): Placement { const [c, s] = cs(a); return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]; }
function turnZ(a: number): Placement { const [c, s] = cs(a); return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]; }

function stretch(x: number, y: number, z: number): Placement { return [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0]; }

/** Onto the ground at `ground`, along the sun's light (1, 1, 1) (0x5031b78 in the renderer, plane 0x218f008). */
function flatten(ground: number): Placement { return [1, -1, 0, ground, 0, 0, 0, ground, 0, -1, 1, ground]; }

/** How far the arm swings: about 99 degrees, 72 for the Heisse Gina. */
const ARM_SWING = -1.7278761, SHORT_SWING = -1.2566371;

/** What a role does to a part: its placement in its parent, or null while it is hidden. */
function posed(p: Part, pose: WeaponPose, type: number, item: CastleItem, motion: MotionState): Placement | null {
  const [x, y] = p.at;
  let z = p.at[2], rx = p.rx ?? 0, rz = p.rz ?? 0;
  const arm = pose.swing * (type === 0x25 ? SHORT_SWING : ARM_SWING);
  switch (p.role) {
    case 'arm': rx += arm; break;
    case 'level': rx -= arm; break;
    case 'drum': rx += pose.drum; break;
    case 'crank': rz += pose.drum; break;
    case 'string': z += pose.swing * (type === 0x2d ? 1.5 : 0.382); break;
    case 'ammo': if (!pose.loaded) return null; break;
    case 'rail': rx += (((item.elevation ?? 0) + 5) * 11 * Math.PI) / 2048; break;
    case 'propeller': if (item.flight?.propellersOn) rz += motion.propeller; break;
    case 'barrel':
      if (firing(p, pose)) z += pose.recoil;
      rz += pose.barrels;
      break;
    case 'flash': case undefined: break;
  }
  return multiply(multiply(place(x, y, z), turnX(rx)), turnZ(rz));
}
/** The organ gun turns its barrels so that each is at the same place when its turn comes. */
const firing = (p: Part, pose: WeaponPose): boolean => Math.round((p.rz ?? 0) / 1.2566) === pose.barrel;

/** Where a castle entry stands: its centre in render units on the castle ground, turned with the castle. */
function itemPlace(castle: CastleInput, item: CastleItem, size: number, y: number): Placement {
  const [x, z] = castleGridToWorld(castle.start, item.x + size / 2, item.y + size / 2);
  return multiply(place(x / WORLD_PER_UNIT, y, z / WORLD_PER_UNIT), turnY(castleYaw(castle, item.turn)));
}
const castleYaw = (castle: CastleInput, turn: number): number => ((turn + castle.start.type) & 3) * Math.PI / 2;

export interface CastleScene {
  readonly models: PlacedModel[];
  /** Entries without a known model (types 14 and 23 and anything past 0x35), by type. */
  readonly unknown: ReadonlyMap<number, number>;
}

export interface CastleSurroundings {
  readonly motion?: MotionState;
  /** Alien levels have their own lit windows. */
  readonly alien?: boolean;
  /** Only what stands still, or only what moves by itself (flags, sails, gem); all by default. */
  readonly parts?: 'still' | 'moving';
}

/** All models of a castle whose ground lies at `ground` (y, down, render units; the height at its start cell). */
export function castleScene(castle: CastleInput, ground: number,
  tables: Pick<RenderTables, 'sizes' | 'wallHeights' | 'damageStages' | 'riseHeights' | 'reloads'>,
  { motion = STILL, alien = false, parts }: CastleSurroundings = {}): CastleScene {
  const models: PlacedModel[] = [];
  const unknown = new Map<number, number>();
  const still = parts !== 'moving', moving = parts !== 'still';
  const toGround = flatten(ground);
  const sizeOf = (type: number): number => {
    const n = tables.sizes[type];
    if (n === undefined) throw new RangeError(`no footprint for type ${type}`);
    return n;
  };
  const solid = (model: string, at: Placement): void => { models.push({ model: `${model}.7do`, at, layer: 'solid' }); };
  const shadow = (model: string, at: Placement): void => {
    models.push({ model: `${S}${model}.6do`, at: multiply(toGround, at), layer: 'shadow' });
  };
  const decal = (name: string | undefined, item: CastleItem, size: number): void => {
    if (name) models.push({ model: `${G}${name}_groundplane.7do`, at: itemPlace(castle, item, size, ground), layer: 'ground' });
  };
  const wallUnder = (item: CastleItem): CastleItem | undefined => castle.items.find((b) => {
    const n = b.type <= LAST_WALL && !b.destroyed ? sizeOf(b.type) : 0;
    return item.x >= b.x && item.x < b.x + n && item.y >= b.y && item.y < b.y + n;
  });

  const ruin = (item: CastleItem, type: number): void => {
    const left = ruinOf(type);
    if (!left) return;
    // The game rolls the dice for the quarter turn of rubble; here it follows from the cell and stays the same.
    const turn = ruinTurnsWithBuilding(type) ? item.turn : (item.x * 7 + item.y * 3) & 3;
    solid(B + left.model, itemPlace(castle, { ...item, turn }, sizeOf(type), ground));
    decal(left.ground, { ...item, turn }, sizeOf(type));
  };

  const building = (item: CastleItem, whole: string): void => {
    const { type } = item, size = sizeOf(type), stages = tables.damageStages[type] ?? 0;
    const full = FULL_DURABILITY[type]!, durability = item.durability ?? full;
    const underConstruction = (item.unbuilt ?? 0) > 0;
    // The game counts in 256ths; the small addend makes up for rounding in the share.
    const unbuilt = Math.floor((item.unbuilt ?? 0) * 256 + 1e-6) / 256;
    const share = durabilityShare(type, durability);
    const stage = underConstruction ? constructionStage(type, durability, unbuilt, stages) : damageStage(share, stages);
    const at = itemPlace(castle, item, size, ground + unbuilt * tables.riseHeights[type]!);
    if (still) {
      solid(B + damagedModel(whole, stage), at);
      if (!underConstruction) decal(GROUND[type], item, size);
    }
    // Shadow, lights and ground picture come with the finished building. Flag, mill head and sails are there from the
    // start and stand still; only the gem turns already.
    if (underConstruction) {
      if (!moving) return;
      if (FLAGS[type]) solid(flagModel(0), multiply(at, place(...FLAGS[type].at)));
      if (type === MAGICIAN) solid(`${B}diamant`, multiply(at, turnY(motion.gem)));
      if (type === WINDMILL) {
        solid(`${B}windmuehle_spitze_z0`, at);
        solid(`${B}windrad_z0`, multiply(at, place(...SAILS_AT)));
      }
      return;
    }
    const yaw = castleYaw(castle, item.turn);
    const flag = FLAGS[type];
    if (moving && flag && share >= flag.from) {
      solid(flagModel(motion.flag % FLAG_PICTURES), multiply(multiply(at, place(...flag.at)), turnY(motion.wind - yaw)));
    }
    if (moving && type === MAGICIAN) solid(`${B}diamant`, multiply(at, turnY(motion.gem)));
    const turning = type === WINDMILL && durability >= full >> 1;
    const sails = multiply(place(...SAILS_AT), turnZ(motion.sails));
    const upright = multiply(at, turnY(motion.wind + Math.PI / 2 - yaw));
    if (moving && turning) {
      solid(`${B}windmuehle_spitze_z0`, upright);
      solid(`${B}windrad_z0`, multiply(upright, sails));
      shadow('windrad_z0', multiply(upright, sails));
    }
    // The mill's own shadow turns with its head.
    if (!NO_SHADOW.includes(type) && (turning ? moving : still)) shadow(shadowModel(whole, stage), turning ? upright : at);
    if (still && stage === 0 && LIT.includes(type)) {
      models.push({ model: windowModel(whole, alien), at, layer: 'windows' });
    }
  };

  const weapon = (item: CastleItem, { body, rx, parts }: (typeof WEAPONS)[number]): void => {
    const { type, flight } = item;
    const wall = wallUnder(item);
    const y = ground - (wall ? tables.wallHeights[wall.type]! / WORLD_PER_UNIT : 0);
    // A weapon's quarter turns are not used: it looks along the castle and turns with its aim (0x44e850).
    let at = flight
      ? multiply(place(flight.x / WORLD_PER_UNIT, flight.y / WORLD_PER_UNIT, flight.z / WORLD_PER_UNIT),
        turnY(((type === ZEPPELIN ? 90 - flight.heading : flight.heading) * Math.PI) / 180))
      : multiply(itemPlace(castle, { ...item, turn: 0 }, sizeOf(type), y), turnY((-(item.aim ?? 0) * Math.PI) / 180));
    const flat = at;
    if (rx) at = multiply(at, turnX(rx));
    // Until a weapon is finished only its body casts a shadow, and the ground below it has no picture yet.
    const finished = !item.unbuilt;
    const pose = item.sinceShot === undefined ? AT_REST : weaponPose(type, item.sinceShot, tables.reloads[type]!);
    const cast = (model: string, where: Placement): void => {
      const name = model.slice(O.length).replace(/^feuerkatapult/, 'katapult');
      if (!flight && WEAPON_SHADOWS.has(name)) shadow(name, where);
    };
    // The game casts the shadow of the Dicke Luise's barrel as if the barrel lay flat.
    const shade = (p: Part, parent: Placement, where: Placement): Placement =>
      (type === DICKE_LUISE && p.rx ? multiply(parent, place(...p.at)) : where);
    const add = (parent: Placement, list: readonly Part[], fires: boolean): void => {
      for (const p of list) {
        const local = posed(p, pose, type, item, motion);
        if (!local) continue;
        const where = multiply(parent, local);
        if (p.role !== 'flash') {
          solid(p.model, where);
          if (finished) cast(p.model, shade(p, parent, where));
        } else if (pose.flash && fires) {
          models.push({ model: `${p.model}.7do`, at: multiply(where, stretch(p.width!, p.width!, pose.flash.length)),
            layer: 'flash', glow: pose.flash.glow });
        }
        if (p.parts) add(where, p.parts, p.role !== 'barrel' || firing(p, pose));
      }
    };
    solid(O + body, at);
    cast(O + body, finished ? at : flat);
    add(at, parts, true);
    const plane = WEAPON_GROUND[type];
    if (plane !== undefined && !flight && finished) decal(GROUND[plane], item, sizeOf(plane));
  };

  for (const item of castle.items) {
    const gun = WEAPONS[item.type], whole = BUILDINGS[item.type];
    if (!still && !SWAYING.has(item.type)) continue;
    if (item.destroyed) {
      // A weapon on a wall goes without a trace of its own; one on the ground leaves the rubble of its base.
      if (!gun) ruin(item, item.type);
      else if (item.type < ZEPPELIN && !wallUnder(item)) ruin(item, WEAPON_GROUND[item.type] ?? WEAPON_BASE);
    } else if (gun) {
      weapon(item, gun);
    } else if (whole) {
      building(item, whole);
    } else {
      unknown.set(item.type, (unknown.get(item.type) ?? 0) + 1);
    }
  }
  return { models, unknown };
}

const windowModel = (whole: string, alien: boolean): string =>
  `${alien ? ALIEN_LIGHTS : LIGHTS}${whole.replace(/_z0$/, '')}_beleuchtung.6do`;

/** Every model a castle can ask for in any state, so that a page can load them before the match starts. */
export function castleModelNames(stages: readonly number[]): string[] {
  const names = new Set<string>();
  const solid = (name: string): void => { names.add(`${name}.7do`); };
  for (const [key, whole] of Object.entries(BUILDINGS)) {
    const type = Number(key);
    for (let stage = 0; stage <= (stages[type] ?? 0); stage++) {
      solid(B + damagedModel(whole, stage));
      if (!NO_SHADOW.includes(type)) names.add(`${S}${shadowModel(whole, stage)}.6do`);
    }
    if (LIT.includes(type)) for (const alien of [false, true]) names.add(windowModel(whole, alien));
  }
  for (const name of new Set([...Object.values(GROUND), ...RUIN_LIST.map((r) => r.ground)])) solid(`${G}${name}_groundplane`);
  for (const { model } of RUIN_LIST) solid(B + model);
  for (let i = 0; i < FLAG_PICTURES; i++) solid(flagModel(i));
  for (const name of ['diamant', 'windmuehle_spitze_z0', 'windrad_z0']) solid(B + name);
  names.add(`${S}windrad_z0.6do`);
  for (const name of WEAPON_SHADOWS) names.add(`${S}${name}.6do`);
  const all = (parts: readonly Part[]): void => {
    for (const p of parts) {
      solid(p.model);
      all(p.parts ?? []);
    }
  };
  for (const { body, parts } of Object.values(WEAPONS)) {
    solid(O + body);
    all(parts);
  }
  return [...names];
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
