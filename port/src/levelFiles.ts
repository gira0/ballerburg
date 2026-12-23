// Level file reader (P8.4a). Parses the per-level records of Main.cpr as the port sees them.
//
// Names: the CPR directory names each level's records alp, him, hmm, pln, tre, jpg, and the game reads each one
// under the same name. The archive's name pages pair a name with the offset and size written before it
// (notes/P8.4ab-name-page-walk.md, Archiver.dll's open routine). In that order every level has the same five
// sizes as the loader's read sizes (notes/P8.7aa-level-picker-names.md).
// The grid is the record named pln (65540 bytes: u32 count, table A heights, table B texture and orientation).
// The flags are the record named hmm (4096 bytes). Only the grid format is decoded here (notes/P2.4k-hmm-table-b.md;
// P2.4f for table A). No game bytes are embedded: callers pass in bytes read from the user's own media.

/** Record names as the CPR directory gives them, one per level. */
export const LEVEL_RECORD_NAMES = ['alp', 'him', 'hmm', 'pln', 'tre'] as const;
export type LevelRecordName = (typeof LEVEL_RECORD_NAMES)[number];

/** Size of each record on disk, under its CPR name, in every level of the media (checked by levelFiles.test). */
export const RECORD_SIZE: Readonly<Record<LevelRecordName, number>> = {
  alp: 16384,
  him: 6144,
  hmm: 4096,
  pln: 65540,
  tre: 12288,
};

/** Bytes the loader reads per name: pln = 4 + 0x8000 + 0x8000, tre 0x3000, hmm 0x1000, him 0x1800, alp 0x4000. */
export const LOADER_READ_SIZE: Readonly<Record<LevelRecordName, number>> = {
  pln: 4 + 0x8000 + 0x8000,
  tre: 0x3000,
  hmm: 0x1000,
  him: 0x1800,
  alp: 0x4000,
};

export const GRID_CELLS = 128 * 128;

export interface HmmGrid {
  /** the u32 count word in the header (16384 in every full record) */
  count: number;
  /** table A: signed 16-bit height per cell, row-major 128 x 128, as stored (the game negates it on load, P4.2b) */
  heights: Int16Array;
  /** table B: low byte = texture id per cell */
  textureIds: Uint8Array;
  /** table B: high byte = orientation per cell (0..7, or 205 on the far edge) */
  orientations: Uint8Array;
}

export class LevelFormatError extends Error {}

/** Throws unless `bytes` has the decoded size of the CPR record `name`. */
export function checkRecordSize(name: LevelRecordName, bytes: Uint8Array): void {
  if (bytes.length !== RECORD_SIZE[name]) {
    throw new LevelFormatError(`${name}: ${bytes.length} bytes, expected ${RECORD_SIZE[name]}`);
  }
}

/**
 * Parses the grid record (named pln in the CPR, 65540 bytes): u32 count, then table A (heights),
 * then table B (texture and orientation). The function keeps its older name, which the web page uses.
 */
export function parseHmm(bytes: Uint8Array): HmmGrid {
  checkRecordSize('pln', bytes);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = view.getUint32(0, true);
  if (count !== GRID_CELLS) throw new LevelFormatError(`pln: count ${count}, expected ${GRID_CELLS}`);
  const heights = new Int16Array(GRID_CELLS);
  const textureIds = new Uint8Array(GRID_CELLS);
  const orientations = new Uint8Array(GRID_CELLS);
  const tableA = 4;
  const tableB = tableA + 2 * GRID_CELLS;
  for (let i = 0; i < GRID_CELLS; i++) {
    heights[i] = view.getInt16(tableA + 2 * i, true);
    const b = view.getUint16(tableB + 2 * i, true);
    textureIds[i] = b & 0xff;
    orientations[i] = b >> 8;
  }
  return { count, heights, textureIds, orientations };
}

/** Number of cells whose table B value is 0xCDCD (the far row and column in a full grid, P2.4k). */
export function countFillCells(grid: HmmGrid): number {
  let n = 0;
  for (let i = 0; i < GRID_CELLS; i++) {
    if (grid.textureIds[i] === 0xcd && grid.orientations[i] === 0xcd) n++;
  }
  return n;
}
