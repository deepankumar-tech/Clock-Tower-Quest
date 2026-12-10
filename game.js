const DESIGN_WIDTH = 1280;
const DESIGN_HEIGHT = 720;

const canvas = document.querySelector("#game-canvas");
const context = canvas?.getContext("2d");

if (!(canvas instanceof HTMLCanvasElement) || !context) {
  throw new Error("Domino Reactor could not initialize its Canvas.");
}

const statusRegion = document.querySelector("#game-status");

function announceStatus(message) {
  if (statusRegion) {
    statusRegion.textContent = message;
  }
}

const game = {
  width: DESIGN_WIDTH,
  height: DESIGN_HEIGHT,
  elapsed: 0,
  state: "menu",
  previousState: "menu",
  level: 1,
  dominoCount: 0,
  dominoLimit: 12,
  targetStatus: "STANDBY",
  attempts: 0,
  levelAttempts: { 1: 0, 2: 0 },
  settings: {
    sound: true,
    reducedMotion:
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false,
  },
  dominoes: [],
  selectedDominoId: null,
  focusedButtonId: null,
  draggingDomino: null,
  dragSnapshot: null,
  dragPreview: null,
  invalidPlacement: false,
  collisionContacts: new Set(),
  reactionSequence: [],
  activatedDominoIds: new Set(),
  undoHistory: [],
  redoHistory: [],
  chainActive: false,
  targetActivated: false,
  completionTriggered: false,
  tutorialStep: 0,
  score: 0,
  progress: {
    level2Unlocked: false,
    level1BestScore: 0,
    level2BestScore: 0,
  },
  stageGeometry: {
    phase: 0,
    leftBoundary: 94,
    rightBoundary: 1186,
    floorTop: 535,
    shiftingSections: [
      { x: 300, y: 500, width: 180, height: 35, baseY: 500, range: 42 },
      { x: 560, y: 478, width: 180, height: 35, baseY: 478, range: 54 },
    ],
  },
  movingPlatforms: [
    { x: 430, y: 330, width: 170, height: 18, baseX: 430, rangeX: 78, speed: 0.72 },
  ],
  movingObstacles: [
    { x: 840, y: 330, width: 34, height: 140, baseY: 330, rangeY: 48, speed: 0.58 },
  ],
  countdownDuration: 60,
  countdownRemaining: 60,
  countdownActive: false,
  puzzleConfiguration: 0,
  particles: [],
  audioContext: null,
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

class Domino {
  constructor(id, x, y, options = {}) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.width = options.width ?? 68;
    this.height = options.height ?? 18;
    this.rotation = options.rotation ?? 0;
    this.state = options.state ?? "inactive";
    this.placed = options.placed ?? false;
    this.selected = false;
    this.falling = false;
    this.activated = false;
    this.fallAngle = this.rotation;
    this.restAngle = this.rotation;
    this.fallVelocity = 0;
  }

  setState(state) {
    this.state = state;
    this.selected = state === "selected";
    this.falling = state === "falling";
    this.activated = state === "activated";
  }

  getCollisionBounds(x = this.x, y = this.y, rotation = this.rotation) {
    const angle = Math.atan2(
      this.height * Math.sin(rotation),
      this.width * Math.cos(rotation),
    );
    const rotatedWidth =
      Math.abs(this.width * Math.cos(rotation)) +
      Math.abs(this.height * Math.sin(rotation));
    const rotatedHeight =
      Math.abs(this.width * Math.sin(rotation)) +
      Math.abs(this.height * Math.cos(rotation));
    return {
      x: x - rotatedWidth / 2,
      y: y - rotatedHeight / 2,
      width: rotatedWidth,
      height: rotatedHeight,
      angle,
    };
  }

  containsPoint(x, y) {
    const bounds = this.getCollisionBounds();
    return (
      x >= bounds.x &&
      x <= bounds.x + bounds.width &&
      y >= bounds.y &&
      y <= bounds.y + bounds.height
    );
  }

  render(context) {
    context.save();
    context.translate(this.x, this.y);
    context.rotate(this.rotation);

    if (this.selected) {
      context.shadowColor = "rgba(119, 183, 177, 0.9)";
      context.shadowBlur = 18;
    } else if (this.activated) {
      context.shadowColor = "rgba(242, 184, 75, 0.95)";
      context.shadowBlur = 16;
    }

    if (this.state === "falling") {
      context.rotate(this.fallAngle - this.rotation);
    }

    context.fillStyle =
      this.state === "activated"
        ? palette.amber
        : this.state === "selected"
          ? palette.cyan
          : this.state === "falling"
            ? "#d8cfae"
            : palette.cream;
    roundedRect(context, -this.width / 2, -this.height / 2,
      this.width, this.height, 5);
    context.fill();

    context.fillStyle =
      this.state === "activated" ? palette.dark : palette.amberDark;
    context.fillRect(-this.width / 2, -this.height / 2, 5, this.height);
    context.beginPath();
    context.arc(-10, 0, 3, 0, Math.PI * 2);
    context.arc(12, 0, 3, 0, Math.PI * 2);
    context.fill();

    context.restore();
  }
}

