// The box between two turns of a HotSeat match (P8.5h): it says whose turn it is and waits for Start, so that the device can
// change hands. The match stands still meanwhile (play.ts handover).

/** Start is locked this long, so that a fire key or finger still at work does not open the next turn. */
export const LOCK_MS = 700;

export interface TurnBox {
  open(name: string): void;
  close(): void;
  readonly isOpen: boolean;
}

export function mountTurnBox(parent: HTMLElement, start: () => void): TurnBox {
  const box = document.createElement('dialog');
  box.id = 'turnBox';
  const text = document.createElement('h2');
  text.id = 'turnName';
  box.tabIndex = -1; // takes the keys while Start is locked
  box.setAttribute('aria-labelledby', text.id);
  const go = document.createElement('button');
  go.type = 'button';
  go.id = 'turnStart';
  go.textContent = 'Start';
  box.append(text, go);
  parent.append(box);
  let wanted = false;
  let lock = 0;

  go.addEventListener('click', () => {
    wanted = false;
    box.close();
    start();
  });
  // The page's own keys (fire, aim) must not work behind the box.
  for (const kind of ['keydown', 'keyup']) {
    box.addEventListener(kind, (e) => {
      e.stopPropagation();
      if (go.disabled) e.preventDefault(); // Space would scroll the page
    });
  }
  // Escape does not skip it. A browser may close it all the same when Escape is pressed twice.
  box.addEventListener('cancel', (e) => e.preventDefault());
  box.addEventListener('close', () => { if (wanted) box.showModal(); });

  return {
    open(name) {
      wanted = true;
      text.textContent = `It is your turn, ${name}.`;
      go.disabled = true;
      window.clearTimeout(lock);
      lock = window.setTimeout(() => {
        go.disabled = false;
        go.focus();
      }, LOCK_MS);
      if (!box.open) box.showModal();
      box.focus();
    },
    close() {
      wanted = false;
      box.close();
    },
    get isOpen() { return box.open; },
  };
}
