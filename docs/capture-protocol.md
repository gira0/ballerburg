# Reference capture protocol (P7.0)

Purpose: record what the original Ballerburg does on a real Windows machine, so that the
port (P8) can be checked against it (P7.3 golden vectors). The protocol is written so that
**one desktop session** of the user covers all of P7.1 to P7.3 in one go.

This document is a protocol only. It does not ask you to run anything yet. The agent
starts P7.1 once the user has agreed to one session (see "Hand-off").

## 0. Ground rules

- **Game content stays on your machine.** Screenshots, traces and any file the original
  writes are game output. Keep them in a folder outside the repository, for example
  `~/ballerburg-captures/<run_id>/`. Never copy them into `docs/`, `tracker/`, `notes/`, `NOTES.md`
  or a pull request. Only numbers that you type into the record sheet (section 5) leave
  the machine, and only after the hand-off in section 6.
- **Use your own copy.** Run the game from your own installation of the media that you
  own. Do not use any copy from the internet.
- **Do not change the game.** No patches, no cracks, no edited data files. Only the
  options listed in section 2 may be changed.
- **No network play.** Captures are single player or hot-seat only. LAN code is out of scope.

## 1. Setup (once, about 30 minutes)

Pick one of the two environments and write the choice in the record sheet:

- **A. Windows (native or a VM).** Preferred. The game was written for Windows and uses
  DirectX 8 through a separate renderer DLL (`d3d_dll.dll`, see notes/P1.2-imports.md).
- **B. Wine.** Acceptable if A is not possible. Write the Wine version (`wine --version`)
  in the record sheet. Wine's DirectX and sound layers differ from Windows, so every
  Wine capture is marked `env=wine` and is compared with the same run on A later, if A exists.

Steps:

