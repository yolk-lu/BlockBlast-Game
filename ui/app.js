const BOARD_SIZE = 8;

const boardGrid = document.getElementById("boardGrid");
const choicesWrap = document.getElementById("choices");
const scoreValue = document.getElementById("scoreValue");
const placeForm = document.getElementById("placeForm");
const choiceInput = document.getElementById("choiceInput");
const xInput = document.getElementById("xInput");
const yInput = document.getElementById("yInput");
const statusBox = document.getElementById("statusBox");
const modeSelect = document.getElementById("modeSelect");
const apiBaseInput = document.getElementById("apiBaseInput");
const newTurnBtn = document.getElementById("newTurnBtn");
const restartBtn = document.getElementById("restartBtn");

let currentState = null;
let draggingChoiceIndex = null;
let dragHoverCell = null;
let dragGhostEl = null;
const blockColorById = new Map();
let choiceColors = ["", "", ""];
let previousChoicesHadEmpty = false;

const templates = [
    { name: "Dot", cells: [[0, 0]] },
    { name: "Line2", cells: [[0, 0], [1, 0]] },
    { name: "Line3", cells: [[0, 0], [1, 0], [2, 0]] },
    { name: "Line4", cells: [[0, 0], [1, 0], [2, 0], [3, 0]] },
    { name: "Line5", cells: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]] },
    { name: "Square2", cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
    { name: "Square3", cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]] },
    { name: "L3", cells: [[0, 0], [0, 1], [1, 1]] },
    { name: "L4", cells: [[0, 0], [0, 1], [0, 2], [1, 2]] },
    { name: "L5", cells: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]] },
    { name: "T4", cells: [[0, 0], [1, 0], [2, 0], [1, 1]] },
    { name: "Z4", cells: [[0, 0], [1, 0], [1, 1], [2, 1]] }
];

function rotateCells(cells, times) {
    let shape = cells.map(([x, y]) => ({ x, y }));
    const t = ((times % 4) + 4) % 4;

    for (let i = 0; i < t; i++) {
        shape = shape.map((p) => ({ x: p.y, y: -p.x }));
        const minX = Math.min(...shape.map((p) => p.x));
        const minY = Math.min(...shape.map((p) => p.y));
        shape = shape.map((p) => ({ x: p.x - minX, y: p.y - minY }));
        shape.sort((a, b) => (a.y - b.y) || (a.x - b.x));
    }

    return shape.map((p) => [p.x, p.y]);
}

function randomChoice() {
    const t = templates[Math.floor(Math.random() * templates.length)];
    const rot = Math.floor(Math.random() * 4);
    return {
        name: `${t.name}_R${rot}`,
        cells: rotateCells(t.cells, rot)
    };
}

function randomRgbColor() {
  const r = 70 + Math.floor(Math.random() * 156);
  const g = 70 + Math.floor(Math.random() * 156);
  const b = 70 + Math.floor(Math.random() * 156);
  return `rgb(${r}, ${g}, ${b})`;
}

function ensureBlockColor(blockId) {
  const id = Number(blockId);
  if (!blockColorById.has(id)) {
    blockColorById.set(id, randomRgbColor());
  }
  return blockColorById.get(id);
}

function pruneBlockColors(board) {
  const alive = new Set();
  for (const row of board) {
    for (const cell of row) {
      if (cell > 0) {
        alive.add(cell);
      }
    }
  }

  for (const id of blockColorById.keys()) {
    if (!alive.has(id)) {
      blockColorById.delete(id);
    }
  }
}

function detectNewBlockIds(prevBoard, nextBoard) {
  const created = new Set();
  if (!prevBoard || !nextBoard) {
    return created;
  }

  for (let y = 0; y < BOARD_SIZE; y++) {
    for (let x = 0; x < BOARD_SIZE; x++) {
      if (prevBoard[y][x] === 0 && nextBoard[y][x] > 0) {
        created.add(nextBoard[y][x]);
      }
    }
  }
  return created;
}

const LocalEngineAdapter = globalThis.LocalEngineAdapter;
const HttpToolBridgeAdapter = globalThis.HttpToolBridgeAdapter;

if (!LocalEngineAdapter || !HttpToolBridgeAdapter) {
  throw new Error("Adapter scripts were not loaded before app.js.");
}

const localAdapter = new LocalEngineAdapter({
  boardSize: BOARD_SIZE,
  randomChoice
});
const httpAdapter = new HttpToolBridgeAdapter(apiBaseInput.value.trim());

function getAdapter() {
  return modeSelect.value === "http" ? httpAdapter : localAdapter;
}