for (let index = 0; index < 12; index += 1) {
  game.dominoes.push(
    new Domino(`domino-${index + 1}`, 154 + (index % 6) * 74,
      468 + Math.floor(index / 6) * 30, {
        state: "inactive",
        placed: false,
      }),
  );
}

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
  context.fillText(
    game.level === 2 ? "FROZEN REACTOR" : "DOMINO TRAINING ROOM",
    room.left + 42,
    76,
  );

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

  if (game.targetStatus === "ACTIVE") {
    const pulse = game.settings.reducedMotion
      ? 0.72
      : 0.72 + Math.sin(game.elapsed * 5) * 0.16;
    context.save();
    context.globalAlpha = pulse;
    context.fillStyle = "rgba(242, 184, 75, 0.22)";
    context.beginPath();
    context.arc(x + 31, y + 1, 74, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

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

  context.fillStyle = "#304648";
  roundedRect(context, 718, 384, 154, 151, 8);
  context.fill();
  context.strokeStyle = "rgba(169, 186, 176, 0.24)";
  context.lineWidth = 2;
  context.stroke();
  context.fillStyle = palette.amberDark;
  context.fillRect(735, 401, 120, 5);
  context.fillStyle = palette.muted;
  context.font = "9px 'DM Mono', monospace";
  context.textAlign = "center";
  context.fillText("LOW-HAZARD CONSOLE", 795, 442);
}

function drawEnvironmentLabels() {
  context.fillStyle = palette.muted;
  context.font = "10px 'DM Mono', monospace";
  context.textAlign = "left";
  context.fillText("PLAYABLE ROOM", room.left, 512);

  context.textAlign = "right";
  context.fillText("BOUNDARY 01", room.right, 512);
}

function drawDominoRack() {
  const rackDominoes = game.dominoes.filter((domino) => !domino.placed);
  if (rackDominoes.length === 0) {
    return;
  }

  context.fillStyle = "rgba(119, 183, 177, 0.06)";
  roundedRect(context, 132, 438, 470, 74, 8);
  context.fill();
  context.strokeStyle = "rgba(119, 183, 177, 0.22)";
  context.lineWidth = 1;
  context.stroke();
  context.fillStyle = palette.muted;
  context.font = "9px 'DM Mono', monospace";
  context.textAlign = "left";
  context.fillText("DOMINO RACK", 154, 454);

  rackDominoes.forEach((domino, index) => {
    const originalX = domino.x;
    const originalY = domino.y;
    domino.x = 154 + (index % 7) * 58;
    domino.y = 478 + Math.floor(index / 7) * 26;
    domino.render(context);
    domino.x = originalX;
    domino.y = originalY;
  });
}

function getPlacementError(x, y, excludedId = null) {
  const draggedDomino = game.draggingDomino ??
    game.dominoes.find((domino) => domino.id === excludedId);
  const bounds = draggedDomino
    ? draggedDomino.getCollisionBounds(x, y)
    : { x: x - 34, y: y - 9, width: 68, height: 18 };
  if (
    !(
      bounds.x >= room.left &&
      bounds.x + bounds.width <= room.right &&
      bounds.y >= 180 &&
      bounds.y + bounds.height <= room.floorTop
    )
  ) {
    return "OUTSIDE PLAYABLE ROOM";
  }

  if (!draggedDomino?.placed && game.dominoCount >= game.dominoLimit) {
    return "DOMINO LIMIT REACHED";
  }

  for (const domino of game.dominoes) {
    if (!domino.placed || domino.id === excludedId) {
      continue;
    }
    if (boundsOverlap(bounds, domino.getCollisionBounds(), 1)) {
      return "OVERLAPS ANOTHER DOMINO";
    }
  }

  const obstacles = [
    { x: 718, y: 384, width: 154, height: 151 },
    ...(game.level === 2 ? game.movingObstacles : []),
  ];
  if (obstacles.some((obstacle) => boundsOverlap(bounds, obstacle, 1))) {
    return "BLOCKED BY AN OBSTACLE";
  }

  return null;
}

function isValidRoomPosition(x, y, excludedId = null) {
  return getPlacementError(x, y, excludedId) === null;
}

function placeDominoAt(domino, x, y) {
  const error = getPlacementError(x, y, domino.id);
  if (error !== null) {
    announceStatus(error);
    return false;
  }

  domino.x = x;
  domino.y = y;
  domino.placed = true;
  domino.setState("selected");
  game.selectedDominoId = domino.id;
  game.dominoCount = game.dominoes.filter((item) => item.placed).length;
  if (game.tutorialStep <= 2) {
    game.tutorialStep = 3;
  }
  playTone(180, 0.07);
  announceStatus(`Domino placed. ${game.dominoCount} of ${game.dominoLimit} used.`);
  return true;
}

function recordUndoSnapshot(domino, snapshot) {
  game.redoHistory = [];
  game.undoHistory.push({
    dominoId: domino.id,
    x: snapshot.x,
    y: snapshot.y,
    rotation: snapshot.rotation,
    placed: snapshot.placed,
  });
  if (game.undoHistory.length > 50) {
    game.undoHistory.shift();
  }
}

function undoLastDominoAction() {
  if (game.chainActive) {
    announceStatus("Undo is unavailable after the chain starts.");
    return;
  }
  const snapshot = game.undoHistory.pop();
  if (!snapshot) {
    announceStatus("There are no domino changes to undo.");
    return;
  }
  const domino = game.dominoes.find(
    (item) => item.id === snapshot.dominoId,
  );
  if (!domino) {
    throw new Error(`Cannot restore missing domino "${snapshot.dominoId}".`);
  }
  game.redoHistory.push({
    dominoId: domino.id,
    x: domino.x,
    y: domino.y,
    rotation: domino.rotation,
    placed: domino.placed,
  });
  domino.x = snapshot.x;
  domino.y = snapshot.y;
  domino.rotation = snapshot.rotation;
  domino.placed = snapshot.placed;
  domino.setState(snapshot.placed ? "selected" : "inactive");
  game.selectedDominoId = snapshot.placed ? domino.id : null;
  game.draggingDomino = null;
  game.dragSnapshot = null;
  game.dragPreview = null;
  game.dominoCount = game.dominoes.filter((item) => item.placed).length;
  announceStatus("Last domino layout change undone.");
}

function redoLastDominoAction() {
  if (game.chainActive) {
    announceStatus("Redo is unavailable after the chain starts.");
    return;
  }
  const snapshot = game.redoHistory.pop();
  if (!snapshot) {
    announceStatus("There are no domino changes to redo.");
    return;
  }
  const domino = game.dominoes.find(
    (item) => item.id === snapshot.dominoId,
  );
  if (!domino) {
    throw new Error(`Cannot restore missing domino "${snapshot.dominoId}".`);
  }
  game.undoHistory.push({
    dominoId: domino.id,
    x: domino.x,
    y: domino.y,
    rotation: domino.rotation,
    placed: domino.placed,
  });
  domino.x = snapshot.x;
  domino.y = snapshot.y;
  domino.rotation = snapshot.rotation;
  domino.placed = snapshot.placed;
  domino.setState(snapshot.placed ? "selected" : "inactive");
  game.selectedDominoId = snapshot.placed ? domino.id : null;
  game.draggingDomino = null;
  game.dragSnapshot = null;
  game.dragPreview = null;
  game.dominoCount = game.dominoes.filter((item) => item.placed).length;
  announceStatus("Last domino layout change restored.");
}

function boundsOverlap(first, second, padding = 0) {
  return (
    first.x - padding < second.x + second.width &&
    first.x + first.width + padding > second.x &&
    first.y - padding < second.y + second.height &&
    first.y + first.height + padding > second.y
  );
}

function detectCollisions() {
  const contacts = new Set();
  const placedDominoes = game.dominoes.filter((domino) => domino.placed);

  for (let index = 0; index < placedDominoes.length; index += 1) {
    const first = placedDominoes[index];
    const firstBounds = first.getCollisionBounds();
    const firstWithPosition = {
      x: firstBounds.x,
      y: firstBounds.y,
      width: firstBounds.width,
      height: firstBounds.height,
    };

    if (firstBounds.y + firstBounds.height >= room.floorTop) {
      contacts.add(`${first.id}:floor`);
    }
    if (firstBounds.x <= room.left) {
      contacts.add(`${first.id}:left-wall`);
    }
    if (firstBounds.x + firstBounds.width >= room.right) {
      contacts.add(`${first.id}:right-wall`);
    }

    if (
      firstBounds.x + firstBounds.width >= 1036 &&
      firstBounds.x <= 1116 &&
      firstBounds.y + firstBounds.height >= 353 &&
      firstBounds.y <= 504
    ) {
      contacts.add(`${first.id}:target`);
    }

    if (game.level === 2) {
      for (const platform of game.movingPlatforms) {
        if (boundsOverlap(firstWithPosition, platform, 1)) {
          contacts.add(`${first.id}:platform`);
        }
      }
      for (const obstacle of game.movingObstacles) {
        if (boundsOverlap(firstWithPosition, obstacle, 1)) {
          contacts.add(`${first.id}:obstacle`);
        }
      }
    }

    for (let neighbor = index + 1; neighbor < placedDominoes.length;
      neighbor += 1) {
      const second = placedDominoes[neighbor];
      const secondBounds = second.getCollisionBounds();
      const secondWithPosition = {
        x: secondBounds.x,
        y: secondBounds.y,
        width: secondBounds.width,
        height: secondBounds.height,
      };
      if (boundsOverlap(firstWithPosition, secondWithPosition, 1)) {
        contacts.add(`${first.id}:${second.id}`);
      }
    }
  }

  game.collisionContacts = contacts;
  return contacts;
}

function updateStageGeometry(deltaTime) {
  if (game.level !== 2 || game.state !== "playing") {
    return;
  }
  if (game.settings.reducedMotion) {
    game.stageGeometry.phase = 0;
    for (const section of game.stageGeometry.shiftingSections) {
      section.y = section.baseY;
    }
    for (const platform of game.movingPlatforms) {
      platform.x = platform.baseX;
    }
    for (const obstacle of game.movingObstacles) {
      obstacle.y = obstacle.baseY;
    }
    room.floorTop = 535;
    game.stageGeometry.floorTop = 535;
    return;
  }
  game.stageGeometry.phase += deltaTime;
  for (const section of game.stageGeometry.shiftingSections) {
    section.y =
      section.baseY +
      Math.sin(game.stageGeometry.phase * 0.75) * section.range;
  }
  for (const platform of game.movingPlatforms) {
    platform.x =
      platform.baseX +
      Math.sin(game.stageGeometry.phase * platform.speed) * platform.rangeX;
  }
  for (const obstacle of game.movingObstacles) {
    obstacle.y =
      obstacle.baseY +
      Math.sin(game.stageGeometry.phase * obstacle.speed) * obstacle.rangeY;
  }
  room.floorTop =
    535 +
    Math.round(Math.sin(game.stageGeometry.phase * 0.55) * 8);
  game.stageGeometry.floorTop = room.floorTop;
}

function drawLevel2Environment() {
  if (game.level !== 2) {
    return;
  }

  context.fillStyle = "rgba(119, 183, 177, 0.10)";
  context.fillRect(room.left, 92, room.right - room.left, 6);
  context.fillStyle = palette.cyan;
  context.font = "700 10px 'DM Mono', monospace";
  context.textAlign = "left";
  context.fillText("SHIFTING STAGE GEOMETRY", room.left + 12, 118);
  context.fillStyle = palette.amber;
  context.fillText("ROUTE: START → PLATFORM → TARGET", 800, 118);

  for (const section of game.stageGeometry.shiftingSections) {
    context.fillStyle = "#345052";
    roundedRect(
      context,
      section.x,
      section.y,
      section.width,
      section.height,
      6,
    );
    context.fill();
    context.strokeStyle = palette.cyan;
    context.lineWidth = 2;
    context.stroke();
  }

  for (const platform of game.movingPlatforms) {
    context.fillStyle = "#335c5c";
    roundedRect(context, platform.x, platform.y,
      platform.width, platform.height, 6);
    context.fill();
    context.fillStyle = palette.cyan;
    context.fillRect(platform.x + 12, platform.y + 6, 12, 3);
  }

  for (const obstacle of game.movingObstacles) {
    context.fillStyle = "#513c38";
    roundedRect(context, obstacle.x, obstacle.y,
      obstacle.width, obstacle.height, 7);
    context.fill();
    context.strokeStyle = "#d86d62";
    context.setLineDash([6, 6]);
    context.stroke();
    context.setLineDash([]);
  }
}

function updateDominoPhysics(deltaTime) {
  for (const domino of game.dominoes) {
    if (!domino.placed || !domino.falling) {
      continue;
    }
    domino.fallVelocity += 2.8 * Math.min(deltaTime, 0.05);
    domino.fallAngle += domino.fallVelocity * deltaTime * 7.5;
    if (domino.fallAngle >= Math.PI / 2) {
      domino.fallAngle = Math.PI / 2;
      domino.restAngle = domino.fallAngle;
      domino.fallVelocity = 0;
      domino.setState("activated");
      domino.rotation = domino.restAngle;
      activateNeighborDominoes(domino);
    }
  }
}

function activateDomino(domino) {
  if (!domino?.placed || game.activatedDominoIds.has(domino.id)) {
    return;
  }
  game.activatedDominoIds.add(domino.id);
  game.reactionSequence.push(domino.id);
  domino.fallAngle = domino.rotation;
  domino.fallVelocity = 0;
  domino.setState("falling");
  game.chainActive = true;
  playTone(260 + game.reactionSequence.length * 28, 0.10);
  emitParticles(domino.x, domino.y, 8);
}

function readStoredValue(key) {
  try {
    return window.localStorage.getItem(key);
  } catch (error) {
    console.warn(`Unable to read local storage key "${key}".`, error);
    return null;
  }
}

function writeStoredValue(key, value) {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch (error) {
    console.warn(`Unable to save local storage key "${key}".`, error);
    return false;
  }
}

function storedScore(key) {
  const score = Number(readStoredValue(key));
  return Number.isSafeInteger(score) && score > 0 ? score : 0;
}

function loadProgress() {
  game.progress.level2Unlocked =
    readStoredValue("dominoReactor.level2Unlocked") === "true";
  game.progress.level1BestScore = storedScore("dominoReactor.level1BestScore");
  game.progress.level2BestScore = storedScore("dominoReactor.level2BestScore");
}

function loadSettings() {
  const sound = readStoredValue("dominoReactor.sound");
  const reducedMotion = readStoredValue("dominoReactor.reducedMotion");
  if (sound !== null) {
    game.settings.sound = sound === "true";
  }
  if (reducedMotion !== null) {
    game.settings.reducedMotion = reducedMotion === "true";
  }
}

function recordBestScore(level, score) {
  const key = `dominoReactor.level${level}BestScore`;
  const property = `level${level}BestScore`;
  const bestScore = Math.max(game.progress[property], score);
  game.progress[property] = bestScore;
  writeStoredValue(key, String(bestScore));
}

loadProgress();
loadSettings();

function updateTargetActivation() {
  if (game.targetActivated || game.completionTriggered) {
    return;
  }

  const targetX = 1075;
  const targetY = 440;
  const reachedTarget = game.dominoes.some(
    (domino) =>
      domino.placed &&
      domino.state === "activated" &&
      Math.hypot(domino.x - targetX, domino.y - targetY) <= 150,
  );

  if (!reachedTarget) {
    return;
  }

  game.targetActivated = true;
  game.targetStatus = "ACTIVE";
  game.completionTriggered = true;
  playTone(620, 0.28);
  emitParticles(targetX, targetY, 32);
  game.tutorialStep = 5;
  game.score = Math.max(
    100,
    1000 - (game.attempts - 1) * 100 - game.dominoCount * 25,
  );
  recordBestScore(game.level, game.score);
  if (game.level === 1) {
    game.progress.level2Unlocked = true;
    writeStoredValue("dominoReactor.level1Completed", "true");
    writeStoredValue("dominoReactor.level2Unlocked", "true");
    writeStoredValue("dominoReactor.level1Score", String(game.score));
  } else {
    writeStoredValue("dominoReactor.level2Completed", "true");
    writeStoredValue("dominoReactor.level2Score", String(game.score));
  }
  announceStatus(`Level ${game.level} complete. Score ${game.score}.`);
  window.setTimeout(() => {
    if (game.targetActivated) {
      game.state = "complete";
    }
  }, 600);
}

function activateNeighborDominoes(domino) {
  const connected = game.dominoes
    .filter((candidate) =>
      candidate.placed &&
      candidate.id !== domino.id &&
      !game.activatedDominoIds.has(candidate.id),
    )
    .sort((first, second) =>
      Math.hypot(first.x - domino.x, first.y - domino.y) -
      Math.hypot(second.x - domino.x, second.y - domino.y),
    );

  for (const neighbor of connected) {
    const distance = Math.hypot(
      neighbor.x - domino.x,
      neighbor.y - domino.y,
    );
    if (distance <= 118) {
      activateDomino(neighbor);
      break;
    }
  }
}

function drawTutorial() {
  if (game.state !== "playing" || game.tutorialStep > 5) {
    return;
  }

  const instructions = [
    "01  Select a domino from the rack",
    "02  Drag it into the playable room",
    "03  Press R to rotate before placement",
    "04  Arrange several dominoes together",
    "05  Press F or Space to start",
    "06  Reach the target with the chain",
  ];

  context.fillStyle = "rgba(16, 24, 32, 0.92)";
  roundedRect(context, 94, 218, 270, 92, 8);
  context.fill();
  context.strokeStyle = "rgba(242, 184, 75, 0.30)";
  context.lineWidth = 1;
  context.stroke();
  context.fillStyle = palette.amber;
  context.font = "700 9px 'DM Mono', monospace";
  context.textAlign = "left";
  context.fillText("GUIDED TRAINING", 112, 240);
  context.fillStyle = palette.cream;
  context.font = "600 11px 'DM Mono', monospace";
  context.fillText(instructions[game.tutorialStep], 112, 270);
  context.fillStyle = palette.muted;
  context.font = "9px 'DM Mono', monospace";
  context.fillText(
    `STEP ${game.tutorialStep + 1} / ${instructions.length}`,
    112,
    292,
  );
}

function drawPlacementPreview() {
  if (!game.dragPreview) {
    return;
  }

  const preview = game.dragPreview;
  context.save();
  context.translate(preview.x, preview.y);
  context.rotate(preview.rotation);
  context.fillStyle = preview.valid
    ? "rgba(119, 183, 177, 0.68)"
    : "rgba(216, 109, 98, 0.72)";
  context.strokeStyle = preview.valid
    ? "rgba(119, 183, 177, 1)"
    : "rgba(216, 109, 98, 1)";
  context.lineWidth = 2;
  context.setLineDash([7, 5]);
  roundedRect(context, -34, -9, 68, 18, 5);
  context.fill();
  context.stroke();
  context.setLineDash([]);
  context.restore();

  context.fillStyle = preview.valid ? palette.cyan : "#d86d62";
  context.font = "700 10px 'DM Mono', monospace";
  context.textAlign = "center";
  context.fillText(
    preview.valid ? "VALID POSITION" : preview.error,
    preview.x,
    preview.y - 24,
  );
}

const buttons = [];

function clearButtons() {
  buttons.length = 0;
}

function addButton(id, x, y, width, height, label, tone = "amber") {
  buttons.push({ id, x, y, width, height, label, tone });
}

function drawPanel(x, y, width, height, radius = 12) {
  context.save();
  context.shadowColor = "rgba(0, 0, 0, 0.34)";
  context.shadowBlur = 24;
  context.fillStyle = "rgba(16, 24, 32, 0.94)";
  roundedRect(context, x, y, width, height, radius);
  context.fill();
  context.restore();
  context.strokeStyle = "rgba(169, 186, 176, 0.22)";
  context.lineWidth = 2;
  roundedRect(context, x, y, width, height, radius);
  context.stroke();
}

function drawButton(button) {
  const isAmber = button.tone === "amber";
  context.fillStyle = isAmber ? palette.amber : "rgba(38, 56, 58, 0.96)";
  roundedRect(context, button.x, button.y, button.width, button.height, 7);
  context.fill();
  if (!isAmber) {
    context.strokeStyle = "rgba(169, 186, 176, 0.38)";
    context.lineWidth = 1;
    context.stroke();
  }
  context.fillStyle = isAmber ? palette.dark : palette.cream;
  context.font = "700 13px 'DM Mono', monospace";
  context.textAlign = "center";
  context.fillText(button.label, button.x + button.width / 2, button.y + 28);
  if (button.id === game.focusedButtonId) {
    context.strokeStyle = palette.cyan;
    context.lineWidth = 3;
    roundedRect(
      context,
      button.x - 3,
      button.y - 3,
      button.width + 6,
      button.height + 6,
      9,
    );
    context.stroke();
  }
}

function drawMainMenu() {
  clearButtons();
  context.fillStyle = "rgba(10, 17, 20, 0.82)";
  context.fillRect(0, 0, game.width, game.height);

  drawPanel(430, 128, 420, 430, 14);
  context.fillStyle = palette.amber;
  context.font = "700 12px 'DM Mono', monospace";
  context.textAlign = "center";
  context.fillText("PUZZLE SYSTEM", 640, 178);
  context.fillStyle = palette.cream;
  context.font = "700 38px 'Space Grotesk', sans-serif";
  context.fillText("DOMINO", 640, 226);
  context.fillStyle = palette.amber;
  context.fillText("REACTOR", 640, 266);
  context.fillStyle = palette.muted;
  context.font = "12px 'DM Mono', monospace";
  context.fillText("ARRANGE  ·  CONNECT  ·  IGNITE", 640, 302);

  addButton("start", 500, 336, 280, 44, "START GAME");
  addButton("levels", 500, 392, 280, 44, "LEVEL SELECTION", "dark");
  addButton("settings", 500, 448, 280, 44, "SETTINGS", "dark");

  for (const button of buttons) {
    drawButton(button);
  }
  context.fillStyle = palette.muted;
  context.font = "10px 'DM Mono', monospace";
  context.fillText("TRAINING BUILD / LV.01", 640, 526);
}

function drawLevelSelection() {
  clearButtons();
  const level2Unlocked = game.progress.level2Unlocked;
  context.fillStyle = "rgba(10, 17, 20, 0.88)";
  context.fillRect(0, 0, game.width, game.height);
  drawPanel(340, 116, 600, 460);

  context.fillStyle = palette.cream;
  context.font = "700 26px 'Space Grotesk', sans-serif";
  context.textAlign = "center";
  context.fillText("LEVEL SELECTION", 640, 174);

  context.strokeStyle = "rgba(242, 184, 75, 0.42)";
  context.lineWidth = 2;
  roundedRect(context, 400, 205, 480, 112, 8);
  context.stroke();
  context.fillStyle = palette.amber;
  context.font = "700 12px 'DM Mono', monospace";
  context.fillText("01", 640, 232);
  context.fillStyle = palette.cream;
  context.font = "700 20px 'Space Grotesk', sans-serif";
  context.fillText("DOMINO TRAINING ROOM", 640, 270);
  context.fillStyle = palette.muted;
  context.font = "11px 'DM Mono', monospace";
  const bestLevel1 = game.progress.level1BestScore;
  context.fillText(
    `BEGINNER · BEST ${bestLevel1 ? String(bestLevel1).padStart(4, "0") : "—"}`,
    640,
    298,
  );

  context.fillStyle = "rgba(169, 186, 176, 0.08)";
  roundedRect(context, 400, 337, 480, 112, 8);
  context.fill();
  context.fillStyle = level2Unlocked ? palette.amber : palette.muted;
  context.font = "700 12px 'DM Mono', monospace";
  context.fillText("02", 640, 364);
  context.font = "700 18px 'Space Grotesk', sans-serif";
  context.fillText(level2Unlocked ? "LEVEL 2 UNLOCKED" : "LEVEL LOCKED", 640, 402);
  context.font = "11px 'DM Mono', monospace";
  context.fillText(
    `${level2Unlocked ? "READY" : "COMPLETE LEVEL 1 TO UNLOCK"} · BEST ${
      game.progress.level2BestScore
        ? String(game.progress.level2BestScore).padStart(4, "0")
        : "—"
    }`,
    640,
    430,
  );

  addButton("level1", 500, 474, 280, 44, "SELECT LEVEL 1");
  if (level2Unlocked) {
    addButton("level2", 500, 530, 280, 44, "SELECT LEVEL 2", "dark");
  } else {
    addButton("back", 560, 530, 160, 36, "BACK", "dark");
  }
  for (const button of buttons) {
    drawButton(button);
  }
}

function drawSettings() {
  clearButtons();
  context.fillStyle = "rgba(10, 17, 20, 0.88)";
  context.fillRect(0, 0, game.width, game.height);
  drawPanel(420, 152, 440, 390);

  context.fillStyle = palette.cream;
  context.font = "700 26px 'Space Grotesk', sans-serif";
  context.textAlign = "center";
  context.fillText("SETTINGS", 640, 208);

  addButton("toggleSound", 500, 252, 280, 44,
    `SOUND: ${game.settings.sound ? "ON" : "OFF"}`, "dark");
  addButton("toggleMotion", 500, 308, 280, 44,
    `REDUCED MOTION: ${game.settings.reducedMotion ? "ON" : "OFF"}`, "dark");
  addButton("back", 560, 436, 160, 36, "BACK", "amber");
  for (const button of buttons) {
    drawButton(button);
  }
}

function drawPauseMenu() {
  clearButtons();
  context.fillStyle = "rgba(10, 17, 20, 0.78)";
  context.fillRect(0, 0, game.width, game.height);
  drawPanel(460, 176, 360, 340);

  context.fillStyle = palette.cream;
  context.font = "700 28px 'Space Grotesk', sans-serif";
  context.textAlign = "center";
  context.fillText("PAUSED", 640, 234);
  context.fillStyle = palette.muted;
  context.font = "11px 'DM Mono', monospace";
  context.fillText("SYSTEM HOLD ACTIVE", 640, 260);

  addButton("resume", 520, 296, 240, 44, "RESUME");
  addButton("restart", 520, 352, 240, 44, "RESTART", "dark");
  addButton("menu", 520, 408, 240, 44, "MAIN MENU", "dark");
  addButton("tutorial", 520, 464, 240, 36, "RESTART TUTORIAL", "dark");
  for (const button of buttons) {
    drawButton(button);
  }
}

function drawHud() {
  context.fillStyle = "rgba(16, 24, 32, 0.92)";
  context.fillRect(94, 112, 1092, 58);
  context.strokeStyle = "rgba(169, 186, 176, 0.24)";
  context.lineWidth = 1;
  context.strokeRect(94, 112, 1092, 58);

  context.textAlign = "left";
  context.fillStyle = palette.muted;
  context.font = "10px 'DM Mono', monospace";
  context.fillText("CURRENT LEVEL", 116, 134);
  context.fillStyle = palette.cream;
  context.font = "700 14px 'DM Mono', monospace";
  context.fillText(
    game.level === 2 ? "02 · FROZEN REACTOR" : "01 · TRAINING ROOM",
    116,
    156,
  );

  context.textAlign = "center";
  context.fillStyle = palette.muted;
  context.font = "10px 'DM Mono', monospace";
  context.fillText("DOMINOES", 640, 134);
  context.fillStyle = palette.amber;
  context.font = "700 14px 'DM Mono', monospace";
  context.fillText(`${game.dominoCount} / ${game.dominoLimit}`, 640, 156);

  context.textAlign = "right";
  context.fillStyle = palette.muted;
  context.font = "10px 'DM Mono', monospace";
  context.fillText("TARGET STATUS", 1164, 134);
  context.fillStyle =
    game.targetStatus === "ACTIVE" ? palette.amber : palette.cyan;
  context.font = "700 14px 'DM Mono', monospace";
  context.fillText(game.targetStatus, 1164, 156);

  addButton("pauseHud", 1130, 64, 56, 28, "Ⅱ", "dark");
  drawButton(buttons[buttons.length - 1]);

  context.textAlign = "left";
  context.fillStyle = "rgba(239, 240, 218, 0.74)";
  context.font = "11px 'DM Mono', monospace";
  context.fillText("SELECT · PLACE · ROTATE · IGNITE", 116, 198);
  context.textAlign = "right";
  context.fillText(`ATTEMPTS ${String(game.attempts).padStart(2, "0")}`, 1164, 198);

  const selected = game.dominoes.find(
    (domino) => domino.id === game.selectedDominoId,
  );
  context.textAlign = "left";
  context.fillStyle = palette.muted;
  context.font = "9px 'DM Mono', monospace";
  context.fillText(
    `SELECTED ${selected ? selected.id.replace("domino-", "#") : "NONE"}`,
    116,
    224,
  );
  context.textAlign = "center";
  context.fillText(
    `CHAIN ${game.reactionSequence.length} / ${game.dominoes.filter((domino) => domino.placed).length}`,
    640,
    224,
  );
  context.textAlign = "left";
  context.fillText(
    game.level === 2
      ? "OBJECTIVE · ACTIVATE TARGET BEFORE TIME EXPIRES"
      : "OBJECTIVE · CONNECT THE DOMINOES TO THE TARGET",
    116,
    250,
  );

  if (game.level === 2) {
    const seconds = Math.ceil(game.countdownRemaining);
    context.fillStyle =
      seconds <= 10 ? "#d86d62" : palette.amber;
    context.font = "700 18px 'DM Mono', monospace";
    context.textAlign = "right";
    context.fillText(
      `TIME ${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`,
      1164,
      224,
    );
  }
}

function drawEndScreen(type) {
  clearButtons();
  const isComplete = type === "complete";
  context.fillStyle = "rgba(10, 17, 20, 0.88)";
  context.fillRect(0, 0, game.width, game.height);
  drawPanel(430, 176, 420, 368);

  context.fillStyle = isComplete ? palette.amber : "#d86d62";
  context.font = "700 12px 'DM Mono', monospace";
  context.textAlign = "center";
  context.fillText(isComplete ? "REACTOR ACTIVATED" : "CHAIN INTERRUPTED", 640, 224);
  context.fillStyle = palette.cream;
  context.font = "700 30px 'Space Grotesk', sans-serif";
  context.fillText(isComplete ? "LEVEL COMPLETE" : "TRY AGAIN", 640, 268);
  context.fillStyle = palette.muted;
  context.font = "12px 'DM Mono', monospace";
  context.fillText(
    isComplete
      ? `SCORE · ${String(game.score).padStart(4, "0")}  ·  ATTEMPTS · ${String(game.attempts).padStart(2, "0")}`
      : "REBUILD THE REACTION",
    640,
    300,
  );

  addButton(isComplete ? "continue" : "retry", 500, 336, 280, 44,
    isComplete ? "CONTINUE" : "RETRY");
  addButton("restart", 500, 392, 280, 44, "RESTART", "dark");
  addButton("menu", 500, 448, 280, 44, "MAIN MENU", "dark");
  for (const button of buttons) {
    drawButton(button);
  }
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
  drawLevel2Environment();
  drawParticles();

  if (
    game.state === "playing" ||
    game.state === "paused" ||
    game.state === "complete" ||
    game.state === "gameover"
  ) {
    drawDominoRack();
    for (const domino of game.dominoes) {
      if (domino.placed) {
        domino.render(context);
      }
    }
    drawPlacementPreview();
    drawTutorial();
  }

  if (game.state === "menu") {
    drawMainMenu();
  } else if (game.state === "levels") {
    drawLevelSelection();
  } else if (game.state === "settings") {
    drawSettings();
  } else if (game.state === "paused") {
    drawHud();
    drawPauseMenu();
  } else if (game.state === "complete") {
    drawHud();
    drawEndScreen("complete");
  } else if (game.state === "gameover") {
    drawHud();
    drawEndScreen("gameover");
  } else {
    clearButtons();
    drawHud();
  }
}

function playTone(frequency, duration = 0.08) {
  if (!game.settings.sound) {
    return;
  }
  try {
    if (!game.audioContext) {
      game.audioContext = new AudioContext();
    }
    const oscillator = game.audioContext.createOscillator();
    const gain = game.audioContext.createGain();
    oscillator.frequency.value = frequency;
    oscillator.type = "sine";
    gain.gain.setValueAtTime(0.025, game.audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      game.audioContext.currentTime + duration,
    );
    oscillator.connect(gain);
    gain.connect(game.audioContext.destination);
    oscillator.start();
    oscillator.stop(game.audioContext.currentTime + duration);
  } catch {
    // Browser autoplay restrictions can safely disable one-off tones.
  }
}

function emitParticles(x, y, count = 10) {
  if (game.settings.reducedMotion) {
    return;
  }
  for (let index = 0; index < count; index += 1) {
    game.particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 90,
      vy: -30 - Math.random() * 80,
      life: 0.7,
      size: 2 + Math.random() * 3,
    });
  }
  if (game.particles.length > 80) {
    game.particles.splice(0, game.particles.length - 80);
  }
}

