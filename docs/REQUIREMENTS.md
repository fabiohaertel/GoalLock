# Goal Lock — Game Requirements

## 1. Overview

Goal Lock is a 2D arcade puzzle game inspired by classic territory-capture games such as JezzBall.

The player must capture moving orbs by drawing free-form lines with the mouse or touch input, creating enclosed regions.

Unlike traditional territory-capture games, the player can draw arbitrary shapes, including horizontal, vertical, diagonal, and free-form lines.

The objective is to capture all orbs while ensuring that each captured region does not exceed the maximum allowed area.

## 2. Technology

- Game engine: Phaser 4
- Programming language: TypeScript
- Runtime: Web browser
- Target platforms: Desktop, tablet, and mobile browsers.

## 3. Gameplay

### 3.1 Arena

- The game must provide a rectangular, bounded play area.
- The arena must adapt dynamically to the available game viewport.
- Orbs move continuously within the arena.
- Orbs must remain inside the arena boundaries.
- The arena boundaries must prevent orbs from escaping.

### 3.2 Orbs

Each orb must have:

- Position (X and Y coordinates).
- Velocity (horizontal and vertical components).
- Radius.
- Movement state.
- Capture state.

Functional requirements:

- Orbs move continuously.
- Orbs bounce when colliding with arena boundaries.
- Orbs collide with other active orbs.
- Orb collisions must alter their movement directions and velocities according to the physics model.
- Two orbs never leave a bounce off each other heading in almost the same direction. If their directions after the bounce differ by less than 12°, both are turned symmetrically away from each other (about the mean of the two directions, each orb to its own side) until they differ by exactly 12°; each keeps its speed. Without this, two touching orbs could lock together and travel side by side as "twins", bouncing off each other on every physics step (added 2026-11-30). Collisions that leave the orbs at least 12° apart are not affected.
- Captured orbs must stop participating in movement and collision calculations.

### 3.3 Drawing System

- The player starts drawing by pressing and holding the primary mouse button or touching the screen, then moving the pointer. The drawing starts once the pointer has moved a small distance away from where it was pressed. That distance is just large enough to ignore the jitter of a click or tap. The path begins at the press point.
- A press that is released (a click or tap) or canceled before the drawing starts is not a drawing attempt. It draws nothing, is not rejected and is not a foul (D3). This applies anywhere in the arena, including on an orb.
- Mouse or touch movement defines the drawing path.
- Releasing the primary mouse button or ending the touch finishes the drawing attempt.
- The player can draw horizontal, vertical, diagonal, and arbitrary free-form paths.
- Drawings must have a configurable minimum length.
- A drawing released shorter than the minimum length (measured on the path as it would become a wall, after simplification and snapping) is **discarded**: the line simply disappears. It creates no wall, is not rejected, shows no failure feedback, plays no whistle and is not a foul (D3). The length is checked first, so this applies even if the short path would also touch an orb. An active orb touching the path while it is being drawn still cancels it (D2), which is a foul whatever its length.
- Drawing must be constrained to the arena boundaries.
- The drawing system must provide immediate visual feedback.
- The system must identify when a drawing creates an enclosed region.
- Drawing input must work consistently on desktop and touch-enabled devices.

### 3.4 Wall Creation

- A valid drawing becomes a permanent wall.
- Walls prevent active orbs from passing through them.
- Walls can connect to existing walls or arena boundaries to create enclosed regions.
- Walls must not be created through active orbs.
- Invalid drawings must be rejected, except a drawing released too short, which is discarded instead (§3.3).
- The system must validate a drawing before committing it to the arena.
- Region closure rules: see D1 (§11.1).

### 3.5 Region Detection

- The game must identify enclosed regions created by new walls.
- Regions may have arbitrary polygonal shapes.
- The area of each enclosed region must be calculated.
- The system must identify which orbs belong to each enclosed region.
- A region containing no active orbs must not count as a successful capture.

### 3.6 Capture Rules

- A region can contain one or multiple orbs.
- All active orbs inside a successfully captured region are captured simultaneously.
- Captured orbs must no longer participate in physics simulation.
- A region is eligible for capture only if its area does not exceed the configured maximum capture area.
- Regions exceeding the maximum area must not be accepted as successful captures.
- The maximum area applies to each region on its own, and captured regions become solid: see D4 and D5 (§11.1).