function ensureAdapterBase() {
  if (modeSelect.value === "http") {
    httpAdapter.setBaseUrl(apiBaseInput.value.trim());
  }
}

function getChoiceByIndex(choiceIndex1Based) {
  if (!currentState || !Array.isArray(currentState.choices)) {
    return null;
  }
  const idx = choiceIndex1Based - 1;
  if (idx < 0 || idx >= currentState.choices.length) {
    return null;
  }
  return currentState.choices[idx];
}

function canPlacePreview(choiceIndex1Based, x, y) {
  const choice = getChoiceByIndex(choiceIndex1Based);
  if (!choice || !Array.isArray(choice.cells) || !Array.isArray(currentState?.board)) {
    return false;
  }

  for (const [dx, dy] of choice.cells) {
    const px = x + dx;
    const py = y + dy;
    if (px < 0 || px >= BOARD_SIZE || py < 0 || py >= BOARD_SIZE) {
      return false;
    }
    if (currentState.board[py][px] !== 0) {
      return false;
    }
  }
  return true;
}

function getChoiceFootprint(choiceIndex1Based, originX, originY) {
  const choice = getChoiceByIndex(choiceIndex1Based);
  if (!choice || !Array.isArray(choice.cells)) {
    return [];
  }

  return choice.cells.map(([dx, dy]) => ({
    x: originX + dx,
    y: originY + dy
  }));
}

function getBoardCell(x, y) {
  return boardGrid.querySelector(`.cell[data-x="${x}"][data-y="${y}"]`);
}

function createDragProxyElement() {
  const proxy = document.createElement("div");
  proxy.className = "drag-proxy";
  document.body.appendChild(proxy);
  return proxy;
}

function showDragGhost(choiceIndex1Based, clientX, clientY) {
  hideDragGhost();

  const choice = getChoiceByIndex(choiceIndex1Based);
  if (!choice || !Array.isArray(choice.cells)) {
    return;
  }

  const color = choiceColors[choiceIndex1Based - 1] || "rgb(56, 66, 63)";
  const maxX = choice.cells.reduce((m, [x]) => Math.max(m, x), 0);
  const maxY = choice.cells.reduce((m, [, y]) => Math.max(m, y), 0);
  const cols = Math.max(1, maxX + 1);
  const rows = Math.max(1, maxY + 1);
  const filled = new Set(choice.cells.map(([x, y]) => `${x},${y}`));

  dragGhostEl = document.createElement("div");
  dragGhostEl.className = "drag-ghost";
  dragGhostEl.style.setProperty("--ghost-cols", String(cols));
  dragGhostEl.style.setProperty("--ghost-rows", String(rows));
  dragGhostEl.style.setProperty("--ghost-color", color);

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const part = document.createElement("div");
      part.className = "drag-ghost-cell";
      if (filled.has(`${x},${y}`)) {
        part.classList.add("filled");
      }
      dragGhostEl.appendChild(part);
    }
  }

  document.body.appendChild(dragGhostEl);
  moveDragGhost(clientX, clientY);
}

function moveDragGhost(clientX, clientY) {
  if (!dragGhostEl) {
    return;
  }
  dragGhostEl.style.left = `${clientX + 14}px`;
  dragGhostEl.style.top = `${clientY + 14}px`;
}

function hideDragGhost() {
  if (dragGhostEl && dragGhostEl.parentNode) {
    dragGhostEl.parentNode.removeChild(dragGhostEl);
  }
  dragGhostEl = null;
}

function clearDropPreview() {
  boardGrid.querySelectorAll(".cell.drop-valid, .cell.drop-invalid").forEach((cell) => {
    cell.classList.remove("drop-valid");
    cell.classList.remove("drop-invalid");
    cell.style.removeProperty("--drop-color");
  });
}

function paintDropPreview(cell) {
  if (!cell || draggingChoiceIndex === null) {
    return;
  }

  const originX = Number(cell.dataset.x);
  const originY = Number(cell.dataset.y);
  const footprint = getChoiceFootprint(draggingChoiceIndex, originX, originY);
  const isValid = canPlacePreview(draggingChoiceIndex, originX, originY);
  const choiceColor = choiceColors[draggingChoiceIndex - 1] || "rgb(56, 66, 63)";

  for (const p of footprint) {
    if (p.x < 0 || p.x >= BOARD_SIZE || p.y < 0 || p.y >= BOARD_SIZE) {
      continue;
    }

    const target = getBoardCell(p.x, p.y);
    if (!target) {
      continue;
    }

    target.style.setProperty("--drop-color", choiceColor);
    target.classList.add(isValid ? "drop-valid" : "drop-invalid");
  }
}

