/* ═══════════════════════════════════════════════════
   Pathfinder Visualizer — script.js
   Classes: Block, StartBlock, EndBlock, WallBlock
   Algorithms: BFS, A*
═══════════════════════════════════════════════════ */

/* ── Block (base class) ─────────────────────────────────────── */
class Block {
  constructor(x, y) {
    this.x = x;   // column index
    this.y = y;   // row index
    this.isWall    = false;
    this.isStart   = false;
    this.isEnd     = false;
    this.visited   = false;
    this.parent    = null;   // for path reconstruction
    this.g = 0;              // A* cost from start
    this.h = 0;              // A* heuristic
    this.f = 0;              // g + h
    this.el = null;          // DOM element reference
  }

  /** Returns valid (non-wall) neighbors from the grid */
  getNeighbors(grid, cols, rows) {
    const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
    const neighbors = [];
    for (const [dx, dy] of dirs) {
      const nx = this.x + dx;
      const ny = this.y + dy;
      if (nx >= 0 && nx < cols && ny >= 0 && ny < rows) {
        neighbors.push(grid[ny][nx]);
      }
    }
    return neighbors;
  }
}

class StartBlock extends Block {
  constructor(x, y) { super(x, y); this.isStart = true; }
}

class EndBlock extends Block {
  constructor(x, y) { super(x, y); this.isEnd = true; }
}

class WallBlock extends Block {
  constructor(x, y) { super(x, y); this.isWall = true; }
}

/* ── Grid state ─────────────────────────────────────────────── */
let grid   = [];   // 2D array: grid[row][col]
let cols   = 10;
let rows   = 10;
let startX = 0, startY = 0;
let goalX  = 9, goalY  = 9;
let animationSpeed = 18; // ms per step

/* ── DOM refs ───────────────────────────────────────────────── */
const container = document.getElementById('grid-container');
const statusBox = document.getElementById('status-box');

const inStartX = document.getElementById('startX');
const inStartY = document.getElementById('startY');
const inGoalX  = document.getElementById('goalX');
const inGoalY  = document.getElementById('goalY');
const inWidth  = document.getElementById('gridWidth');
const inHeight = document.getElementById('gridHeight');

document.getElementById('btn-run').addEventListener('click', runAlgorithm);
document.getElementById('btn-clear').addEventListener('click', clearWalls);
document.getElementById('btn-reset').addEventListener('click', resetVisualization);
document.getElementById('btn-build').addEventListener('click', rebuildGrid);

/* ── Build / rebuild grid ───────────────────────────────────── */
function buildGrid() {
  cols = Math.max(2, Math.min(50, parseInt(inWidth.value)  || 10));
  rows = Math.max(2, Math.min(50, parseInt(inHeight.value) || 10));

  grid = [];
  for (let r = 0; r < rows; r++) {
    grid[r] = [];
    for (let c = 0; c < cols; c++) {
      grid[r][c] = new Block(c, r);
    }
  }

  applyStartEnd();
  renderGrid();
  hideStatus();
}

function rebuildGrid() {
  buildGrid();
}

function applyStartEnd() {
  startX = clamp(parseInt(inStartX.value) || 0, 0, cols - 1);
  startY = clamp(parseInt(inStartY.value) || 0, 0, rows - 1);
  goalX  = clamp(parseInt(inGoalX.value)  || cols - 1, 0, cols - 1);
  goalY  = clamp(parseInt(inGoalY.value)  || rows - 1, 0, rows - 1);

  // Replace block instances at start/end positions
  const sb = new StartBlock(startX, startY);
  const eb = new EndBlock(goalX, goalY);
  grid[startY][startX] = sb;
  grid[goalY][goalX]   = eb;
}

/* ── Render grid to DOM ─────────────────────────────────────── */
function renderGrid() {
  container.innerHTML = '';
  container.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const block = grid[r][c];
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.dataset.x = c;
      cell.dataset.y = r;

      applyCellClass(cell, block);
      attachCellEvents(cell, block);

      block.el = cell;
      container.appendChild(cell);
    }
  }
}

function applyCellClass(cell, block) {
  cell.className = 'cell';
  if (block.isStart)   cell.classList.add('start');
  else if (block.isEnd) cell.classList.add('end');
  else if (block.isWall) cell.classList.add('wall');
  else if (block.visited) cell.classList.add('visited');
}

/* ── Cell events ────────────────────────────────────────────── */
function attachCellEvents(cell, block) {
  // Click: toggle wall
  cell.addEventListener('click', () => {
    if (block.isStart || block.isEnd) return;
    block.isWall = !block.isWall;
    applyCellClass(cell, block);
  });

  // Hover: show neighbors
  cell.addEventListener('mouseenter', () => {
    const neighbors = block.getNeighbors(grid, cols, rows);
    for (const nb of neighbors) {
      if (nb.el && !nb.isWall && !nb.isStart && !nb.isEnd)
        nb.el.classList.add('neighbor-preview');
    }
  });
  cell.addEventListener('mouseleave', () => {
    const neighbors = block.getNeighbors(grid, cols, rows);
    for (const nb of neighbors) {
      if (nb.el) nb.el.classList.remove('neighbor-preview');
    }
  });
}

/* ── Clear / Reset ──────────────────────────────────────────── */
function clearWalls() {
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const b = grid[r][c];
      if (!b.isStart && !b.isEnd) {
        b.isWall   = false;
        b.visited  = false;
        b.parent   = null;
        if (b.el) applyCellClass(b.el, b);
      }
    }
  hideStatus();
}

