# Goal Lock — Technical Decisions

Gameplay design decisions (D1–D11) are part of the requirements: see
[REQUIREMENTS.md §11](REQUIREMENTS.md#11-design-decisions).

This document records project-level technical decisions only.

- **Toolchain:** Vite, TypeScript (strict), Phaser 4, Vitest, ESLint with
  `typescript-eslint` (strict, type-checked).
- **TypeScript 6.0:** pinned because `typescript-eslint` does not yet support
  TypeScript 7.
- **Vitest launcher:** `npm test` runs Vitest through `scripts/vitest.mjs`. On
  Windows, starting from a directory with a lowercase drive letter (`c:\...`)
  makes Vitest load its runner twice, and every test file fails with
  "Cannot read properties of undefined (reading 'config')". The launcher
  normalizes the drive letter first.
- **Game logic without Phaser:** physics, geometry, capture and game rules do
  not import Phaser and are tested with Vitest under Node. Phaser scenes only
  render state and forward input.
- **Physics model** (REQUIREMENTS §3.2 "according to the physics model";
  `src/physics/simulation.ts`): custom code rather than Phaser Arcade Physics,
  which only supports rectangle and circle bodies, not free-form wall segments.
  - Constant-speed arcade model. Orbs move in straight lines. Arena edges and
    walls reflect them (angle in = angle out), and wall ends act as rounded
    corners.
  - Orb–orb collisions are elastic along the contact normal, with mass ∝ radius².
    Afterwards each orb keeps its own speed, so collisions change direction but
    never speed up or slow down an orb.
  - A side effect of keeping speeds: two touching orbs moving almost the same
    way converged to identical velocities and stayed locked together, with
    rounding errors reporting a bounce on every sub-step (heard as static).
    Since 2026-11-30, a bounce that leaves two orbs less than 12° apart turns
    both symmetrically away from each other to exactly 12°
    (`MIN_DIVERGENCE_RADIANS`, REQUIREMENTS §3.2). A push along the contact
    normal would not work: the twins are mostly one behind the other, and
    restoring each orb's speed would undo it. The sound side is handled
    separately by `KickGate` (REQUIREMENTS §5.5).
  - Captured or stopped orbs are ignored.
  - Simulation runs at a fixed 120 steps per second. Frames longer than 0.25 s
    are cut to 0.25 s.
  - Each step is split into sub-steps so no orb moves more than half its radius
    per sub-step. That prevents orbs passing through walls at any speed.
  - Before the exact orb–wall test, a segment is skipped when the orb is
    farther than its radius from the segment's bounding box. This made a step
    with 60 orbs and 960 wall segments about 8× faster.
  - Crowded, fast orbs can push each other briefly into a wall, by up to about
    20% of the radius, until the next sub-step pushes them back out. They never
    cross a wall. The Phase 10 stress test checks this.
- **Drawing input** (`src/drawing/drawingSession.ts`):
  - A drawing starts only from primary input (left mouse button or a touch)
    pressed inside the arena. A press outside the arena (e.g. on the HUD) does
    not start one. After that, points outside the arena are clamped onto its
    border.
  - A press becomes a drawing only once the pointer is 8 units
    (`DEFAULT_START_DISTANCE`) from the press point. The path then starts at
    the press point. A press released or canceled before that is a click or
    tap: `end()` returns `notStarted`, and it is not a failed attempt
    (REQUIREMENTS §3.3, D3).
  - Only the pointer that started the drawing is followed; other pointers,
    such as a second finger, are ignored.
  - Only releasing the primary button ends a drawing. The mouse uses one
    pointer id for all its buttons, and Phaser reports each button's release
    as `pointerup`. So a right click during a drawing is ignored instead of
    ending it.
  - Samples closer than 2 units to the previous one are dropped to filter
    jitter. On release, the path is simplified with a 1-unit tolerance, then
    checked against `minDrawingLength`. A started drawing shorter than that is
    discarded (`WallBuilder` returns a `discarded` outcome): no wall and no
    failed attempt (REQUIREMENTS §3.3, D3; until 2026-11-30 it was rejected
    as a foul).
  - `cancel()` exists for browser-initiated cancels (e.g. `pointercancel`).
    Whether it counts as a failed attempt is decided in Phase 7. The player
    cannot cancel a drawing manually (REQUIREMENTS D8).
  - Not yet wired to Phaser. When it is, the scene must also end the drawing on
    `pointerupoutside`, so a release outside the canvas isn't missed.
- **Wall validation** (`src/drawing/wallBuilder.ts`, `pathAnalysis.ts`):
  - An orb "touches" a path when its center is within its radius of any part
    of the path, exact contact included. Only active orbs count.
  - While drawing (D2), the whole in-progress path is checked against the orbs
    after every pointer move and after every physics step. A touch cancels the
    drawing at once. A press on an orb is not checked until it starts drawing.
    Because the path starts at the press point, dragging away from an orb that
    was pressed on still cancels the drawing.
  - On release, a path whose end is within 15 units of its start, with at
    least 4 points, becomes a closed loop (the end is moved onto the start).
    Otherwise each endpoint within 15 units of an existing wall or arena edge
    is snapped onto the nearest one.
  - The final path is checked again after snapping, against the minimum
    length and against orbs: snapping can move an end through an orb.
  - Open walls whose ends touch nothing are valid. They block orbs but enclose
    nothing.
  - Self-crossings are recorded on the wall for region detection (Phase 5).
  - The builder only reports outcomes. The caller adds a created wall to its
    list, so a rejected or canceled drawing leaves the arena unchanged.
- **Region detection** (`src/geometry/planarGraph.ts`, `regions.ts`):
  - Rebuilt from scratch after each committed wall. All wall segments and
    the four arena edges are split at every crossing or touch, and points
    within 1e-6 units are merged into one vertex. Loose chains are pruned, and
    the faces of the resulting planar graph become the regions.
  - Every point of the arena not on a wall belongs to exactly one region, so
    region areas always add up to the arena area.
  - A closed group of walls floating inside a region (an island) is a hole in
    that region. Its area is subtracted, and its inside forms separate
    regions.
  - An orb belongs to a region when its center is strictly inside the
    region's outline and outside its holes.
  - `regionsBoundedByWall(regions, wallId)` returns the regions a new wall
    created or reshaped. Phase 6 applies the capture rules to these.
  - Performance: pairs of segments are compared after a bounding-box check.
    About 1,000 heavily crossing segments take roughly 20 ms on desktop,
    once per committed wall. With 4× CPU throttling on an emulated phone, 414
    segments took about 21 ms: at most one dropped frame per wall.
- **Hardening (Phase 10):**
  - `tests/world/gameWorld.stress.test.ts` plays seeded games with up to 40
    orbs and random walls: lines, acute wedges, loops and strokes leaving the
    arena. After every frame it checks that no orb leaves the arena, crosses a
    wall or enters captured space, and that the regions still cover the whole
    arena.
  - `tests/world/frameBudget.test.ts` checks the cost of a busy frame (60
    orbs, 960 wall segments, a 1,500-point drawing in progress) and of a region
    rebuild. Its budgets are generous, so it only catches real regressions.
  - Mobile profile (Pixel 7 emulation, 4× CPU throttling, 30 orbs at the then
    default speed of 160, 414 wall segments): simulation about 0.6 ms per frame, full scene update (simulation
    plus building the draw calls) about 7.8 ms per frame. GPU time was not
    measured: headless Chromium renders WebGL in software.
- **Capture rules** (`src/capture/captureSystem.ts`):
  - After each committed wall, only the regions that wall created or reshaped
    are evaluated, each on its own (D5).
  - A region with no active orbs is `empty`, checked before size. One larger
    than `maxCaptureAreaRatio` × total arena area is `tooLarge`. Otherwise it
    is `captured`; a region exactly at the limit still counts.
  - Captured orbs become `captured` and `stopped` with zero velocity, all at
    once, and physics ignores them.
  - Captured regions are reported as they were at capture time, for drawing
    them as solid space. They need no extra physics, because their boundary is
    walls that active orbs already collide with (D4).
  - The capture system never counts failures. A `tooLarge` capture is not a
    failed attempt (REQUIREMENTS D3).
- **Game logic** (`src/game/progress.ts`, `src/world/gameWorld.ts`):
  - `GameWorld` is the whole game without rendering. It takes frame time and
    pointer input, and returns events (`wallCreated` with its capture report,
    `attemptFailed`, `levelComplete` with the bonus, `gameOver` for a defeat)
    for rendering and feedback.
  - Failed attempts follow D3: drawings that touch an orb and browser input
    cancels of a started drawing count. Too-short drawings are discarded and
    do not count, and neither do clicks or taps. A press outside the arena starts nothing and costs nothing.
  - Physics, the drawing-contact check and the clock run in the same fixed
    steps. When a level is cleared or the game is lost, everything freezes and
    input is ignored until `nextLevel()` or restart.
  - Levels (D10): `GameWorld.config` is the current level's config, built by
    a `levelConfig(level, base)` option (the level table by default; tests can
    keep one config on every level). `nextLevel()` works only after a cleared
    level: it clears walls and captured regions, recreates the wall builder and
    the fixed timestep, and spawns the next level's orbs. Restart starts a new
    game at the first level.
  - `GameProgress` keeps the level's counters (`capturedOrbs`,
    `failedAttempts`, `elapsedSeconds`) and the game's (`score`,
    `totalSeconds`). `startLevel` resets the first and keeps the second.
  - Each level's orbs are new, with random positions by default; tests pass a
    seeded or hand-placed spawner, which receives the level's config.
  - Score: captures and level-clear bonuses follow REQUIREMENTS D11
    (`src/game/scoring.ts`). The bonus is added in `recordCaptures` when the
    last orb of a level is captured, using the level's time and unused fouls.
