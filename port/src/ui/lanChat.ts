// The chat box of the network page (P8.6ag). Lines are put in as text, never as markup.
import { MAX_CHAT } from '../net/protocol.js';

export interface ChatBox {
  /** Shows the box and lets the player type, or not. */
  enable(on: boolean): void;
  add(who: string, colour: string, text: string): void;
  clear(): void;
}

/** `send` returns false when the line was not taken, and it stays in the field. */
export function mountChat(panel: HTMLElement, send: (text: string) => boolean): ChatBox {
  const lines = document.createElement('div');
  lines.setAttribute('role', 'log');
  lines.style.cssText = 'max-height: 9rem; overflow-y: auto; overflow-wrap: anywhere;';
  const form = document.createElement('form');
  const input = document.createElement('input');
  input.type = 'text';
  input.maxLength = MAX_CHAT;
  input.placeholder = 'Say something';
  input.setAttribute('aria-label', 'Chat message');
  const button = document.createElement('button');
  button.textContent = 'Send';
  form.append(input, ' ', button);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (send(input.value)) input.value = '';
  });
  panel.append(lines, form);
  panel.hidden = true;

  return {
    enable(on) {
      panel.hidden = !on && lines.childElementCount === 0;
      input.disabled = button.disabled = !on;
    },
    add(who, colour, text) {
      const line = document.createElement('div');
      const name = document.createElement('b');
      name.textContent = `${who}: `;
      name.style.color = colour;
      // <bdi> keeps a right-to-left name or text from reordering the rest of the line.
      const said = document.createElement('bdi');
      said.textContent = text;
      line.append(name, said);
      lines.append(line);
      while (lines.childElementCount > 60) lines.firstElementChild!.remove();
      lines.scrollTop = lines.scrollHeight;
    },
    clear() {
      lines.replaceChildren();
    },
  };
}
