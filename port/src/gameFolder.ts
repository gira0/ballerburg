// One pick for the menu page (P8.x): the installed game's folder, with the converted data in <folder>/port/cpr and
// <folder>/port/videos (`npm run assets -- --game <folder>`). The pick is handed to each file input by the same rules
// that keepFiles() uses (wantedFiles), so the page treats it as if each input had been picked on its own.
import { wantedFiles, type Slot } from './fileShelf.js';

/** Hands each slot its files from one picked folder and fires the input's change event. Returns the slots that got files. */
export function routeGameFolder(picked: readonly File[], inputs: Partial<Record<Slot, HTMLInputElement>>): Slot[] {
  const given: Slot[] = [];
  for (const slot of Object.keys(inputs) as Slot[]) {
    const input = inputs[slot];
    if (input === undefined) continue;
    let files = wantedFiles(slot, picked).map(({ file }) => file);
    // The game folder holds Setup.exe as well: only the program itself is the one to play with.
    if (slot === 'exe') files = files.filter((file) => /(^|\/)Ballerburg\.exe$/i.test(file.webkitRelativePath || file.name)).slice(0, 1);
    if (files.length === 0) continue;
    const data = new DataTransfer();
    for (const file of files) data.items.add(file);
    input.files = data.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    given.push(slot);
  }
  return given;
}