### 3.7 Drawing Safety

- A drawing must not intersect an active orb.
- If an active orb collides with a wall while it is being constructed, the drawing attempt must be canceled.
- Invalid drawing attempts must provide visual feedback: the failed line breaks apart in red (§5.4).
- The arena must remain in a consistent state after a canceled drawing.
- Construction semantics: see D2 (§11.1).

### 3.8 Levels and Defeat

The game is a sequence of levels, each harder than the last (D10, §11.1).

Level cleared:

- All orbs of the current level have been successfully captured.
- The player then starts the next level. There is no final victory: levels continue until defeat.

Defeat:

- The player exceeds the current level's number of failed drawing attempts (fouls) or available lives.
- Every rejected or canceled drawing counts as a failed attempt, called a foul in the game. A click or tap that never started a drawing, and a drawing discarded because it was released too short (§3.3), do not: see D3 (§11.1).

The game must provide:

- Level-cleared screen, with a control to start the next level.
- Defeat screen.
- Restart functionality (back to level 1).

## 4. Gameplay Configuration

The following values must be configurable:

- Initial number of orbs.
- Orb radius.
- Orb movement speed.
- Maximum capture area percentage.
- Minimum drawing length.
- Maximum failed attempts or available lives.

Initial balancing defaults:

- Maximum capture area: 7.5% of total arena area (halved from 15% on 2026-11-30: regions of 15% were too easy to capture).
- Initial number of orbs: 7.
- Orb movement speed: 250 arena units per second (the arena is 1000 × 625 units, D6). Playtesting found 160 and 200 too slow and 320 too fast.

Other values should be selected during prototype development and remain configurable.

These values form the base configuration. With level progression (D10), each level sets its own number of orbs, orb speed, maximum capture area and maximum failed attempts from the level table; the orb radius and minimum drawing length come from the base configuration on every level. The level table in D10 holds the balancing values (approved 2026-11-25; maximum capture areas halved on 2026-11-30).

## 5. User Interface

### 5.1 Game Layout

- The game layout should follow a structure similar to the classic JezzBall 2D game.
- The main game arena must occupy the available game viewport, maximizing the usable screen area.
- The arena dimensions must adapt dynamically to the available browser viewport.
- The layout must support desktop, tablet, and mobile devices.
- The arena must resize when the browser window or device orientation changes.
- Game elements, including orbs, walls, and drawing paths, must maintain their relative positions and proportions when the arena is resized.
- The game HUD must remain accessible without unnecessarily reducing the playable area.
- The arena must maintain its rectangular proportions while adapting to different screen dimensions.
- The game must not require horizontal scrolling.
- The interface must prioritize the playable arena over decorative elements. The only exception is the thin stadium surround (§5.4): at most 24 CSS pixels on each side of the arena, and only where there is room for it. Where it is not shown, the arena is exactly as large as without it.
- Arena proportions and resizing behavior: see D6 (§11.1).

### 5.2 Game Elements

The initial interface must include:

- Main game arena.
- Moving orbs.
- Permanent walls.
- Temporary drawing preview.
- Captured orb counter.
- Remaining orb counter.
- Elapsed time.
- Current score.
- Current level.
- Restart control.

### 5.3 HUD

The HUD must display relevant gameplay information without obstructing the arena.

- Each field is a scoreboard card: a small upper-case label above (or, in a narrow side column, beside) a large value.
- The HUD also shows the fouls: failed attempts against the allowed limit (D3). They are shown as one pip per allowed foul, filled for each foul used. When the next foul would lose the game, the fouls card pulses red. Very large or zero limits are shown as a number (`used/max`) instead of pips.
- The score value briefly enlarges when it goes up.
- The HUD shows the current level. The time is the current level's time; the score is the whole game's score (D10).

Example (wide screen, one bar):

    GOAL LOCK  [LEVEL 3] [CAPTURED 3/5] [REMAINING 2] [TIME 00:42] [SCORE 4650] [FOULS ●○○]  (↻ RESTART)

### 5.4 Visual Style

The arena is themed as a soccer field and the orbs as soccer balls. The theme is purely visual: it does not change any gameplay rule, size or collision shape.

