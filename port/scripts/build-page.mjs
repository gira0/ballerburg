// Copies the page (web/) into dist/web/. The page reads the user's own converted assets from a folder the user
// picks in the browser (extracted_out/port/cpr, written by npm run assets), so the build holds no game data (P8.7a).
// It also writes the offline part (P8.7c): the manifest and icon, a link to them in each page, and dist/sw.js with the
// list of our own files to keep for a start without network. buildFiles() is that list; package.mjs uses it too.
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const port = fileURLToPath(new URL('../', import.meta.url));

/** Added to every built page, so that the pages in web/ need no lines of their own for it. */
const OFFLINE_HEAD = `<link rel="manifest" href="app.webmanifest">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<meta name="theme-color" content="#1b1d22">
<script>
  // Offline start (P8.7c). Browsers offer this on localhost and https only.
  navigator.serviceWorker?.register('../sw.js').catch((e) => console.info('no offline cache: ' + e.message));
</script>
`;

/** The compiled files of a source folder. Listed from the sources, so that stale files in dist/ are never taken. */
function compiled(dir) {
  return readdirSync(`${port}${dir}`, { recursive: true })
    .map((name) => name.replaceAll('\\', '/'))
    .filter((name) => name.endsWith('.ts') && !name.endsWith('.d.ts'))
    .map((name) => ({ source: `${dir}/${name}`, out: `${dir}/${name.slice(0, -3)}.js` }));
}

/** What the built page and relay consist of: path below dist/ -> content. `browser` marks what the offline cache keeps. */
export function buildFiles() {
  const files = new Map();
  const add = (path, data, browser) => files.set(path, { data, browser });
  for (const { source, out } of compiled('src')) {
    // Files that import from node: are tools, not parts of the page.
    add(out, readFileSync(`${port}dist/${out}`), !/from 'node:/.test(readFileSync(`${port}${source}`, 'utf8')));
  }
  for (const { out } of compiled('server')) add(out, readFileSync(`${port}dist/${out}`), false);
  for (const name of readdirSync(`${port}web`).sort()) {
    if (name === 'sw.js') continue;
    let data = readFileSync(`${port}web/${name}`);
    if (name.endsWith('.html')) data = Buffer.from(data.toString('utf8').replace('</head>', `${OFFLINE_HEAD}</head>`));
    add(`web/${name}`, data, true);
  }
  const cached = [...files].filter(([, file]) => file.browser).sort(([a], [b]) => (a < b ? -1 : 1));
  const hash = createHash('sha256');
  const worker = readFileSync(`${port}web/sw.js`, 'utf8');
  hash.update(worker);
  for (const [path, file] of cached) hash.update(path).update(file.data);
  add('sw.js', Buffer.from(worker
    .replace("const VERSION = 'dev';", `const VERSION = '${hash.digest('hex').slice(0, 16)}';`)
    .replace('const FILES = [];', `const FILES = ${JSON.stringify(cached.map(([path]) => path))};`)), false);
  return files;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(`${port}dist/web`, { recursive: true });
  for (const [path, { data }] of buildFiles()) {
    if (path === 'sw.js' || path.startsWith('web/')) writeFileSync(`${port}dist/${path}`, data);
  }
  console.log(`page: ${port}dist/web/index.html (no game data; choose extracted_out/port/cpr in the page)`);
  console.log(`page: ${port}dist/web/view3d.html (no game data; choose your own game folders in the page)`);
}
