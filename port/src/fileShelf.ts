// Keeps the picked game files between the menu and the battle page (P8.5fd). Pages forget the files of a file input
// when they are left, so keepFiles() puts copies into the browser's own storage (IndexedDB, on this computer, for this
// address only) and hands them to the same inputs on the next page. Nothing is uploaded.

/** What a page can ask for. Both pages use the same names, so a pick on one of them serves the other. */
export type Slot = 'exe' | 'folder' | 'graphics' | 'sound' | 'videos' | 'heads';

const SLOTS: Record<Slot, { name: string; wanted: RegExp }> = {
  // In the order they are handed back. `wanted` keeps the rest of a wrongly chosen folder out of the storage.
  exe: { name: 'Ballerburg.exe', wanted: /\.exe$/i },
  folder: { name: 'the cpr folder', wanted: /(^|\/)((manifest|castles|castle_layouts)\.json|(entries|raw)\/[^/]+)$/ },
  graphics: { name: 'the Graphics folder', wanted: /\.tex$/i },
  sound: { name: 'the Sound folder', wanted: /\.mp3$/i },
  videos: { name: 'the videos folder', wanted: /\.webm$/i },
  heads: { name: 'the Videos folder of the game', wanted: /\.sks$/i },
};

export interface KeptPick {
  /** When it was picked (Date.now()). The copies do not follow later changes of the folder. */
  at: number;
  /** `path` is the file's webkitRelativePath, which a stored File loses. */
  files: { path: string; file: File }[];
}

export interface ShelfStore {
  load(slot: Slot): Promise<KeptPick | undefined>;
  save(slot: Slot, pick: KeptPick): Promise<void>;
  clear(): Promise<void>;
}

export interface FileShelf {
  /** Settles when the kept files have been handed to the inputs. */
  readonly restored: Promise<void>;
  /** Goes to another page once everything picked so far is stored: leaving earlier would lose it. */
  open(href: string): Promise<void>;
}

/** The files of a pick worth keeping; none when it is not the folder or file the slot is for. */
export function wantedFiles(slot: Slot, picked: Iterable<File>): KeptPick['files'] {
  const files = [...picked]
    .map((file) => ({ path: file.webkitRelativePath || file.name, file }))
    .filter(({ path }) => SLOTS[slot].wanted.test(path));
  return slot === 'folder' && !files.some(({ path }) => path.endsWith('manifest.json')) ? [] : files;
}

/** Makes `input.files` the kept files, as if they had just been picked, until the user picks again. */
function handBack(input: HTMLInputElement, pick: KeptPick): void {
  for (const { path, file } of pick.files) Object.defineProperty(file, 'webkitRelativePath', { value: path });
  Object.defineProperty(input, 'files', { value: pick.files.map(({ file }) => file), configurable: true });
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

/** Call it once per page. `panel` shows what is kept and a button that deletes the copies. */
export function keepFiles(
  inputs: Partial<Record<Slot, HTMLInputElement>>, panel: HTMLElement, store: ShelfStore = browserStore(),
): FileShelf {
  const kept = new Map<Slot, number>(); // slot -> time of the pick
  const chosenHere = new Set<Slot>(); // a pick on this page wins over the kept one
  let restoring = false;
  let waiting = 0;
  let work = Promise.resolve(); // one change of the storage after the other
  let problem = '';

  const text = document.createElement('span');
  const forget = document.createElement('button');
  forget.type = 'button';
  forget.id = 'forgetFiles';
  forget.textContent = 'Forget these files';
  panel.append(text, ' ', forget);

  function show(): void {
    const names = (Object.keys(SLOTS) as Slot[]).filter((slot) => kept.has(slot))
      .map((slot) => `${SLOTS[slot].name} (${new Date(kept.get(slot)!).toLocaleString()})`);
    text.textContent = [
      waiting > 0 ? 'Keeping the files for the next page ...' : '',
      names.length > 0 ? `Copies kept in this browser: ${names.join(', ')}. Choose again after a change.` : '',
      problem,
    ].filter(Boolean).join(' ');
    forget.hidden = names.length === 0;
    panel.dataset.busy = String(waiting > 0);
  }

  function change(job: () => Promise<void>): void {
    waiting += 1;
    show();
    work = work.then(job).then(() => { problem = ''; }, (e: Error) => {
      console.info(`file shelf: ${e.message}`);
      problem = 'This browser could not store the change, so the next page may ask for the files again.';
    }).then(() => {
      waiting -= 1;
      show();
    });
  }

  for (const [slot, input] of Object.entries(inputs) as [Slot, HTMLInputElement][]) {
    // Capture: the page's own listeners must already see the new pick.
    input.addEventListener('change', (event) => {
      // The files of the hosted site (src/hostedPage.ts) are not a pick: nothing to keep, and they stay in place.
      if (restoring || (event as CustomEvent).detail === 'hosted') return;
      delete (input as { files?: unknown }).files;
      chosenHere.add(slot);
      const files = wantedFiles(slot, input.files ?? []);
      if (files.length === 0) return;
      const at = Date.now();
      change(async () => {
        await store.save(slot, { at, files });
        kept.set(slot, at);
      });
    }, { capture: true });
  }

  forget.addEventListener('click', () => change(async () => {
    await store.clear();
    kept.clear();
  }));

  async function open(href: string): Promise<void> {
    await work;
    location.href = href;
  }

  // Plain links wait for the storage too.
  document.addEventListener('click', (event) => {
    const link = (event.target as Element | null)?.closest?.('a');
    if (!link || waiting === 0 || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    void open(link.href);
  });

  async function restore(): Promise<void> {
    for (const slot of Object.keys(SLOTS) as Slot[]) {
      const pick = await store.load(slot);
      if (pick === undefined || chosenHere.has(slot)) continue;
      kept.set(slot, pick.at);
      const input = inputs[slot];
      if (input === undefined) continue;
      restoring = true;
      try { handBack(input, pick); } finally { restoring = false; }
    }
  }

  show();
  const restored = restore().catch((e: Error) => console.info(`file shelf: ${e.message}`)).then(show);
  return { restored, open };
}

const STORE = 'picks';

/** The browser's IndexedDB. Each call opens and closes it, so no page blocks another. */
export function browserStore(): ShelfStore {
  async function run<T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('ballerburg.files.v1', 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      return await new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(STORE, mode);
        const request = act(transaction.objectStore(STORE));
        transaction.oncomplete = () => resolve(request.result);
        transaction.onabort = () => reject(transaction.error ?? new Error('storage aborted'));
      });
    } finally {
      db.close();
    }
  }
  return {
    load: (slot) => run<KeptPick | undefined>('readonly', (s) => s.get(slot)),
    save: async (slot, pick) => { await run('readwrite', (s) => s.put(pick, slot)); },
    clear: () => run('readwrite', (s) => s.clear()),
  };
}