function updateParticles(deltaTime) {
  if (game.settings.reducedMotion) {
    game.particles = [];
    return;
  }
  for (const particle of game.particles) {
    particle.life -= deltaTime;
    particle.x += particle.vx * deltaTime;
    particle.y += particle.vy * deltaTime;
    particle.vy += 120 * deltaTime;
  }
  game.particles = game.particles.filter((particle) => particle.life > 0);
}

function drawParticles() {
  for (const particle of game.particles) {
    context.globalAlpha = Math.min(1, particle.life * 2);
    context.fillStyle = palette.amber;
    context.fillRect(
      particle.x,
      particle.y,
      particle.size,
      particle.size,
    );
  }
  context.globalAlpha = 1;
}

function updateCountdown(deltaTime) {
  if (
    game.level !== 2 ||
    game.state !== "playing" ||
    !game.countdownActive
  ) {
    return;
  }

  game.countdownRemaining = Math.max(
    0,
    game.countdownRemaining - deltaTime,
  );
  if (game.countdownRemaining <= 0 && game.state === "playing") {
    game.countdownActive = false;
    game.targetStatus = "TIMEOUT";
    game.state = "gameover";
    announceStatus("Time expired. The chain was interrupted.");
  }
}

let previousTime = 0;

function startLevel2() {
  startLevel(2);
}

