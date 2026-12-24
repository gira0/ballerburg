# 3D picture

What the game draws in a battle, and how the port draws it (`port/src/render/`, page `port/web/view3d.html`).
Evidence, addresses and commands: [P8.4f](../../notes/P8.4f-battle-view-3d.md).

## Verified
- Units: 20 per terrain cell (world units / 51.2), x right, y **down**, z forward. Clockwise triangles are visible.
- Textures are on the media: `Graphics\*.tex` of the installed game. Table B of the level grid holds the texture's
  place in `Graphics\LevelNN.tex` (id 1000 + n). All 28 levels use each texture of their file.
- Terrain: 127 x 127 cells of two triangles, split from corner (0,0) to (1,1); texture corners by the cell's
  orientation from the table at 0x52a9c0.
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

## Port
- `GameFiles` finds the three inputs in the folders the user picks. `loadLevel`, `levelCastles` and `loadCastles` give
  plain data, `BattleView` draws it. None of them knows the match code; a match hands over `CastleInput` values.
- Checks: `port/scripts/render-texture-check.mjs` (texture ids) and `port/scripts/view3d-check.cjs` (28 levels drawn).

## Open
- Only exception of the texture check: id 0 on some faces of the zeppelin's gondola. It is drawn untextured.
- Unverified against the running game (P8.4ff): the mirror direction of shiny parts, the drawing order of clouds and
  backdrop, and that the picture is not mirrored left to right.
- Not drawn yet: trees and scatter objects (P8.4fb), shadows and night windows (P8.4fc), damage (P8.4fd), movement
  (P8.4fe), the match itself (P8.4fa).
