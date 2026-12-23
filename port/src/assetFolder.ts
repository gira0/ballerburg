// Reads the user's own converted assets from a folder they choose in the browser (P8.7a).
// The folder is the one `npm run assets` writes: extracted_out/port/cpr/ (manifest.json and entries/).
// Nothing here knows a game byte: it reads the manifest's names and returns the paths of the entry files.

/** One record of the CPR directory as tools_src/cpr_extract.py writes it into manifest.json. */
export interface CprRecord {
  name: string;
  status: string;
  file: string;
}

/**
 * A level's two records as the page reads them. In P8.7aa's game order (notes/P8.4ab) the CPR name of a
 * record is the name the loader reads it under: `pln` (65540 bytes: count, heights, texture and orientation)
 * and `hmm` (4096 bytes: flags). The page's field names are kept: `hmm` holds the grid record (CPR `.pln`),
 * `him` holds the flags record (CPR `.hmm`). Paths are under the cpr folder.
 */
export interface LevelPair {
  id: string;
  hmm: string;
  him: string;
}

/**
 * The CPR records of a parsed manifest.json, or null when the object has no `records` array (for example
 * images/manifest.json). Records without a string name, status and file (raw slices) are left out.
 */
export function cprRecords(manifest: unknown): CprRecord[] | null {
  if (typeof manifest !== 'object' || manifest === null) return null;
  const records = (manifest as { records?: unknown }).records;
  if (!Array.isArray(records)) return null;
  return records.filter(
    (r): r is CprRecord => typeof r === 'object' && r !== null
      && typeof (r as CprRecord).name === 'string'
      && typeof (r as CprRecord).status === 'string'
      && typeof (r as CprRecord).file === 'string',
  );
}

/**
 * The levels of a CPR: every `Level\LevelNN.pln` record (the grid) whose `Level\LevelNN.hmm` record (the flags)
 * is also an entry. Names are the game's (P8.7aa: the one-step shift of P2.4e is undone, so the names
 * match the loader's read sizes). Sorted by level id, numerically (Level2 before Level10).
 */
export function levelPairs(records: CprRecord[]): LevelPair[] {
  const entries = new Map<string, string>();
  for (const r of records) if (r.status === 'entry') entries.set(r.name, r.file);
  const pairs: LevelPair[] = [];
  for (const [name, grid] of entries) {
    const m = /^Level\\(Level\d+)\.pln$/.exec(name);
    if (m === null) continue;
    const flags = entries.get(`Level\\${m[1]}.hmm`);
    if (flags === undefined) continue;
    pairs.push({ id: m[1]!, hmm: grid, him: flags });
  }
  return pairs.sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
}

/**
 * A path as the folder picker gives it (webkitRelativePath, "<picked folder>/<...>"), without the picked folder's name.
 * The picker always uses "/" as separator.
 */
export function relativeKey(webkitRelativePath: string): string {
  const slash = webkitRelativePath.indexOf('/');
  return slash < 0 ? webkitRelativePath : webkitRelativePath.slice(slash + 1);
}

/**
 * Finds the cpr folder inside a set of picked files. `keys` are relativeKey() paths; `manifests` maps each
 * manifest.json key to its parsed JSON. Returns the folder prefix (for example "cpr/" or "") and the levels, from
 * the shallowest manifest.json that has at least one level pair whose two entry files were picked. Null when none.
 */
export function findLevels(
  keys: string[],
  manifests: Map<string, unknown>,
): { base: string; pairs: LevelPair[] } | null {
  const sorted = [...manifests.keys()]
    .sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b));
  for (const key of sorted) {
    const records = cprRecords(manifests.get(key));
    if (records === null) continue;
    const base = key.slice(0, key.length - 'manifest.json'.length);
    const have = new Set(keys);
    const pairs = levelPairs(records).filter((p) => have.has(base + p.hmm) && have.has(base + p.him));
    if (pairs.length > 0) return { base, pairs };
  }
  return null;
}
