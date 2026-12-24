// The game's stone windows (P8.4h): which part of the frame picture goes where. The picture is table entry 2,
// `0640karte` for the small art (menus, and battles at 640 and 800) and `1024karte` for the large one.

/** left, top, right, bottom inside the picture, as in the art tables 0x51f700 (small) and 0x5205b0 (large). */
type Part = readonly [number, number, number, number];

export interface FrameArt {
  /** Entries 39 to 47. */
  readonly fill: Part;
  readonly topLeft: Part; readonly topRight: Part; readonly bottomLeft: Part; readonly bottomRight: Part;
  readonly top: Part; readonly bottom: Part; readonly left: Part; readonly right: Part;
  /** Entries 48 to 53: the thin border of a field inside a window. */
  readonly field: {
    readonly topLeft: Part; readonly topRight: Part; readonly bottomLeft: Part; readonly bottomRight: Part;
    /** One pixel wide or high, stretched. */
    readonly across: Part; readonly down: Part;
  };
}

export const SMALL_FRAME: FrameArt = {
  fill: [13, 49, 56, 92],
  topLeft: [13, 12, 24, 24], topRight: [37, 12, 49, 24], bottomLeft: [13, 36, 24, 48], bottomRight: [37, 36, 49, 48],
  top: [26, 13, 36, 22], bottom: [26, 39, 36, 48], left: [14, 25, 19, 34], right: [44, 25, 50, 34],
  field: {
    topLeft: [57, 49, 60, 52], topRight: [62, 49, 65, 52], bottomLeft: [57, 54, 60, 57], bottomRight: [62, 54, 65, 57],
    across: [60, 49, 60, 52], down: [57, 52, 60, 52],
  },
};
export const LARGE_FRAME: FrameArt = {
  fill: [20, 76, 64, 120],
  topLeft: [20, 19, 40, 40], topRight: [58, 19, 78, 40], bottomLeft: [20, 57, 40, 76], bottomRight: [58, 57, 78, 76],
  top: [40, 20, 58, 38], bottom: [40, 57, 58, 76], left: [20, 40, 40, 57], right: [58, 40, 78, 57],
  field: {
    topLeft: [64, 76, 66, 78], topRight: [74, 76, 76, 78], bottomLeft: [64, 86, 66, 88], bottomRight: [74, 86, 76, 88],
    across: [69, 76, 71, 78], down: [64, 81, 66, 83],
  },
};

/** A copy from the picture (sx, sy, sw, sh) to the screen (x, y, w, h). */
export interface Blit {
  readonly sx: number; readonly sy: number; readonly sw: number; readonly sh: number;
  readonly x: number; readonly y: number; readonly w: number; readonly h: number;
}

const width = (p: Part): number => p[2] - p[0];
const height = (p: Part): number => p[3] - p[1];
const copy = (p: Part, x: number, y: number, w = width(p), h = height(p)): Blit =>
  ({ sx: p[0], sy: p[1], sw: w, sh: h, x, y, w, h });

/** Window with border tiles (0x459cc0). The last tile of a row is cut, not squeezed. */
export function windowFrame(art: FrameArt, x: number, y: number, w: number, h: number): Blit[] {
  const out: Blit[] = [];
  const inset = 6;
  for (let dy = inset; dy < h - inset; dy += height(art.fill)) {
    for (let dx = inset; dx < w - inset; dx += width(art.fill)) {
      out.push(copy(art.fill, x + dx, y + dy, Math.min(width(art.fill), w - inset - dx), Math.min(height(art.fill), h - inset - dy)));
    }
  }
  const endX = w - width(art.topRight), endY = h - height(art.bottomLeft);
  for (let dx = width(art.topLeft); dx < endX; dx += width(art.top)) {
    const part = Math.min(width(art.top), endX - dx);
    out.push(copy(art.top, x + dx, y, part), copy(art.bottom, x + dx, y + h - height(art.bottom), part));
  }
  for (let dy = height(art.topLeft); dy < endY; dy += height(art.left)) {
    const part = Math.min(height(art.left), endY - dy);
    out.push(copy(art.left, x, y + dy, width(art.left), part), copy(art.right, x + w - width(art.right), y + dy, width(art.right), part));
  }
  out.push(copy(art.topLeft, x, y), copy(art.topRight, x + endX, y),
    copy(art.bottomLeft, x, y + endY), copy(art.bottomRight, x + w - width(art.bottomRight), y + h - height(art.bottomRight)));
  return out;
}

/** Thin border of a field (0x45a040): four corners, and one line of pixels stretched along each side. */
export function fieldFrame(art: FrameArt, x: number, y: number, w: number, h: number): Blit[] {
  const { topLeft, topRight, bottomLeft, bottomRight, across, down } = art.field;
  // The small art has empty rectangles for the sides; the renderer then repeats the column or row at their start.
  const side = (p: Part, dx: number, dy: number, dw: number, dh: number): Blit =>
    ({ sx: p[0], sy: p[1], sw: Math.max(1, width(p)), sh: Math.max(1, height(p)), x: x + dx, y: y + dy, w: dw, h: dh });
  const innerW = w - width(topLeft) - width(topRight), innerH = h - height(topLeft) - height(bottomLeft);
  return [
    copy(topLeft, x, y), copy(topRight, x + w - width(topRight), y),
    copy(bottomLeft, x, y + h - height(bottomLeft)), copy(bottomRight, x + w - width(bottomRight), y + h - height(bottomRight)),
    side(across, width(topLeft), 0, innerW, height(across)), side(across, width(topLeft), h - height(across), innerW, height(across)),
    side(down, 0, height(topLeft), width(down), innerH), side(down, w - width(down), height(topLeft), width(down), innerH),
  ];
}
