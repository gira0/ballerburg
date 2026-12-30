// Mouse and touch on the 3D picture (P8.4fa): a press that stays in place is a tap, a drag moves the camera.
import type { GameViews } from './gameViews.js';

/** A press that moves less than this many pixels is a tap. */
const TAP_WAY = 8;

export interface ViewHandlers {
  views(): GameViews | undefined;
  /** A click or tap at a point of the canvas, in CSS pixels; `shift` when Shift was held. */
  tap(x: number, y: number, pointer: string, shift: boolean): void;
  /** A right click that stayed in place. */
  back?(): void;
  /** The mouse moves without a button; undefined when it leaves. */
  hover(at: readonly [number, number] | undefined): void;
}

/** Two fingers that come this much closer or go apart zoom, that move this far together move the view. Shares of the height. */
const PINCH = 0.08, SLIDE = 0.08;

/**
 * The right mouse button or one finger turns the view, both buttons, wheel or two fingers zoom. The left mouse button
 * (not behind a weapon), Shift or two fingers move it over the map, which leaves the game's views for the free one.
 */
export function mountGestures(canvas: HTMLCanvasElement, on: ViewHandlers): void {
  const pointers = new Map<number, readonly [number, number]>();
  let way = 0, several = false;
  let pair: 'zoom' | 'move' | undefined, pinch = 0, slide: [number, number] = [0, 0];
  const at = (e: PointerEvent): [number, number] => {
    const box = canvas.getBoundingClientRect();
    return [e.clientX - box.left, e.clientY - box.top];
  };
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    several = pointers.size > 0;
    if (!several) way = 0;
    pointers.set(e.pointerId, at(e));
  });
  canvas.addEventListener('pointermove', (e) => {
    const before = pointers.get(e.pointerId), now = at(e);
    if (!before) {
      if (e.pointerType === 'mouse') on.hover(now);
      return;
    }
    pointers.set(e.pointerId, now);
    way += Math.hypot(now[0] - before[0], now[1] - before[1]);
    const views = on.views();
    if (!views || (way < TAP_WAY && !several)) return;
    const height = canvas.clientHeight, dx = now[0] - before[0], dy = now[1] - before[1];
    const other = [...pointers].find(([id]) => id !== e.pointerId)?.[1];
    if (other) {
      const gap = (p: readonly [number, number]): number => Math.max(1, Math.hypot(p[0] - other[0], p[1] - other[1]));
      const factor = gap(before) / gap(now);
      pinch += (gap(now) - gap(before)) / height;
      slide = [slide[0] + dx / 2 / height, slide[1] + dy / 2 / height]; // each finger moves the view by half of its own way
      // In the free view both at once. A view of the game stays until the fingers clearly move together.
      if (views.name !== 'free') pair ??= Math.abs(pinch) > PINCH ? 'zoom' : Math.hypot(...slide) > SLIDE ? 'move' : undefined;
      if (pair !== 'zoom' && (pair === 'move' || views.name === 'free')) views.pan(-dx / 2 / height, dy / 2 / height);
      if (pair !== 'move' || views.name === 'free') views.zoom(factor);
    } else if (e.shiftKey || (e.pointerType === 'mouse' && e.buttons === 1 && views.name !== 'weapon')) {
      // The port's own: the left button alone moves over the map as WASD does; the original only turns, on the right one.
      views.pan(-dx / height, dy / height);
    } else if (!several || e.pointerType === 'mouse') {
      views.drag(dx, dy, height, (e.buttons & 3) === 3);
    }
  });
  const letGo = (): void => {
    if (pointers.size > 0) return;
    pair = undefined;
    pinch = 0;
    slide = [0, 0];
    on.views()?.letGo();
  };
  canvas.addEventListener('pointerup', (e) => {
    if (pointers.delete(e.pointerId) && pointers.size === 0 && !several && way < TAP_WAY) {
      if (e.button === 0) on.tap(...at(e), e.pointerType, e.shiftKey);
      else if (e.button === 2) on.back?.();
    }
    letGo();
  });
  canvas.addEventListener('pointercancel', (e) => {
    pointers.delete(e.pointerId);
    letGo();
  });
  canvas.addEventListener('pointerleave', (e) => {
    // A finger that goes up leaves too, but the place it chose stays.
    if (e.pointerType === 'mouse') on.hover(undefined);
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    on.views()?.zoom(1.05 ** (e.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? e.deltaY / 40 : e.deltaY));
  }, { passive: false });
}
