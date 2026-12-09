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