function startLevel(level = 1) {
  game.level = level;
  resetGameplayState();
  game.state = "playing";
  game.levelAttempts[level] += 1;
  game.attempts = game.levelAttempts[level];
  canvas.focus();
  announceStatus(`Level ${level} started. Place dominoes and connect the chain.`);
}

function resetGameplayState() {
  game.dominoCount = 0;
  game.targetStatus = "STANDBY";
  game.targetActivated = false;
  game.completionTriggered = false;
  game.reactionSequence = [];
  game.activatedDominoIds = new Set();
  game.undoHistory = [];
  game.redoHistory = [];
  game.chainActive = false;
  game.draggingDomino = null;
  game.dragSnapshot = null;
  game.dragPreview = null;
  game.selectedDominoId = null;
  game.particles = [];
  game.collisionContacts.clear();
  game.invalidPlacement = false;
  game.score = 0;
  game.tutorialStep = 0;
  game.countdownRemaining = game.countdownDuration;
  game.countdownActive = game.level === 2;
  for (const domino of game.dominoes) {
    domino.placed = false;
    domino.rotation = 0;
    domino.fallAngle = 0;
    domino.fallVelocity = 0;
    domino.setState("inactive");
  }
  game.stageGeometry.phase = 0;
  for (const section of game.stageGeometry.shiftingSections) {
    section.y = section.baseY;
  }
  for (const platform of game.movingPlatforms) {
    platform.x = platform.baseX;
  }
  for (const obstacle of game.movingObstacles) {
    obstacle.y = obstacle.baseY;
  }
  room.floorTop = 535;
  game.stageGeometry.floorTop = 535;
}

