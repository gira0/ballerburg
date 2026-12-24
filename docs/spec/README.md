# System specs: the current truth, one page per game system

For port work, read these before the task notes. Each claim links the note that holds its evidence.

- **Unverified** means: inferred, read from the manual only, or not checked against the running game.
- **Pending** means: found on a branch that is not merged into `main`. It is not current truth yet.
- A new finding that changes a claim updates the page in the same PR.

| Page | State in one line |
|---|---|
| [flight.md](flight.md) | Shot integrator verified bit for bit; collision test not reimplemented |
| [damage.md](damage.md) | Per-cell durability and the damage tables known; no golden vectors |
| [economy.md](economy.md) | Cost table and building ids known; income not traced |
| [turns.md](turns.md) | Real time in solo play, timed turns in HotSeat; palace removal ends a round |
| [ai.md](ai.md) | Planner structure known; only statistical checks possible |
| [levels.md](levels.md) | Terrain data and scatter known; most level record fields not decoded |
| [ui.md](ui.md) | Control layout known for all menus and six battle resolutions, and battle screen paint; paint not compared with the running game |
| [camera-shake.md](camera-shake.md) | Shake map and camera offset ported, equal to the emulated original; not connected to the match |