function resetVisualization() {
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const b = grid[r][c];
      if (!b.isStart && !b.isEnd && !b.isWall) {
        b.visited = false;
        b.parent  = null;
        if (b.el) applyCellClass(b.el, b);
      }
    }
  hideStatus();
}

/* ── Run Algorithm ──────────────────────────────────────────── */
function runAlgorithm() {
  // Re-read coordinate inputs
  const newSX = clamp(parseInt(inStartX.value), 0, cols - 1);
  const newSY = clamp(parseInt(inStartY.value), 0, rows - 1);
  const newGX = clamp(parseInt(inGoalX.value),  0, cols - 1);
  const newGY = clamp(parseInt(inGoalY.value),  0, rows - 1);

  // If start/end moved, rebuild start/end blocks
  if (newSX !== startX || newSY !== startY || newGX !== goalX || newGY !== goalY) {
    // Restore old start/end to plain blocks
    if (grid[startY][startX].isStart) grid[startY][startX] = new Block(startX, startY);
    if (grid[goalY][goalX].isEnd)     grid[goalY][goalX]   = new Block(goalX, goalY);
    startX = newSX; startY = newSY;
    goalX  = newGX; goalY  = newGY;
    applyStartEnd();
    renderGrid();
  }

  resetVisualization();

  const algo = document.querySelector('input[name="algo"]:checked').value;
  const start = grid[startY][startX];
  const end   = grid[goalY][goalX];

  if (!start || !end) { showError('Invalid start or goal position.'); return; }

  let visitedInOrder = [];
  let pathFound = false;

  if (algo === 'bfs') {
    ({ visitedInOrder, pathFound } = runBFS(start, end));
  } else {
    ({ visitedInOrder, pathFound } = runAStar(start, end));
  }

  animate(visitedInOrder, end, pathFound, algo.toUpperCase());
}

/* ── BFS ────────────────────────────────────────────────────── */
function runBFS(start, end) {
  const queue = [start];
  const visitedSet = new Set();
  const visitedInOrder = [];
  visitedSet.add(start);

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current.isStart && !current.isEnd) visitedInOrder.push(current);

    if (current === end) return { visitedInOrder, pathFound: true };

    for (const nb of current.getNeighbors(grid, cols, rows)) {
      if (!visitedSet.has(nb) && !nb.isWall) {
        visitedSet.add(nb);
        nb.parent = current;
        queue.push(nb);
      }
    }
  }
  return { visitedInOrder, pathFound: false };
}

/* ── A* ─────────────────────────────────────────────────────── */
function heuristic(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); // Manhattan
}

function runAStar(start, end) {
  const openSet   = [start];
  const closedSet = new Set();
  const visitedInOrder = [];

  start.g = 0;
  start.h = heuristic(start, end);
  start.f = start.h;

  while (openSet.length > 0) {
    // Pick node with lowest f
    openSet.sort((a, b) => a.f - b.f);
    const current = openSet.shift();

    if (current === end) return { visitedInOrder, pathFound: true };

    closedSet.add(current);
    if (!current.isStart && !current.isEnd) visitedInOrder.push(current);

    for (const nb of current.getNeighbors(grid, cols, rows)) {
      if (closedSet.has(nb) || nb.isWall) continue;
      const tentativeG = current.g + 1;

      if (!openSet.includes(nb)) {
        openSet.push(nb);
      } else if (tentativeG >= nb.g) {
        continue;
      }
      nb.parent = current;
      nb.g = tentativeG;
      nb.h = heuristic(nb, end);
      nb.f = nb.g + nb.h;
    }
  }
  return { visitedInOrder, pathFound: false };
}

/* ── Reconstruct path ───────────────────────────────────────── */
function reconstructPath(end) {
  const path = [];
  let current = end.parent;
  while (current && !current.isStart) {
    path.unshift(current);
    current = current.parent;
  }
  return path;
}

/* ── Animate ────────────────────────────────────────────────── */
function animate(visitedInOrder, end, pathFound, algoName) {
  let i = 0;

  function stepVisited() {
    if (i < visitedInOrder.length) {
      const b = visitedInOrder[i];
      b.visited = true;
      if (b.el) {
        b.el.classList.remove('path');
        b.el.classList.add('visited');
      }
      i++;
      setTimeout(stepVisited, animationSpeed);
    } else {
      // Done visiting — show path or error
      if (pathFound) {
        const path = reconstructPath(end);
        animatePath(path, algoName, visitedInOrder.length);
      } else {
        showError(`No path found using ${algoName}.`);
      }
    }
  }

  stepVisited();
}

function animatePath(path, algoName, visitedCount) {
  let i = 0;
  function step() {
    if (i < path.length) {
      const b = path[i];
      if (b.el) {
        b.el.classList.remove('visited');
        b.el.classList.add('path');
      }
      i++;
      setTimeout(step, animationSpeed * 2);
    } else {
      showSuccess(`${algoName} complete — path length: ${path.length + 2} blocks, visited: ${visitedCount} cells.`);
    }
  }
  step();
}

/* ── Status messages ────────────────────────────────────────── */
function showStatus(msg, isError = false) {
  statusBox.textContent = msg;
  statusBox.className = 'status-box' + (isError ? ' error' : '');
}
function showError(msg)   { showStatus(msg, true); }
function showSuccess(msg) { showStatus(msg, false); }
function hideStatus()     { statusBox.className = 'status-box hidden'; }

/* ── Utility ────────────────────────────────────────────────── */
function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

/* ── Init ───────────────────────────────────────────────────── */
buildGrid();