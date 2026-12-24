# Camera shake

Shots, impacts, lost buildings and the spell Erdbeben shake the camera. Evidence, addresses and commands:
[P8.4e](../../notes/P8.4e-camera-shake.md) and
[P8.4fm, P8.4ea](../../notes/P8.4fm-night-flags-shake.md) (in the match).

## Verified (original functions emulated, port equal)
- A map of 64 x 64 cells of 1024 map units holds the strength 0..255. Each tick it spreads as a damped wave.
- The cell under the camera counts. Each axis moves by a random step of up to strength / 10 world units per frame, / 60 in
  the weapon view. Offsets do not add up.
- Shocks: every tick of a shot's flight (13 or less), impact (by shot type), launch 6, building type 0x15 removed 212, type
  0x10 removed 100, Erdbeben 96 per tick at its target and 48 at the other castles.

## Port
- `port/src/cameraShake.ts`: `ShakeMap`, `shakeCamera` and the strengths. Per tick `step()` first, then the shocks. Give
  `shakeCamera` its own random generator, not that of the match.
- `port/src/render/matchShake.ts`: `MatchShake` collects the shocks of a match and gives the camera's offset per picture. It is off
  when the browser asks for reduced motion. Outside the field of the match the nearest cell of the field counts.

## Open
- The weapon view's weaker shake is not used, the port has one view.
- Not compared with the running game (P4.20d).
