// Converts the user's own Bink clips to WebM (VP9 and Opus) with ffmpeg, for the browser (P8.4g).

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, renameSync, statSync } from 'node:fs';

/** Writes `<out>/<name>.webm` for every `.bik` in `from`; clips that are already up to date are kept. */
export function convertVideos(from: string, out: string): void {
  const clips = existsSync(from) ? readdirSync(from).filter((n) => /\.bik$/i.test(n)).sort() : [];
  if (clips.length === 0) {
    console.warn(`no .bik files in ${from}: the page then plays no videos`);
    return;
  }
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
  } catch {
    console.warn('ffmpeg is not installed: no videos converted, the page then plays none');
    return;
  }
  mkdirSync(out, { recursive: true });
  for (const clip of clips) {
    const source = `${from}/${clip}`;
    const target = `${out}/${clip.replace(/\.bik$/i, '')}.webm`;
    if (existsSync(target) && statSync(target).mtimeMs >= statSync(source).mtimeMs) continue;
    const part = `${target}.part`; // an interrupted run must not leave half a clip under the real name
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', source,
      '-c:v', 'libvpx-vp9', '-crf', '33', '-b:v', '0', '-deadline', 'good', '-cpu-used', '4', '-row-mt', '1',
      '-c:a', 'libopus', '-b:a', '96k', '-f', 'webm', part], { stdio: 'inherit' });
    renameSync(part, target);
  }
  console.log(`${out}: ${clips.length} videos`);
}
