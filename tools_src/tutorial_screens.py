# P3.16: the three tutorial screens. Prints counts, offsets and record names only (no game text).
#
# For each tutorial t = 1..3 it reports:
#   - the number of step prompts in the Main.cpr text blob (short "do this" lines, one per step),
#   - the blob offsets of the first and last prompt,
#   - the level record the loader reads: Data\Kampagne\Lv6_<t>_1.odn (chapter 6 = tutorial mode,
#     FUN_0040D413 falls through to the Lv%d_%d_%d.odn read with chapter 6, level t, k 1),
#   - the theme byte (byte 0) of that record, which selects the Level%.2d asset set.
# The step ladder is in FUN_00421380 (notes/P1.14a, notes/P3.16-tutorial-screens.md).
#
# Usage (run with -I; media stays out of git; the path must be extracted/Data/Main.cpr):
#   python3 -I tools_src/tutorial_screens.py extracted/Data/Main.cpr
#   python3 -I tools_src/tutorial_screens.py --selfcheck [extracted/Data/Main.cpr]
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from cpr_lz_chain import decode_chain  # noqa: E402
import kampagne_records as K  # noqa: E402

TEXT_START = 0x1020
START_MARK = 'Klicke auf das blinkende Fragezeichen'   # first prompt of tutorial 1
END_MARKS = ['Ende von Tutorial 1', 'Ende von Tutorial 2', 'Ende von Tutorial 3']
PROMPT_MAX_LEN = 80        # step prompts are short; help texts are several hundred characters
STEPS_PER_TUTORIAL = 11    # prompts 0..10 = ladder states 0..0x0a; 0x0b ends the chapter
HINT_STRIDE = 0x2c         # (chapter-1)*0x2c + step*4 + repeat in FUN_00421380


def prompts_per_tutorial(text):
    """Return three lists of (blob offset, length), one per tutorial."""
    pos = text.index(START_MARK)
    lists = []
    current = []
    end_iter = iter(END_MARKS)
    want_end = next(end_iter)
    while True:
        end = text.find('\x00', pos)
        if end < 0:
            break
        ent = text[pos:end]
        if ent.startswith(want_end):
            lists.append(current)
            current = []
            want_end = next(end_iter, None)
            if want_end is None:
                break
        elif ent and len(ent) <= PROMPT_MAX_LEN and not ent.startswith('-') and '@' not in ent:
            current.append((pos, len(ent)))
        pos = end + 1
    return lists


def report(cpr_path):
    with open(cpr_path, 'rb') as f:
        data = f.read()
    text, _ = decode_chain(data, TEXT_START)
    lists = prompts_per_tutorial(text.decode('latin-1'))
    # K.load reads <root>/extracted/Data/Main.cpr, so pass the repo root
    root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(cpr_path))))
    parsed = K.load(root)
    rows = []
    for t, pr in enumerate(lists, start=1):
        rec = [p for p in parsed if p['c'] == 6 and p['n'] == t and p['k'] == 1]
        theme = None
        if rec and not rec[0]['raw'] and len(rec[0]['payload']) == K.REC:
            theme = rec[0]['payload'][K.OFF_THEME]
        rows.append({
            'tutorial': t,
            'prompts': len(pr),
            'first': pr[0][0] if pr else None,
            'last': pr[-1][0] if pr else None,
            'record': 'Data\\Kampagne\\Lv6_%d_1.odn' % t,
            'record_found': bool(rec),
            'theme': theme,
        })
    return rows


def selfcheck(cpr_path):
    rows = report(cpr_path)
    assert len(rows) == 3, rows
    for r in rows:
        assert r['prompts'] == STEPS_PER_TUTORIAL, r
        assert r['record_found'], r
    assert HINT_STRIDE == STEPS_PER_TUTORIAL * 4, HINT_STRIDE
    assert rows[0]['first'] < rows[1]['first'] < rows[2]['first']
    themes = [r['theme'] for r in rows]
    assert themes == [0, 0, 0], themes  # record names in the game's order (P8.3ch)
    print('selfcheck ok: 3 tutorials, %d prompts each, hint stride 0x%x, themes %s'
          % (STEPS_PER_TUTORIAL, HINT_STRIDE, themes))


def main(argv):
    if argv and argv[0] == '--selfcheck':
        selfcheck(argv[1] if len(argv) > 1 else 'extracted/Data/Main.cpr')
        return 0
    if not argv:
        print(__doc__)
        return 2
    for r in report(argv[0]):
        print('tutorial %d: %d prompts, blob offsets 0x%x..0x%x, %s, theme %s'
              % (r['tutorial'], r['prompts'], r['first'], r['last'], r['record'], r['theme']))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
