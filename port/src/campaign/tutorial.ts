// The three tutorials (P8.5g; notes/P8.5g-tutorials.md, proven against the emulated original in P8.5o): the step checker 0x421380, which the game runs every 16 ticks,
// its hint clips and its cards. Pure functions and one small state class; no DOM. The texts, the pictures and the times of the
// hints are read from the user's own files, no game text is here.

import type { Game } from '../play.js';
import type { CastleStart } from '../castles.js';
import { direction } from '../direction.js';
import { castleBox } from '../sim/impacts.js';
import { cellCentre, count, weaponCentre, type SimCastle, type SimEvent } from '../sim/state.js';

export const TUTORIALS = 3;
/** Step 0x0a asks for the click that ends the tutorial, step 0x0b says that every enemy palace is gone. */
export const LAST_STEP = 0x0a;
export const WON_STEP = 0x0b;
const STEPS = 12;

// ---- what the steps look at ----

/** The parts of the page that a step asks about. The game keeps them in its view byte 0x239b377 and next to it. */
export interface TutorialView {
  /** Way of the camera as the game keeps it (0x2378fc2): whole degrees, see `cameraWay`. */
  camera: number;
  /** Heading that the chosen weapon shall have (0x237ff12): half degrees 0..719; undefined without a weapon. */
  aim: number | undefined;
  screen: 'castle' | 'weapon' | 'other';
  /** The player watches where the shot comes down (0x2378caa). */
  hitView: boolean;
  /** What the buy menu shows (0x23a383f: 0x0c buildings, 0x0b weapons). */
  buying: 'buildings' | 'weapons' | undefined;
}

/** What the player did; the game keeps each in a byte of its own until a step clears it. */
export interface Deeds {
  /** The help card was closed with "Weiter" (0x2378fcb). */
  helpRead: boolean;
  /** A building was clicked in the picture and on the overview map (0x2378fc7, 0x2378fc8). */
  buildingClicked: boolean;
  mapClicked: boolean;
  /** The overview map brought the castle view back (0x2378fc6). */
  castleByMap: boolean;
  /** Another weapon was chosen (0x2378fca). */
  weaponChosen: boolean;
  /** Type of the last weapon fired that the game notes, 0 for none (0x2378fcc). */
  fired: number;
  /** The last spell cast, 0 for none (0x2378fcd). */
  cast: number;
}

/** What the match holds. Sides are slots of the level record; the player's is 0. */
export interface Scene {
  /** Finished buildings of the group of a type (0x4210e0). */
  buildings(side: number, type: number): number;
  /** Weapons of a type (0x4212d0). */
  weapons(side: number, type: number): number;
  /** The player's finished research (0x237f42c) and known spells (0x237f430). */
  readonly research: number;
  readonly spells: number;
  /** Way from the player's castle to the middle of another, in the camera's degrees. */
  castleWay(side: number): number;
  /** Way from the chosen weapon to the first building of a type, the same way; undefined when none is finished. */
  buildingWay(side: number, type: number): number | undefined;
}

const PLAYER = 0;
const WALL = 0, FARM = 0x12, MASON = 0x14, SMITHY = 0x16, WINDMILL = 0x19, GENIUS = 0x1a, MAGIC_TOWER = 0x1b, PALACE = 0x1d;
const CATAPULT = 0x22, LONG_FRITZ = 0x24, TREBUCHET = 0x26, CANNON = 0x2e, ZEPPELIN = 0x34;
const RAIN = 0x70, STORM = 0x73;
/** The weapons whose shot the game notes (0x424aec..0x424b07, 0x4244c4). */
const NOTED_SHOTS: ReadonlySet<number> = new Set([CATAPULT, LONG_FRITZ, TREBUCHET, CANNON, ZEPPELIN]);

/** Sides whose palaces end a tutorial early when all are gone. */
const ENEMIES: readonly (readonly number[])[] = [[2], [3], [1, 2, 3]];