- The arena background must be green and resemble a soccer field: alternating light and dark green mowing stripes and faint white field markings (halfway line, center circle and spot, penalty and goal areas, penalty spots and arcs).
- Field markings must be faint enough that they cannot be confused with permanent walls or the drawing preview.
- Each orb must be drawn as a soccer ball: a white ball with black pentagonal patches and seams in the classic truncated-icosahedron pattern, with shading so it reads as a sphere. A generated texture may be used.
- The ball's on-screen size must match the orb's collision radius.
- Moving balls must roll like a real soccer ball seen from above:
  - the patches and seams turn in the direction the ball is travelling, around the horizontal axis perpendicular to its movement;
  - the rolling speed matches the distance travelled (rolling without slipping: the ball turns by distance ÷ radius radians), so faster balls spin faster;
  - after a bounce the ball keeps its current orientation and rolls in its new direction;
  - the shading and highlight stay fixed (the light does not turn with the ball), so it keeps reading as a sphere;
  - a ball that stops moving (captured, or the level or game is over) keeps the orientation it had and stops rolling.
- Moving balls must show a motion-blur trail, like a photo of a ball in flight:
  - a soft, translucent light-gray streak behind the ball that fades out and narrows towards its end;
  - the trail follows the path the ball actually travelled, so after a bounce it bends around the bounce point and never extends through a wall, an arena boundary or a captured region;
  - its length is proportional to the ball's speed (the distance covered in a fixed fraction of a second), and it is drawn beneath all balls;
  - captured or stopped balls have no trail; a ball that has just appeared (game start or restart) has none until it moves.
- Rolling and the trail are purely visual. They are derived from the orbs' positions, never change the physics, and do not depend on the frame rate.
- Captured orbs must remain visually distinguishable from active orbs (captured balls are drawn dimmed).
- A captured region (D4) must look like a soccer goal net with the captured balls trapped inside it:
  - a shadowed backdrop in a medium-dark green: noticeably darker than the field's stripes, so captured regions still stand out from the open field, but not so dark that it looks black, and light enough that the white net cords and the captured balls stay clearly visible;
  - a mesh of white net cords in a diamond pattern, clipped to the region's shape;
  - the net is drawn over the captured balls, so they appear caught behind it.
- Inside a captured region, areas that are not captured, such as uncaptured islands, have no net and keep the field's stripes.
- When a region is captured, its net briefly moves like a real goal net hit by the ball:
  - the cords bulge outward from each captured ball and then swing back and forth, in a wave that spreads out from the ball and dies down (a damped ripple); with several captured balls, the ripples combine;
  - the net is fixed at its frame: cords do not move at the region's boundary (its outline and holes) and move less the closer they are to it, so the net always stays inside its region;
  - the movement is strongest near the ball, lasts 0.8 s and then the net is back at rest, exactly as it was before the movement;
  - only the cords move: the backdrop and the captured balls stay still;
  - nets captured earlier are not disturbed; each net moves only when its own region is captured;
  - the animation is driven by elapsed time, not by the frame rate, and is the same every time for the same capture;
  - restarting the game or starting the next level ends any net movement in progress.
- The net and its movement are purely visual. Only active orbs move, and they never enter a captured region, so the net never covers an active ball.

#### Drawing and walls

Drawings and walls look like chalk lines painted on the pitch by a line-marking machine. Like the rest of the theme, this is purely visual: it never changes a rule, a wall's shape, snapping, validation or collisions.

- **Drawing in progress:** a dashed chalk-white line along the path, over a soft translucent halo:
  - the dashes march along the path towards its tip at a steady speed, and a round tip at the pointer pulses;
  - dash length, gap and speed are fixed in screen pixels, so the line looks the same at any arena size (§5.1);
  - the animation is driven by elapsed time, not by the frame rate.
