// Copies the page (web/) into dist/web/ and, when the user's converted assets exist, Level00.hmm next to it.
// Reads extracted_out/port/cpr/manifest.json (written by npm run assets). Nothing from the game is committed.
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const port = fileURLToPath(new URL('../', import.meta.url));
const root = fileURLToPath(new URL('../../', import.meta.url));
const out = `${port}dist/web`;
mkdirSync(`${out}/levels`, { recursive: true });
copyFileSync(`${port}web/index.html`, `${out}/index.html`);

const manifest = `${root}extracted_out/port/cpr/manifest.json`;
const wanted = 'Level\\Level00.hmm';
let copied = false;
if (existsSync(manifest)) {
  const entry = JSON.parse(readFileSync(manifest, 'utf8')).records.find(
    (r) => r.name === wanted && r.status === 'entry',
  );
  if (entry) {
    copyFileSync(`${root}extracted_out/port/cpr/${entry.file}`, `${out}/levels/Level00.hmm`);
    copied = true;
  }
}
console.log(
  copied
    ? `page: ${out}/index.html with levels/Level00.hmm`
    : `page: ${out}/index.html (no level: run npm run assets first)`,
);