// The game measures ways in whole degrees turned by the player's castle, and compares them without going round the
// circle: a way just below 360 is far from one just above 0.

/** Way from one point to another as the game counts it for a castle turned `turns` quarters (0x421505, 0x421647). */
function wayOf([x, z]: readonly [number, number], [tx, tz]: readonly [number, number], turns: number): number {
  return (((direction((tx - x) >> 2, (tz - z) >> 2) - 0xc00 + turns * 0x400) & 0xfff) * 360) >> 12;
}

/** The game's camera way for a picture that looks `degrees` from +z towards +x (0x43a021). */
export const cameraWay = (degrees: number): number => (((180 + Math.floor(degrees)) % 360) + 360) % 360;

/** Step 1 of tutorial 1: the camera looks at the enemy castle (0x42156b). */
const looksAt = (camera: number, way: number): boolean => Math.abs(camera - way) < 6;

/** Step 4 of tutorial 1: the weapon shall point at the windmill (0x421690). */
function aimsAt(aim: number, way: number): boolean {
  const back = -((aim & 0x3ff) >> 1);
  return Math.abs(way - (back + 360)) < 2 || Math.abs(way - ((back + 720) % 360)) < 2;
}

type Step = (scene: Scene, view: TutorialView, deeds: Deeds) => boolean;

/** Conditions of the steps 0..9 of each tutorial. Step 0x0a has none: only its card leads on. */
const LADDER: readonly (readonly Step[])[] = [
  [
    (_s, _v, d) => d.helpRead,
    (s, v) => looksAt(v.camera, s.castleWay(2)),
    (_s, _v, d) => d.buildingClicked && d.mapClicked,
    (_s, v) => v.screen === 'weapon',
    (s, v) => {
      const way = s.buildingWay(2, WINDMILL);
      return way !== undefined && v.aim !== undefined && aimsAt(v.aim, way);
    },
    (_s, v, d) => (d.fired === CANNON || d.fired === CATAPULT) && v.hitView,
    (s) => s.buildings(2, WINDMILL) === 0,
    (_s, _v, d) => d.weaponChosen,
    (_s, v, d) => v.screen === 'castle' && d.castleByMap,
    (s) => s.weapons(2, CATAPULT) === 0,
  ],
  [
    (_s, v) => v.buying === 'buildings',
    (s) => s.buildings(PLAYER, MASON) !== 0,
    (s) => s.buildings(PLAYER, FARM) > 5,
    (s) => s.buildings(PLAYER, WALL) > 4,
    (_s, v) => v.buying === 'weapons',
    (s) => s.weapons(PLAYER, CATAPULT) !== 0,
    (s) => s.buildings(PLAYER, SMITHY) !== 0,
    (s) => s.weapons(PLAYER, CANNON) !== 0,
    (s) => s.weapons(PLAYER, ZEPPELIN) !== 0,
    (_s, _v, d) => d.fired === ZEPPELIN,
  ],
  [
    (s) => s.buildings(PLAYER, GENIUS) !== 0,
    (s) => (s.research & 0x400) !== 0,
    (_s, _v, d) => d.fired === LONG_FRITZ,
    (s) => (s.research & 0x10000) !== 0,
    (s) => (s.research & 0x2000) !== 0,
    (_s, _v, d) => d.fired === TREBUCHET,
    (s) => s.buildings(PLAYER, MAGIC_TOWER) !== 0,
    (_s, _v, d) => d.cast === RAIN,
    (s) => (s.spells & 0x20) !== 0,
    (_s, _v, d) => d.cast === STORM,
  ],
];

/** Step 7 of tutorial 1, which follows step 4 directly when the windmill is gone before the player aimed (0x42162c). */
const AFTER_WINDMILL = 7;

