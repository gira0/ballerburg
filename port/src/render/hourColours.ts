// Colours between two hours (P8.4fm): the game mixes the tiles of the light picture and the rows of the sky (0x44d5d0).

const HOURS = 256;

/** Keeps the colours of the two hours around the present one, since a day moves on in small steps. */
export class HourColours {
  private hour = -1;
  private from: Uint8Array = new Uint8Array(0);
  private to: Uint8Array = new Uint8Array(0);

  /** Forget the kept hours: another level. */
  clear(): void { this.hour = -1; }

  /** Bytes at `hour` (0 up to 256); `read` gives those of a whole hour. The result is not to be changed. */
  at(hour: number, read: (whole: number) => Uint8Array): Uint8Array {
    const whole = Math.floor(hour) % HOURS, share = hour - Math.floor(hour);
    if (whole !== this.hour) {
      this.from = read(whole);
      this.to = read((whole + 1) % HOURS);
      this.hour = whole;
    }
    if (share === 0) return this.from;
    return this.from.map((v, i) => v + (this.to[i]! - v) * share);
  }
}