- **Levels** (`src/game/levels.ts`): `levelDefinition(level)` reads the D10
  table for levels 1–10, then adds one orb and takes 0.25 percentage points
  off the capture area per level; the limits (16 orbs, 300 units/s, 3% area)
  are applied to every level. `levelConfig(level, base)`
  puts the level's four values on top of the base config and validates the
  result. 16 orbs of radius 12 always fit (checked with 200 seeds).
- **Rendering and UI** (`src/render/`, `src/ui/`, `src/scenes/GameScene.ts`):
  - One Phaser Graphics object, positioned and scaled by the arena
    transform, redraws everything in arena coordinates each frame: arena,
    captured regions (filled solid, D4), walls, orbs (greyed when captured),
    the drawing preview and the failure flash.
  - Failed drawings flash red for 0.6 s along the path the player drew
    (REQUIREMENTS §3.7).
  - Stadium (REQUIREMENTS §5.4): `computeLayout` keeps a 24 CSS-pixel band
    around the arena when the viewport's smaller side is at least 480 px,
    after choosing the HUD placement without it. `StadiumRenderer` draws it in
    canvas pixels beneath the world: the outer grass, then each LED board as
    a TileSprite over a tape texture (painted once per layout and content)
    with a dot-grid TileSprite on top, then the board edges and corner flags.
    `AdBoards` (pure, time-driven) decides what the boards show. The field's
    stripes are drawn once; the grass grain is a tiling TileSprite over them.
  - The HUD shows the fouls (failed attempts against the limit) in addition
    to the §5.2 fields, so the player can see how close defeat is. The LEVEL
    card is first.
  - The end-screen panel (`GameOverOverlay`, model from `buildEndScreenModel`)
    shows either the level-cleared screen (bonus parts as three cards, "Bonus
    +N · Score M" under the title, "NEXT LEVEL") or the defeat screen (score,
    level reached, total time, "PLAY AGAIN"). It holds both buttons in the same
    place and shows only the one for the current screen; Phaser does not send
    input to hidden objects or objects with a hidden parent.
  - Line widths and HUD fonts are set in CSS pixels, so they look the same at
    any arena scale or pixel density.
