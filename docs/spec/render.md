# 3D picture

What the game draws in a battle, and how the port draws it (`port/src/render/`, page `port/web/view3d.html`).
Evidence, addresses and commands: [P8.4f](../../notes/P8.4f-battle-view-3d.md) (terrain, sky, models) and
[P8.4fb](../../notes/P8.4fb-scenery-shadows-damage-motion.md) (trees, shadows, windows, damage, motion),
[P8.4fg](../../notes/P8.4fg-shots-impacts-particles.md) (shots, impacts, smoke, craters, stars),
[P8.4fm](../../notes/P8.4fm-night-flags-shake.md) (the hour, wind and burnt trees of a match),
[P8.4n](../../notes/P8.4n-castle-models.md) (castle models against the emulated original) and
[P1.17](../../notes/P1.17-renderer-dll.md) (renderer DLL: every function the game calls, order and state of one picture).

## Verified
- Units: 20 per terrain cell (world units / 51.2), x right, y **down**, z forward. Clockwise triangles are visible.
- Textures are on the media: `Graphics\*.tex` of the installed game. Table B of the level grid holds the texture's
  place in `Graphics\LevelNN.tex` (id 1000 + n). All 28 levels use each texture of their file.
- Terrain: 127 x 127 cells of two triangles, split from corner (0,0) to (1,1); texture corners by the cell's
  orientation from the table at 0x52a9c0, sampled from 1/128 to 127/128 of the tile. Corners, texture ids, texture
  coordinates, ground and sky colours and trees of all 28 levels equal the original's code in the emulator
  ([P8.4o](../../notes/P8.4o-terrain-light-trees.md)).
- Ground light: `Level\LevelNN.jpg` holds 256 times of day, 16 x 16 tiles of 128 x 128 colours, one per grid corner.
  Tile 0 is at the bottom left. Colour = texture x light x 2. `LevelNN.alp` fades the map out at its rim.
- Sky: nine rings, coloured by `LevelNN.him` (256 times x 8 colours, zenith first).
- Backdrop: `Objects\Buehnen\<stage>.6do` at the origin; the stage per level is in the table at 0x51a8c8.
- Building sets by level: 0-5 grass, 7-12 desert, 14-19 snow, 21-26 volcano, 6, 13, 20 and 27 alien.
- Models of buildings and weapons light up by ambient + sun x angle, from eight keys over the day (0x51a6c8); the sun's
  light travels along (1, 1, 1).
- A `.7do` model is a row of blocks, each ended by record 10; the header counts them. Record 22 replaces the texture
  corners of metal and gems by half of the normal (mirror texture).
- A `.6do` model stores positions and normals in groups of four (4 x, 4 y, 4 z), padded with zeros; the header holds the
  real vertex count. The 7 models with normals are lit on all faces, the other 126 on none
  ([P2.4n](../../notes/P2.4n-chunk-draw-path.md)).
- Castles: the same frame as in [levels.md](levels.md); ground height is that of the start cell; a weapon on a wall or
  tower stands at the height from the table at 0x534f18.
- Trees: 666 of each of three kinds, set by the density table `LevelNN.tre`, as pictures that face the viewer
  (`Images\Trees\LevelNN_<kind>_<state>.tga`). A hit burns those within the shot's radius (state 2 or 3). The rare
  tree left of the world takes height and light of one fixed grid corner (a bug of the original, kept).
- Shadows: simple hulls (`Objects\Shadows`), flattened onto the castle ground along the sun's light, black, at most
  100/256 dark, each spot darkened once. They fade with the clock and are gone at night.
- Lit windows: `Objects\LightObjects` (alien levels: `LightObjectsAlien`) with `Images\Special\Beleuchtung.bmp`, from
  clock 0x12c0 to 0x1d40, on undamaged buildings only.
- Damage: a building has three damaged models (the palace four), in equal steps of the durability; then a ruin with a
  ground picture of its own. While it is built it rises out of the ground in 256 steps, without shadow, lit windows and
  ground picture; flag, mill head and sails are there but stand still, only the gem turns. An unfinished weapon has no
  ground picture and only its body casts a shadow.
- Castle models: for every building and weapon type the port places the same files at the same place and turn as the
  emulated original (`port/test/castleModels.test.ts`; within 0.001 units and 0.0002 per matrix entry).
- Motion: flags and windmill turn with the wind, sails at 0.5 + 0.8 x strength radians per second, the clouds at 0.006,
  0.004 and 0.002. Weapons turn with the aim. Throwing arms swing in 3 ticks, wait, and are wound back in the last 49 of
  the reload; guns flash for 3 ticks. Only ballistas show the elevation.
- Brightness: the top byte of the texture flags is the blend mode. Ground and trees (4) are doubled; smoke and craters (alpha)
  and fire, explosions and stars (3, light is added) are not.
- Shots fly as models with a trail by type. An impact plays recorded particles (`Particles\NNNN\NNNN.pda`), chosen by shot type
  and surface (ground, castle, water, lava); large ones add a flash.
- The hour: a day has 0x2000 ticks. Byte +0xf5 of the level record says whether it passes (0) or stands at dawn (1), noon (2)
  or night (3). The light mixes two neighbouring tiles.
