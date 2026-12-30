// A tutorial on the battle page (P8.5g; notes/P8.5g-tutorials.md): the task of the step, the question mark, the help card and
// the hint clips. The page reports what the player does with `did`; the steps are judged in tutorial.ts.
// The tasks, help texts and pictures come from the user's own files. The short lines below are the port's own: they say where
// this page has what a help text describes, because its controls differ from the game's.

import { headingStep } from '../cpuAim.js';
import { HUMAN, type Game } from '../play.js';
import { isWeapon } from '../sim/tables.js';
import { TUTORIAL_CHAPTER } from './goals.js';
import { parseChoice } from './setup.js';
import {
  PHRASES, PHRASE_OFFSETS, TUTORIALS, TutorialRun, WON_STEP, cameraWay, cardPicture, readHintDelays, sceneOf, tutorialText,
  type TutorialView,
} from './tutorial.js';
import { entryFiles } from './userRecords.js';
import type { TutorialFace } from '../ui/tutorialHud.js';

/** What the lessons are about, for the menu. */
export const TUTORIAL_TOPICS = ['Aiming and firing', 'Buildings and weapons', 'Research and magic'] as const;

const END = 'Press the question mark to end the tutorial.';
const WON = 'Every enemy palace is gone.';
const HERE: readonly (readonly string[])[] = [
  [
    'Press the question mark.',
    'Turn the picture until you look at the enemy castle: drag it, or press Enemy. Without the 3D picture, aim at the castle.',
    'Click one of your buildings, and click the small map.',
    'Click one of your weapons, or choose it in the weapon list.',
    'Click the enemy windmill, or turn the weapon with its turn keys.',
    'Press Fire, then Enemy above the picture.',
    'Fire at the windmill until it falls.',
    'Choose your other weapon.',
    'Click the small map, or press My castle.',
    'Destroy the enemy catapult.',
    END, WON,
  ],
  [
    'Open the Buy list with a building in it.',
    'Buy a Steinmetz.',
    'Buy Bauernhäuser until you have six.',
    'Buy a tower, then at least five walls.',
    'Choose a weapon in the Buy list.',
    'Buy a Katapult.',
    'Buy a Waffenschmiede.',
    'Buy a Kanone. It stands on a wall or a tower.',
    'Buy a Munitionsfabrik, then a Zeppelin.',
    'Choose the zeppelin, load a bomb, fly to the enemy castle and drop it.',
    END, WON,
  ],
  [
    'Buy a Universalgenie.',
    'Press Research and choose the Langer Fritz.',
    'Buy a Langer Fritz and fire it.',
    'Press Research and choose the third weapon place.',
    'Press Research and choose the Trebuchet.',
    'Buy a Trebuchet and fire it.',
    'Buy a Magierturm.',
    'Press Magic and cast the rain.',
    'Press Magic and learn a new spell.',
    'Press Magic and cast the thunderstorm on an enemy castle.',
    END, WON,
  ],
];

/** Things the player does on the page. */
export type Deed =
  /** A building of the player's castle was clicked in the picture. */
  | 'building'
  /** The overview map was clicked, which also shows the castle again. */
  | 'map'
  /** The castle is shown again by a button. */
  | 'castle'
  /** The controls of a weapon are in use; `weapon`: it was newly chosen. */
  | 'weapon view' | 'weapon'
  /** The player looks where the shot comes down. */
  | 'hit view';

export interface TutorialHost {
  readonly panel: HTMLElement;
  readonly exeInput: HTMLInputElement;
  readonly search: string;
  /** The chosen weapon slot. */
  slot(): number;
  /** Heading of the aim in degrees, 0 is +z. */
  aim(): number;
  /** Heading of the camera in the same degrees, undefined without the 3D picture. */
  look(): number | undefined;
  /** Says a clip of the Sound folder. */
  say(clip: string): void;
  /** Goes to another page. */
  open(href: string): void;
  /** The screen of the game's battle screen while that is shown, else undefined. It then says what the player looks at. */
  screen?(): string | undefined;
}

