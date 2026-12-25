// The message log of the battle screen (P8.4fi; ring buffer 0x47ec70, texts 0x483320): what the game tells the player in
// the info line, with the words of the player's own ml_phrasen.dat. When each message comes is read from the callers of
// 0x483320 (notes/P8.4fi-battle-screen-look.md); it is not compared with the running game.
import { fullDurability } from '../damage.js';
import { reasonText, type Game } from '../play.js';
import { SAFE_GOLD } from '../removalLosses.js';
import { allowed } from '../sim/economy.js';
import {
  TYPE_PALACE, TYPE_SUPERWEAPON, TYPE_TREASURY, cellAtWorld, count, type Sim, type SimAction, type SimCastle, type SimEvent,
} from '../sim/state.js';
import { MAGIC_TOWER, READY } from '../spells.js';

export const LOG_LINES = 10;
/** Longest message (0x47ec70). */
const MAX_LENGTH = 255;

export interface Message { readonly text: string; readonly tick: number }

export class MessageLog {
  /** Oldest first. */
  readonly messages: Message[] = [];
  /** Called with every new message but those before the first tick (0x483320). */
  onMessage: (() => void) | undefined;

  add(text: string, tick: number): void {
    if (text === '' || text.length > MAX_LENGTH) return;
    this.messages.push({ text, tick });
    if (this.messages.length > LOG_LINES) this.messages.shift();
    if (tick !== 0) this.onMessage?.();
  }

  get latest(): Message | undefined { return this.messages.at(-1); }

  clear(): void { this.messages.length = 0; }
}

/** How strongly the info line shows a message, 0 to 1: it fades out in 510 ticks (0x451e70). */
export const fading = (message: Message, tick: number): number => Math.max(0, 255 - ((tick - message.tick) >> 1)) / 255;

/** Places of the messages in ml_phrasen.dat. */
export const MESSAGE = {
  built: 172, fire: 173, destroyed: 174, treasuryLost: 175, otherStarts: 176, otherResearched: 177, superweapon: 178,
  magicianReady: 179, spellLearnt: 180, researched: 181, palaceWeak: 182, purseFull: 183, giftArrived: 185, beaten: 186,
  spellOnYou: 188, tooMuchGold: 240,
} as const;

/** Refused shots with a text of their own. */
const REFUSED = { reloading: 210, turning: 211, 'too early': 212, rain: 214, gold: 215 } as const;

/** The game's own words for a refused order, or undefined when it has none. */
export function refusalPhrase(reason: string): number | undefined {
  const key = (Object.keys(REFUSED) as (keyof typeof REFUSED)[]).find((k) => reasonText(k) === reason);
  return key && REFUSED[key];
}

/** Names that the texts of the messages ask for. */
export interface MessageWords {
  phrase(index: number): string;
  /** Name of a castle's lord. */
  castle(side: number): string;
}

const PIECES = 8, RESEARCHES = 100;

/** Fills in a text (0x483320): $s and $o are castles, $v and $k numbers, $b a piece and $e a research. */
export function expand(text: string, a: number, b: number, words: MessageWords): string {
  return text.replace(/\$(.)/g, (_, code: string) => {
    switch (code) {
      case 'b': return words.phrase(PIECES + b);
      case 'e': return words.phrase(RESEARCHES + b);
      case 'k': return String(b);
      case 'o': return words.castle(b);
      case 's': return words.castle(a);
      case 'v': return String(a);
      default: return '';
    }
  });
}

type Say = (id: number, a?: number, b?: number) => void;

const TYPE_CRATER = 0x10, TYPE_TAVERN = 0x13;
const FIRST_NEWS = 5, WEAK_PALACE = 50, PURSE_PAUSE = 0xf0, MAX_GOLD = 100000, GIFT_GOLD = 1000, ARRIVED = 100;

/** Turns what happens in a match into the messages for the castle `me`. */
export class MessageWatch {
  private burning: ReadonlySet<number>;
  private readonly researching: number[];
  private readonly superweapons: number[];
  private ready: boolean;
  private palace: number;
  private purse = -PURSE_PAUSE;
  private gifts: SimCastle['gift'][];

  constructor(private readonly sim: Sim, private readonly me: number, private readonly say: Say) {
    this.burning = this.fires();
    this.researching = sim.castles.map((c) => c.researching);
    this.superweapons = sim.castles.map((c) => count(c, TYPE_SUPERWEAPON, true));
    this.ready = this.magicianReady();
    this.palace = this.palaceStrength();
    this.gifts = sim.castles.map((c) => c.gift);
  }

  private get castle(): SimCastle { return this.sim.castles[this.me]!; }

  /** The Schänke hears what the others do. */
  private get hears(): boolean { return count(this.castle, TYPE_TAVERN) > 0; }

  private fires(): Set<number> {
    const cells = this.sim.fires.map((fire) => cellAtWorld(this.castle, fire.x, fire.z));
    return new Set(cells.filter((cell) => cell !== undefined));
  }

