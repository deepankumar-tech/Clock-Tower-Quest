const DESIGN_WIDTH = 1280;
const DESIGN_HEIGHT = 720;

const canvas = document.querySelector("#game-canvas");
const context = canvas?.getContext("2d");

if (!(canvas instanceof HTMLCanvasElement) || !context) {
  throw new Error("Domino Reactor could not initialize its Canvas.");
}

const game = {
  width: DESIGN_WIDTH,
  height: DESIGN_HEIGHT,
  elapsed: 0,
};

function resizeCanvas() {
  const bounds = canvas.getBoundingClientRect();
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(bounds.width * pixelRatio);
  canvas.height = Math.round(bounds.height * pixelRatio);
}

function render() {
  context.setTransform(
    canvas.width / game.width,
    0,
    0,
    canvas.height / game.height,
    0,
    0,
  );
  context.fillStyle = "#18282c";
  context.fillRect(0, 0, game.width, game.height);
  context.fillStyle = "#24393b";
  context.fillRect(0, 535, game.width, 185);
  context.fillStyle = "#31484a";
  context.fillRect(0, 535, game.width, 8);

  context.fillStyle = "#eff0da";
  context.font = "600 34px 'Space Grotesk', sans-serif";
  context.textAlign = "center";
  context.fillText("DOMINO REACTOR", game.width / 2, 300);
  context.fillStyle = "#a9bab0";
  context.font = "16px 'DM Mono', monospace";
  context.fillText("PUZZLE SYSTEM INITIALIZING", game.width / 2, 336);
}

let previousTime = 0;

function frame(timestamp) {
  const deltaTime = previousTime === 0 ? 0 : (timestamp - previousTime) / 1000;
  previousTime = timestamp;
  game.elapsed += Math.min(deltaTime, 0.05);
  render();
  window.requestAnimationFrame(frame);
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();
window.requestAnimationFrame(frame);