function restartLevel() {
  resetGameplayState();
  game.levelAttempts[game.level] += 1;
  game.attempts = game.levelAttempts[game.level];
  game.state = "playing";
  canvas.focus();
  announceStatus("Level restarted.");
}

function canvasPoint(event) {
  const bounds = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - bounds.left) / bounds.width) * game.width,
    y: ((event.clientY - bounds.top) / bounds.height) * game.height,
  };
}

function cancelDominoDrag() {
  const domino = game.draggingDomino;
  const snapshot = game.dragSnapshot;
  if (!domino || !snapshot) {
    return;
  }

  domino.x = snapshot.x;
  domino.y = snapshot.y;
  domino.rotation = snapshot.rotation;
  domino.placed = snapshot.placed;
  domino.setState(snapshot.state);
  game.dominoCount = game.dominoes.filter((item) => item.placed).length;
  game.selectedDominoId = null;
  game.draggingDomino = null;
  game.dragSnapshot = null;
  game.dragPreview = null;
}

function handleAction(id) {
  if (id === "start" || id === "level1") {
    startLevel();
  } else if (id === "level2") {
    startLevel2();
  } else if (id === "levels") {
    game.previousState = "menu";
    game.state = "levels";
    announceStatus("Level selection.");
  } else if (id === "settings") {
    game.previousState = "menu";
    game.state = "settings";
    announceStatus("Settings.");
  } else if (id === "back") {
    game.state = "menu";
    announceStatus("Main menu.");
  } else if (id === "toggleSound") {
    game.settings.sound = !game.settings.sound;
    writeStoredValue("dominoReactor.sound", String(game.settings.sound));
    announceStatus(`Sound ${game.settings.sound ? "on" : "off"}.`);
  } else if (id === "toggleMotion") {
    game.settings.reducedMotion = !game.settings.reducedMotion;
    writeStoredValue(
      "dominoReactor.reducedMotion",
      String(game.settings.reducedMotion),
    );
    announceStatus(
      `Reduced motion ${game.settings.reducedMotion ? "on" : "off"}.`,
    );
  } else if (id === "pauseHud") {
    game.previousState = "playing";
    game.state = "paused";
    announceStatus("Game paused.");
  } else if (id === "resume") {
    game.state = "playing";
    announceStatus("Game resumed.");
  } else if (id === "restart") {
    restartLevel();
  } else if (id === "retry") {
    restartLevel();
  } else if (id === "continue") {
    game.state = "levels";
  } else if (id === "menu") {
    game.state = "menu";
    announceStatus("Main menu.");
  } else if (id === "tutorial") {
    game.tutorialStep = 0;
    game.state = "playing";
    announceStatus("Tutorial restarted.");
  }
}

