// Cell durability by hit type (P8.3d; spec docs/spec/damage.md; notes/P8.3d-damage-port.md).
// Only the castle-cell path is ported: a direct hit or a timed area effect subtracts from the durability byte
// of one 12-byte cell of a player, and the cell is removed (FUN_00405c20) when the damage is not below it.
// Table values are read from the user's own EXE (checked by tools_src/hit_damage_table.py --selfcheck); the
// durability each cell starts with is not known yet, so it is an input here. Golden data (P7.5) is still missing.

/** Direct-hit damage per hit type t = cost id - 0x22, table at 0x5356f0 (damage byte at +7, 10-byte records). */
export const DIRECT_DAMAGE_TABLE_VA = 0x5356f0;
export const DIRECT_DAMAGE: readonly number[] = [
  12, 8, 12, 12, 12, 0, 0, 0, 0, 4, 4, 24, 16, 16, 1, 40, 16, 1, 40, 0, 32, 12, 32, 40,
];

/** Area damage per cell type: byte at 0x535190 + type. Values are not copied here (not yet read into a table). */
export const AREA_DAMAGE_TABLE_VA = 0x535190;

/** Player flag that lowers area damage by one (P4.4b, 0x405942). */
export const AREA_FLAG_REDUCE = 0x40;

/** Hit-id class of castle cells (P4.4b, 0x40386c..0x40388c). */
export const CLASS_CELL = 0x100000;
export const CLASS_MASK = 0xf00000;

/** Bytes per player in the cell array: 0x160c = 5644 (P4.4b). Cells are 12 bytes each. */
export const OWNER_STRIDE = 0x160c;
export const CELL_STRIDE = 12;
/** Durability byte inside a cell record (sub-record +4, P4.4b). */
export const DURABILITY_OFFSET = 4;

export interface HitId {
  owner: number;
  cell: number;
  cls: number;
}

/** Split a hit id: owner = (id >> 16) & 3, cell = id & 0xffff, class = id & 0xf00000 (P4.4b). */
export function decodeHitId(id: number): HitId {
  return { owner: (id >>> 16) & 3, cell: id & 0xffff, cls: id & CLASS_MASK };
}

/** True when a hit id addresses a castle cell (class 0x100000). Other classes are not ported. */
export function isCellHit(id: number): boolean {
  return (id & CLASS_MASK) === CLASS_CELL;
}

/** Offset of a cell record from the start of the cell array: owner * 0x160c + cell * 12 (P4.4b). */
export function cellOffset(owner: number, cell: number): number {
  return owner * OWNER_STRIDE + cell * CELL_STRIDE;
}

/** Direct damage of a hit type t (0..23). Unknown types are 0, as the table has no entry for them. */
export function directDamage(t: number): number {
  if (!Number.isInteger(t) || t < 0 || t >= DIRECT_DAMAGE.length) return 0;
  return DIRECT_DAMAGE[t] ?? 0;
}

/**
 * Area damage for a cell of a player. `areaByte` is the value at 0x535190 + cell type. As in FUN_00405670, a
 * value above 1 is lowered by one when the owner's flags carry 0x40 (P4.4b; the older note says "one less"
 * without the >1 test, so the >1 rule is marked unverified until P7.5).
 */
export function areaDamage(areaByte: number, ownerFlags: number): number {
  if (areaByte > 1 && (ownerFlags & AREA_FLAG_REDUCE) !== 0) return areaByte - 1;
  return areaByte;
}

export interface DamageResult {
  /** Durability after the hit (unchanged when the cell is removed). */
  durability: number;
  /** True when damage is at least the durability: the cell goes to the removal path (FUN_00405c20). */
  removed: boolean;
}

/**
 * Apply damage to one cell's durability byte. The cell survives only when the durability is above the damage:
 * then it is reduced by the damage (0x403bc6..0x403bd2). Otherwise it is removed.
 */
export function applyDamage(durability: number, damage: number): DamageResult {
  if (durability > damage) return { durability: durability - damage, removed: false };
  return { durability, removed: true };
}

/** Apply a direct hit of hit type t to a cell with the given durability. */
export function applyDirectHit(durability: number, t: number): DamageResult {
  return applyDamage(durability, directDamage(t));
}

/** Apply a timed area effect to a cell with the given durability. */
export function applyAreaHit(durability: number, areaByte: number, ownerFlags: number): DamageResult {
  return applyDamage(durability, areaDamage(areaByte, ownerFlags));
}
