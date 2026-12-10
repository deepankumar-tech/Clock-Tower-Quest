# Domino Reactor

Domino Reactor is a lightweight, single-screen HTML5 Canvas puzzle game. Place
dominoes, connect a chain reaction, and activate the reactor target.

## Run locally

Open `index.html` in a modern browser. For local ES module support, start a
static web server from this folder, for example:

```powershell
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Project structure

- `index.html` — accessible Canvas host page
- `style.css` — responsive game layout
- `game.js` — Canvas setup and animation loop
- `assets/` — visual assets
- `audio/` — sound effects and music
- `scripts/` — reusable gameplay modules

## Phase 2 — Canvas environment

The first playable room is configured as a fixed 1280×720 puzzle scene. It
includes a responsive HTML5 Canvas, wall and floor boundaries, a visible
starting area, a target device, and mechanical background details. The custom
animation loop uses delta time and redraws consistently across screen sizes.

## Phase 3 — Game menu and HUD

The interface now provides a main menu, level selection, settings toggles,
pause and resume controls, restart and menu actions, a live gameplay HUD, and
completion/game-over screen layouts. Canvas controls are mapped from responsive
screen coordinates, and Pause/Escape keyboard handling is supported.

## Phase 4 — Domino sprite system

Reusable `Domino` objects now support position, dimensions, rotation, unique
IDs, placement state, selection state, falling state, activation state, and
rotation-aware collision boundaries. The rack and sprite renderer provide
distinct inactive, selected, falling, and activated appearances.

## Phase 5 — Player controls

The Canvas now supports mouse selection and dragging, rack and placed-domino
selection, responsive placement previews, invalid-position feedback, R-key
rotation, and Delete/Backspace repositioning. Placements remain constrained
to the visible playable room.

## Phase 6 — Domino placement and rotation

Placement is limited to 12 dominoes and rejects positions that overlap existing
dominoes or cross room boundaries. Rotation remains synchronized with the
collision preview, repositioning is supported, and invalid placements retain
the rack or placed state safely.

## Phase 7 — Sprite collision system

Custom AABB checks now run each gameplay frame for domino-to-domino contact,
floor and wall boundaries, and target contact. Collision results are stored
with unique domino keys, while rotated collision bounds keep checks aligned
with rendered domino sprites.

## Phase 8 — Domino falling physics

Dominoes now support smooth gravity-inspired falling with base-pivot timing,
delta-time updates, stable 90-degree resting, and reset behavior. Falling,
resting, and activated states share the same collision-aware Domino model.

## Phase 9 — Chain reaction system

The selected starting domino can now activate the reaction with F or Space.
Activation propagates through nearby placed dominoes, each domino enters the
sequence only once, and reset clears all reaction state and prevents loops.

## Phase 10 — Target activation

The target remains in standby until an activated chain reaction reaches it.
Target activation applies a pulsing glow, updates the HUD to ACTIVE, and
triggers the Level Complete screen once without repeating the event.

## Phase 11 — Beginner Level 1 room

Level 1 now uses the static “DOMINO TRAINING ROOM” environment with a clear
rack, low-hazard console obstacle, starting area, target device, and spacious
beginner route. All room boundaries and visual labels remain visible at
different responsive Canvas sizes.

## Phase 12 — Interactive Level 1 tutorial

A contextual in-game panel now tracks selection, placement, rotation,
arrangement, chain ignition, and target activation. The tutorial can restart
from the Pause menu and advances automatically as the player performs each
control step.

## Phase 13 — Level 1 completion and progression

Level 1 now calculates a completion score, shows attempts and replay/restart
options, unlocks Level 2 after target activation, and stores Level 1 completion
plus its score in browser localStorage. Restart resets the puzzle and reaction
state, while Continue and Level Selection preserve the Master Prompt 2-ready
project structure.

## Phase 14 — Dynamic stage geometry

Level 2 now uses a reusable stage geometry state with delta-time shifting
floor sections and changing boundary values. The renderer and collision state
remain synchronized, while Level 1 keeps its static room.

## Phase 15 — Moving platforms and obstacles

Level 2 now contains reusable moving platforms and obstacles with sinusoidal
configurable paths, visible motion indicators, and continuous collision checks.

## Phase 16 — Countdown challenge

Level 2 uses a single 60-second delta-time countdown that pauses with the
game, warns at ten seconds, resets on restart, and enters the retryable
game-over state at timeout.

## Phase 17 — Advanced domino interactions

Level 2 placement and chain interactions now account for moving platforms,
moving obstacles, changing bounds, and disconnected arrangements. The HUD
reports selected domino and chain progress, while invalid placement remains
clearly indicated.

## Phase 18 — Dynamic puzzle mechanics

Level 2 now exposes synchronized puzzle-state clues, shifting floor
configurations, moving obstacles, and a visible route from the starting area
through platform geometry to the target.

## Phase 19 — Frozen Reactor Level 2

Level 2 is now presented as “FROZEN REACTOR” and transitions from Level 1 with
the existing controls, domino physics, chain system, target objective,
dynamic geometry, moving hazards, countdown, retry, and completion states.

## Phase 20 — Advanced gameplay HUD

The HUD now distinguishes both levels, reports selected domino status, chain
progress, target status, attempts, score-compatible objective text, pause
state, and Level 2 countdown warnings without covering puzzle interactions.

## Phase 21 — Audio and visual effects

The game now uses lightweight Web Audio tones for placement and chain/target
events, respects the existing mute setting, and uses a bounded particle pool
for falling and target activation feedback.

## Phase 22 — Failure, recovery, and optimization

Recovery now centrally resets domino state, reactions, target state, particles,
moving geometry, platforms, obstacles, timers, and drag state. Restart logic
uses bounded effects and avoids stale state continuing into a replay.

## Final integration

Domino Reactor is a lightweight, single-screen HTML5 Canvas chain-reaction
puzzle game with Level 1: Domino Training Room and Level 2: Frozen Reactor.

### Controls

- Mouse or pointer: select, drag, place, and reposition dominoes.
- Menus: focus the Canvas, then use the arrow keys and Enter.
- During a level: Tab cycles through dominoes; arrow keys move the selected
  domino or placement preview; Enter places a keyboard-selected domino.
- `R`: rotate a selected domino.
- `F` or `Space`: activate the chain reaction.
- `Delete` or `Backspace`: return a placed domino to the rack.
- `Ctrl+Z` / `Cmd+Z`: undo; `Ctrl+Y` / `Cmd+Shift+Z`: redo layout changes.
- `P` or `Escape`: pause or resume.

### Features

- Main menu, level selection, settings, pause, restart, retry, and completion UI.
- Reusable domino objects with selection, placement, falling, and activation states.
- Rotation-aware collision checks for dominoes, floor, walls, target, and Level 2 hazards.
- Delta-time falling physics and duplicate-safe chain reaction sequencing.
- Level 1 tutorial, score, attempts, replay, and Level 2 unlock persistence.
- Persistent best scores, audio preferences, and reduced-motion preferences.
- Keyboard navigation and placement, accessible status announcements, and
  undo/redo for domino layout changes.
- Level 2 shifting stage sections, moving platforms, moving obstacles, countdown, and timeout recovery.
- Lightweight Web Audio tones and bounded visual particles with mute support.
- Responsive 1280×720 Canvas rendering and browser localStorage progression.

### Run

Open `index.html` directly or serve the project with a local static server:

```powershell
python -m http.server 8000
```

Then open `http://localhost:8000`.

### Project structure

- `index.html` — Canvas host and accessible page shell.
- `style.css` — responsive layout and visual theme.
- `game.js` — rendering, controls, physics, puzzle state, timer, effects, and Level 1/2 systems.
- `assets/` — visual assets.
- `audio/` — optional audio assets.
- `scripts/` — reusable modules and future gameplay extensions.

### Validation

- The game was smoke-tested in a browser for startup, keyboard navigation,
  pointer and keyboard placement, undo/redo, and progression persistence.
- No standalone JavaScript unit-test or lint runner is configured in this
  dependency-free project.