function moveButtonFocus(direction) {
  if (buttons.length === 0) {
    return;
  }
  const currentIndex = buttons.findIndex(
    (button) => button.id === game.focusedButtonId,
  );
  const nextIndex =
    (currentIndex + direction + buttons.length) % buttons.length;
  game.focusedButtonId = buttons[nextIndex].id;
  announceStatus(buttons[nextIndex].label);
}

function cycleSelectedDomino(direction) {
  if (game.dominoes.length === 0) {
    return false;
  }
  const currentIndex = game.dominoes.findIndex(
    (domino) => domino.id === game.selectedDominoId,
  );
  const nextIndex = currentIndex < 0
    ? direction > 0 ? 0 : game.dominoes.length - 1
    : (currentIndex + direction + game.dominoes.length) %
      game.dominoes.length;
  const current = game.dominoes[currentIndex];
  if (current?.state === "selected") {
    current.setState("inactive");
  }
  const next = game.dominoes[nextIndex];
  next.setState("selected");
  game.selectedDominoId = next.id;
  if (next.placed) {
    game.dragPreview = null;
  } else {
    const x = 220;
    const y = 360;
    const error = getPlacementError(x, y, next.id);
    game.dragPreview = {
      x,
      y,
      rotation: next.rotation,
      valid: error === null,
      error,
    };
  }
  return true;
}

