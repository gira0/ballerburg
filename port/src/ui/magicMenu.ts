// The magic menu of the match page (P8.4fa). A match knows the orders (sim/magic.ts), but
// research and the choice of a target have no menu yet (P8.3rd): the page passes no `cast`, and the menu stays hidden.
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