- Craters lie on the ground triangles for 960 ticks and fade over 255 more. Their radius by shot type (0x5356f2) is also
  the one within which trees burn.
- Smoke rises from buildings below half durability, damaged weapons, muzzles and fire pots; dust from building sites.
- Spells over a whole castle add one particle per tick: dust (earthquake), green haze (plague), sand (magic sand), and a grey
  cloud (lightning, thunderstorm, a Statue destroyed by force). The rain spell has none
  ([P8.4fn](../../notes/P8.4fn-spell-clouds.md)).
- Night sky: 1023 stars that fade with the hour, and the moon.

- Camera: each screen has a view of its own (castle, placing, weapon, impact, zeppelin, magic tower), with a glide of one second
  between them. Half the picture is .5 wide and .375 high at distance 1. Places, limits and speeds:
  [P8.4i](../../notes/P8.4i-camera.md). Emulated, and equal in the port.
- The picture is not mirrored: x is right, y down, z forward, both picture scales are positive and the viewer's turn has
  determinant 1 (emulated, [P1.17](../../notes/P1.17-renderer-dll.md)). Near is 1; far is 10000 for sky, clouds and backdrop, 3500 for the rest.

## Order of a battle picture (P1.17, read in the code)
1. Sky dome; stars and moon; cloud layers 03, 02, 01; backdrop. No depth test, none written. The backdrop covers the clouds.
2. Glare, then the terrain (first to write depth).
3. Of the nearest castle only: ground pictures, craters, then shadows. An invisible flat shape sets the depth, each hull then
   passes only where it is nearer than what is there, so a spot is darkened once.
4. All castles and weapons, shots in flight, rings.
5. Lit windows and impact models, then **trees and particles together**, sorted from far to near in steps of 0.04. None of these writes depth.
6. Half transparent castle parts, shield bubbles, halo, rain, snow, and the 2D screen.

## Fog (P1.17; the table is emulated, the rest read in the code)
- Without a spell there is none: it would start at 20000, behind the far edge. Five spells make it, with strength n = 0..255.
- Share of fog at depth z = (z - start) / (end - start) with start = s, end = s + (e - s) x 255 / n. Several spells: the smallest start and end,
  colours mixed by strength. The colour gets darker at night, down to (20, 28, 30) / 256.

  | Spell | s | e | Colour |
  |---|---|---|---|
  | Regen, Sturm | -300 | 1600 | 159, 166, 182 |
  | Eishauch | -500 | 2000 | 166, 166, 166 |
  | Nebel | -1200 | 450 | 159, 166, 182 |
  | Magischer Sand | -1400 | 1400 | 216, 198, 132 |

- Added light (blend mode 3), lit windows and shadows get black fog instead.

## Port
- `GameFiles` finds the three inputs in the folders the user picks. `loadLevel`, `levelCastles` and `loadCastles` give
  plain data, `BattleView` draws it. None of them knows the match code; a match is turned into models by
  `matchScene.ts` ([P8.4fa](../../notes/P8.4fa-3d-match.md)), which hands over `CastleInput` values.
- State of a castle entry (`CastleItem`): `durability`, `unbuilt`, `destroyed`, `aim`, `elevation`, `sinceShot`, `flight`.
  `castleGroup` turns it into models, 1 to 4 ms for a whole level, so it can run for every picture.
- `advance` (`motion.ts`) moves flags, sails and clouds on; `burnTrees` (`scenery.ts`) gives the trees after a hit.
- `MatchEffects` turns match events and ticks into particles, flashes and craters; `EffectLayer` draws them. It has random
  numbers of its own and never changes the match.
- `MatchNature` turns the match into hour, wind, clouds and burnt trees. The day is counted by the match
  (`sim/daytime.ts`).
- `gameCamera.ts` holds the game's camera views, `ui/gameViews.ts` chooses among them and the port's free view (`OrbitCamera`).
- Checks: `port/scripts/camera-view-check.cjs` (views on the match page), `port/scripts/render-texture-check.mjs` (texture ids) and `port/scripts/view3d-check.cjs` (28 levels drawn),
  `port/scripts/match-day-check.cjs` (a day and a night mission in the match).

## Open
- The lightning bolt of Blitz, Gewitter and a falling Statue is drawn (P8.4na, [P8.4nb](../../notes/P8.4nb-bolts-in-match.md)); its own sound call is not ported.
- Known differences: rubble takes its quarter turn from the cell (random in the original), and the shadow of a badly
  damaged windmill does not keep the last wind direction.
- The camera views were not compared with the running game (P8.4ia).
- Only exception of the texture check: id 0 on some faces of the zeppelin's gondola. It is drawn untextured.
- Port (P8.4q): the fog, the cloud order and the one castle with ground pictures and shadows are built
  (`port/src/render/fog.ts`, [notes](../../notes/P8.4q-fog-and-sky.md)). Still different: craters show at every castle,
  and trees are not sorted together with the particles. Not compared with the running game.
- Unverified against the running game (P8.4ff): the mirror direction of shiny parts.
- Also unverified there: that trees tilt with the camera, the turning sense of aim and wind, the pace of the flags (the
  game counts drawn frames), and the blending of lit windows. The shadow's darkness by viewing angle is not ported.
