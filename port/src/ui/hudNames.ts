// Names and colours of the castles on the battle screen (P8.4fi). A level record gives each castle a crest number, which is
// also its colour, and a name for the computer, which the game writes with the strength in Roman numerals (0x4a1250).
import { FREE_CREST, type LevelRecord } from '../campaign/levelRecord.js';
import { castleOf, type Game } from '../play.js';
import { isComputer } from '../sim/state.js';
import { TEAM_COLOURS } from './hudGauges.js';

const recordOf = (game: Game): LevelRecord | undefined => game.match.sim.inputs.rules.goals?.records[0];

/** Colour of a castle, 0xRRGGBB. */
export function teamColour(game: Game, side: number): number {
  const crest = recordOf(game)?.crest[castleOf(game, side).side] ?? FREE_CREST + side;
  return TEAM_COLOURS[crest] ?? TEAM_COLOURS[side]!;
}

const FIRST_NAME = 144, REALMS = 109;
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

/** "Otto V" for a computer. `person` names the others. */
export function castleName(game: Game, side: number, word: (index: number) => string, person: (side: number) => string): string {
  const castle = castleOf(game, side);
  if (!isComputer(castle)) return person(side);
  const name = word(FIRST_NAME + (recordOf(game)?.name[castle.side] ?? side));
  return name ? `${name} ${ROMAN[castle.level] ?? castle.level}` : person(side);
}

/** Place of the realm's name (the queen it serves) in ml_phrasen.dat. */
export const realmPhrase = (game: Game, side: number): number => REALMS + game.match.sim.magic.players[side]!.queen;
