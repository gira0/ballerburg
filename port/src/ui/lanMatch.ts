// The controls of a running network match (P8.6ai; notes/P8.6ai-network-page.md): the plain panel with every order a person
// can give, the plan of the castle, the game's battle screen and the original's keys, for web/lan.html. The parts are
// those of the solo page (web/index.html); the orders leave through play.ts, which hands them to net/lanPlayer.ts.
import { clampAim, type Aim } from '../aim.js';
import { fullDurability } from '../damage.js';
import { flightAction, flightText } from '../flightControls.js';
import type { LanPlayer } from '../net/lanPlayer.js';
import {
  buy, castleOf, changeTax, currentAim, fireWeapon, freshEvents, giveGold, isOver, lastShotAim, pieceName, reasonText, repairCell, sideName, weaponAim,
  weaponsOf, type Game, type OrderResult,
} from '../play.js';
import type { PickedPlace } from '../render/matchScene.js';
import { WORLD_PER_UNIT } from '../render/terrainMesh.js';
import { isAimKey } from '../originalKeys.js';
import { TYPE_ZEPPELIN } from '../sim/zeppelin.js';
import { TICK_SECONDS } from '../sounds.js';
import { HoldRepeat, clickFires, stepAim, type AimStep } from '../touch.js';
import type { Turn } from '../flightControls.js';
import { BattleHud, type HudHost } from './battleHud.js';
import type { BattleStage } from './battleStage.js';
import { drawPlan, mountPlan } from './castlePlan.js';
import type { HudArt } from './hudArt.js';
import { MIN_SCALE, hudScale } from './hudLayout.js';
import { castleName } from './hudNames.js';
import { effectsText } from './magicMenu.js';
import { MatchControls, buyMenu } from './matchControls.js';
import { mountMenus } from './matchMenus.js';
import { MessageLog, followMessages, refusalPhrase } from './messages.js';
import { goBack, handleKey, handleKeyUp, type KeyPage } from './originalKeys.js';
import { mountRepairForm } from './repairWindow.js';
import { mountGestures } from './viewGestures.js';

export interface LanMatchPage {
  /** The running match, also when it is over. */
  game(): Game | null;
  player(): LanPlayer | null;
  /** Orders can be given: connected, not over, not beaten. */
  playing(): boolean;
  /** The 3D picture, when it shows this match. */
  stage(): BattleStage | undefined;
  /** Shows the player a line about what was done or refused. */
  say(text: string): void;
  log(text: string): void;
  errorSound(): void;
  messageSound(): void;
  /** Gives the match up for good; the castle has lost. */
  giveUp(): void;
  /** Draws the page anew; it calls refresh(). */
  redraw(): void;
  /** Puts the talking head into the compass. */
  head(compass: HTMLElement, disc: string): void;
}

export interface LanMatch {
  readonly aim: Aim;
  slot(): number;
  setAim(aim: Aim): void;
  /** Sends the chosen zeppelin to a world point; false when no zeppelin is chosen. */
  fly(to: readonly [number, number]): boolean;
  /** A new match object, also after coming back. Call it after the sounds have started to follow it. */
  begin(game: Game): void;
  /** Pictures and words of the battle screen, or null when the level has none. */
  setArt(art: HudArt | null): void;
  /** Brings buttons, menus, plan and battle screen up to the match. */
  refresh(): void;
  /** A chat line, for the info line of the battle screen. */
  heard(text: string): void;
}

const byId = <T extends HTMLElement = HTMLButtonElement>(id: string): T => document.getElementById(id) as T;

