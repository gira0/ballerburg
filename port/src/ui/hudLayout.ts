// Where the game's battle screen puts its pieces, and which part of which picture each one is (P8.4fh).
// Positions are those of the 1024x768 screen (notes/P5.1-ui-layout.md, notes/P5.1a-battle-screen-paint.md); picture
// parts are what the original painter passes to the renderer at that width (tools_src/battle_paint.py --json).
// Only numbers: the pictures and the words are read from the player's own game folder (hudArt.ts).

export const HUD_WIDTH = 1024, HUD_HEIGHT = 768;
/** The bottom block starts here and keeps its offset from the bottom centre. */
export const BOTTOM_Y = 544;

/** Picture files of Main.cpr below Images\MenuItems\32Bit. `stone` also takes the level's theme. */
export const SHEETS = {
  stone: '1024Steinblende_', middle: '1024Mittelblende', map: '1024Karte', compass: '1024Kompass',
  left: '1024Buttons1', right: '1024Buttons2', magic: '1024Magieblende',
  // The tutorial's question mark, and the title plate and buttons of its card.
  tutor: '1024tutorial', plates: 'mainbuttons01', buttons: 'mainbuttons05',
} as const;
export type SheetName = keyof typeof SHEETS;

/** A part of a sheet: x, y, width, height. */
export type Part = readonly [SheetName, number, number, number, number];
/** A place on the 1024x768 screen: x, y. */
export type At = readonly [number, number];

export interface Piece { readonly part: Part; readonly at: At }

export const BOTTOM_ART: readonly Piece[] = [
  { part: ['map', 0, 0, 205, 207], at: [3, 566] },
  { part: ['map', 0, 0, 205, 207], at: [818, 566] },
  { part: ['middle', 0, 0, 232, 195], at: [204, 575] },
  { part: ['middle', 232, 0, 230, 195], at: [586, 575] },
];
/** The middle piece: the castle view with the tax rate, or the weapon view with its two counters. */
export const CENTRE = { at: [436, 557] as At, castle: ['middle', 150, 195, 150, 211] as Part, weapon: ['middle', 0, 195, 150, 211] as Part,
  magic: ['magic', 0, 0, 150, 211] as Part };

/** Buttons of the bottom bar. Their four looks (normal, under the mouse, pressed, off) lie 32 rows apart. */
export const BAR = {
  tearDown: [232, 658], repair: [232, 692], back: [232, 658], reset: [596, 658], hitView: [596, 692],
} as const satisfies Record<string, At>;
export const BAR_PART: Part = ['right', 0, 128, 192, 32];
export const ROW_STEP = 32;

export const TAX_DOWN: Piece = { part: ['middle', 460, 195, 23, 26], at: [456, 598] };
export const TAX_UP: Piece = { part: ['middle', 483, 195, 23, 26], at: [543, 598] };
export const TAX_TEXT: At = [512, 600];
export const EMBLEM: At = [480, 651];

/** The weapon view's controls. */
export const FIRE: Piece = { part: ['middle', 300, 195, 42, 42], at: [490, 656] };
export const FIRE_STEP = 42;
export const ARROWS = {
  left: { part: ['middle', 437, 195, 23, 36], at: [466, 661] },
  right: { part: ['middle', 378, 195, 23, 36], at: [533, 661] },
  up: { part: ['middle', 342, 195, 36, 23], at: [493, 632] },
  down: { part: ['middle', 401, 195, 36, 23], at: [493, 699] },
  previous: { part: ['map', 226, 124, 29, 31], at: [440, 699] },
  next: { part: ['map', 226, 0, 29, 31], at: [554, 700] },
} as const satisfies Record<string, Piece>;
/** The two coarse controls above the counters: the left half steps down, the right half up. */
export const DIALS: readonly Piece[] = [
  { part: ['middle', 378, 339, 60, 27], at: [450, 597] },
  { part: ['middle', 378, 339, 60, 27], at: [512, 597] },
];
export const DIGITS = { heading: [452, 471, 490], value: [514, 533, 552], y: 600, part: ['middle', 352, 287, 18, 23] as Part, step: 20 };

/** The opponent view (screen 10, 0x454880 and 0x460410): the castle that a spell goes to. */
export const TARGET = {
  cast: { part: ['middle', 300, 195, 42, 42], at: [490, 627] } as Piece,
  previous: { part: ['middle', 300, 363, 28, 30], at: [463, 680] } as Piece,
  next: { part: ['middle', 328, 363, 22, 30], at: [539, 680] } as Piece,
  marker: ['compass', 139, 0, 26, 30] as Part, markerAt: [499, 677] as At,
};

export const GAUGES = {
  left: { frame: { part: ['compass', 0, 173, 192, 38], at: [233, 617] } as Piece, track: [243, 627] as At, text: [329, 624] as At },
  right: { frame: { part: ['compass', 0, 211, 192, 38], at: [598, 617] } as Piece, track: [608, 627] as At, text: [694, 624] as At },
  trackSize: [172, 18] as At,
  /** The bar without colour, and the light on it. */
  track: ['map', 0, 218, 172, 18] as Part, light: ['map', 0, 208, 172, 2] as Part,
};

export const MAPS = { own: [23, 585] as At, enemy: [838, 585] as At, size: 161, cell: 5, down: 4 };

