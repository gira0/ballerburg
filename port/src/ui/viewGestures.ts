// Mouse and touch on the 3D picture (P8.4fa): a press that stays in place is a tap, a drag moves the camera.
import type { OrbitCamera } from '../render/camera.js';

/** A press that moves less than this many pixels is a tap. */
const TAP_WAY = 8;

export interface ViewHandlers {
  camera(): OrbitCamera | undefined;
  /** A click or tap at a point of the canvas, in CSS pixels. */
  tap(x: number, y: number, pointer: string): void;
  /** A right click that stayed in place. */
  back?(): void;
  /** The mouse moves without a button; undefined when it leaves. */
  hover(at: readonly [number, number] | undefined): void;
}

/** One finger or the left button turns, two fingers or the right button move, wheel or two fingers zoom. */
export function mountGestures(canvas: HTMLCanvasElement, on: ViewHandlers): void {
  const pointers = new Map<number, readonly [number, number]>();
  let way = 0, several = false;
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
    const camera = on.camera();
    if (!camera || (way < TAP_WAY && !several)) return;
    const dx = (now[0] - before[0]) / canvas.clientHeight, dy = (now[1] - before[1]) / canvas.clientHeight;
    const other = [...pointers].find(([id]) => id !== e.pointerId)?.[1];
    if (other) {
      // Each finger moves the view by half of its own way; their distance zooms.
      const gap = (p: readonly [number, number]): number => Math.max(1, Math.hypot(p[0] - other[0], p[1] - other[1]));
      camera.pan(-dx / 2, dy / 2);
      camera.zoom(gap(before) / gap(now));
    } else if ((e.buttons & 2) !== 0 || e.shiftKey) {
      camera.pan(-dx, dy);
    } else {
      camera.turn(3 * dx, 3 * dy);
    }
  });
  canvas.addEventListener('pointerup', (e) => {
    if (pointers.delete(e.pointerId) && pointers.size === 0 && !several && way < TAP_WAY) {
      if (e.button === 0) on.tap(...at(e), e.pointerType);
      else if (e.button === 2) on.back?.();
    }
  });
  canvas.addEventListener('pointercancel', (e) => pointers.delete(e.pointerId));
  canvas.addEventListener('pointerleave', (e) => {
    // A finger that goes up leaves too, but the place it chose stays.
    if (e.pointerType === 'mouse') on.hover(undefined);
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    on.camera()?.zoom(1.05 ** (e.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? e.deltaY / 40 : e.deltaY));
  }, { passive: false });
}
