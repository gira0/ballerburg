// Rows of buttons that follow the match (P8.3rd, P8.3qg). The page refreshes them on every tick, so a button stays the same element
// while its row stays: a press that takes longer than a tick still counts.

export interface MenuRow {
  readonly key: string;
  readonly text: string;
  /** Why the row cannot be pressed now, shown as its tooltip. */
  readonly blocked?: string | undefined;
}

export class MenuRows {
  private keys = '';

  constructor(private readonly parent: HTMLElement, private readonly press: (key: string) => void) {}

  show(rows: readonly MenuRow[]): void {
    const keys = rows.map((r) => r.key).join();
    if (keys !== this.keys) {
      this.keys = keys;
      this.parent.replaceChildren(...rows.map(({ key }) => {
        const button = document.createElement('button');
        button.dataset.key = key;
        button.addEventListener('click', () => this.press(key));
        return button;
      }));
    }
    for (const [i, { text, blocked }] of rows.entries()) {
      const button = this.parent.children[i] as HTMLButtonElement;
      if (button.textContent !== text) button.textContent = text;
      button.disabled = blocked !== undefined;
      button.title = blocked ?? '';
    }
  }
}
