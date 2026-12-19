# Pawlingo 4.0 — side-scroller rebuild (brief for Antigravity)

Repo: `oscarmatthew335-crypto/BarkTranslator` · **work on the existing branch `feat/side-scroller-4.0`** (made from `main` at 3.2.1, versionCode 18; it already holds the art and this brief).
Read `AGENTS.md` first (Expo rules: check the SDK version's docs, `npx expo install`, never edit `ios/`/`android/`, run lint + typecheck + tests before you say done).
Push the branch; do not merge. Claude reviews, Bosswang merges.

## Why

The behind-the-back 3-lane runner is being replaced by a **side-scroller**: the pet rides a skateboard left to right, the world scrolls past, tap to jump, swipe down to duck. Analytics for the last 28 days: players try the game once and don't come back (7% in week 1), and about a third of runs that start never finish (232 `run_start`, 150 `run_end`). New side-view art is ready. Keep everything that works: short runs with a goal, the daily gift, treats, purchases, lives, ads, the stage map.

## 1. Art (source files → game assets)

The source art from the Google Drive folder **"Pawlingo side-scroller"** is already committed on this branch at `art/side-scroller/` (source art, **not** bundled; do not import these files in app code).

| Source | What it is |
|---|---|
| `pet_sheet_grey_tabby_cat.jpg`, `pet_sheet_ginger_tabby_cat.jpg`, `pet_sheet_calico_cat.jpg`, `pet_sheet_tuxedo_cat.jpg`, `pet_sheet_gold_cat.jpg` | Cats, side view facing right, 6 poses in one row |
| `pet_sheet_golden_dog.jpg`, `pet_sheet_dalmatian_dog.jpg`, `pet_sheet_tan_cream_dog.jpg`, `pet_sheet_black_lab_dog.jpg`, `pet_sheet_gold_dog.jpg` | Dogs, same layout |
| `bg_sa_lounge_wall_windows.jpg` | Lounge back layer (white margins top and bottom; tiles left-right) |
| `bg_sa_lounge_furniture_band.png` | Lounge furniture, real transparency |
| `bg_sa_lounge_floor_strip.png` | Lounge parquet floor, real transparency above the floor |
| `bg_sa_park_sky_horizon.jpg` | Park sky and far trees (white below the tree line) |
| `bg_sa_park_props_band.jpg` | Park benches, bins, aloes, birdbath, bike rack (white background) |
| `bg_sa_park_floor_strip.jpg` | Grass edge and brick path (white above the grass) |

Pose order in every pet sheet, left to right: **1 ride, 2 push, 3 ollie (jump), 4 duck, 5 bonked, 6 happy wave.** Every sheet is 3061×1312 with the poses at the same positions.

Write a repeatable script, `tools/cut_side_art.py` (Pillow; run it, commit its output):

1. **Remove the background by flood fill from the image edges, never by "make all white transparent".** The dalmatian, tuxedo and calico have white fur; a global white key would punch holes in them. Fill from the borders with a tolerance on near-white, then feather the edge 1–2 px so there is no white fringe. Keep the soft grey shadow under the board only if it looks right on both backgrounds; otherwise drop it and draw a shadow in code.
2. **Split each sheet into its 6 poses** by finding the empty columns between them. Trim each pose to its content plus a few px.
3. **Normalise:** every pose of every pet at the same scale, with the board's wheels on the same baseline, so swapping poses never makes the pet jump or shrink. Write a per-pose anchor (wheel baseline, horizontal centre) into a JSON next to the PNGs.
4. Output `assets/sprites/side/<pet>_<pose>.png` (e.g. `dog_golden_ride.png`), sized for the largest phone in use (the pet is ~25% of the screen height), not the 3061 px source.
5. **Backgrounds:** crop the white margins off the lounge wall; make the wall and both floor strips seamless horizontal tiles (find a repeat or cross-fade the seam); flood-fill the white out of the park sky (below the tree line), the park props band and the park floor (above the grass). **Cut the furniture band and the props band into separate props** (connected components: sofa, armchair, TV unit, lamp, basket, pet bed, pouffe, heater, plants; benches, bins, aloes, birdbath, bike rack, sign). Do not tile those bands: their ends don't match.

Check every cut-out by eye on a dark and a light background before you wire it in (screenshots in the PR).

## 2. The game

Rewrite the runner for a side view. Keep `engine.js` as pure, tested functions; the screen only draws state.

- **Remove lanes**: `LANES`, lane switching, lane ease and lean, lane-based placement in `chunks.js` / `stages.js`, swipe left/right. Obstacles and treats now sit at a height (ground, low air, high air) along one track.
- **Controls:** tap = jump; tap again in the air = double jump (keep the spin trick and its treats, `TRICK_TREATS`/`TRICK_CAP`); swipe down or a duck button = duck; keep the existing jump buffer. Keep the reduce-motion setting.
- **Pet** stays at about one third from the left; the world scrolls. Poses: ride by default, push every few seconds on the ground (alternate ride/push for a simple 2-frame cycle), ollie while airborne, duck while ducking, bonked on a hit (with the existing invulnerability blink), wave on the stage-end screen and in the wardrobe/shop.
- **Parallax**, back to front: wall/sky (slow), furniture/props band (medium), floor (full speed), obstacles and treats (full speed). Props from the bands are scenery by default.
- **Obstacles** (side view): low things to jump (pet bed, basket, pouffe, laundry, bin, birdbath, aloe pot, puddle `ob_puddle`, cucumber `ob_cucumber`, sprinkler `ob_sprinkler`), something to duck under (bird `ob_bird_1/2`, a lamp or a hanging plant), and long low ones to **grind** (bench, sofa, coffee table: keep `GRIND_MIN` behaviour). Re-use existing obstacle art only where it reads correctly from the side and matches the new flat style; list anything that does not in the PR so Bosswang can make art for it.
- **Treats, power-ups, effects, finish arch:** keep the existing art and behaviour (magnet, shield, speed, double; combo multiplier; near-miss; continue). Finish arches: `finish_arch_home.png` for the lounge, `finish_arch.png` for the park.
- **Places:** ship **two**: lounge (home) and park. Beach, braai and vet stay in the code but are hidden from the stage map and endless rotation until side-view art exists (one flag per place). Endless alternates lounge and park.
- **Chase mode:** the chaser becomes the **robot vacuum** (`ob_vacuum_1/2`), side-on behind the pet, closing the gap with the same rules (`CHASE_*` constants). If it does not read well side-on, hide Chase for 4.0 and say so in the PR.
- **Short runs with a clear goal** stay (sessions average under 3 minutes): keep `run_goal_shown` / `run_goal_done`, stage lengths and the warm-up (`WARMUP_S`, `FIRST_RUN_SPEED`).
- Delete the back-view-only code and sprites once nothing uses them (`backArt.js`, `*_back_*`, `skate_*` back sheets, `chaser_back_*`, `projectBehind` etc.). Keep anything the decoder/translator side of the app still uses.

## 3. Pets, the wardrobe and purchases (do not lose anyone's purchase)

New choice per species, replacing body colours, characters and boards (the board is now part of the art):

- **Dogs:** golden, dalmatian, tan & cream, black Labrador, Gold (paid).
- **Cats:** grey tabby, ginger tabby, calico, tuxedo, Gold (paid).

Rules:

1. **Gold stays paid** under the same product id `char_gold`. Anyone who owns `char-gold` (purchase restore included) gets the Gold dog and Gold cat. Test the restore path.
2. **Default pet** from the saved body colour, so returning players see a pet like theirs: golden→golden dog / ginger cat, cream→tan & cream dog / ginger cat, brown→tan & cream dog / ginger cat, black→black Lab / tuxedo cat, grey→golden dog / grey tabby, ginger→golden dog / ginger tabby, white→dalmatian / calico, spotty→dalmatian / calico.
3. **Treat-bought characters (cyber, royal, astro, ninja, zebra) and bought boards** have no side-view art. **Refund their treat price into the player's bank once**, the same way `migrateWardrobe` refunds retired slots, and show one short message ("Your outfits are now treats: +N"). Free and streak items refund nothing. Write a migration test with a save that owns several of them.
4. **Treats still have something to buy:** the first breed per species (golden dog, grey tabby cat) is free; the other three unlock with treats (suggest 300 / 600 / 900, as constants Bosswang can change). This keeps the treat economy and the existing `characterNudge` ("almost there") working.
5. Wardrobe/shop shows the wave pose of each pet; locked ones dimmed with the price.

Keep `pawlingo_premium`, `starter_pack` and the treat packs exactly as they are. Keep the 13+ audience setting.

## 4. Measure what went wrong last time

- **New event `run_quit`**: fires when a run ends without a result (app backgrounded for more than 30 s, back button, leaving the screen). Params: run mode, seconds played (bucketed with `msBucket`), place, distance bucket. Add it to `ALLOWED_EVENTS`.
- `run_end` gains `place` and `pet` (pet id only).
- Check `src/crash.js` still reports from the new runner: throw a test error in a dev build and confirm it is sent; mention in the PR where the reports land. Do not add a new crash SDK.
- `place_reached` keeps working with the two places.

## 5. Performance and phones

- Target low-end Android (many South African users): 60 fps on a mid-range phone, no frame drops when a new prop appears. Pre-load the place's images before the countdown; keep the number of on-screen images small; reuse objects instead of creating them every frame.
- Portrait phone. The game area is a wide strip; the pet must stay clearly visible at 360 px wide.
- Test on Android at least: a small phone (360×640) and a large one.

## 6. Version and release notes

- `app.json`: version **4.0.0**, versionCode **19**.
- Play Store "What's new" (under 500 characters), something like: "Pawlingo 4.0: your pet now skates side-on through a South African lounge and park. Four dogs and four cats to choose from, a shiny Gold pet, smoother jumps and grinds. Old outfits have been turned back into treats." Bosswang edits before release.

## 7. Done means

- Lint, typecheck and all tests pass; new tests for: no-lane engine (jump, double jump, duck, grind, hit), place rotation with hidden places, the wardrobe migration and refunds, Gold ownership and restore, the default-pet mapping, `run_quit`.
- PR description with:
  - **What players notice**, in plain words.
  - Screenshots or a short screen recording: lounge, park, a jump, a duck, a grind, a hit, stage end, wardrobe, the refund message, Chase (or why it is hidden).
  - The cut-out check images (pets on light and dark).
  - Anything that needs new art (obstacles that don't read side-on, beach/braai/vet).
  - Confirmation that `char_gold` purchases and restores still grant Gold.
- No secrets, keystores, `google-services.json` or tokens committed (the repo is public).
