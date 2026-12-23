// Letter-mask loop of FUN_00418fc0 and the build-order string read by FUN_0041aaa0 (P8.3cc;
// notes/P8.3cc-letter-loop-build-order.md). Addresses are in Ballerburg.exe (sha256 66f6c1ee...2405126b).
// Everything here is a literal port of what the decompile shows; the game data is passed in by the caller.

/** Terminator of a build-order string (FUN_0041aaa0 returns 0x11 when it reads it). */
export const BUILD_ORDER_END = 0x11;

/** Letter sets at 0x535480, 0x535490, 0x5354a0, 0x5354b0. The pointer table at 0x5354c0 is indexed by DAT_0237f488. */
export const LETTER_STRINGS: readonly (readonly number[])[] = [
  // d _ [ \ g ] b ` Z f c ^ n
  [0x64, 0x5f, 0x5b, 0x5c, 0x67, 0x5d, 0x62, 0x60, 0x5a, 0x66, 0x63, 0x5e, 0x6e],
  // d \ Z f e [ ] _ b c ` ^ n
  [0x64, 0x5c, 0x5a, 0x66, 0x65, 0x5b, 0x5d, 0x5f, 0x62, 0x63, 0x60, 0x5e, 0x6e],
  // ] d h _ \ Z ` [ c b f ^ n
  [0x5d, 0x64, 0x68, 0x5f, 0x5c, 0x5a, 0x60, 0x5b, 0x63, 0x62, 0x66, 0x5e, 0x6e],
  // ] \ [ f i c ` d Z b _ ^ n
  [0x5d, 0x5c, 0x5b, 0x66, 0x69, 0x63, 0x60, 0x64, 0x5a, 0x62, 0x5f, 0x5e, 0x6e],
];

/** Letter code that ends the letter loop (the loop stops after reading it). */
export const LETTER_STOP = 0x6e; // 'n'

/** Build-order string of kinds 0, 1 and 2 (bytes at 0x535444, 0x535458, 0x53546c; identical content). */
export const BUILD_ORDER_KIND_0_TO_2: readonly number[] = [
  0x26, 0x26, 0x26, 0x22, 0x2e, 0x22, 0x2e, 0x23, 0x2b, 0x33, 0x22, 0x34, 0x22, 0x2e, 0x23, 0x2b, BUILD_ORDER_END,
];

/** Bit that a letter code sets in a 32-bit mask: `1 << ((c + 0xa6) & 0x1f)` in the decompile, i.e. (c + 6) & 31. */
export function letterBit(c: number): number {
  return (1 << ((c + 0xa6) & 0x1f)) >>> 0;
}

export interface LetterLoopResult {
  /** Letters that are in the level mask and in the player flags (the count the bonus test reads). Max 4. */
  matched: number;
  /** Letters that are in the level mask (the loop stops at 4). */
  seen: number;
}

/**
 * The first loop of FUN_00418fc0 over the letter string `s` (one of LETTER_STRINGS).
 * `levelMask` is the dword at 0x2399934 + 4*(level*0x51 + p) (the decompile's local_3d),
 * `playerFlags` is the dword at 0x237f42c + 0x160c*p (uVar4).
 * The loop stops after reading the letter 'n' or after four letters of the level mask.
 */
export function letterLoop(s: readonly number[], levelMask: number, playerFlags: number): LetterLoopResult {
  const M = levelMask >>> 0;
  const P = playerFlags >>> 0;
  let seen = 0;
  let matched = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    const bit = letterBit(c);
    if ((M & bit) !== 0) {
      seen++;
      if ((P & bit) !== 0) matched++;
    }
    if (c === LETTER_STOP || seen >= 4) break;
  }
  return { matched, seen };
}

/** The test `(levelMask & playerFlags) == levelMask` in the Erfinder step: every level-mask bit is set in the player's flags. */
export function letterMaskCovered(levelMask: number, playerFlags: number): boolean {
  const M = levelMask >>> 0;
  return (((M & playerFlags) >>> 0) === M);
}

/**
 * FUN_0041aaa0's walk, reduced to what the build order needs: the codes of `order` read up to the terminator.
 * Entries of 0x22..0x35 are building types. The '&' rewrite (player flag DAT_0239988a) is not applied here.
 */
export function buildOrderCodes(order: readonly number[]): number[] {
  const out: number[] = [];
  for (const c of order) {
    if (c === BUILD_ORDER_END) break;
    out.push(c);
  }
  return out;
}