- **Interface style** (`src/ui/`, REQUIREMENTS §5.6):
  - Font: Orbitron (SIL Open Font License, `src/assets/fonts/OFL.txt`),
    weights 500 and 800, Latin subset (about 7 KB each), taken from the
    `@fontsource/orbitron` 5.3.0 package. The files are in the repository and
    imported through Vite, so the build works offline and from a sub-path; no
    npm dependency was added.
  - `loadUiFonts` (`src/ui/fonts.ts`) loads both weights with `FontFace`
    before the Phaser game is created, because canvas text is measured when
    it is created and does not redraw when a web font arrives later. It waits
    at most 3 s and never fails, so the game always starts.
  - Building blocks: `StatCard` (a Graphics rounded panel with a label and a
    value Text, plus foul pips and the danger pulse) and `PillButton` (a
    Container with a Graphics pill, an optional restart icon drawn with lines,
    and a label). `Hud` and `GameOverOverlay` combine them. A container is
    interactive only with a hit area, so `PillButton.place` resizes it.
  - `buildHudModel` gives each card a label, a value and a plain-text
    equivalent (`Captured: 3 / 8`). The plain text is what `Hud.read()`
    returns to the browser tests.
  - The title uses letter spacing, which makes Phaser draw it one character at
    a time; that is fine because it never changes. Values are plain Text and
    are re-rendered only when they change.
  - The overlay panel is designed at 440 × 232 CSS pixels and scaled down,
    never up, to fit the arena. Labels and button text keep a minimum size.
  - The scene holds no rules. It forwards pointer input (left button or
    touch; `pointerup`, `pointerupoutside`, and touch cancels reported as
    `wasCanceled`) and frame time to `GameWorld`, then draws its state.
