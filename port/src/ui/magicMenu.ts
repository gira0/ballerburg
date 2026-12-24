// The magic menu of the match page (P8.4fa). The spells are ported (spells.ts), but a match cannot cast them yet
// (P8.3rb): the page passes no `cast`, and the menu stays hidden.
import { SPELLS, type SpellId } from '../spells.js';

export type Cast = (spell: SpellId) => void;

/** Fills the panel with one button per spell, or hides it when the match has no magic. */
export function mountMagic(panel: HTMLElement, cast: Cast | undefined): void {
  panel.hidden = cast === undefined;
  panel.replaceChildren(...(cast ? SPELLS : []).map((spell) => {
    const button = document.createElement('button');
    button.textContent = `${spell.name}, ${spell.cost} gold`;
    button.addEventListener('click', () => cast!(spell.id));
    return button;
  }));
}