canvas.addEventListener("pointerdown", (event) => {
  if (game.state !== "playing" || game.chainActive) {
    return;
  }

  const point = canvasPoint(event);
  let selected = [...game.dominoes]
    .reverse()
    .find((domino) => domino.placed && domino.containsPoint(point.x, point.y));

  if (!selected) {
    const rackDominoes = game.dominoes.filter((domino) => !domino.placed);
    const rackIndex = rackDominoes.findIndex((domino, index) => {
      const x = 154 + (index % 7) * 58;
      const y = 478 + Math.floor(index / 7) * 26;
      return (
        point.x >= x - 34 &&
        point.x <= x + 34 &&
        point.y >= y - 9 &&
        point.y <= y + 9
      );
    });
    if (rackIndex >= 0) {
      selected = rackDominoes[rackIndex];
    }
  }

  if (!selected) {
    return;
  }

  game.dragSnapshot = {
    x: selected.x,
    y: selected.y,
    rotation: selected.rotation,
    placed: selected.placed,
    state: selected.state,
  };
  selected.setState("selected");
  game.selectedDominoId = selected.id;
  game.draggingDomino = selected;
  canvas.setPointerCapture(event.pointerId);
  announceStatus(`Domino ${selected.id.replace("domino-", "")} selected.`);
  game.invalidPlacement = false;
  if (game.tutorialStep === 0) {
    game.tutorialStep = 1;
  }
  game.dragPreview = {
    x: point.x,
    y: point.y,
    rotation: selected.rotation,
    valid: isValidRoomPosition(point.x, point.y, selected.id),
    error: getPlacementError(point.x, point.y, selected.id),
  };
});

canvas.addEventListener("pointermove", (event) => {
  if (game.state !== "playing" || !game.draggingDomino) {
    return;
  }
  const point = canvasPoint(event);
  game.dragPreview = {
    x: point.x,
    y: point.y,
    rotation: game.draggingDomino.rotation,
    valid: isValidRoomPosition(
      point.x,
      point.y,
      game.draggingDomino.id,
    ),
    error: getPlacementError(
      point.x,
      point.y,
      game.draggingDomino.id,
    ),
  };
});

canvas.addEventListener("pointerup", (event) => {
  const point = canvasPoint(event);

  if (game.state === "playing" && game.draggingDomino) {
    const valid = isValidRoomPosition(
      point.x,
      point.y,
      game.draggingDomino.id,
    );
    game.invalidPlacement = !valid;
    if (valid) {
      if (placeDominoAt(game.draggingDomino, point.x, point.y)) {
        recordUndoSnapshot(game.draggingDomino, game.dragSnapshot);
      }
    } else {
      announceStatus(
        getPlacementError(point.x, point.y, game.draggingDomino.id) ??
          "Invalid domino placement.",
      );
      cancelDominoDrag();
    }
    game.draggingDomino = null;
    game.dragSnapshot = null;
    game.dragPreview = null;
    return;
  }

  const button = buttons.find(
    (item) =>
      point.x >= item.x &&
      point.x <= item.x + item.width &&
      point.y >= item.y &&
      point.y <= item.y + item.height,
  );
  if (button) {
    handleAction(button.id);
  }
});

