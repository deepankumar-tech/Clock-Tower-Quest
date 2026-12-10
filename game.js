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

const palette = {
  wall: "#18282c",
  wallLine: "#31484a",
  floor: "#24393b",
  floorLine: "#345052",
  cream: "#eff0da",
  muted: "#a9bab0",
  amber: "#f2b84b",
  amberDark: "#a9772d",
  cyan: "#77b7b1",
  dark: "#101820",
};

const room = {
  left: 94,
  right: 1186,
  floorTop: 535,
};

function roundedRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
  context.closePath();
}

function drawWallPanels() {
  context.fillStyle = palette.wall;
  context.fillRect(0, 0, game.width, room.floorTop);

  context.strokeStyle = "rgba(169, 186, 176, 0.08)";
  context.lineWidth = 2;
  for (let x = room.left; x <= room.right; x += 136) {
    context.beginPath();
    context.moveTo(x, 92);
    context.lineTo(x, room.floorTop);
    context.stroke();
  }
  for (let y = 120; y < room.floorTop; y += 104) {
    context.beginPath();
    context.moveTo(room.left, y);
    context.lineTo(room.right, y);
    context.stroke();
  }

  context.strokeStyle = "rgba(242, 184, 75, 0.12)";
  context.setLineDash([12, 14]);
  context.beginPath();
  context.moveTo(room.left + 6, 450);
  context.lineTo(room.right - 6, 450);
  context.stroke();
  context.setLineDash([]);

  context.fillStyle = palette.wallLine;
  context.fillRect(room.left - 1, 92, 2, room.floorTop - 92);
  context.fillRect(room.right - 1, 92, 2, room.floorTop - 92);
}

function drawFloor() {
  context.fillStyle = palette.floor;
  context.fillRect(0, room.floorTop, game.width, game.height - room.floorTop);
  context.fillStyle = palette.floorLine;
  context.fillRect(0, room.floorTop, game.width, 8);

  context.strokeStyle = "rgba(169, 186, 176, 0.11)";
  context.lineWidth = 2;
  for (let x = 30; x < game.width; x += 92) {
    context.beginPath();
    context.moveTo(x, room.floorTop + 8);
    context.lineTo(x - 70, game.height);
    context.stroke();
  }
  for (let y = 585; y < game.height; y += 55) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(game.width, y);
    context.stroke();
  }
}

function drawHeader() {
  context.fillStyle = "rgba(16, 24, 32, 0.38)";
  roundedRect(context, room.left, 42, room.right - room.left, 56, 8);
  context.fill();

  context.fillStyle = palette.amber;
  context.fillRect(room.left + 22, 58, 4, 24);
  context.fillStyle = palette.cream;
  context.font = "600 18px 'DM Mono', monospace";
  context.textAlign = "left";
  context.fillText("DOMINO TRAINING ROOM", room.left + 42, 76);

  context.fillStyle = palette.muted;
  context.font = "12px 'DM Mono', monospace";
  context.textAlign = "right";
  context.fillText("ROOM 01 / STATIC", room.right - 22, 76);
}

function drawStartingArea() {
  const x = 154;
  const y = 410;

  context.fillStyle = "rgba(119, 183, 177, 0.08)";
  roundedRect(context, x - 36, y - 46, 150, 116, 10);
  context.fill();
  context.strokeStyle = "rgba(119, 183, 177, 0.55)";
  context.lineWidth = 2;
  context.setLineDash([8, 8]);
  context.stroke();
  context.setLineDash([]);

  context.fillStyle = palette.cyan;
  context.font = "500 11px 'DM Mono', monospace";
  context.textAlign = "center";
  context.fillText("STARTING AREA", x + 39, y + 87);

  context.fillStyle = palette.cream;
  roundedRect(context, x + 10, y - 10, 58, 18, 4);
  context.fill();
  context.fillStyle = palette.amber;
  context.fillRect(x + 10, y - 10, 58, 5);
  context.fillStyle = palette.dark;
  context.beginPath();
  context.arc(x + 39, y - 1, 3, 0, Math.PI * 2);
  context.fill();
}

function drawTargetArea() {
  const x = 1044;
  const y = 378;

  context.fillStyle = "rgba(242, 184, 75, 0.06)";
  roundedRect(context, x - 56, y - 56, 160, 166, 12);
  context.fill();
  context.strokeStyle = "rgba(242, 184, 75, 0.48)";
  context.lineWidth = 2;
  context.setLineDash([8, 8]);
  context.stroke();
  context.setLineDash([]);

  context.fillStyle = "#26383a";
  roundedRect(context, x - 8, y - 25, 78, 126, 8);
  context.fill();
  context.strokeStyle = palette.amberDark;
  context.lineWidth = 4;
  context.stroke();

  context.fillStyle = palette.amber;
  roundedRect(context, x + 7, y - 10, 48, 22, 5);
  context.fill();
  context.fillStyle = palette.dark;
  context.font = "700 10px 'DM Mono', monospace";
  context.textAlign = "center";
  context.fillText("CORE", x + 31, y + 5);

  context.fillStyle = palette.muted;
  context.font = "500 11px 'DM Mono', monospace";
  context.fillText("TARGET DEVICE", x + 31, y + 113);
}

function drawRoomDetails() {
  context.fillStyle = "#2d4143";
  context.fillRect(room.left - 14, 128, 14, 272);
  context.fillRect(room.right, 128, 14, 272);

  context.fillStyle = palette.amber;
  context.beginPath();
  context.arc(room.left - 7, 162, 4, 0, Math.PI * 2);
  context.arc(room.right + 7, 162, 4, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "rgba(242, 184, 75, 0.18)";
  context.fillRect(364, 184, 552, 5);
  context.fillStyle = "rgba(169, 186, 176, 0.12)";
  for (let x = 384; x < 900; x += 64) {
    context.fillRect(x, 176, 34, 21);
  }
}

function drawEnvironmentLabels() {
  context.fillStyle = palette.muted;
  context.font = "10px 'DM Mono', monospace";
  context.textAlign = "left";
  context.fillText("PLAYABLE ROOM", room.left, 512);

  context.textAlign = "right";
  context.fillText("BOUNDARY 01", room.right, 512);
}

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
  context.clearRect(0, 0, game.width, game.height);
  drawWallPanels();
  drawFloor();
  drawHeader();
  drawRoomDetails();
  drawStartingArea();
  drawTargetArea();
  drawEnvironmentLabels();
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