- **Responsive layout** (`src/layout/screenLayout.ts`, `viewport.ts`, `src/main.ts`):
  - The canvas always fills the page (`#game` is fixed to the viewport, using
    `100dvh` for mobile toolbars). Phaser runs in scale mode `NONE`: the canvas
    is CSS size × pixel ratio, displayed at zoom 1 / pixel ratio, so it renders
    at device resolution. Phaser 4 has no resolution setting.
  - The pixel ratio is capped at 2 to bound GPU fill-rate, as the
    scale-and-responsive skill advises. 3× phones render at 2× and are
    upscaled.
  - `computeLayout` is a pure function. It tries the HUD on top (one bar when
    the title, six cards and the button fit, at least 992 CSS pixels wide;
    otherwise the cards wrap into rows below a header) and in a 184-px side
    column (30-px cards with 4-px gaps, so a 320-px-tall landscape phone still
    gets the side column), and keeps whichever leaves the larger arena: top on 16:10
    desktops and in portrait, side on landscape phones and on 16:9 windows.
    All HUD metrics sit on an 8-px grid. The arena keeps its 16:10 ratio (D6), is centered in the
    remaining space, and never overlaps the HUD. In portrait the arena is
    necessarily small.
  - Resize, orientation change and mobile toolbar changes are watched
    (ResizeObserver, `resize`, `orientationchange`, `visualViewport`) and
    coalesced per animation frame. Each change recomputes the layout and calls
    `game.scale.resize`; the scene repositions the renderer, HUD and overlay
    and resizes the camera. Game state is in arena coordinates, so nothing in
    the game moves.
  - Pointer positions arrive in canvas pixels (Phaser maps them through the
    canvas bounds) and are converted to arena coordinates with the current
    layout.
  - Browser gestures are blocked on the game element: `touch-action: none`,
    no text selection or callout, and `overscroll-behavior: none` on the page
    (REQUIREMENTS §7.3).
- **Development aids** (development builds only; absent from `npm run build`):
  - URL overrides for manual balancing and browser tests: `?orbs=`,
    `radius=`, `speed=`, `maxArea=`, `minLength=`, `maxFouls=`, and `seed=`
    for a reproducible layout. The config overrides replace the level table's
    values on every level, so a test can fix them for a whole game.
  - `?level=N` starts each new game (including restarts) at level N, to check
    later levels without playing through. A value that is not an integer ≥ 1
    is ignored.
  - `window.__goalLock`, a test hook exposing the world, scene and
    coordinate conversions to Playwright.
- **Browser tests:** Playwright 1.65.0 with Chromium only (`npm run test:e2e`,
  tests in `e2e/`). It starts its own Vite dev server on port 5199.
  - Mobile tests emulate a Pixel 7. Touch drags are sent as real touch events
    through the Chrome DevTools Protocol.
  - Two workers and a 60 s timeout. With more workers, software-rendered WebGL
    starves the CPU and tests time out.
- **Gameplay defaults** (`DEFAULT_GAMEPLAY_CONFIG` in `src/config/gameConfig.ts`):
  7 orbs, radius 12, speed 250 units per second, maximum capture area 7.5%,
  minimum drawing length 40, and 3 failed attempts allowed. The capture area,
  orb count and speed are set by REQUIREMENTS §4; the others are provisional
  balancing values. All of them can be changed in that one place.
- **Logical coordinates:** game state uses the fixed `ARENA` coordinate space in
  `src/config/gameConfig.ts` (1000 × 625 units), implementing D6.
