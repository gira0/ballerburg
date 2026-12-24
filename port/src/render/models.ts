// Reader for the game's 3D models (P8.4f). Two formats, both in Main.cpr under Objects\:
//   .7do  record files: notes/P2.4m-mesh-body-layout.md
//   .6do  chunk files:  notes/P8.2d-chunk-faces.md (backdrops, clouds, shadows, flashes)
// Coordinates stay as stored: x right, y down, z forward, 20 units per terrain cell. Triangles are clockwise seen from
// their visible side. No game bytes are embedded: callers pass the user's own files.

export interface MeshPart {
  /** Texture id as in the .tex sets, or null for faces without a texture. */
  readonly texture: number | null;
  /** Three corners per triangle: 9 floats of position, 9 of normal (zero when the model has none), 6 of u, v. */
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly uvs: Float32Array;
  /** Metal and gems: no texture corners in the file, the picture mirrors the surroundings by the normal's direction. */
  readonly shiny: boolean;
}

export class ModelFormatError extends Error {}

const NO_TEXTURE = 0xffffffff;
const RECORD_END = 0xffffffff, CHUNK_END = 0x81111111;
const TAG_HEAD = 0x80000001, TAG_POS = 0x80000002, TAG_NORMAL = 0x80000003, TAG_LIST = 0x80000005, TAG_TREE = 0x80000006, TAG_TEXTURE = 0x80000009;
/** Vertices per batch of a chunk model. */
const BATCH = 128;

/** Collects corners per texture; corners without a u, v (null) are kept apart as shiny. */
class PartBuilder {
  private readonly parts = new Map<string, { texture: number | null; shiny: boolean; p: number[]; n: number[]; t: number[] }>();

  corner(texture: number | null, p: readonly number[], n: readonly number[], uv: readonly number[] | null): void {
    const shiny = uv === null, t = uv ?? [0, 0];
    const key = `${texture} ${shiny}`;
    let part = this.parts.get(key);
    if (!part) this.parts.set(key, (part = { texture, shiny, p: [], n: [], t: [] }));
    part.p.push(p[0]!, p[1]!, p[2]!);
    part.n.push(n[0]!, n[1]!, n[2]!);
    part.t.push(t[0]!, t[1]!);
  }

  build(): MeshPart[] {
    return [...this.parts.values()].map((c) => ({
      texture: c.texture, shiny: c.shiny, positions: Float32Array.from(c.p), normals: Float32Array.from(c.n), uvs: Float32Array.from(c.t),
    }));
  }
}

const textureId = (value: number | undefined): number | null => {
  if (value === undefined) throw new ModelFormatError('texture slot out of range');
  return value === NO_TEXTURE ? null : value;
};

const REC_POS = 2, REC_UV = 3, REC_NORMAL = 4, REC_CORNERS = 6, REC_RUNS = 7, REC_TEXTURES = 8, REC_DRAW = 10, REC_MIRROR = 22;

/**
 * Record format: u32 count of blocks, then records `u32 id, u32 size, payload padded to 4`, ended by id
 * 0xffffffff with size 0. A model is a row of blocks of at most 255 vertices: each fills in its positions, normals,
 * texture corners, triangles and runs, and record 10 draws it. Record 22 stands in
 * for the texture corners of shiny blocks and holds half of each normal. The texture table comes once, before the first block.
 */