1. Install the game from your own media into a fresh folder, for example
   `C:\Games\Ballerburg-ref\`. Do not install over an existing copy.
2. Check that the executable is the expected one. On a PowerShell prompt:
   `Get-FileHash "C:\Games\Ballerburg-ref\Ballerburg.exe" -Algorithm SHA256`
   (on Linux or Wine: `sha256sum Ballerburg.exe`). Record the hash. The agent compares it
   with the hash of `extracted/exe/Ballerburg.exe` on the repository side. If they differ,
   stop and tell the agent: the captures would be from a different build.
3. Also record the hash of `Spawn.exe` if it is in the same folder (it is a near-twin build).
4. Start the game once, then quit. Let it create its settings file (`settings.dat` or
   `.INI`, if it writes one). Save a copy of that file **before** any change in section 2.
5. Record the environment: Windows version or Wine version, display resolution, colour
   depth, sound device, and whether the game runs windowed or full screen.

## 2. Fixed settings for every run

Set these once and do not change them between runs. Record each value in the setup note.

- Resolution and colour depth: the same for all runs (record the values).
- Window mode: windowed, if the game offers it. Otherwise full screen at the same mode.
- Sound: off if the option exists. The game clock is `timeGetTime` (startup function
  `FUN_0040d060`, notes/P1.2-imports.md), so timing can change the outcome of a shot. Keep the
  machine idle while capturing: close other programs, disable notifications.
- Game speed and any "fast" or "animation" option: default value, recorded.
- Comment verbosity: "Alle" (all), so every in-game message appears in the screenshot.

## 3. Scenarios

Each scenario is one game start that you repeat exactly. The same scenario in the record
sheet has a `scenario_id` (S01, S02, ...). Start each game from the main menu.

| id  | Mode (German UI name)                  | Players                     | Purpose                                     |
|-----|----------------------------------------|-----------------------------|---------------------------------------------|
| S01 | Freies Spiel, 2 players, both human    | human vs human, hot-seat    | Terrain and shot physics, no AI             |
| S02 | Freies Spiel, 1 human vs 1 AI, level 1 | human vs AI level 1         | AI moves at the lowest level                |
| S03 | Freies Spiel, 1 human vs 1 AI, level 5 | human vs AI level 5         | AI moves at a middle level                  |
| S04 | Freies Spiel, 1 human vs 1 AI, level 10| human vs AI level 10        | AI moves at the highest level               |

Use the first plateau that the game offers for S01 to S04 (same plateau in all four).
Note its name from the screen. Use the same weapon set in each run (the default for the mode).

For each scenario, do the same fixed moves each time:

1. Start the game, choose the mode and players from the table.
2. Before the first move, take a **terrain screenshot** (section 4, step T).
3. Take the shot sequence in section 4. Aim and powder come from the scenario's script:
   the agent sends one line per shot (angle and powder, as the game shows them) before you
   start. Enter the same values every repeat.
4. Repeat the whole scenario **three times** with the same inputs. Three identical runs
   show whether the game is deterministic under these settings. If the results differ,
   record all three and tell the agent. Do not average them.

## 4. Per-shot capture

For every shot, in this order:

- **B. Before the shot.** Screenshot of the full screen with the aim line visible.
  Record the angle and powder shown in the game (numbers from the on-screen values).
- **F. Fire.** Press the fire key (Space) once. Do not press anything else until the
  shot has landed.
- **I. Impact.** Press the impact-view key (`Ende` or `1`, notes/P0.4-manual-readme.md). Screenshot.
  Record the outcome text if the game shows one, and the damage numbers if visible.
- **R. Result.** Screenshot after the turn has changed (the next player is active).
  Record whose turn it is and the remaining structure values, if shown.

Screenshots: PNG if the game can write it (Print Screen to an image editor, or a
screenshot tool), otherwise BMP. The original already has a screenshot folder name
(`Screenshots/Picture_%.3d.bmp`, notes/P1.1-strings.md); do not rely on it, name your own files.

File names, one folder per run: `runs/<run_id>/<scenario_id>_r<rep>_s<shot>_<B|I|R>.png`,
for example `runs/2026-12-20_01/S02_r1_s03_I.png`.

## 5. Record sheet

One CSV file per run, named `runs/<run_id>/record.csv`, with this header line:

```
run_id,date,env,exe_sha256,resolution,scenario_id,rep,shot,player,ai_level,plateau,angle_shown,powder_shown,weapon,key_inputs,outcome_text,damage_shown,turn_after,file_B,file_I,file_R,notes
```

- `env`: `win` or `wine` (plus the version in `notes`).
- `key_inputs`: the keys pressed for this shot, in order, for example `Left x3,8 x2,Space`.
- `angle_shown`, `powder_shown`: the numbers on screen, as text, no rounding.
- `outcome_text`: the game's message, copied in German exactly, in quotes.
- `file_B`, `file_I`, `file_R`: file names only, not the images.

The agent will send the script values (the angle and powder per shot) as a table before
you start a scenario. Fill one row per shot. An empty cell means "not shown", not zero.

## 6. Hand-off

- Keep the screenshots and the captured folder on your machine. Do not upload them.
- Send the agent **only** the `record.csv` files and the `exe_sha256` values. Paste them in
  the thread, or put the CSV in a shared folder outside the repository if you prefer.
- The agent writes the golden vectors (P7.3) from the CSV rows. Whether any derived numeric
  table may be committed to the repository is a decision for the user at that point
  (see CONTINUE.md, "Hard rules": no game derivatives). The agent will ask before committing.

## 7. Later captures (not part of this session)

- **P7.2, Frida tracing** (records physics inputs and outputs of one shot in the running
  game). Not written yet. It needs Frida on the same machine and a hook script from the
  agent. Do not install or run any tracing tool before the agent sends the script.
- Anything not listed here (video, sound, the intro, network play) is out of scope for P7.

## 8. Open points (unverified)

- Whether the terrain seed is shown in the game. If not, the record must say how the
  terrain was chosen (plateau name only). P7.3 cannot rely on a seed that is not shown,
  until P7.2 finds where the game stores it.
- Whether `Wine` gives the same results as native Windows for these scenarios. Only
  checked by running both (section 1, option A and B).
- Whether the game clock makes shot results depend on timing. The three repeats in
  section 3 test this; they do not prove it.