export function mountLanMatch(page: LanMatchPage): LanMatch {
  const weaponSelect = byId<HTMLSelectElement>('weapon'), buySelect = byId<HTMLSelectElement>('buy');
  const giveTo = byId<HTMLSelectElement>('giveTo');
  const plan = byId<HTMLCanvasElement>('plan'), battle = byId<HTMLCanvasElement>('battle'), stageBox = byId<HTMLElement>('stage');
  let aim: Aim = { heading: 2048, elevation: 418, power: 40 };
  let flat: MatchControls | undefined; // chooses and places on the plan when there is no 3D picture
  let art: HudArt | null = null;
  let hud: BattleHud | null = null;
  let hudView = 'castle';
  let plain = false; // the player chose the plain panel
  let followed: Game | undefined; // the message log follows this match
  const messages = new MessageLog();
  messages.onMessage = page.messageSound;

  const running = (): boolean => page.game() !== null && page.playing();
  const controls = (): MatchControls | undefined => page.stage()?.controls ?? flat;
  const slot = (): number => Number(weaponSelect.value);
  const castle = () => castleOf(page.game()!, page.game()!.me);
  const chosen = () => (page.game() ? castle().weapons[slot()] : undefined);

  // Ghost mode (screen 0x10, notes/P6.5b): a beaten player watches the castles until the round ends.
  let watched: number | undefined;
  function watch(by: number): void {
    if (watched === undefined) return;
    const count = page.game()!.match.sim.castles.length;
    watched = (watched + by + count) % count;
    page.stage()?.lookAtCastle(watched);
  }
  function followDefeat(game: Game): void {
    const out = !isOver(game) && castleOf(game, game.me).lost;
    document.body.classList.toggle('ghost', out);
    if (!out) watched = undefined;
    else if (watched === undefined) {
      watched = game.me;
      menus.close();
      page.stage()?.lookAtCastle(watched);
      page.say('Your castle has fallen. You can watch: a click on the picture, Page Up or Page Down changes the castle.');
    }
  }

  function refused(reason: string): void {
    page.errorSound();
    page.say(`Cannot do that: ${reason}`);
    messages.add(art?.word(refusalPhrase(reason) ?? -1) || reason, page.game()?.match.sim.clock ?? 0);
  }

  /** Tells the player why an order was refused, or what was done. */
  function answer(result: OrderResult, done: string): void {
    if (result.ok) page.say(done);
    else if (!result.silent) refused(result.reason!);
    page.redraw();
  }

  // ---- weapons ----

  /** The aim each weapon keeps while it is chosen: the game keeps it with the weapon, not only after a shot (0x45c860). */
  const aims = new Map<number, Aim>();

  function chooseWeapon(at: number): void {
    weaponSelect.value = String(at);
    const game = page.game();
    aim = (game && (aims.get(slot()) ?? currentAim(game, slot()))) ?? aim;
  }

  function setAim(next: Aim): void {
    const game = page.game();
    aim = game && chosen() ? weaponAim(game, slot(), next) : clampAim(next);
    if (game && chosen() && !chosen()!.flight) aims.set(slot(), aim);
    page.redraw();
  }

  function steer(to: Turn): void {
    if (!running()) return;
    const why = page.player()!.steer(slot(), to);
    if (why) refused(reasonText(why));
    page.redraw();
  }

  function fire(): void {
    const game = page.game();
    if (!game || !running()) return;
    const result = fireWeapon(game, slot(), aim);
    if (!result.ok) refused(result.reason!);
    page.redraw();
  }

  /** The weapon list follows the castle: weapons are bought and lost. */
  function listWeapons(game: Game): void {
    const list = weaponsOf(game);
    const key = list.map((w) => `${w.slot}:${w.type}`).join();
    if (weaponSelect.dataset.key === key) return;
    const before = weaponSelect.value;
    weaponSelect.dataset.key = key;
    weaponSelect.replaceChildren(...list.map((w) => new Option(w.name, String(w.slot))));
    if (list.some((w) => String(w.slot) === before)) weaponSelect.value = before;
    else if (list[0]) chooseWeapon(list[0].slot);
  }

  function listBuys(game: Game): void {
    const list = buyMenu(game);
    const key = list.map((b) => b.type).join();
    if (buySelect.dataset.key === key) return;
    const before = buySelect.value;
    buySelect.dataset.key = key;
    buySelect.replaceChildren(...list.map((b) => new Option(`${b.name}, ${b.cost} gold`, String(b.type))));
    if (list.some((b) => String(b.type) === before)) buySelect.value = before;
  }

  /** The castles that gold can go to; the order itself says why it is refused (no Schatzkammer, too little gold). */
  function listGifts(game: Game, playing: boolean): void {
    const sides = playing ? game.match.sim.castles.flatMap((c, side) => (side === game.me || c.lost ? [] : [side])) : [];
    byId('giveRow').hidden = sides.length === 0 || game.match.sim.inputs.rules.action;
    const key = sides.join();
    if (giveTo.dataset.key === key) return;
    giveTo.dataset.key = key;
    const mine = castle().team;
    giveTo.replaceChildren(...sides.map((side) =>
      new Option(`${sideName(game, side)}${game.match.sim.castles[side]!.team === mine ? ' (ally)' : ''}`, String(side))));
  }

  // ---- building ----

  /** Placing then ends unless `keep`: Shift on the keyboard, always for a finger, which goes on until Done. */
  function buildHere(keep: boolean): void {
    const { placing } = controls() ?? {};
    if (!placing) return;
    const done = controls()!.confirm(keep);
    if (done.ok && !controls()!.placing) shownHud()?.press('castleView');
    answer(done, `Ordered: ${pieceName(placing.type)}.`);
  }

  function stopPlacing(): void {
    controls()?.stopPlacing();
    controls()?.deselect();
    page.redraw();
  }

  /** Tearing down cannot be undone: the button asks once more. */
  function askTear(sure: boolean): void {
    byId('tearBtn').dataset.sure = sure ? 'yes' : '';
    byId('tearBtn').textContent = sure ? 'Really?' : 'Tear down';
  }

  function updateControls(playing: boolean): void {
    const now = playing ? controls() : undefined;
    const placing = now?.placing, picked = placing ? undefined : now?.selection();
    const action = page.game()!.match.sim.inputs.rules.action;
    byId('placeBtn').hidden = Number(buySelect.value) === TYPE_ZEPPELIN; // it hovers over the palace
    byId('buyRow').hidden = action || Boolean(placing ?? picked);
    byId('placeRow').hidden = !placing;
    if (placing) {
      byId('placeText').textContent = `${pieceName(placing.type)}: choose a green place in your castle.`;
      byId('confirmBtn').disabled = !placing.at;
    }
    byId('chosenRow').hidden = !picked;
    if (!picked) {
      askTear(false);
      return;
    }
    byId('chosenText').textContent = `${picked.name} ${picked.durability}/${picked.full}`;
    byId('repairBtn').textContent = picked.repair === undefined ? 'Repair' : `Repair (${picked.repair})`;
    byId('repairBtn').disabled = picked.repair === undefined;
  }

  /** A press on the 3D picture or the plan. */
  function tapPlace(place: PickedPlace, pointer: string, shift: boolean): void {
    const now = controls();
    if (!now || !running()) return;
    const tap = now.tap(place, slot());
    askTear(false);
    if (hud && tap.kind === 'building') hud.screen = 'castle';
    if (tap.kind === 'weapon') {
      chooseWeapon(tap.slot);
      if (hud) hud.screen = 'weapon';
    } else if (tap.kind === 'target') {
      setAim(tap.aim);
    } else if (tap.kind === 'course') {
      steer(place.at as [number, number]);
    } else if (tap.kind === 'place' && clickFires(pointer)) {
      buildHere(shift); // a finger hides the place, so a tap only chooses it
    }
    page.redraw();
  }

  mountPlan(plan, {
    game: page.game,
    tap(place, pointer, shift) {
      // A press beside the buildings aims at nothing here; it only ends the choice.
      if (place.cell === undefined && !controls()?.placing) {
        controls()?.deselect();
        page.redraw();
      } else tapPlace(place, pointer, shift);
    },
    hover(place) {
      const now = controls();
      if (!now?.placing) return;
      now.point(place?.at as [number, number] | undefined);
      page.redraw();
    },
  });

  // ---- menus ----

  function lookFromTower(rival: number | undefined): void {
    if (rival === undefined) page.stage()?.views?.back();
    else page.stage()?.views?.tower(rival);
  }
  const menus = mountMenus({ magic: byId('magic'), research: byId('research'), magicButton: byId('magicBtn'), researchButton: byId('researchBtn') }, {
    game: page.game, answer,
    aimMagic: lookFromTower,
  });
  const repairForm = mountRepairForm(byId('autoRepairBtn'), byId('autoRepair'), { game: page.game, side: () => page.game()!.me, answer });

  // ---- the game's battle screen ----

  const person = (side: number): string => sideName(page.game()!, side);
  const views = () => page.stage()?.views;
  let asked = -Infinity;
  /** It cannot be undone, so it takes a second press within a few seconds. */
  function giveUp(): void {
    if (!running()) return;
    if (performance.now() - asked < 5000) return page.giveUp();
    asked = performance.now();
    page.say('Press "Give up" once more to lose this match.');
  }
  byId('giveUpBtn').addEventListener('click', giveUp);

  const hudHost: HudHost = {
    game: page.game, controls, slot,
    chooseSlot(at) {
      chooseWeapon(at);
      page.redraw();
    },
    aim: () => aim, setAim, steer, fire, answer, redraw: page.redraw,
    lookAtCastle: (side) => page.stage()?.lookAtCastle(side),
    lookAt: (x, z) => page.stage()?.camera?.lookAt(x / WORLD_PER_UNIT, z / WORLD_PER_UNIT),
    yaw: () => page.stage()?.camera?.yaw ?? 0,
    lastImpact() {
      const at = page.stage()?.hitOf(slot());
      return at && [at[0], at[2]];
    },
    lookAtWeapon: () => views()?.weapon(slot()),
    showHit: (on) => page.stage()?.showHit(slot(), on),
    wideView: () => views()?.wide ?? false,
    switchWide() {
      const now = views();
      if (now) now.wide = !now.wide;
      page.redraw();
    },
    preview(wish) {
      const picture = page.stage();
      if (picture) picture.preview.wish = wish;
    },
    lookFromTower,
    goal: () => '',
    log: messages,
    person,
    leave: () => location.assign('menu.html'), // the seat waits for a while
    giveUp,
    usePanel() {
      plain = true;
      page.redraw();
    },
    head: page.head,
  };

  const hudFits = (): boolean => hudScale(window.innerWidth, window.innerHeight) >= MIN_SCALE && !document.body.classList.contains('touch');

  function updateHud(game: Game): void {
    const offered = art !== null && page.stage() !== undefined;
    const wanted = offered && !plain && hudFits() && watched === undefined; // a ghost has no controls
    byId('hudBtn').hidden = !offered || !hudFits();
    document.body.classList.toggle('hud', wanted);
    if (!wanted) {
      if (hud) hud.root.hidden = true;
      const picture = page.stage();
      if (picture) picture.preview.wish = undefined;
      return;
    }
    if (followed !== game) {
      followed = game;
      const word = (i: number): string => art!.word(i);
      followMessages(game, game.me, messages, { phrase: word, castle: (side) => castleName(game, side, word, person) });
    }
    if (!hud) {
      hud = new BattleHud(stageBox, art!, hudHost);
      stageBox.scrollIntoView();
    }
    hud.root.hidden = false;
    // The battle screen has a view of its own for the chosen weapon and one for everything else.
    const view = hud.screen === 'weapon' ? `weapon ${slot()}` : 'castle';
    if (view !== hudView) {
      hudView = view;
      if (hud.screen === 'weapon') views()?.weapon(slot());
      else views()?.castle(game.me);
    }
    hud.resize(stageBox.clientWidth, stageBox.clientHeight);
    hud.refresh();
  }

  // ---- everything else on the panel ----

  function weaponText(game: Game): string {
    const w = weaponsOf(game).find((v) => v.slot === slot());
    if (!w) return 'No weapon.';
    const flight = chosen()?.flight;
    if (flight) return `Zeppelin: ${flightText(castle(), flight)}.`;
    const seconds = Math.ceil(w.reload * TICK_SECONDS);
    const state = game.waiting.has(w.slot) ? 'turning' : w.refusal === undefined || w.refusal === 'turning' ? 'ready'
      : seconds > 0 ? `reloading, ${seconds} s` : reasonText(w.refusal);
    return `${w.name}: ${state.replace(/\.$/, '')}.`;
  }

  function refresh(): void {
    const game = page.game();
    if (!game) {
      document.body.classList.remove('hud');
      if (hud) hud.root.hidden = true;
      return;
    }
    for (const line of freshEvents(game)) page.log(line);
    followDefeat(game);
    listWeapons(game);
    listBuys(game);
    const playing = page.playing();
    const weapon = weaponsOf(game).find((w) => w.slot === slot()), flying = chosen()?.flight;
    if (flying) aim = currentAim(game, slot())!;
    weaponSelect.disabled = !playing || !weapon;
    byId('fire').disabled = !playing || !weapon || game.waiting.has(weapon.slot) || !['turning', undefined].includes(weapon.refusal);
    byId('fireText').textContent = flying ? flightAction(flying) : 'Fire';
    byId('flyBtn').hidden = !playing || !flying?.loaded;
    byId('flyBtn').textContent = flying?.moving ? 'Stop' : 'Fly';
    byId<HTMLElement>('readout').textContent = `${weaponText(game)} ${flying ? '' : `Heading ${(aim.heading * 360 / 4096).toFixed(0)}°, `
      + `elevation ${(aim.elevation * 360 / 4096).toFixed(0)}°, power ${aim.power}.`} ${effectsText(game)}`;
    const { action } = game.match.sim.inputs.rules;
    for (const id of ['buy', 'buyBtn', 'placeBtn']) byId(id).disabled = !playing || buySelect.length === 0;
    byId('repairWorst').hidden = byId('taxRow').hidden = action;
    byId('repairWorst').disabled = byId('taxDown').disabled = byId('taxUp').disabled = !playing;
    byId('taxText').textContent = `${castle().tax}%`;
    updateControls(playing);
    listGifts(game, playing);
    menus.refresh();
    repairForm.refresh();
    const picture = page.stage();
    if (picture) picture.aiming = playing && weapon ? { slot: slot(), aim } : undefined;
    updateHud(game);
    if (plan.offsetParent !== null) drawPlan(plan.getContext('2d')!, game, controls());
  }

  byId('fire').addEventListener('click', fire);
  byId('flyBtn').addEventListener('click', () => { if (chosen()?.flight) steer(chosen()!.flight!.moving ? 'down' : 'up'); });
  weaponSelect.addEventListener('change', () => {
    chooseWeapon(slot());
    page.redraw();
  });
  buySelect.addEventListener('change', page.redraw);
  byId('buyBtn').addEventListener('click', () => {
    if (running()) answer(buy(page.game()!, Number(buySelect.value)), `Ordered: ${pieceName(Number(buySelect.value))}.`);
  });
  byId('placeBtn').addEventListener('click', () => {
    controls()?.startPlacing(Number(buySelect.value));
    page.redraw();
  });
  byId('turnBtn').addEventListener('click', () => controls()?.turnPlacing());
  byId('confirmBtn').addEventListener('click', (event) => buildHere(event.shiftKey || (event as PointerEvent).pointerType === 'touch'));
  byId('cancelBtn').addEventListener('click', stopPlacing);
  byId('repairBtn').addEventListener('click', () => { if (running()) answer(controls()!.repair(), 'Repair ordered.'); });
  byId('tearBtn').addEventListener('click', () => {
    if (!running()) return;
    if (byId('tearBtn').dataset.sure !== 'yes') {
      askTear(true);
      return;
    }
    answer(controls()!.tearDown(), 'Torn down.');
    askTear(false);
  });
  byId('repairWorst').addEventListener('click', () => {
    if (!running()) return;
    let worst = -1, missing = 0;
    castle().cells.forEach((c, i) => {
      if (c && !c.construction && fullDurability(c.type) - c.durability > missing) [worst, missing] = [i, fullDurability(c.type) - c.durability];
    });
    answer(worst < 0 ? { ok: false, reason: reasonText('intact') } : repairCell(page.game()!, worst), 'Repair ordered.');
  });
  byId('giveBtn').addEventListener('click', () => {
    const to = Number(giveTo.value);
    if (running()) answer(giveGold(page.game()!, to), `Gold sent to ${sideName(page.game()!, to)}.`);
  });
  function tax(by: number): void {
    if (!running()) return;
    const { result, tax: percent } = changeTax(page.game()!, by);
    answer(result, `Tax ${percent}%.`);
  }
  byId('taxDown').addEventListener('click', () => tax(-5));
  byId('taxUp').addEventListener('click', () => tax(5));

  const hold = new HoldRepeat({ set: (run, ms) => window.setTimeout(run, ms), clear: (id) => window.clearTimeout(id) });
  for (const button of document.querySelectorAll<HTMLButtonElement>('#aimPad button')) {
    const step = (): void => {
      if (!running()) return;
      const to = button.dataset.step as AimStep;
      if (chosen()?.flight) steer(to);
      else setAim(stepAim(aim, to));
    };
    button.addEventListener('pointerdown', (event) => { if (event.button === 0) hold.start(step); });
    for (const end of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(end, () => hold.stop());
    button.addEventListener('contextmenu', (event) => event.preventDefault());
    button.addEventListener('click', (event) => { if (event.detail === 0) step(); });
  }
  window.addEventListener('blur', () => hold.stop());

  // ---- the 3D picture ----

  mountGestures(battle, {
    views,
    tap(x, y, pointer, shift) {
      if (watched !== undefined) return watch(1);
      const hit = page.stage()?.pickAt(x, y);
      if (hit) tapPlace(hit, pointer, shift);
    },
    back: () => goBack(keys),
    hover(at) {
      const now = page.stage();
      if (now?.controls?.placing) now.controls.point(at && now.pickAt(...at)?.at);
    },
  });
  let enemy = 0;
  byId('lookMine').addEventListener('click', () => page.stage()?.lookAtCastle(page.game()!.me));
  byId('lookEnemy').addEventListener('click', () => {
    const game = page.game();
    if (!game) return;
    const others = game.match.sim.castles.flatMap((_, i) => (i === game.me ? [] : [i]));
    page.stage()?.lookAtCastle(others[enemy++ % others.length]!);
  });
  byId('weaponLook').addEventListener('click', () => {
    if (views()?.name === 'weapon' && chosen()?.flight) hudHost.switchWide();
    else views()?.weapon(slot());
  });
  const hitLook = byId('hitLook');
  hitLook.addEventListener('pointerdown', () => page.stage()?.showHit(slot(), true));
  for (const end of ['pointerup', 'pointerleave', 'pointercancel']) hitLook.addEventListener(end, () => page.stage()?.showHit(slot(), false));
  hitLook.addEventListener('click', (event) => {
    if (event.detail === 0) page.stage()?.showHit(slot(), views()?.name !== 'impact'); // from the keyboard: on and off
  });
  byId('mapLook').addEventListener('click', () => {
    views()?.free();
    page.stage()?.camera?.lookAt(0, 0, 1500);
  });
  byId('hudBtn').addEventListener('click', () => {
    plain = !plain;
    page.redraw();
  });

  // ---- keys ----

  const shownHud = (): BattleHud | undefined => (hud && !hud.root.hidden ? hud : undefined);
  const keys: KeyPage = {
    playing: running,
    camera: () => views(),
    placing: () => controls()?.placing !== undefined,
    stopPlacing,
    turnPiece: () => controls()?.turnPlacing(),
    screen: () => shownHud()?.screen,
    panel: (id) => shownHud()?.press(id) ?? false,
    close() {
      if (shownHud()?.closeWindow()) return true;
      if (!byId('autoRepair').hidden) {
        byId('autoRepairBtn').click();
        return true;
      }
      if (!byId('magic').hidden || !byId('research').hidden) {
        menus.close();
        return true;
      }
      if (!controls()?.selection() || shownHud()?.screen === 'weapon') return false;
      controls()!.deselect();
      page.redraw();
      return true;
    },
    list: () => (page.game() ? castle().weaponOrder.filter((at) => castle().weapons[at]) : []),
    slot,
    choose(at) {
      chooseWeapon(at);
      if (shownHud()) shownHud()!.show('weapon');
      else {
        views()?.weapon(at);
        page.redraw();
      }
    },
    aim: () => aim,
    setAim,
    weapon() {
      const w = chosen();
      return w?.flight ? undefined : { type: w?.type ?? 0, mode: page.game() ? castle().start.type : 0 };
    },
    steer(step) { if (isAimKey(step)) steer(step as AimStep); },
    fire,
    undoAim() {
      const last = running() && lastShotAim(page.game()!, slot(), 'key');
      if (last) setAim(last);
    },
    showImpact: (on) => page.stage()?.showHit(slot(), on),
    repair() { if (controls()?.selection()?.repair !== undefined) answer(controls()!.repair(), 'Repair ordered.'); },
    tax,
    click(id) { if (byId(id) && !byId(id).hidden) byId(id).click(); },
    reveal(id) {
      const part = document.getElementById(id) as HTMLSelectElement | null;
      if (!part || part.closest('[hidden]') || part.disabled) return;
      part.scrollIntoView({ block: 'nearest' });
      part.focus({ preventScroll: true });
    },
    lookAtCastle: () => page.stage()?.lookAtCastle(page.game()!.me),
    // The others play on: a network match has no pause.
    pause(on) {
      if (on) page.say('A network match cannot be paused.');
      return false;
    },
  };
  window.addEventListener('keydown', (event) => {
    const said = document.querySelector<HTMLInputElement>('#chat input');
    if (event.target === said) {
      if (event.key === 'Escape') said!.blur();
      return;
    }
    // Enter is the original's chat key; on a button it presses the button.
    if (event.key === 'Enter' && said && !said.disabled && !(event.target as Element).closest?.('input, button, select, dialog')) {
      event.preventDefault();
      said.focus();
      return;
    }
    if (watched !== undefined) {
      const by = ['PageDown', 'Numpad3'].includes(event.code) ? 1 : ['PageUp', 'Numpad9'].includes(event.code) ? -1 : 0;
      if (by !== 0) {
        event.preventDefault();
        return watch(by);
      }
    }
    if (page.game() && !isOver(page.game()!)) handleKey(event, keys);
  });
  window.addEventListener('keyup', (event) => handleKeyUp(event, keys));
  stageBox.addEventListener('contextmenu', (event) => {
    if (!running() || event.target === battle) return;
    event.preventDefault();
    goBack(keys);
  });
  // A button pressed with the pointer gives the focus back, so that Space goes on firing.
  document.addEventListener('click', (event) => {
    if (event.detail > 0 && running() && (event.target as Element).closest('#stage button, .panel button')) {
      (page.stage() ? battle : byId<HTMLElement>('view')).focus({ preventScroll: true });
    }
  });
  window.addEventListener('resize', page.redraw);

  return {
    get aim() { return aim; },
    slot,
    setAim,
    fly(to) {
      if (!chosen()?.flight) return false;
      steer(to);
      return true;
    },
    begin(game) {
      flat = new MatchControls(game, game.me);
      hudView = 'castle';
      if (hud) hud.screen = 'castle';
      menus.close();
      delete weaponSelect.dataset.key;
      weaponSelect.value = '';
      listWeapons(game);
    },
    setArt(next) {
      hud?.remove();
      hud = null;
      art = next;
      document.body.classList.remove('hud');
    },
    refresh,
    heard: (text) => messages.add(text, page.game()?.match.sim.clock ?? 0),
  };
}