function parseRecords(b: Uint8Array): MeshPart[] {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const out = new PartBuilder();
  const block = new Map<number, { at: number; size: number }>();
  let blocks = 0;
  let table: { at: number; size: number } | undefined;
  const need = (id: number): { at: number; size: number } => {
    const r = block.get(id);
    if (!r) throw new ModelFormatError(`record ${id} missing`);
    return r;
  };
  const floats = (at: number, n: number): number[] => Array.from({ length: n }, (_, i) => v.getFloat32(at + 4 * i, true));
  const draw = (): void => {
    const pos = need(REC_POS), normal = need(REC_NORMAL), corners = need(REC_CORNERS), runs = need(REC_RUNS);
    const uv = block.get(REC_UV), shiny = block.has(REC_MIRROR);
    const count = pos.size / 12;
    if (normal.size !== pos.size || (uv && uv.size !== 8 * count)) throw new ModelFormatError('vertex counts differ');
    let c = corners.at;
    for (let r = runs.at; r + 1 < runs.at + runs.size; r += 2) {
      const slot = b[r]!;
      const texture = textureId(table && 4 * slot < table.size ? v.getUint32(table.at + 4 * slot, true) : undefined);
      for (let i = 0; i < 3 * b[r + 1]!; i++, c++) {
        const k = b[c]!;
        if (c >= corners.at + corners.size || k >= count) throw new ModelFormatError('corner out of range');
        out.corner(texture, floats(pos.at + 12 * k, 3), floats(normal.at + 12 * k, 3),
          uv ? floats(uv.at + 8 * k, 2) : shiny ? null : [0, 0]);
      }
    }
    if (c !== corners.at + corners.size) throw new ModelFormatError('corners left over');
    block.clear();
    blocks++;
  };
  for (let p = 4; ;) {
    if (p + 8 > b.length) throw new ModelFormatError('no end record');
    const id = v.getUint32(p, true), size = v.getUint32(p + 4, true);
    p += 8;
    if (id === RECORD_END) {
      if (p !== b.length) throw new ModelFormatError(`${b.length - p} bytes after the end record`);
      if (blocks !== v.getUint32(0, true)) throw new ModelFormatError('block count differs from the header');
      return out.build();
    }
    if (p + size > b.length) throw new ModelFormatError(`record ${id} past the end`);
    if (id === REC_TEXTURES) table = { at: p, size };
    else if (id === REC_DRAW) draw();
    else block.set(id, { at: p, size });
    p += (size + 3) & ~3;
  }
}

/** Place of a record in a list of faces. A face has its corner numbers at `at + 8`, then its texture corners. */
interface FaceRecord { readonly type: number; readonly at: number; readonly end: number; readonly last: boolean }

/** Records `u8 size, record`; the one whose next pointer (+4) is 0 is the last. */
function faceRecord(list: DataView, p: number): FaceRecord {
  const size = p < list.byteLength ? list.getUint8(p) : 0, at = p + 1;
  if (size < 8 || at + size > list.byteLength) throw new ModelFormatError(`bad face record at ${p}`);
  return { type: list.getUint8(at), at, end: at + size, last: list.getUint32(at + 4, true) === 0 };
}

const RECORD_FACE = 4, RECORD_BATCH = 0x78;
/** Bytes of a tree node before its faces, and where it holds its face list. */
const NODE = 0x2c, NODE_FACES = 0x28;

