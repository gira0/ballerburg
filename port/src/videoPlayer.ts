// Plays one clip over the whole page (P8.4g). Skip with the button, a click on the picture, Escape, Enter or Space.
// A film of the hosted site is fetched only when the player asks for it (P8.7f).
// A film is heard at its own level: none of the three volumes of the options acts on it, as in the original (P8.5ib).
// Only the port's master volume turns it down.

import { LazyFile, mediaUrl } from './hostedBundle.js';
import { masterGain, settings } from './settings.js';
import { findClip } from './videos.js';

export type Played = 'ended' | 'skipped' | 'missing' | 'failed';

export interface PageVideos {
  /** Settles when the clip is over or skipped; at once when there is no name or no file for it. */
  play(clip: string | undefined): Promise<Played>;
}

/** `input` is the folder input for the converted clips; its files are read at the time of each call. */
export function mountVideos(input: HTMLInputElement): PageVideos {
  let queue: Promise<unknown> = Promise.resolve(); // one clip after the other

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
        b.style.cssText = `position:absolute;${place};font:600 15px Verdana,sans-serif;color:#241c12;padding:.55rem 1.4rem;cursor:pointer;`
          + 'border:3px solid #7a5a34;border-radius:999px;background:linear-gradient(#d9d3cc,#a89f97 45%,#8d847c 55%,#b9b1a9)';
        return b;
      };
      const skip = button('Skip', 'right:1rem;bottom:1rem');
      skip.id = 'videoSkip';
      const url = mediaUrl(file);
      /** The film is still on the server, and nothing of it has been asked for. */
      let asking = file instanceof LazyFile;

      let over = false;
      const end = (how: Played): void => {
        if (over) return;
        over = true;
        window.removeEventListener('keydown', key, true);
        video.pause();
        // Ends the download of a film that is not played to its end.
        video.removeAttribute('src');
        video.load();
        box.remove();
        URL.revokeObjectURL(url);
        done(how);
      };
      // In the capture phase, so that a key does not also act on the match behind the picture.
      const key = (e: KeyboardEvent): void => {
        // Before the film, Enter and Space press the button that has the focus.
        if (asking && (e.key === 'Enter' || e.key === ' ' || e.key === 'Tab')) {
          e.stopImmediatePropagation();
          return;
        }
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') end('skipped');
      };
      window.addEventListener('keydown', key, true);
      skip.addEventListener('click', () => end('skipped'));
      video.addEventListener('click', () => { if (!asking) end('skipped'); });
      video.addEventListener('ended', () => end('ended'));
      video.addEventListener('error', () => end('failed'));

      settings.follow((v) => { if (!over) video.volume = masterGain(v.volume); });
      const begin = (): void => {
        // A blob: URL or a content-named file of the server: encoding leaves both as they are, and shows that no text
        // of the page can become markup here (CodeQL js/xss-through-dom).
        video.src = encodeURI(url);
        video.play().catch((e: Error) => {
          if (over) return;
          if (e.name !== 'NotAllowedError') { end('failed'); return; }
          // The browser wants a click before it plays sound.
          const start = button('Play', '');
          start.id = 'videoPlay';
          start.addEventListener('click', () => { start.remove(); void video.play().catch(() => end('failed')); });
          box.append(start);
        });
      };
      box.append(video);
      document.body.append(box);
      if (!asking) {
        box.append(skip);
        begin();
        return;
      }
      const choice = document.createElement('div');
      choice.id = 'videoAsk';
      choice.style.cssText = 'position:absolute;display:flex;flex-wrap:wrap;gap:1rem;justify-content:center';
      const play = button(`Play film (${Math.max(1, Math.round(file.size / 1e6))} MB)`, '');
      play.id = 'videoPlay';
      play.style.position = skip.style.position = 'static';
      play.addEventListener('click', () => {
        asking = false;
        choice.remove();
        skip.style.cssText += ';position:absolute;right:1rem;bottom:1rem';
        box.append(skip);
        begin();
      });
      choice.append(play, skip);
      box.append(choice);
      play.focus();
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