/** Arrows to a target outside the second map, clockwise from up. */
export const TARGET_ARROWS: readonly Part[] = [
  ['map', 78, 56, 11, 12], ['map', 77, 96, 12, 11], ['map', 112, 56, 12, 11], ['map', 98, 95, 12, 12],
  ['map', 89, 56, 11, 12], ['map', 88, 96, 11, 11], ['map', 100, 56, 12, 11], ['map', 67, 96, 11, 11],
];

/** "Gegner", the name and the realm above the second map; x is their right end. */
export const CAPTIONS = { x: 970, y: [490, 508, 526] };

/** The countdown of a Superwaffe: the badge, the middle of the top of its number, and one digit. */
export const BADGE = { at: [20, 20] as At, number: [60, 40] as At, digit: [28, 40] as At };

export const INFO = {
  left: { part: ['map', 78, 19, 31, 37], at: [215, 728] } as Piece,
  middle: { part: ['map', 109, 19, 1, 37], at: [246, 728] } as Piece,
  middleWidth: 532,
  right: { part: ['map', 110, 19, 31, 37], at: [778, 728] } as Piece,
  text: [237, 734] as At,
};

/** The open message log: the info line's border drawn around a black paper (0x4520a8 to 0x4523dc). */
export const LOG = {
  at: [215, 536] as At, size: [594, 229] as At, paper: [229, 552, 566, 212] as const, sheet: 'map' as SheetName, pitch: 20,
  /** Copies: source x, y, w, h and place x, y, w, h. */
  frame: [
    [78, 19, 31, 19, 215, 536, 31, 19], [109, 19, 1, 17, 246, 536, 532, 17], [110, 19, 31, 18, 778, 536, 31, 18],
    [80, 38, 31, 1, 215, 553, 29, 192], [110, 37, 29, 1, 778, 553, 29, 192],
    [78, 37, 31, 18, 215, 746, 31, 18], [110, 37, 31, 18, 778, 746, 31, 18], [109, 38, 1, 17, 246, 747, 532, 18],
  ] as const,
  button: [246, 730] as At, buttonSize: [532, 32] as At,
};

export const TOP = {
  icons: [
    { part: ['compass', 0, 137, 40, 36], at: [264, 5] },
    { part: ['compass', 75, 137, 19, 33], at: [478, 7] },
    { part: ['compass', 40, 137, 35, 27], at: [651, 13] },
  ] as readonly Piece[],
  texts: [[312, 14], [506, 14], [694, 14]] as readonly At[],
};

export const COMPASS = {
  disc: { part: ['compass', 0, 0, 137, 137], at: [841, 43] } as Piece,
  windBox: { part: ['compass', 139, 30, 44, 44], at: [887, 89] } as Piece,
  marker: ['compass', 139, 0, 26, 30] as Part,
  strength: [909, 100] as At,
  /** Square that holds everything that turns with the camera. */
  turning: { at: [784, 0] as At, size: 240 },
};

/** The right edge panel, top to bottom: ids 1100 to 1109. `phrase` is its word in ml_phrasen.dat. */
export const RIGHT_PANEL = [
  { id: 'options', phrase: 160 }, { id: 'support', phrase: 161 }, { id: 'mission', phrase: 162 }, { id: 'magic', phrase: 163 },
  { id: 'research', phrase: 164 }, { id: 'autorepair', phrase: 165 }, { id: 'weapons', phrase: 166 },
  { id: 'buildings', phrase: 167 }, { id: 'weaponView', phrase: 168 }, { id: 'castleView', phrase: 169 },
] as const;
export type PanelId = (typeof RIGHT_PANEL)[number]['id'];
export const RIGHT = { closed: 998, open: 816, y: 216, pitch: 33, part: ['right', 0, 0, 207, 32] as Part };
/** The left edge panel: entries stack upwards from the bottom one. Weapons use the lower looks of the sheet. */
export const LEFT = {
  closed: -182, open: 0, y: 514, pitch: 33, max: 16,
  /** A weapon's reload bar and the light at its end; its name; the middle of a buy entry's name. */
  bar: [6, 7] as At, barSize: [172, 18] as At, cap: ['map', 0, 210, 8, 8] as Part, weaponText: [16, 4] as At, menuText: [98, 4] as At,
  menu: ['left', 0, 0, 207, 32] as Part, weapon: ['left', 0, 128, 207, 32] as Part,
};

export const PHRASES = { tearDown: 216, repair: 217, hitView: 170, bombView: 261, flightView: 262, reset: 171, loadBomb: 242, back: 239, ready: 238, reloading: 142, gold: 126,
  support: 161, resting: 113, learning: 114, enemy: 483, ally: 486 } as const;
/** Names of the pieces and of the research, by their numbers. */
export const PIECES = 8, RESEARCHES = 100;

/** Words of the options page in ml_tooltips.dat, and the one before a castle's name on the support page with its help. */
export const TIPS = { sound: 0x09, giveUp: 0xc4, leave: 0xc6, support: 0xe1 } as const;
/** Room of a castle's name in an entry. */
export const NAME_WIDTH = 162;

/** The goal window, centred (0x455d00); the port puts a button in it. */
export const GOAL_WINDOW = { y: 164, size: [640, 340] as At };

/** Scale of the screen on a stage of this size. Below MIN_SCALE the buttons are too small to use. */
export const MIN_SCALE = 0.6, MAX_SCALE = 1.5;
export const hudScale = (width: number, height: number): number => Math.min(MAX_SCALE, width / HUD_WIDTH, height / HUD_HEIGHT);
