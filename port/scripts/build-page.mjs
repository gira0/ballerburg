// Copies the page (web/) into dist/web/ and, when the user's converted assets exist, the two Level00 records
// next to it: levels/Level00.hmm (the CPR entry named hmm, 65540 bytes: picture and terrain heights) and
// levels/Level00.him (the CPR entry named him, 4096 bytes: terrain flags, P8.3ba). Reads
// extracted_out/port/cpr/manifest.json (written by npm run assets). Nothing from the game is committed.
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const port = fileURLToPath(new URL('../', import.meta.url));
const root = fileURLToPath(new URL('../../', import.meta.url));
const out = `${port}dist/web`;
mkdirSync(`${out}/levels`, { recursive: true });
copyFileSync(`${port}web/index.html`, `${out}/index.html`);

const manifest = `${root}extracted_out/port/cpr/manifest.json`;
const wanted = ['Level\\Level00.hmm', 'Level\\Level00.him'];
const copied = [];
if (existsSync(manifest)) {
  const records = JSON.parse(readFileSync(manifest, 'utf8')).records;
  for (const name of wanted) {
    const entry = records.find((r) => r.name === name && r.status === 'entry');
    if (!entry) continue;
    const file = name.split('\\').pop();
    copyFileSync(`${root}extracted_out/port/cpr/${entry.file}`, `${out}/levels/${file}`);
    copied.push(`levels/${file}`);
  }
}
console.log(
  copied.length === wanted.length
    ? `page: ${out}/index.html with ${copied.join(' and ')}`
    : `page: ${out}/index.html (no level: run npm run assets first)`,
);
