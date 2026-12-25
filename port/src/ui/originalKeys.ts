// The keyboard and right mouse button of the match page (P8.5m, notes/P8.5m-original-keys.md). The page hands over what
// its buttons do; a key works only when its button does.
import type { Screen } from './battleHud.js';
import type { Aim } from '../aim.js';
import { PAD_TAX, actionOf, aimKey, cycleSlot, isAimKey, weaponNumber } from '../originalKeys.js';
import { settings, type Action } from '../settings.js';
import type { PanelId } from './hudLayout.js';

export interface CameraKeys {
  turn(yaw: number, pitch: number): void;
  pan(right: number, forward: number): void;
  zoom(factor: number): void;
}

export interface KeyPage {
  /** A match is on and not over. */
  playing(): boolean;
  /** The 3D picture's camera and controls, when it is shown. */
  camera(): CameraKeys | undefined;
  placing(): boolean;
  stopPlacing(): void;
  turnPiece(): void;
  /** The battle screen, when it is shown. */
  screen(): Screen | undefined;
  /** Presses a button of the battle screen's right panel; false when there is none or it is off. */
  panel(id: PanelId | 'log'): boolean;
  /** Closes what lies over the match or is chosen; false when there was nothing. */
  close(): boolean;
  /** Weapons in the order of the game's list. */
  list(): number[];
  slot(): number;
  choose(slot: number): void;
  aim(): Aim;
  setAim(aim: Aim): void;
  /** Type and facing of the chosen weapon; undefined when it is a zeppelin, which the aim keys steer. */
  weapon(): { type: number; mode: number } | undefined;
  steer(step: Action): void;
  fire(): void;
  undoAim(): void;
  /** Shows where the last shot of the chosen weapon came down, for as long as `on`. */
  showImpact(on: boolean): void;
  repair(): void;
  tax(by: number): void;
  /** Presses a button of the plain panel, when it is there and on. */
  click(id: 'magicBtn' | 'researchBtn' | 'autoRepairBtn' | 'optionsBtn'): void;
  /** Brings a part of the plain panel into view. */
  reveal(id: 'buy' | 'giveTo' | 'chosenLevel'): void;
  lookAtCastle(): void;
  pause(on?: boolean): boolean;
}

const CAMERA: Partial<Record<Action, (c: CameraKeys) => void>> = {
  turnLeft: (c) => c.turn(-0.1, 0), turnRight: (c) => c.turn(0.1, 0), forward: (c) => c.pan(0, 0.05), back: (c) => c.pan(0, -0.05),
  moveLeft: (c) => c.pan(-0.05, 0), moveRight: (c) => c.pan(0.05, 0), zoomIn: (c) => c.zoom(0.9), zoomOut: (c) => c.zoom(1.1),
};

/** In the castle view the aim keys move the camera (0x40f542): turn, tilt, and Home and End zoom. */
const CASTLE_CAMERA: Partial<Record<Action, (c: CameraKeys) => void>> = {
  left: (c) => c.turn(0.1, 0), right: (c) => c.turn(-0.1, 0), up: (c) => c.turn(0, 0.05), down: (c) => c.turn(0, -0.05),
  reset: (c) => c.zoom(0.9), impact: (c) => c.zoom(1.1),
};

/** The impact view lasts while its key is down (0x410332). */
export function handleKeyUp(event: KeyboardEvent, page: KeyPage): void {
  if (actionOf(settings.current.keys, event) === 'impact') page.showImpact(false);
}

/** Back to the castle view, as the right mouse button does (0x45e660, 0x45ec20). False when there is nothing to leave. */
export function goBack(page: KeyPage): boolean {
  if (page.placing()) {
    page.stopPlacing();
    return true;
  }
  if (page.close()) return true;
  const screen = page.screen();
  // The right button leaves the weapon view alone (0x45e990): there it only turns the camera.
  if (screen === undefined || screen === 'castle' || screen === 'weapon') return false;
  return page.panel('castleView');
}

