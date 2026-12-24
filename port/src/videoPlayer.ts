// Plays one clip over the whole page (P8.4g). Skip with the button, a click on the picture, Escape, Enter or Space.

import { effectGain } from './sounds.js';
import { settings } from './settings.js';
import { findClip } from './videos.js';

export type Played = 'ended' | 'skipped' | 'missing' | 'failed';

export interface PageVideos {
  /** Settles when the clip is over or skipped; at once when there is no name or no file for it. */
  play(clip: string | undefined): Promise<Played>;
}

/** `input` is the folder input for the converted clips; its files are read at the time of each call. */
export function mountVideos(input: HTMLInputElement): PageVideos {
  let queue: Promise<unknown> = Promise.resolve(); // one clip after the other
  let playing: HTMLVideoElement | null = null;

  // A film is heard at the effect volume of the options page (P8.5i), also when that changes during the film.
  const level = (video: HTMLVideoElement, step: number): void => { video.volume = effectGain(step); };
  settings.follow((s) => { if (playing) level(playing, s.effects); });

  function show(file: File): Promise<Played> {
    return new Promise((done) => {
      const box = document.createElement('div');
      box.id = 'videoBox';
      box.style.cssText = 'position:fixed;inset:0;z-index:1000;background:#000;display:flex;align-items:center;justify-content:center';
      const video = document.createElement('video');
      video.playsInline = true;
      video.style.cssText = 'width:100%;height:100%;object-fit:contain';
      const button = (text: string, place: string): HTMLButtonElement => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = text;
        b.style.cssText = `position:absolute;${place};font:inherit;padding:.5rem 1rem`;
        return b;
      };
      const skip = button('Skip', 'right:1rem;bottom:1rem');
      skip.id = 'videoSkip';
      const url = URL.createObjectURL(file);

      let over = false;
      const end = (how: Played): void => {
        if (over) return;
        over = true;
        window.removeEventListener('keydown', key, true);
        video.pause();
        if (playing === video) playing = null;
        box.remove();
        URL.revokeObjectURL(url);
        done(how);
      };
      // In the capture phase, so that a key does not also act on the match behind the picture.
      const key = (e: KeyboardEvent): void => {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') end('skipped');
      };
      window.addEventListener('keydown', key, true);
      skip.addEventListener('click', () => end('skipped'));
      video.addEventListener('click', () => end('skipped'));
      video.addEventListener('ended', () => end('ended'));
      video.addEventListener('error', () => end('failed'));

      level(video, settings.current.effects);
      playing = video;
      video.src = url;
      box.append(video, skip);
      document.body.append(box);
      video.play().catch((e: Error) => {
        if (over) return;
        if (e.name !== 'NotAllowedError') { end('failed'); return; }
        // The browser wants a click before it plays sound.
        const start = button('Play', '');
        start.id = 'videoPlay';
        start.addEventListener('click', () => { start.remove(); void video.play().catch(() => end('failed')); });
        box.append(start);
      });
    });
  }

  return {
    play(clip) {
      const next = queue.then(() => {
        const file = clip === undefined ? undefined : findClip(input.files ?? [], clip);
        return file === undefined ? 'missing' as const : show(file);
      });
      queue = next;
      return next;
    },
  };
}
