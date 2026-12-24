// Copies the page (web/) into dist/web/. The page reads the user's own converted assets from a folder the user
// picks in the browser (extracted_out/port/cpr, written by npm run assets), so the build holds no game data (P8.7a).
import { copyFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const port = fileURLToPath(new URL('../', import.meta.url));
const out = `${port}dist/web`;
mkdirSync(out, { recursive: true });
copyFileSync(`${port}web/index.html`, `${out}/index.html`);
copyFileSync(`${port}web/lan.html`, `${out}/lan.html`);
copyFileSync(`${port}web/menu.html`, `${out}/menu.html`);
console.log(`page: ${out}/index.html (no game data; choose extracted_out/port/cpr in the page)`);
copyFileSync(`${port}web/view3d.html`, `${out}/view3d.html`);
console.log(`page: ${out}/view3d.html (no game data; choose your own game folders in the page)`);