function createChoiceShapeElement(choice, color) {
  const cells = choice.cells || [];
  const maxX = cells.reduce((m, [x]) => Math.max(m, x), 0);
  const maxY = cells.reduce((m, [, y]) => Math.max(m, y), 0);
  const cols = Math.max(1, maxX + 1);
  const rows = Math.max(1, maxY + 1);

  const filled = new Set(cells.map(([x, y]) => `${x},${y}`));

  const grid = document.createElement("div");
  grid.className = "choice-shape-grid";
  grid.style.setProperty("--shape-cols", String(cols));
  grid.style.setProperty("--shape-rows", String(rows));
  grid.style.setProperty("--shape-color", color);

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const dot = document.createElement("div");
      dot.className = "shape-cell";
      if (filled.has(`${x},${y}`)) {
        dot.classList.add("filled");
      }
      grid.appendChild(dot);
    }
  }

  return grid;
}

async function placeAt(choiceIndex, x, y, sourceLabel) {
  ensureAdapterBase();
  const previousBoard = currentState?.board?.map((row) => row.slice()) || null;
  const placedColor = choiceColors[choiceIndex - 1] || randomRgbColor();
  const state = await getAdapter().place({ choiceIndex, x, y });

  const newBlockIds = detectNewBlockIds(previousBoard, state.board);
  for (const id of newBlockIds) {
    if (!blockColorById.has(id)) {
      blockColorById.set(id, placedColor);
    }
  }

  renderState(state);
  if (!state.gameOver) {
    writeStatus(`${sourceLabel}: Placed block #${choiceIndex} at (${x}, ${y}).`);
  }
}

function renderBoard(board) {
  pruneBlockColors(board);
  boardGrid.innerHTML = "";
  for (let y = 0; y < BOARD_SIZE; y++) {
    for (let x = 0; x < BOARD_SIZE; x++) {
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.dataset.x = String(x);
      cell.dataset.y = String(y);
      if (board[y][x] > 0) {
        cell.classList.add("filled");
        cell.style.backgroundColor = ensureBlockColor(board[y][x]);
      }
      boardGrid.appendChild(cell);
    }
  }
}

function renderChoices(choices) {
  const hasEmptyChoice = choices.some((choice) => !choice.cells || choice.cells.length === 0);
  const needsNewRoundColors =
    choiceColors.length !== choices.length ||
    choiceColors.some((color) => !color) ||
    (!hasEmptyChoice && previousChoicesHadEmpty);

  if (needsNewRoundColors) {
    choiceColors = choices.map(() => randomRgbColor());
  }

  previousChoicesHadEmpty = hasEmptyChoice;
  choicesWrap.innerHTML = "";
  choices.forEach((choice, i) => {
    // Skip empty choices that have been consumed
    if (!choice.cells || choice.cells.length === 0) {
      return;
    }
    const card = document.createElement("div");
    card.className = "choice-card";
    card.draggable = true;
    card.dataset.choiceIndex = String(i + 1);
    card.style.borderColor = choiceColors[i];
    card.style.boxShadow = `inset 0 0 0 1px ${choiceColors[i]}33`;
    card.style.animationDelay = `${i * 80}ms`;

    const cellsText = choice.cells.map(([x, y]) => `(${x},${y})`).join(" ");
    card.innerHTML = `
      <div class="choice-head">
        <span>#${i + 1}</span>
        <span class="choice-color-chip" style="background:${choiceColors[i]}"></span>
        <strong>${choice.name}</strong>
      </div>
      <div class="choice-cells">${cellsText}</div>
    `;

    card.appendChild(createChoiceShapeElement(choice, choiceColors[i]));

    card.addEventListener("dragstart", (event) => {
      draggingChoiceIndex = i + 1;
      card.classList.add("dragging");
      showDragGhost(i + 1, event.clientX, event.clientY);
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", String(i + 1));

        const proxy = createDragProxyElement();
        event.dataTransfer.setDragImage(proxy, 0, 0);
        requestAnimationFrame(() => {
          if (proxy.parentNode) {
            proxy.parentNode.removeChild(proxy);
          }
        });
      }
      writeStatus(`Dragging block #${i + 1}.`);
    });

    card.addEventListener("dragend", () => {
      card.classList.remove("dragging");
      draggingChoiceIndex = null;
      dragHoverCell = null;
      clearDropPreview();
      hideDragGhost();
    });

    card.addEventListener("click", () => {
      choiceInput.value = String(i + 1);
      writeStatus(`Selected block #${i + 1}. Click board cell or drag to place.`);
    });

    choicesWrap.appendChild(card);
  });
}