/** The step after a check of `step`. At most one step per check. Clears the deeds that the next step waits for. */
export function nextStep(tutorial: number, step: number, scene: Scene, view: TutorialView, deeds: Deeds): number {
  if (ENEMIES[tutorial - 1]!.every((side) => scene.buildings(side, PALACE) === 0)) return WON_STEP;
  if (tutorial === 1 && step === 4 && scene.buildingWay(2, WINDMILL) === undefined) return AFTER_WINDMILL;
  if (LADDER[tutorial - 1]![step]?.(scene, view, deeds) !== true) return step;
  if (tutorial === 1) {
    if (step === 0) deeds.helpRead = false;
    if (step === 1) deeds.buildingClicked = deeds.mapClicked = false;
    if (step === 6) deeds.weaponChosen = false;
    if (step === 7) deeds.castleByMap = false;
  }
  return step + 1;
}

// ---- hints ----

const HINTS_PER_STEP = 4;
const IMAGE_BASE = 0x400000;
/** Seconds since a step began after which its hints are repeated: shorts [step of all tutorials][repeat]. */
const DELAY_TABLE = 0x536560;
const REPEATS = 3;

/** Seconds of the hints, from the bytes of the user's Ballerburg.exe; null when the file is too short. */
export function readHintDelays(exe: Uint8Array): ((tutorial: number, step: number, repeat: number) => number) | null {
  const at = DELAY_TABLE - IMAGE_BASE;
  const perTutorial = (LAST_STEP + 1) * HINTS_PER_STEP;
  if (exe.length < at + 2 * TUTORIALS * perTutorial) return null;
  const view = new DataView(exe.buffer, exe.byteOffset, exe.byteLength);
  return (tutorial, step, repeat) => view.getInt16(at + 2 * ((tutorial - 1) * perTutorial + step * HINTS_PER_STEP + repeat), true);
}

const letter = (n: number): string => String.fromCharCode(0x61 + n);
const twoDigits = (n: number): string => String(n).padStart(2, '0');

/** Clip of a hint under the Sound folder, in lower case: 0 when the step begins, then 1..3. */
export const hintFile = (tutorial: number, step: number, repeat: number): string =>
  `speech/${letter(tutorial - 1)}${twoDigits(step + 1)}${letter(repeat)}.mp3`;

// ---- a running tutorial ----

/** What a check brings: a clip to say, and whether the help card opens by itself. */
export interface Heard { readonly clip?: string; readonly card?: true }

/** The first hint comes once the game's clock is past this tick (0x40e1c3), whatever the step is by then. */
const FIRST_HINT = 0x20;
const CHECK_MASK = 0x0f;

export class TutorialRun {
  step = 0;
  readonly deeds: Deeds = {
    helpRead: false, buildingClicked: false, mapClicked: false, castleByMap: false, weaponChosen: false, fired: 0, cast: 0,
  };
  /** Second in which the step began, and the hints said since. */
  private since = 0;
  private repeats = 0;

  constructor(readonly tutorial: number, private readonly delay: (tutorial: number, step: number, repeat: number) => number) {
    if (!Number.isInteger(tutorial) || tutorial < 1 || tutorial > TUTORIALS) throw new RangeError('tutorial 1..3');
  }

  /** After a click on "Weiter" the tutorial is over (0x45bf18). */
  get done(): boolean { return this.step >= LAST_STEP; }

  /** Follows the shots and spells of the player's castle (`side` in the list of castles). */
  event(e: SimEvent, side: number): void {
    if (e.kind === 'launch' && e.side === side && NOTED_SHOTS.has(e.type)) this.deeds.fired = e.type;
    if (e.kind === 'magic' && e.side === side && e.what === 'cast') this.deeds.cast = e.spell;
  }

  /** To be called on every tick; `tick` counts from 0. */
  tick(tick: number, scene: Scene, view: TutorialView): Heard {
    const heard = (tick & CHECK_MASK) === 0 ? this.check(tick >> 4, scene, view) : {};
    return tick === FIRST_HINT ? { ...heard, clip: hintFile(this.tutorial, 0, 0) } : heard;
  }