  private magicianReady(): boolean {
    const { magician } = this.sim.magic.players[this.me]!;
    return magician.rest === READY && magician.research === 0;
  }

  private palaceStrength(): number {
    return this.castle.cells.find((c) => c?.type === TYPE_PALACE)?.durability ?? fullDurability(TYPE_PALACE);
  }

  event(e: SimEvent): void {
    const { me, say } = this;
    if (e.kind === 'built') {
      if (e.side === me && e.type !== TYPE_CRATER && this.sim.clock > FIRST_NEWS) say(MESSAGE.built, 0, e.type);
    } else if (e.kind === 'researched') {
      if (e.side === me) say(MESSAGE.researched, 0, e.id);
      else if (this.hears) say(MESSAGE.otherResearched, e.side, e.id);
    } else if (e.kind === 'magic') {
      if (e.what === 'learnt' && e.side === me) say(MESSAGE.spellLearnt);
      else if (e.what === 'cast' && e.side !== me && this.aimsAtMe(e.side, e.spell)) say(MESSAGE.spellOnYou, e.side);
    } else if (e.kind === 'removal') {
      this.removal(e.what, e.by);
    }
  }

  private aimsAtMe(caster: number, spell: number): boolean {
    return (this.sim.actions as SimAction[]).some((a) =>
      'spell' in a && a.spell.caster === caster && a.spell.id === spell && a.spell.target === this.me);
  }

  private removal(what: Extract<SimEvent, { kind: 'removal' }>['what'], by: number): void {
    const { me, say } = this;
    if (what.kind === 'gold') {
      if (what.owner === me && what.lost > 0) say(MESSAGE.treasuryLost, what.lost);
    } else if (what.kind === 'cell') {
      if (what.type === TYPE_PALACE) say(MESSAGE.beaten, by, what.owner);
      if (what.owner === me && !what.demolished && what.type !== TYPE_TREASURY && what.type !== TYPE_CRATER) {
        say(MESSAGE.destroyed, 0, what.type);
      }
    }
  }

  /** Called at the end of every tick. */
  tick(): void {
    const { sim, me, say, castle } = this;
    const burning = this.fires();
    for (const cell of burning) {
      const type = castle.cells[cell]?.type;
      if (!this.burning.has(cell) && type !== undefined) say(MESSAGE.fire, 0, type);
    }
    this.burning = burning;

    for (const [side, other] of sim.castles.entries()) {
      const { researching } = other;
      if (side !== me && researching > 0 && researching !== this.researching[side] && this.hears) say(MESSAGE.otherStarts, side, researching);
      this.researching[side] = researching;
      const weapons = count(other, TYPE_SUPERWEAPON, true);
      if (side !== me && weapons > this.superweapons[side]! && this.hears) say(MESSAGE.superweapon, side);
      this.superweapons[side] = weapons;
      const gift = this.gifts[side];
      if (gift && gift !== other.gift && gift.to === me
        && Math.abs(gift.goalX - gift.x) <= ARRIVED && Math.abs(gift.goalZ - gift.z) <= ARRIVED) say(MESSAGE.giftArrived, side, GIFT_GOLD);
      this.gifts[side] = other.gift;
    }

    const ready = this.magicianReady();
    if (ready && !this.ready && count(castle, MAGIC_TOWER) > 0) say(MESSAGE.magicianReady);
    this.ready = ready;

    const palace = this.palaceStrength();
    if (palace < this.palace && palace < WEAK_PALACE) say(MESSAGE.palaceWeak);
    this.palace = palace;
    this.fullPurse();
  }

  /** Gold that the castle cannot keep is lost (sim.ts clampGold). */
  private fullPurse(): void {
    const { sim, castle, say } = this;
    if (sim.inputs.rules.action || sim.clock - this.purse < PURSE_PAUSE) return;
    const gold = castle.wealth.gold + castle.wealth.unassigned;
    const poor = count(castle, TYPE_TREASURY) === 0;
    if (gold < (poor ? SAFE_GOLD : MAX_GOLD)) return;
    if (poor && (count(castle, TYPE_TREASURY, true) > 0 || !allowed(sim, castle, TYPE_TREASURY))) return;
    this.purse = sim.clock;
    say(poor ? MESSAGE.purseFull : MESSAGE.tooMuchGold);
  }
}

/** Follows a match from its start and writes the messages for `me` into the log. */
export function followMessages(game: Game, me: number, log: MessageLog, words: MessageWords): void {
  log.clear();
  const { sim } = game.match;
  const watch = new MessageWatch(sim, me, (id, a = 0, b = 0) => log.add(expand(words.phrase(id), a, b, words), sim.clock));
  const { onEvent, onTick } = game;
  game.onEvent = (e) => {
    onEvent?.(e);
    watch.event(e);
  };
  game.onTick = () => {
    onTick?.();
    watch.tick();
  };
}
