// Finds the 3D view's files in whatever folders of their own game the user picks (P8.4f). Nothing is uploaded.
// Three things are needed, together or in several picks: the converted Main.cpr folder (manifest.json with entries/),
// the installed game's Graphics folder (*.tex) and Ballerburg.exe.
import { cprRecords } from '../assetFolder.js';

export interface PickedFile {
  /** Path inside the picked folder, with "/". */
  readonly path: string;
  read(): Promise<Uint8Array>;
}

export class MissingFileError extends Error {}

const baseName = (path: string): string => path.slice(path.lastIndexOf('/') + 1);

export class GameFiles {
  private readonly archive = new Map<string, PickedFile>();
  private readonly graphics = new Map<string, PickedFile>();
  private exe: PickedFile | null = null;

  /** Adds the files of one pick; later picks win over earlier ones. */
  async add(files: readonly PickedFile[]): Promise<void> {
    const byPath = new Map(files.map((f) => [f.path, f]));
    for (const file of files) {
      const name = baseName(file.path).toLowerCase();
      if (name.endsWith('.tex')) this.graphics.set(name, file);
      else if (name === 'ballerburg.exe') this.exe = file;
      else if (name === 'manifest.json') await this.addArchive(file, byPath);
    }
  }

  private async addArchive(manifest: PickedFile, byPath: ReadonlyMap<string, PickedFile>): Promise<void> {
    let json: unknown;
    try {
      json = JSON.parse(new TextDecoder().decode(await manifest.read()));
    } catch {
      return; // some other program's manifest.json
    }
    const base = manifest.path.slice(0, -'manifest.json'.length);
    for (const record of cprRecords(json) ?? []) {
      const file = byPath.get(base + record.file);
      if (file && (record.status === 'entry' || record.status === 'raw-table')) this.archive.set(record.name.toLowerCase(), file);
    }
  }

  /** What is still to be picked, in words for the page. */
  missing(): string[] {
    const out: string[] = [];
    if (!this.archive.has('level\\level00.pln')) out.push('the converted Main.cpr folder (manifest.json and entries)');
    if (!this.graphics.has('level00.tex')) out.push('the installed game\'s Graphics folder (*.tex)');
    if (!this.exe) out.push('Ballerburg.exe');
    return out;
  }

  names(): string[] { return [...this.archive.keys()]; }
  has(name: string): boolean { return this.archive.has(name.toLowerCase()); }

  /** A record of Main.cpr by its name in the archive, any case. */
  record(name: string): Promise<Uint8Array> { return read(this.archive.get(name.toLowerCase()), name); }
  /** A texture file of the Graphics folder. */
  texture(name: string): Promise<Uint8Array> { return read(this.graphics.get(name.toLowerCase()), name); }
  program(): Promise<Uint8Array> { return read(this.exe ?? undefined, 'Ballerburg.exe'); }
}

function read(file: PickedFile | undefined, name: string): Promise<Uint8Array> {
  return file ? file.read() : Promise.reject(new MissingFileError(`${name} is not in the chosen folders`));
}