  private check(second: number, scene: Scene, view: TutorialView): Heard {
    const before = this.step;
    this.step = nextStep(this.tutorial, before, scene, view, this.deeds);
    if (this.step !== before) {
      this.since = second;
      this.repeats = 0;
      return this.step === WON_STEP ? { card: true } : { clip: hintFile(this.tutorial, this.step, 0) };
    }
    // A won battle asks for its card with every check (0x421a92).
    if (this.step >= WON_STEP) return { card: true };
    if (this.repeats >= REPEATS) return {};
    if (second - this.since <= this.delay(this.tutorial, this.step, this.repeats)) return {};
    this.repeats += 1;
    // With the last hint the card opens as well.
    return { clip: hintFile(this.tutorial, this.step, this.repeats), ...(this.repeats === REPEATS && { card: true as const }) };
  }
}

// ---- the match as the steps see it ----

/** Middle of a castle's box, halves cut off towards zero as in the game. */
function castleMiddle(start: CastleStart): [number, number] {
  const { xmin, xmax, ymin, ymax } = castleBox(start);
  return [Math.trunc((xmin + xmax) / 2), Math.trunc((ymin + ymax) / 2)];
}

/** `slot` is the chosen weapon of the player. */
export function sceneOf(g: Game, slot: number): Scene {
  const { sim } = g.match;
  const at = (side: number): SimCastle | undefined => sim.castles.find((c) => c.side === side);
  const middle = (c: SimCastle): [number, number] => castleMiddle(c.start);
  const own = at(PLAYER)!;
  return {
    buildings: (side, type) => { const c = at(side); return c ? count(c, type) : 0; },
    weapons: (side, type) => at(side)?.weapons.filter((w) => w?.type === type).length ?? 0,
    research: own.research,
    spells: sim.magic.players[sim.castles.indexOf(own)]!.magician.known,
    castleWay: (side) => wayOf(middle(own), middle(at(side)!), own.start.type),
    buildingWay(side, type) {
      const castle = at(side);
      if (castle === undefined || count(castle, type) === 0) return undefined;
      const goal = castle.cells.find((c) => c?.type === type);
      if (!goal) return undefined;
      const weapon = own.weapons[slot];
      return wayOf(weapon ? weaponCentre(own, weapon) : middle(own), cellCentre(goal), own.start.type);
    },
  };
}

// ---- texts and pictures of the cards ----

/** Entries of the archive with all texts, and with their offsets as 32-bit numbers. */
export const PHRASES = 'Data\\ml_phrasen.dat';
export const PHRASE_OFFSETS = 'Data\\ml_phrasenpointer.dat';
/** Number of the first tutorial text (0x535c68 in the table at 0x535808). */
const FIRST_TEXT = 0x118;

export interface TutorialText {
  /** The task in one line; '-' on the card for a won battle. */
  readonly task: string;
  readonly help: string;
}

/** The task and the help text of a step, 0..11. */
export function tutorialText(phrases: Uint8Array, offsets: Uint8Array, tutorial: number, step: number): TutorialText {
  const table = new DataView(offsets.buffer, offsets.byteOffset, offsets.byteLength);
  const read = (index: number): string => {
    const from = table.getUint32(4 * index, true);
    const to = phrases.indexOf(0, from);
    if (from >= phrases.length || to < 0) throw new RangeError(`no text ${index}`);
    return new TextDecoder('windows-1252').decode(phrases.subarray(from, to)).replaceAll(/ ?@n/g, '\n');
  };
  const index = FIRST_TEXT + 2 * ((tutorial - 1) * STEPS + step);
  return { task: read(index), help: read(index + 1) };
}

/** Archive entry of a card's picture (0x45bac0). */
export const cardPicture = (tutorial: number, step: number): string =>
  `Images\\MenuItems\\tutorial\\${letter(tutorial - 1)}${twoDigits(step + 1)}.jpg`;