/** Chunk format: the faces stand in a list, or in a tree that sorts them by depth (the port draws the tree as a list). */
function parseChunks(chunks: ReadonlyMap<number, Uint8Array>): MeshPart[] {
  const view = (tag: number): DataView => {
    const c = chunks.get(tag);
    if (!c) throw new ModelFormatError(`chunk 0x${tag.toString(16)} missing`);
    return new DataView(c.buffer, c.byteOffset, c.byteLength);
  };
  const pos = view(TAG_POS), textures = view(TAG_TEXTURE);
  const normal = (chunks.get(TAG_NORMAL)?.length ?? 0) > 0 ? view(TAG_NORMAL) : null;
  // Groups of four vertices, 48 bytes: x of all four, then y, then z.
  const vec = (d: DataView, i: number): number[] => {
    const at = 48 * (i >> 2) + 4 * (i & 3);
    return [d.getFloat32(at, true), d.getFloat32(at + 16, true), d.getFloat32(at + 32, true)];
  };
  const out = new PartBuilder();
  /** `index` reads a corner's vertex number; `indexBytes` is what the numbers and the colours of n corners take. */
  const face = (d: DataView, { at, end }: FaceRecord, indexBytes: (n: number) => number, index: (i: number) => number): void => {
    const flags = d.getUint8(at + 1), slot = d.getUint8(at + 2), n = d.getUint8(at + 3) & 7;
    const textured = (flags & 2) !== 0;
    const texture = textured ? textureId(4 * slot < textures.byteLength ? textures.getUint32(4 * slot, true) : undefined) : null;
    const uvAt = at + 8 + ((indexBytes(n) + 3) & ~3);
    if (uvAt + (textured ? 8 * n : 0) !== end) throw new ModelFormatError('face record size');
    const corner = (i: number): void => {
      const k = index(i);
      const t = textured ? [d.getFloat32(uvAt + 8 * i, true), d.getFloat32(uvAt + 8 * i + 4, true)] : [0, 0];
      out.corner(texture, vec(pos, k), normal ? vec(normal, k) : [0, 0, 0], t);
    };
    // Strip order; every second triangle is swapped to keep the winding.
    for (let i = 0; i + 2 < n; i++) for (const k of i % 2 === 0 ? [i, i + 1, i + 2] : [i, i + 2, i + 1]) corner(k);
  };

  if ((chunks.get(TAG_TREE)?.length ?? 0) > 0) {
    const tree = view(TAG_TREE);
    /** Reads a node with its children and returns where it ends. */
    const node = (start: number): number => {
      if (start + NODE > tree.byteLength) throw new ModelFormatError('tree node past the end');
      let p = start + NODE;
      for (let more = tree.getUint32(start + NODE_FACES, true) !== 0; more;) {
        const r = faceRecord(tree, p);
        if (r.type !== RECORD_FACE) throw new ModelFormatError(`face record type ${r.type}`);
        face(tree, r, (n) => 5 * n, (i) => tree.getUint32(r.at + 8 + 4 * i, true));
        p = r.end;
        more = !r.last;
      }
      for (const child of [start, start + 4]) if (tree.getUint32(child, true) !== 0) p = node(p);
      return p;
    };
    if (node(0) !== tree.byteLength) throw new ModelFormatError('bytes after the tree');
    return out.build();
  }

  const list = view(TAG_LIST);
  if (list.byteLength === 0) throw new ModelFormatError('no face list');
  let batch = -1;
  for (let p = 0; ;) {
    const r = faceRecord(list, p);
    if (r.type === RECORD_BATCH) batch++;
    else if (r.type === RECORD_FACE && batch >= 0) face(list, r, (n) => 2 * n, (i) => BATCH * batch + list.getUint8(r.at + 8 + 2 * i));
    else throw new ModelFormatError(`face record type ${r.type}`);
    p = r.end;
    if (!r.last) continue;
    if (p !== list.byteLength) throw new ModelFormatError('bytes after the face list');
    return out.build();
  }
}

/** Decodes one model file, whichever of the two formats it has. */
export function parseModel(b: Uint8Array): MeshPart[] {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.length < 12) throw new ModelFormatError('short file');
  if (v.getUint32(0, true) !== TAG_HEAD) return parseRecords(b);
  const chunks = new Map<number, Uint8Array>();
  let p = 0;
  for (;;) {
    if (p + 4 > b.length) throw new ModelFormatError('no end chunk');
    const tag = v.getUint32(p, true);
    if (tag === CHUNK_END) break;
    const length = p + 8 <= b.length ? v.getUint32(p + 4, true) : 0; // counts itself
    if (length < 4 || p + 4 + length > b.length) throw new ModelFormatError(`bad chunk length at ${p}`);
    if (!chunks.has(tag)) chunks.set(tag, b.subarray(p + 8, p + 4 + length));
    p += 4 + length;
  }
  if (p + 4 !== b.length) throw new ModelFormatError('bytes after the end chunk');
  return parseChunks(chunks);
}