export interface TutorialPage {
  /** Reads the texts from the picked folder. */
  load(files: ReadonlyMap<string, File>, base: string): Promise<void>;
  /** Follows a match when it is a tutorial. To be called after everything else that listens to its events. */
  start(game: Game): void;
  did(what: Deed): void;
  /** The buy list shows a piece of this type. */
  buying(type: number): void;
  /** What the game's battle screen shows of the tutorial. */
  face(): TutorialFace | undefined;
  /** The match waits while the card is open. */
  readonly paused: boolean;
  /** For the headless checks. */
  state(): { tutorial: number; step: number; task: string; card: boolean } | null;
}

export function mountTutorial(host: TutorialHost): TutorialPage {
  const { panel } = host;
  const choice = parseChoice(host.search);
  let delays: ReturnType<typeof readHintDelays> = null;
  let run: TutorialRun | undefined;
  let picked: { read(entry: string): File | undefined; phrases: Uint8Array; offsets: Uint8Array } | undefined;
  let shown = -1;
  /** The card of the game's battle screen is open. */
  let onScreen = false;
  let picture = '';
  const view: Omit<TutorialView, 'camera' | 'aim'> = { screen: 'castle', hitView: false, buying: undefined };

  const add = <K extends keyof HTMLElementTagNameMap>(tag: K, parent: HTMLElement, id: string, text = ''): HTMLElementTagNameMap[K] => {
    const e = parent.appendChild(document.createElement(tag));
    e.id = id;
    e.textContent = text;
    return e;
  };
  panel.hidden = true;
  const mark = add('button', panel, 'tutorialHelp', '?');
  mark.type = 'button';
  mark.setAttribute('aria-label', 'Help for this task');
  const line = add('div', panel, 'tutorialLine');
  line.setAttribute('role', 'status');
  const task = add('strong', line, 'tutorialTask');
  const here = add('div', line, 'tutorialHere');
  const card = add('dialog', panel, 'tutorialCard');
  const heading = add('h2', card, 'tutorialCardTask');
  card.setAttribute('aria-labelledby', heading.id);
  const image = add('img', card, 'tutorialPicture');
  image.alt = '';
  const help = add('p', card, 'tutorialText');
  const onward = add('button', card, 'tutorialNext', 'Weiter');
  const leave = add('button', card, 'tutorialLeave', 'Main menu');

  const textOf = (step: number): { task: string; help: string } => {
    const own = HERE[run!.tutorial - 1]![step]!;
    if (picked === undefined) return { task: own, help: '' };
    const text = tutorialText(picked.phrases, picked.offsets, run!.tutorial, step);
    return step === WON_STEP ? { ...text, task: WON } : text;
  };

  function show(): void {
    if (run === undefined || shown === run.step) return;
    shown = run.step;
    const text = textOf(shown);
    task.textContent = `Tutorial ${run.tutorial}, ${Math.min(shown + 1, WON_STEP)}/${WON_STEP}: ${text.task}`;
    here.textContent = picked && shown !== WON_STEP ? HERE[run.tutorial - 1]![shown]! : '';
    mark.classList.add('flash');
  }

  function openCard(): void {
    if (run === undefined || card.open || onScreen) return;
    mark.classList.remove('flash');
    if (host.screen?.() !== undefined) {
      onScreen = true;
      return;
    }
    const text = textOf(run.step);
    heading.textContent = text.task;
    help.textContent = text.help;
    const file = picked?.read(cardPicture(run.tutorial, run.step));
    URL.revokeObjectURL(picture);
    picture = '';
    image.hidden = file === undefined;
    image.removeAttribute('src');
    // Read first: a file of the hosted site is fetched only now.
    void file?.arrayBuffer().then((bytes) => {
      if (picked?.read(cardPicture(run!.tutorial, run!.step)) !== file) return;
      URL.revokeObjectURL(picture);
      picture = URL.createObjectURL(new Blob([bytes], { type: file.type }));
      image.src = picture;
    }, (e: Error) => console.warn(`tutorial picture: ${e.message}`));
    card.showModal();
    card.scrollTop = 0;
  }

  mark.addEventListener('click', openCard);
  leave.addEventListener('click', () => host.open('menu.html'));
  const goOn = (): void => {
    if (run?.done) host.open(run.tutorial < TUTORIALS ? `index.html?tutorial=${run.tutorial + 1}` : 'menu.html');
    else if (onScreen) {
      onScreen = false;
      closed();
    } else card.close();
  };
  onward.addEventListener('click', goOn);
  // Also reached with the Escape key.
  card.addEventListener('close', closed);
  function closed(): void {
    if (run === undefined) return;
    run.deeds.helpRead = true;
    // After the first cards the game shows the castle, whatever was open before (0x45befb).
    if (run.tutorial === 1 && run.step <= 1) did('castle');
  }

  host.exeInput.addEventListener('change', async () => {
    const file = host.exeInput.files?.[0];
    if (file) delays = readHintDelays(new Uint8Array(await file.arrayBuffer()));
  });

  function did(what: Deed): void {
    if (run === undefined) return;
    const { deeds } = run;
    if (what === 'building') deeds.buildingClicked = true;
    if (what === 'map') deeds.mapClicked = true;
    if (what === 'map' || what === 'castle') deeds.castleByMap = true;
    if (what === 'weapon') deeds.weaponChosen = true;
    view.hitView = what === 'hit view';
    if (what !== 'hit view') view.screen = what === 'weapon' || what === 'weapon view' ? 'weapon' : 'castle';
  }

  return {
    async load(files, base) {
      picked = undefined;
      if (choice?.kind !== 'tutorial') return;
      const bytes = async (file: File | undefined): Promise<Uint8Array> => {
        if (file === undefined) throw new Error('The texts of the tutorials are not in the folder.');
        return new Uint8Array(await file.arrayBuffer());
      };
      const entries = entryFiles(JSON.parse(await files.get(`${base}manifest.json`)!.text()));
      const read = (entry: string): File | undefined => files.get(base + entries.get(entry));
      picked = { read, phrases: await bytes(read(PHRASES)), offsets: await bytes(read(PHRASE_OFFSETS)) };
    },
    start(game) {
      run = undefined;
      shown = -1;
      onScreen = false;
      Object.assign(view, { screen: 'castle', hitView: false, buying: undefined });
      const { match } = game;
      panel.hidden = match.chapter !== TUTORIAL_CHAPTER;
      if (panel.hidden || delays === null) return;
      const mine = new TutorialRun(match.level, delays);
      run = mine;
      const { onEvent, onTick } = game;
      game.onEvent = (e) => {
        onEvent?.(e);
        mine.event(e, HUMAN);
      };
      game.onTick = () => {
        onTick?.();
        if (run !== mine) return;
        const own = match.sim.castles[HUMAN]!;
        const aim = own.weapons[host.slot()] ? headingStep(Math.round((host.aim() * 4096) / 360), own.start.type) : undefined;
        const camera = cameraWay(host.look() ?? host.aim());
        const at = host.screen?.();
        const onHud: Partial<TutorialView> = at === undefined ? {} : {
          screen: at === 'weapon' || at === 'castle' ? at : 'other' as const,
          buying: at === 'weapons' || at === 'buildings' ? at : undefined,
        };
        const heard = mine.tick(match.sim.clock - 1, sceneOf(game, host.slot()), { ...view, aim, camera, ...onHud });
        if (heard.clip !== undefined) host.say(heard.clip);
        show();
        if (heard.card) openCard();
      };
      show();
    },
    did,
    buying(type) { view.buying = isWeapon(type) ? 'weapons' : 'buildings'; },
    face() {
      if (run === undefined) return undefined;
      const text = textOf(run.step);
      // The last step keeps the game's own words here; the line of the page says who won.
      const own = picked ? tutorialText(picked.phrases, picked.offsets, run.tutorial, run.step) : text;
      return {
        step: Math.min(run.step + 1, WON_STEP), task: own.task, help: text.help,
        picture: picked?.read(cardPicture(run.tutorial, run.step)), card: onScreen,
        open: openCard, next: goOn, leave: () => host.open('menu.html'),
      };
    },
    get paused() { return card.open || (onScreen && host.screen?.() !== undefined); },
    state: () => run === undefined ? null : { tutorial: run.tutorial, step: run.step, task: task.textContent ?? '', card: card.open || onScreen },
  };
}