function renderState(state) {
  currentState = state;
  renderBoard(state.board);
  renderChoices(state.choices);
  clearDropPreview();
  scoreValue.textContent = state.score;
  if (newTurnBtn) {
    newTurnBtn.hidden = state.gameOver;
  }
  if (restartBtn) {
    restartBtn.hidden = !state.gameOver;
  }
  if (state.gameOver) {
    writeStatus("Game Over: 無法放置。\n請點 Restart 重新開始。", true);
  }
}

function writeStatus(message, isError = false) {
  statusBox.textContent = `${new Date().toLocaleTimeString()}\n${message}`;
  statusBox.style.color = isError ? "#ffd8d8" : "#d9f5ef";
}

function showPlaceError(err) {
  const payload = err && err.payload;
  if (payload && payload.state) {
    renderState(payload.state);
    const debug = payload.debug || {};
    writeStatus(
      [
        "Place rejected by backend.",
        `sentToBackend: ${debug.sentToBackend === true ? "yes" : "no"}`,
        `checkedState: ${debug.checkedState === true ? "yes" : "no"}`,
        `gameOver: ${debug.gameOver === null || debug.gameOver === undefined ? "unknown" : String(debug.gameOver)}`,
        `error: ${payload.error || String(err.message || err)}`
      ].join("\n"),
      true
    );
    return;
  }

  writeStatus(String(err.message || err), true);
}

async function refreshState() {
  try {
    ensureAdapterBase();
    const state = await getAdapter().getState();
    renderState(state);
    writeStatus("State synced.");
  } catch (err) {
    writeStatus(String(err.message || err), true);
  }
}

placeForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const choiceIndex = Number(choiceInput.value);
  const x = Number(xInput.value);
  const y = Number(yInput.value);

  try {
    await placeAt(choiceIndex, x, y, "Manual");
  } catch (err) {
    showPlaceError(err);
  }
});

boardGrid.addEventListener("click", async (event) => {
  const cell = event.target.closest(".cell");
  if (!cell) {
    return;
  }

  const x = Number(cell.dataset.x);
  const y = Number(cell.dataset.y);
  xInput.value = String(x);
  yInput.value = String(y);

  if (draggingChoiceIndex !== null) {
    try {
      await placeAt(draggingChoiceIndex, x, y, "Drop");
    } catch (err) {
      showPlaceError(err);
    } finally {
      draggingChoiceIndex = null;
      dragHoverCell = null;
      clearDropPreview();
    }
  }
});

boardGrid.addEventListener("dragover", (event) => {
  const cell = event.target.closest(".cell");
  if (!cell || draggingChoiceIndex === null) {
    return;
  }

  event.preventDefault();
  if (dragHoverCell !== cell) {
    dragHoverCell = cell;
    clearDropPreview();
    paintDropPreview(cell);
  }
});

boardGrid.addEventListener("dragleave", (event) => {
  if (!event.relatedTarget || !boardGrid.contains(event.relatedTarget)) {
    dragHoverCell = null;
    clearDropPreview();
  }
});

boardGrid.addEventListener("drop", async (event) => {
  const cell = event.target.closest(".cell");
  if (!cell || draggingChoiceIndex === null) {
    return;
  }

  event.preventDefault();

  const x = Number(cell.dataset.x);
  const y = Number(cell.dataset.y);
  choiceInput.value = String(draggingChoiceIndex);
  xInput.value = String(x);
  yInput.value = String(y);

  try {
    await placeAt(draggingChoiceIndex, x, y, "Drop");
  } catch (err) {
    showPlaceError(err);
  } finally {
    draggingChoiceIndex = null;
    dragHoverCell = null;
    clearDropPreview();
    hideDragGhost();
  }
});

document.addEventListener("dragover", (event) => {
  if (draggingChoiceIndex !== null) {
    moveDragGhost(event.clientX, event.clientY);
  }
});

document.addEventListener("dragend", () => {
  hideDragGhost();
});

newTurnBtn.addEventListener("click", async () => {
  try {
    ensureAdapterBase();
    const state = await getAdapter().newTurn();
    renderState(state);
    writeStatus("Game restarted.");
  } catch (err) {
    writeStatus(String(err.message || err), true);
  }
});

if (restartBtn) {
  restartBtn.addEventListener("click", async () => {
    try {
      ensureAdapterBase();
      const state = await getAdapter().newTurn();
      renderState(state);
      writeStatus("Game restarted from Game Over.");
    } catch (err) {
      writeStatus(String(err.message || err), true);
    }
  });
}

modeSelect.addEventListener("change", refreshState);

await refreshState();