export function handleKey(event: KeyboardEvent, page: KeyPage): void {
  if (event.metaKey || event.altKey) return;
  const target = event.target as Element | null;
  const typing = target?.closest?.('input, textarea, select') != null;
  // Shift does what Ctrl does where the browser keeps Ctrl for itself; with a letter it is just the letter.
  const fast = event.ctrlKey || (event.shiftKey && event.key.length > 1);
  const done = (): void => event.preventDefault();
  if (target?.closest?.('dialog')) return; // a card over the page works its own keys

  if (event.key === 'Escape') {
    // Escape leaves what is open; in the castle view it opens the options (0x40edad).
    done();
    if (page.pause()) page.pause(false);
    else if (page.placing()) page.stopPlacing();
    else if (!page.close()) {
      if (page.screen() !== undefined && page.screen() !== 'castle') page.panel('castleView');
      else if (page.playing() && !page.panel('options')) page.click('optionsBtn');
    }
    return;
  }
  const tax = PAD_TAX[event.code];
  if (tax !== undefined) {
    if (!page.playing() || page.pause()) return;
    done();
    page.tax(tax);
    return;
  }
  const action = actionOf(settings.current.keys, event);
  if (action === undefined) return;
  // With Ctrl only the aim goes faster; Ctrl and another key stays the browser's.
  if (event.ctrlKey && !isAimKey(action)) return;

  // F keys act from anywhere; other keys leave fields alone. The arrows keep aiming while a menu has the focus.
  if (typing && !/^F\d+$/.test(event.key) && !(target?.matches('select') && (isAimKey(action) || action === 'turnPiece'))) return;
  if (action === 'fire' && target?.closest('.panel button')) return; // the keyboard works the panel

  if (action === 'pause') {
    if (!page.playing()) return;
    done();
    page.pause(!page.pause());
    return;
  }
  if (page.pause()) return; // nothing else works in a paused match (0x40eb40)

  if (action === 'options') {
    done();
    if (!page.panel('options')) page.click('optionsBtn');
    return;
  }
  const screen = page.screen();
  const move = CAMERA[action] ?? (screen === 'castle' ? CASTLE_CAMERA[action] : undefined);
  const camera = page.camera();
  if (move && camera) {
    done();
    move(camera);
    return;
  }
  if (action === 'turnPiece' || (action === 'repair' && page.placing())) {
    page.turnPiece();
    return;
  }
  if (isAimKey(action)) {
    done();
    const weapon = page.weapon();
    if (!weapon) page.steer(action);
    else page.setAim(aimKey(page.aim(), action, weapon.type, weapon.mode, fast)!);
    return;
  }
  if (!page.playing()) {
    if (action === 'fire') {
      done();
      page.fire(); // the free shot on a level without a match
    } else if (/^F\d+$/.test(event.key)) done(); // no reload or browser search from a game key
    return;
  }
  done();
  const list = page.list();
  const view = (slot: number | undefined): void => {
    if (slot !== undefined) page.choose(slot);
  };
  const number = weaponNumber(action);
  if (number !== undefined) {
    if (screen !== 'buildings' && screen !== 'weapons') view(list[number]);
    return;
  }
  switch (action) {
    case 'fire':
      // In the castle view Space goes to the chosen weapon, it does not fire (0x40f8ea).
      if (screen === 'castle' && list.length > 0) view(list.includes(page.slot()) ? page.slot() : list[0]);
      else page.fire();
      break;
    case 'castleView':
      if (!page.panel('castleView')) page.lookAtCastle();
      break;
    case 'weaponView':
    case 'prevWeapon':
      view(screen === undefined || screen === 'weapon' ? cycleSlot(list, page.slot(), -1) : list.includes(page.slot()) ? page.slot() : list[0]);
      break;
    case 'nextWeapon':
      view(screen === undefined || screen === 'weapon' ? cycleSlot(list, page.slot(), 1) : list.includes(page.slot()) ? page.slot() : list[0]);
      break;
    case 'buildMenu':
      if (!page.panel('buildings')) page.reveal('buy');
      break;
    case 'weaponMenu':
      if (!page.panel('weapons')) page.reveal('buy');
      break;
    case 'research':
      if (!page.panel('research')) page.click('researchBtn');
      break;
    case 'magic':
      if (!page.panel('magic')) page.click('magicBtn');
      break;
    case 'mission':
      if (!page.panel('mission')) page.reveal('chosenLevel');
      break;
    case 'support':
      if (!page.panel('support')) page.reveal('giveTo');
      break;
    case 'reset':
      page.undoAim();
      break;
    case 'impact':
      page.showImpact(true);
      break;
    case 'repair':
      page.repair();
      break;
    case 'messages':
      page.panel('log'); // the plain page always shows its log
      break;
    case 'autoRepair':
      // The key is kept from the browser either way, which would reload the page on F5.
      if (!page.panel('autorepair')) page.click('autoRepairBtn');
      break;
  }
}