- **Snap hint:** while drawing, a pulsing gold ring marks where the drawing would attach if it were released now (D1): each end that would snap onto a wall or the arena boundary, or the start point when the path would close into a loop. The hint uses the same simplification and snapping as the release, so it always matches the wall that release creates.
- **Danger warning:** when an active ball comes closer to the drawing than a warning distance (60 arena units, from the ball's edge to the path), the line heats from white through orange to the failure red, the closer the ball the redder. When the ball is very close, the dashes march faster and the tip pulses faster. Captured balls are ignored. The warning never cancels anything: only a touch does (D2).
- **Walls:** a committed wall is a freshly painted chalk line: an opaque white core, a soft halo and a thin shadow on the grass. Walls stay clearly stronger than the faint field markings.
- **Painting a new wall:** when a wall is created, its line is painted from the start of the path to its end in 0.2 s, easing out. The unpainted rest is still dashed, and a bright glow marks the paint front. The wall blocks orbs in full from the moment it is created; the painting is only an animation.
- **Failed drawing (foul):** the failed line turns red and, after a brief moment, breaks into short pieces (about 24 arena units each) that drift apart, spin, fall and fade out within 0.6 s (§3.7). The break-up is pseudo-random but reproducible.
- Restarting the game or starting the next level ends any painting or break-up in progress.

#### Stadium

The field sits in a stadium: a strip of grass outside the pitch, LED advertising boards around it and corner flags. The grass of the field has a subtle texture. Like the rest of the theme, all of it is purely visual: it never changes a rule, the arena's logical size (D6), collisions or input.

- **Where it is shown:** when the viewport's smaller side is at least 480 CSS pixels (desktops and tablets), with the HUD on top or at the side. On smaller viewports (phones) there is no stadium and the arena is exactly as large as without it. The HUD placement (§5.3, D6) is chosen as without the stadium, so the stadium never moves the HUD.
- **Layout:** the stadium takes a band of 24 CSS pixels on every side of the arena: 8 pixels of outer grass next to the arena, then a 16-pixel LED board. It never overlaps the arena or the HUD, and everything stays inside the viewport. Touches on it are outside the arena, as before (§3.3).
- **Outer grass:** darker than the field, with the field's mowing stripes continuing across it.
- **Grass texture:** a subtle, fine grain over the field's stripes, beneath the markings, captured regions, walls and balls, faint enough that markings and walls stay as legible as before. It is generated once and is the same every time. Islands inside captured regions are repainted with plain stripes and have no grain, like the markings there.
- **LED boards:** one board along each side of the stadium. The top and bottom boards read left to right; the side boards are turned to run along the field.
  - Normally they show fictional sponsors (GOAL LOCK, CHALKLINE PAINTS, MESHWORKS NETS, GREENSIDE TURF, WHISTLE COLA, ORB & CO.), each on its own colored panel, scrolling slowly and continuously at 30 CSS pixels per second, so the sponsors on show keep changing. No real brand is shown or imitated.
  - A fine grid of dark dots over the boards makes them look like LED screens.
  - **Goal:** when a wall captures at least one orb (the moment the goal sound plays, §5.5), every board shows "GOAL!" in gold, flashing four times per second, for 1.5 s.
  - **Foul:** on every foul (the moment the whistle plays, §5.5), every board shows "FOUL" in red for 1 s.
  - **Level cleared:** when a level is cleared, every board shows "LEVEL N CLEAR" (N is the cleared level) until the next level starts or the game restarts.
  - A message replaces the sponsors on every board at once. Priority: level cleared, then goal, then foul: a message never replaces one of higher priority, so a capture that clears the level shows "LEVEL N CLEAR". A new goal or foul restarts its own message. On defeat the boards show the sponsors.
  - Restarting the game or starting the next level puts the boards back to the sponsors.
- **Corner flags:** a small flag at each corner of the field, on the outer grass outside the arena, waving gently. It never covers the arena.
- The scrolling, flashing and waving are driven by elapsed time, not by the frame rate.

### 5.5 Sound Effects

#### Collision sound

- Every time an active orb collides with something, a short collision sound must be played.
- A collision is a bounce, where an orb's movement direction changes because it hit:
  - an arena boundary,
  - a permanent wall, including the boundary of a captured region (D4), or
  - another active orb.
- An orb that touches without bouncing (for example, one already moving away from the wall it overlaps) does not make a sound. An orb touching an in-progress drawing is not a collision: that cancels the drawing (D2) and is a foul (see below).
- The collision sound is a soft kick of a soccer ball: a short, muffled, low-pitched thump played at a low volume.
- Collisions that happen within the same rendered frame are played as one sound, so simultaneous impacts do not stack into a loud, clipped sound.
- **Repeated bounces of the same two orbs are silent.** Two orbs can stay in contact for a while, for example squeezed together against a wall, and then bounce off each other on every frame. Played every time, that sounds like radio static. So a bounce between two orbs makes no sound when the same two orbs already bounced off each other less than 0.25 s before (measured from their previous bounce, heard or not). A pair that keeps bouncing makes one kick at its first contact, then stays silent until it has gone 0.25 s without bouncing. Bounces against arena boundaries and walls, and bounces between other pairs, are not affected. Restarting the game or starting the next level forgets all previous bounces.
- Browsers block audio until the user interacts with the page. Collisions before the first interaction are silent; sounds play normally after it.

#### Foul whistle

- Every time a foul occurs, a referee's whistle must be played: a single short blow, as when a referee calls a foul.
- A foul is a failed attempt as defined in D3: every rejected or canceled drawing. A click or tap that never started a drawing, and a drawing discarded as too short (§3.3), are not fouls and play no whistle. A foul is the same event that increments the HUD's foul counter and shows the failure feedback (§3.7).
- A valid wall whose region is too large is not a foul (D3), so it plays no whistle.
- The foul that triggers defeat also plays the whistle.
- A foul always follows the player's input, so the whistle plays even on the player's very first interaction.

#### Goal sound

- Every time a capture occurs, a short, celebratory goal sound must be played: a stadium crowd cheering.
- A capture occurs when a new wall captures at least one orb. Its region becomes a goal net (D4, §5.4), and the goal sound starts at that moment.
- One wall plays one goal sound, however many orbs or regions it captures.
- A capture that clears a level also plays the goal sound. It is the only sound for the level clear (no separate sound).
- No goal sound plays when a wall captures nothing: an empty region, a region over the maximum capture area (D3, D5), or a wall that encloses nothing. No goal sound plays for a foul either.
- The goal sound is synthesized and lasts at most two seconds:
  - a crowd in the stands shouting "ahhh": many voices, each with its own pitch, wobble and entry time, plus the breathy roar of a big crowd, shaped into an open "ah" vowel, with a faint echo from the stands;
  - it swells up quickly, holds briefly, then dies away to silence.
- It sounds like many voices, not a single tone or jingle.
- It is mid-pitched, between the low kick and the high whistle, so the three sounds stay distinct, and it is played at a moderate volume.
- Captures less than two seconds apart may overlap; that only makes the crowd louder.
- A capture always follows the player's input, so the goal sound plays even if it is the player's first interaction.

#### General

- Missing audio support must not affect gameplay. If the browser has no Web Audio support, the game runs silently.

### 5.6 Interface Style

The HUD, buttons and level-cleared/defeat screens look like a stadium scoreboard. The style is purely visual: it does not change any gameplay rule.

- Font: Orbitron, bundled with the game (no external font service), so it also works offline and inside embedding pages. It is loaded before the game starts; if it cannot load, the game starts with a system font.
- Scoreboard cards are dark navy rounded panels with a thin border. Labels are muted; each value has an accent color: captured green, score gold, the others white.
- The title reads "GOAL LOCK", with "LOCK" in gold.
- Buttons are gold pills with a dark bold label and an icon where it helps (a circular arrow for restart). They lighten on hover, shrink slightly while pressed, and act on release. Each is at least 40 CSS pixels tall, so it is easy to tap.
- On wide screens the title, cards and restart button share one bar above the arena. On narrower screens the cards wrap into centered rows below the title and button. In a side column the cards are stacked, with the label left and the value right.
- The level-cleared and defeat screens dim the arena and pop in a rounded panel that shrinks to fit small arenas:
  - Level cleared: a gold "LEVEL N CLEAR" title, each level-clear bonus and their total (D11), the new score, and a "Next level" button.
  - Defeat: a red "DEFEAT" title, a one-line reason, a final scoreboard (level reached, total score, total time) and a "Play again" button that starts again at level 1.
- Text and the elements it sits on keep a contrast ratio of at least 4.5:1.

## 6. Scoring

The game must maintain a score for the current session.

The score accumulates across levels and resets when the game restarts at level 1 (D10).

Captures and level clears award points that grow with the level: see D11 (§11.1).

## 7. Non-Functional Requirements

### 7.1 Performance

- The game must run smoothly in modern desktop and mobile browsers.
- Physics simulation must be independent of rendering frame rate.
- Delta time must be used appropriately.
- Collision detection must support multiple simultaneously moving orbs.
- Drawing and geometry calculations must not cause noticeable frame drops.

### 7.2 Responsiveness

- The game must adapt to different browser window sizes and device dimensions.
- The arena must resize dynamically when the available viewport changes.
- The arena must maintain its intended proportions.
- Mouse and touch coordinates must be correctly translated into arena coordinates.
- The game must support different screen resolutions and pixel densities.
- Resizing must not introduce unexpected changes to the relative positions of game elements.
- The interface must support both portrait and landscape orientations where practical.

### 7.3 Input

- Mouse input must be supported on desktop devices.
- Touch input must be supported on mobile and tablet devices.
- Drawing interactions must provide immediate visual feedback.
- Browser gestures must not unintentionally interfere with gameplay while drawing.

### 7.4 Maintainability

- Keep physics, geometry, capture rules, rendering, and UI logic separated.
- Avoid coupling game logic directly to Phaser display objects.
- Use TypeScript strict mode.
- Keep important gameplay rules configurable.

## 8. Architecture Guidelines

The game should separate the following responsibilities:

### 8.1 Physics System

Responsible for:

- Orb movement.
- Velocity updates.
- Collision detection.
- Collision response.
- Boundary interactions.

### 8.2 Geometry System

Responsible for:

- Drawing path processing.
- Line and segment intersection.
- Polygon validation.
- Region detection.
- Polygon area calculation.
- Point-in-region detection.

### 8.3 Capture System

Responsible for:

- Identifying captured orbs.
- Validating capture area.
- Updating orb states.
- Reporting capture results.

### 8.4 Game Logic

Responsible for:

- Game state.
- Scoring.
- Lives and failed attempts.
- Level-cleared and defeat conditions.
- Level progression and per-level configuration (D10, §11.1).

### 8.5 Rendering and UI

Responsible for:

- Arena rendering.
- Orb visualization.
- Wall visualization.
- Drawing preview.
- HUD and game screens.
- Responsive layout.

### 8.6 Audio

Responsible for:

- Collision sound, foul whistle and goal sound (§5.5).

The physics system reports collisions, and the game logic reports fouls and captures. Neither plays sounds itself.

## 9. Acceptance Criteria

The initial implementation must satisfy the following scenarios:

| Scenario | Expected Result |
|---|---|
| Draw a closed square around an orb | Orb is captured |
| Draw a closed polygon around an orb | Orb is captured |
| Draw a diagonal wall | Wall is created if valid |
| Draw a region larger than the maximum area | Capture is rejected |
| Draw a region containing no active orbs | No capture occurs |
| Draw through an active orb | Drawing is rejected |
| Start drawing and release it shorter than the minimum length | The line disappears; no wall, no foul, no whistle |
| Orb hits a wall during construction | Drawing is canceled |
| Capture all orbs of a level | The level-cleared screen shows the level-clear bonuses |
| Start the next level | Empty arena, next level's orbs and limits, fouls reset, score kept |
| Exceed the failure limit | Defeat is triggered, showing the level reached and the total score |
| Click or tap the arena without moving the pointer | Nothing is drawn and no foul is counted |
| Attempt to draw outside the arena | Drawing is constrained to arena boundaries |
| Restart the game | Initial game state is restored at level 1 with a score of 0 |
| Resize the browser window | Arena adapts to the available viewport |
| Change mobile device orientation | Arena adapts to the new dimensions |
| Draw using touch input | Drawing works as expected |
| Play on a mobile viewport | HUD and arena remain usable without horizontal scrolling |
| View the HUD and the level-cleared/defeat screen | Scoreboard cards and pill buttons in the Orbitron font; fouls shown as pips; current level shown |
| View the arena | Arena looks like a green soccer field; orbs look like soccer balls |
| Watch a moving ball | It rolls in its direction of travel and leaves a fading motion-blur trail |
| An orb bounces off an arena boundary, a wall or another orb | A soft kick sound plays |
| Two orbs stay in contact and keep bouncing off each other | One kick at the first contact, then silence until they have been apart 0.25 s (no static) |
| Capture an orb | The captured region looks like a goal net with the ball trapped behind it |
| Capture an orb | The net briefly ripples out from the ball, like a real net being hit, then settles |
| Draw a line | A dashed chalk line marches towards a pulsing tip |
| Bring the drawing's end near a wall, the arena edge or its start | A gold ring marks where it would attach |
| An active ball approaches the drawing | The line heats from white to red |
| Release a valid drawing | The wall is painted from start to end as a chalk line |
| A drawing is rejected or canceled | The failed line breaks into red pieces that fall and fade |
| A drawing is rejected or canceled (a foul) | A single referee whistle blow plays |
| View the game on a desktop or tablet | The field is surrounded by outer grass, LED boards with fictional sponsors and corner flags |
| Capture an orb | Every LED board flashes "GOAL!" |
| Commit a foul | Every LED board shows "FOUL" in red |
| Clear a level | Every LED board shows "LEVEL N CLEAR" until the next level |
| Play on a phone | No stadium is shown and the arena keeps its full size |
| Capture one or more orbs with a wall | A short stadium crowd cheer ("ahhh", at most 2 s) plays once as the goal net appears |

## 10. Future Features

The following features are outside the current scope (multiple levels with increasing difficulty were added by D10):

- Different orb sizes and movement speeds.
- Time limits.
- High scores and leaderboards.
- Fixed obstacles.
- Special orb behaviors.
- Power-ups.
- Different wall types.
- Advanced visual effects.
- Music and sound effects other than those in §5.5.

These features may be introduced after the core gameplay mechanics are implemented and validated.

## 11. Design Decisions

### 11.1 Resolved Decisions

D1–D9 were approved for the MVP on 2026-11-24. D10 and D11 were approved on 2026-11-25 and replace D7 and D9.

#### D1 — Region closure

Resolves: whether a drawing must be a closed loop or can connect two existing walls, and whether drawing can begin and end on any existing wall segment.

- A drawing can enclose a region in either of two ways:
  - **Closed loop:** the path ends near its starting point or crosses itself.
  - **Wall-to-wall:** the path starts and ends on existing walls or arena boundaries.
- Start and end points may lie anywhere on any existing wall segment or arena boundary.
- Endpoints within a small tolerance of a wall or boundary are snapped onto it.

#### D2 — Wall construction

Clarifies §3.7: "If an active orb collides with a wall while it is being constructed".

- A wall is under construction while the player is drawing it: from the moment the drawing starts (the pointer has moved away from the press point, §3.3) until release.
- Before the drawing starts there is no path, so nothing can touch it.
- During construction, the in-progress path does not block orbs.
- Any active orb touching the in-progress path cancels the drawing attempt.
- On release, the drawing is validated and, if valid, committed instantly as a permanent wall.
- Walls do not grow over time.

#### D3 — Failed attempts

Resolves: whether invalid drawings consume lives.

- Every rejected or canceled drawing counts as one failed attempt.
- In the game, following the soccer theme (§5.4), a failed attempt is called a **foul**: the HUD counts fouls, and the referee blows the whistle for each one (§5.5). This is a name only; the rules below are unchanged.
- A press released or canceled before its drawing started (a click or tap, §3.3) is not a drawing and does not count.
- A drawing released shorter than the minimum drawing length is discarded and does not count (§3.3). Until 2026-11-30 it was rejected and counted as a failed attempt; this was changed because losing a foul for a line that was merely too short felt unfair.
- Defeat is triggered when the number of failed attempts exceeds the configured `maxFailedAttempts` (§3.8).
- A valid wall whose enclosed region exceeds the maximum capture area is not a failed attempt: the wall stays and no capture occurs.

#### D4 — Captured regions

Resolves: whether captured regions remain physically separated.

- A successfully captured region becomes solid, filled space.
- Orbs in a captured region stop moving and no longer take part in physics.
- Active orbs collide with the captured region's boundary walls.

#### D5 — Maximum capture area and multiple regions

Resolves: whether the maximum capture area applies to the entire region or the individual region containing each captured orb, and how multiple regions created by a single drawing are evaluated.

- The maximum capture area (default 7.5% of the total arena area; set per level by D10) applies to each enclosed region on its own.
- When one drawing creates several regions, each region is evaluated independently.

#### D6 — Arena proportions and resizing

Resolves: whether the arena should preserve a fixed aspect ratio or use all available viewport space, and how game elements should be repositioned or scaled when the arena dimensions change.

- The arena keeps a fixed aspect ratio and scales to fit the available viewport.
- The HUD is placed beside or above the arena, depending on orientation and available space.
- Neither the HUD nor the stadium surround (§5.4) overlaps the arena.
- All game state uses a fixed logical coordinate space, independent of screen size.
- Rendering scales logical coordinates to screen pixels, so resizing does not change the relative positions or proportions of game elements.

#### D7 — Level progression (replaced by D10)

The MVP had a single level plus restart and no level-progression system. Replaced by D10.

#### D8 — Manual cancellation

Resolves: whether a wall can be partially drawn and then canceled manually.

- The player cannot cancel a drawing in progress.
- A drawing ends only when it is released (and then validated) or when the game cancels it: an active orb touches it (D2), or the browser cancels the input.
- A browser cancel before the drawing has started (§3.3) discards the press and is not a failed attempt.

#### D9 — Placeholder scoring (replaced by D11)

The MVP awarded 100 points per captured orb. Replaced by D11, which gives the same 100 points per orb on level 1.

#### D10 — Level progression

Replaces D7. Resolves: what happens when every orb is captured, and how difficulty grows.

- The game is **endless**: clearing a level leads to the next one, until the player is defeated. There is no final victory.
- When the last orb of a level is captured, the simulation stops and the level-cleared screen (§5.6) appears. The next level starts only when the player chooses it; there is no automatic advance.
- A new level starts with an empty arena (no walls or captured regions) and new orbs at random positions, created from that level's values.
- **Fouls reset every level.** Each level has its own foul limit; defeat is exceeding the current level's limit (D3).
- **The score accumulates** across levels. The time shown while playing is the current level's; the defeat screen shows the total time of the game.
- Restart (the HUD button or "Play again") always starts a new game at level 1 with a score of 0. There is no restart of a single level.
- Each level sets four values: number of orbs, orb speed, maximum capture area and foul limit. The orb radius (12) and the minimum drawing length come from the base configuration (§4).

Level table (balancing values approved 2026-11-25; on 2026-11-30 every maximum capture area was halved and the area now keeps shrinking after level 10):

| Level | Orbs | Speed (units/s) | Max capture area | Fouls allowed |
| --- | --- | --- | --- | --- |
| 1 | 3 | 220 | 7.5% | 4 |
| 2 | 4 | 230 | 7.5% | 4 |
| 3 | 5 | 240 | 7% | 3 |
| 4 | 6 | 250 | 6.5% | 3 |
| 5 | 7 | 250 | 6% | 3 |
| 6 | 8 | 260 | 5.5% | 3 |
| 7 | 9 | 270 | 5% | 3 |
| 8 | 10 | 280 | 5% | 2 |
| 9 | 11 | 290 | 4.5% | 2 |
| 10 | 12 | 300 | 4% | 2 |
| 11 and later | 1 more per level, at most 16 | 300 | 0.25 percentage points less per level, at least 3% | 2 |

- Levels 11 to 14 have a maximum capture area of 3.75%, 3.5%, 3.25% and 3%. From level 14 on, every value is at its limit: 16 orbs, speed 300, 3% maximum capture area and 2 fouls.
- Speed never exceeds 300 (playtesting found 320 too fast, §4). The orb count never exceeds 16 and the maximum capture area never goes below 3% (about 137 × 137 arena units, still several times the area of a ball).

#### D11 — Per-level scoring

Replaces D9. Clarifies §6.

- **Capture:** each captured orb awards `100 × level` points.
- **Level-clear bonus**, awarded when a level is cleared, is the sum of:
  - **Level:** `500 × level`.
  - **Fouls:** `200` for each foul still unused (the level's foul limit minus the fouls committed).
  - **Time:** `10` for each whole second under 60 s of level time (`10 × floor(max(0, 60 − level seconds))`); nothing at 60 s or more.
- No part is ever negative. The level-cleared screen shows each part and their total.

### 11.2 Open Decisions

No open decisions remain.