canvas.addEventListener("pointercancel", () => {
  const wasDragging = Boolean(game.draggingDomino);
  cancelDominoDrag();
  if (wasDragging) {
    announceStatus("Domino placement canceled.");
  }
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && game.state === "playing") {
    cancelDominoDrag();
    game.state = "paused";
    announceStatus("Game paused because the page became inactive.");
  }
});

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (event.key === "Escape" || key === "p") {
    event.preventDefault();
    if (game.state === "playing") {
      cancelDominoDrag();
      game.state = "paused";
      announceStatus("Game paused.");
    } else if (game.state === "paused") {
      game.state = "playing";
      announceStatus("Game resumed.");
    }
  }

  if (game.state !== "playing" && buttons.length > 0) {
    if (key === "arrowdown" || key === "arrowright") {
      event.preventDefault();
      moveButtonFocus(1);
      return;
    }
    if (key === "arrowup" || key === "arrowleft") {
      event.preventDefault();
      moveButtonFocus(-1);
      return;
    }
    if (key === "enter" || event.code === "Space") {
      const focusedButton = buttons.find(
        (button) => button.id === game.focusedButtonId,
      );
      if (focusedButton) {
        event.preventDefault();
        handleAction(focusedButton.id);
        return;
      }
    }
  }

  if (game.state !== "playing") {
    return;
  }

  if (key === "delete" || key === "backspace") {
    event.preventDefault();
  }

  if ((event.ctrlKey || event.metaKey) && key === "z") {
    event.preventDefault();
    if (event.shiftKey) {
      redoLastDominoAction();
    } else {
      undoLastDominoAction();
    }
    return;
  }
  if ((event.ctrlKey || event.metaKey) && key === "y") {
    event.preventDefault();
    redoLastDominoAction();
    return;
  }

  if (
    game.chainActive &&
    (
      ["tab", "arrowup", "arrowdown", "arrowleft", "arrowright",
        "enter", "r", "f", "delete", "backspace"].includes(key) ||
      event.code === "Space"
    )
  ) {
    event.preventDefault();
    announceStatus("Domino layout is locked while the chain is running.");
    return;
  }

  if (key === "tab" && !game.chainActive &&
      cycleSelectedDomino(event.shiftKey ? -1 : 1)) {
    event.preventDefault();
    const selectedDomino = game.dominoes.find(
      (domino) => domino.id === game.selectedDominoId,
    );
    announceStatus(
      `Domino ${selectedDomino.id.replace("domino-", "")} selected.`,
    );
    return;
  }

  const selected = game.draggingDomino ??
    game.dominoes.find((domino) => domino.id === game.selectedDominoId);
  if (!selected) {
    return;
  }

  if (
    !game.chainActive &&
    ["arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)
  ) {
    event.preventDefault();
    const step = event.shiftKey ? 40 : 12;
    const movement = {
      arrowup: { x: 0, y: -step },
      arrowdown: { x: 0, y: step },
      arrowleft: { x: -step, y: 0 },
      arrowright: { x: step, y: 0 },
    }[key];
    const currentPosition = selected.placed
      ? selected
      : game.dragPreview ?? { x: 220, y: 360 };
    const nextPosition = {
      x: currentPosition.x + movement.x,
      y: currentPosition.y + movement.y,
    };
    const error = getPlacementError(
      nextPosition.x,
      nextPosition.y,
      selected.id,
    );
    if (error === null) {
      if (selected.placed) {
        recordUndoSnapshot(selected, selected);
        selected.x = nextPosition.x;
        selected.y = nextPosition.y;
        announceStatus("Selected domino moved.");
      } else {
        game.dragPreview = {
          ...game.dragPreview,
          ...nextPosition,
          rotation: selected.rotation,
          valid: true,
          error: null,
        };
        announceStatus("Placement preview moved. Press Enter to place.");
      }
    } else {
      if (!selected.placed && game.dragPreview) {
        game.dragPreview = {
          ...game.dragPreview,
          ...nextPosition,
          rotation: selected.rotation,
          valid: false,
          error,
        };
      }
      announceStatus(error);
    }
    return;
  }

  if (key === "enter" && !selected.placed && game.dragPreview) {
    event.preventDefault();
    if (game.dragPreview.valid) {
      const snapshot = {
        x: selected.x,
        y: selected.y,
        rotation: selected.rotation,
        placed: selected.placed,
      };
      if (placeDominoAt(selected, game.dragPreview.x, game.dragPreview.y)) {
        recordUndoSnapshot(selected, snapshot);
        game.dragPreview = null;
      }
    } else {
      announceStatus(game.dragPreview.error);
    }
    return;
  }

  if (key === "f" || event.code === "Space") {
    event.preventDefault();
    if (selected.placed) {
      if (game.draggingDomino) {
        cancelDominoDrag();
      }
      activateDomino(selected);
      announceStatus("Chain reaction started.");
      if (game.tutorialStep === 3) {
        game.tutorialStep = 4;
      }
    }
  }

  if (key === "r" && !event.repeat) {
    event.preventDefault();
    recordUndoSnapshot(selected, selected);
    selected.rotation = (selected.rotation + Math.PI / 2) % (Math.PI * 2);
    if (game.tutorialStep === 1) {
      game.tutorialStep = 2;
    }
    if (game.dragPreview) {
      game.dragPreview.rotation = selected.rotation;
      game.dragPreview.error = getPlacementError(
        game.dragPreview.x,
        game.dragPreview.y,
        selected.id,
      );
      game.dragPreview.valid = game.dragPreview.error === null;
    }
    announceStatus("Selected domino rotated.");
  }

  if (key === "delete" || key === "backspace") {
    if (!selected.placed) {
      announceStatus("Selected domino is already in the rack.");
      return;
    }
    recordUndoSnapshot(selected, selected);
    selected.placed = false;
    selected.setState("inactive");
    game.selectedDominoId = null;
    game.draggingDomino = null;
    game.dragPreview = null;
    game.dominoCount = game.dominoes.filter(
      (domino) => domino.placed,
    ).length;
    announceStatus("Domino returned to the rack.");
  }
});

function frame(timestamp) {
  const elapsedTime = previousTime === 0
    ? 0
    : Math.max(0, (timestamp - previousTime) / 1000);
  const deltaTime = Math.min(elapsedTime, 0.05);
  previousTime = timestamp;
  game.elapsed += deltaTime;
  updateParticles(deltaTime);
  if (game.state === "playing") {
    detectCollisions();
    updateDominoPhysics(deltaTime);
    updateTargetActivation();
    updateStageGeometry(deltaTime);
    updateCountdown(deltaTime);
  }
  render();
  window.requestAnimationFrame(frame);
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();
window.requestAnimationFrame(frame);
