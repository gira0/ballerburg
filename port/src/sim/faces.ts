// Collision faces of the buildings (P8.5eg; 0x402b40, notes/P8.3pa-shot-impacts.md). The game keeps 42 shapes in four
// turns as lists of triangles and quadrilaterals in its EXE. They are read from the user's own file here; no game bytes.

const IMAGE_BASE = 0x400000;
/** Two bytes per type: shape of the building and of the damaged building. */
const SHAPES = 0x5181d0;
const NO_SHAPE = 0xff;
/** Byte per type: a building with less durability has the damaged shape. */
const DAMAGED_BELOW = 0x518214;
/** Pointer to the first face, by 4 * shape + turn. */
const LISTS = 0x517f30;
/** Buildings have the types 0..0x21. */
export const BUILDING_TYPES = 0x22;

/** Points with x * px + y * py + z * pz + d = 0. The normals have 14 fraction bits. */
export type Plane = readonly [x: number, y: number, z: number, d: number];

export interface Face {
  readonly plane: Plane;
  /** A point of the plane is on the face when it is on the negative side of all edges. */
  readonly edges: readonly Plane[];
}

/** Faces of a type, relative to the centre of the building on the ground of its castle. */
export type BuildingFaces = (type: number, turn: number, durability: number) => readonly Face[];

export function readBuildingFaces(exe: Uint8Array): BuildingFaces {
  const view = new DataView(exe.buffer, exe.byteOffset, exe.byteLength);
  const word = (va: number): number => view.getInt16(va - IMAGE_BASE, true);
  const long = (va: number): number => view.getInt32(va - IMAGE_BASE, true);
  const byte = (va: number): number => view.getUint8(va - IMAGE_BASE);
  const lists = new Map<number, Face[]>();
  const read = (index: number): Face[] => {
    const faces: Face[] = [];
    for (let at = long(LISTS + 4 * index); at !== 0; at = long(at + 4)) {
      // The components of all edges follow each other: all x, all y, all z, then all distances.
      const n = word(at) === 3 ? 3 : 4;
      const edges = Array.from({ length: n }, (_, i): Plane => {
        const part = (k: number): number => word(at + 0x14 + 2 * (k * n + i));
        return [part(0), part(1), part(2), long(at + (n === 3 ? 0x28 : 0x2c) + 4 * i)];
      });
      faces.push({ plane: [word(at + 8), word(at + 10), word(at + 12), long(at + 0x10)], edges });
    }
    return faces;
  };
  return (type, turn, durability) => {
    const shape = byte(SHAPES + 2 * type + (durability < byte(DAMAGED_BELOW + type) ? 1 : 0));
    if (shape === NO_SHAPE) return [];
    const index = 4 * shape + (turn & 3);
    if (!lists.has(index)) lists.set(index, read(index));
    return lists.get(index)!;
  };
}
