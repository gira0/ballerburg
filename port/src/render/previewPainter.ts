// Paints the turning model of the build window (P8.4fq) with the WebGL context of the battle, just before the battle itself is
// drawn. That way it needs neither a second context nor a second copy of the pictures.
import type { BattleView } from './battleView.js';
import type { RenderTables } from './exeTables.js';
import type { CastleModels, ModelCache } from './levelScene.js';
import { PREVIEW_MODELS, previewMatrix, previewModels, type PreviewPiece } from './previewModel.js';

export interface PreviewWish {
  readonly piece: PreviewPiece;
  /** Gets the model on a transparent ground, at the density of the battle's picture. */
  readonly canvas: HTMLCanvasElement;
  /** The part of the 1024 x 768 screen that the canvas covers. */
  readonly box: readonly [number, number, number, number];
  /** CSS pixels per pixel of that screen. */
  readonly scale: number;
}

/**
 * The battle's canvas has no transparency, so the model is drawn on black and once more, all black, on white. Where the
 * white shows through, the picture is see-through; soft edges come out right this way. Rows of WebGL run upwards.
 */
export function cutOut(model: Uint8Array, shape: Uint8Array, width: number, height: number, out: Uint8ClampedArray): void {
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = 4 * ((height - 1 - y) * width + x), to = 4 * (y * width + x);
      const alpha = 255 - shape[from + 1]!;
      for (let k = 0; k < 3; k++) out[to + k] = alpha === 0 ? 0 : (255 * model[from + k]!) / alpha;
      out[to + 3] = alpha;
    }
  }
}

export class PreviewPainter {
  /** What to show; undefined while no window is open. */
  wish: PreviewWish | undefined;
  private shown = '';
  private seconds = 0;
  private models: CastleModels = new Map();
  private asked = false;

  constructor(private readonly view: BattleView, private readonly source: HTMLCanvasElement, private readonly cache: ModelCache) {}

  /** Models that only the previews use. One that is missing in the folder is left out. */
  private load(): void {
    if (this.asked) return;
    this.asked = true;
    for (const name of PREVIEW_MODELS) {
      this.cache.get(name).then((parts) => { this.models = new Map([...this.models, [name, parts]]); }, () => undefined);
    }
  }

  /** `castleModels` are those of the level. */
  paint(seconds: number, tables: RenderTables, castleModels: CastleModels): void {
    const { wish } = this;
    const key = wish ? JSON.stringify(wish.piece) : '';
    this.seconds = key === this.shown ? this.seconds + seconds : 0;
    this.shown = key;
    if (!wish) return;
    this.load();
    const { canvas, box, piece, scale } = wish;
    const density = (scale * this.source.width) / Math.max(1, this.source.clientWidth);
    const width = Math.max(1, Math.round(box[2] * density)), height = Math.max(1, Math.round(box[3] * density));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const placed = previewModels(piece, this.seconds, tables), models = new Map([...castleModels, ...this.models]);
    const [model, shape] = (['model', 'shape'] as const).map((look) =>
      this.view.drawAlone(placed, models, previewMatrix(box), width, height, look));
    if (!model || !shape) return;
    const picture = new ImageData(width, height);
    cutOut(model, shape, width, height, picture.data);
    canvas.getContext('2d')!.putImageData(picture, 0, 0);
  }
}
