# P2.9: campaign mission goals in Main.cpr (4 campaigns x 8 levels).
#
# The mission texts are part of the text entry at Main.cpr 0x1020 (chain of LZ blocks, see
# cpr_lz_chain.py). Each mission starts with a header "@<colour><Name>kampagne, Mission N:"
# followed by "@WSpielziel:" (goal) and "Einschränkungen:" (restrictions) blocks.
# This tool prints only offsets and counts/keyword flags (no game text), so its output
# can be checked without copying game content.
#
# Usage (run with -I; media stays out of git):
#   python3 -I tools_src/campaign_goals.py <Main.cpr>
#   python3 -I tools_src/campaign_goals.py --selfcheck [Main.cpr]
import os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cpr_lz_chain import decode_chain  # noqa: E402

CAMPAIGNS = ['Wald', 'Wüsten', 'Eis', 'Vulkan']  # chapters 1..4 (P4.5k)
HEADER = re.compile(r'@.(Wald|Wüsten|Eis|Vulkan)kampagne, Mission (\d+):')
GOAL = re.compile(r'Spielziel: (.*?)(?:Einschr|\x00|$)', re.S)
KEYWORDS = {
    'palace': 'palast',
    'statue': 'statue',
    'magier': 'magier',
    'timelimit': 'minuten',
    'survive': 'überleben',
    'gold': 'gold',
}


def missions(text):
    """Return a list of dicts, one per campaign mission, in text order."""
    out = []
    hits = list(HEADER.finditer(text))
    for i, m in enumerate(hits):
        end = hits[i + 1].start() if i + 1 < len(hits) else len(text)
        body = text[m.end():end]
        # cut at the end of this text entry (NUL separates entries)
        body = body.split('\x00', 1)[0]
        g = GOAL.search(body)
        goal = g.group(1) if g else ''
        bullets = len(re.findall(r'(?:^|@n)\s*-\s', goal))
        out.append({
            'campaign': m.group(1),
            'level': int(m.group(2)),
            'off': m.start(),
            'goal_bullets': bullets or (1 if goal.strip() else 0),
            'goal_chars': len(goal),
            'flags': sorted(k for k, w in KEYWORDS.items() if w.lower() in goal.lower()),
        })
    return out


def run(path):
    with open(path, 'rb') as f:
        data = f.read()
    text, _ = decode_chain(data, 0x1020)
    return missions(text.decode('latin-1'))


def selfcheck(path):
    ms = run(path)
    assert len(ms) == 32, f'missions found: {len(ms)} != 32'
    for c_i, c in enumerate(CAMPAIGNS):
        lv = [m for m in ms if m['campaign'] == c]
        assert [m['level'] for m in lv] == list(range(1, 9)), f'{c}: levels {[m["level"] for m in lv]}'
        offs = [m['off'] for m in lv]
        assert offs == sorted(offs), f'{c}: header offsets not in order'
        assert all(m['goal_chars'] > 0 for m in lv), f'{c}: empty goal text'
    offs = [m['off'] for m in ms]
    assert offs == sorted(offs), 'campaign blocks not in text order'
    print(f'selfcheck ok: campaigns=4 levels=8 missions={len(ms)} '
          f'first_off=0x{ms[0]["off"]:X} last_off=0x{ms[-1]["off"]:X}')


def main(argv):
    if argv and argv[0] == '--selfcheck':
        selfcheck(argv[1] if len(argv) > 1 else 'extracted/Data/Main.cpr')
        return 0
    path = argv[0] if argv else 'extracted/Data/Main.cpr'
    print('campaign level text_off goal_bullets goal_chars flags')
    for m in run(path):
        print(f'{m["campaign"]:6s} {m["level"]:5d} 0x{m["off"]:05X} {m["goal_bullets"]:12d} '
              f'{m["goal_chars"]:10d} {",".join(m["flags"])}')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
