class Block {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.isWall = false;
    this.visited = false;
    this.parent = null;
    this.el = null;
  }

  getNeighbors(grid, cols, rows) {
    const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
    const neighbors = [];
    for (const [dx, dy] of dirs) {
      const nx = this.x + dx, ny = this.y + dy;
      if (nx >= 0 && nx < cols && ny >= 0 && ny < rows) {
        neighbors.push(grid[ny][nx]);
      }
    }
    return neighbors;
  }
}

let grid = [], cols = 10, rows = 10;
const container = document.getElementById('grid-container');
const statusBox = document.getElementById('status-box');

function buildGrid() {
  grid = [];
  container.innerHTML = '';
  container.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;

  for (let r = 0; r < rows; r++) {
    grid[r] = [];
    for (let c = 0; c < cols; c++) {
      const block = new Block(c, r);
      const cell = document.createElement('div');
      cell.className = 'cell';
      
      cell.onclick = () => {
        if (!block.isStart && !block.isEnd) {
          block.isWall = !block.isWall;
          cell.classList.toggle('wall');
        }
      };

      block.el = cell;
      grid[r][c] = block;
      container.appendChild(cell);
    }
  }
  updateStartEnd();
}

function updateStartEnd() {
  const sx = parseInt(document.getElementById('startX').value);
  const sy = parseInt(document.getElementById('startY').value);
  const gx = parseInt(document.getElementById('goalX').value);
  const gy = parseInt(document.getElementById('goalY').value);

  grid.flat().forEach(b => { b.isStart = false; b.isEnd = false; b.el.className = b.isWall ? 'cell wall' : 'cell'; });
  
  grid[sy][sx].isStart = true;
  grid[sy][sx].el.classList.add('start');
  grid[gy][gx].isEnd = true;
  grid[gy][gx].el.classList.add('end');
}

function runBFS() {
  updateStartEnd();
  const start = grid[parseInt(document.getElementById('startY').value)][parseInt(document.getElementById('startX').value)];
  const end = grid[parseInt(document.getElementById('goalY').value)][parseInt(document.getElementById('goalX').value)];
  
  let queue = [start], visitedSet = new Set([start]), visitedInOrder = [];
  let found = false;

  while (queue.length > 0) {
    const current = queue.shift();
    if (current !== start && current !== end) visitedInOrder.push(current);
    if (current === end) { found = true; break; }

    for (const nb of current.getNeighbors(grid, cols, rows)) {
      if (!visitedSet.has(nb) && !nb.isWall) {
        visitedSet.add(nb);
        nb.parent = current;
        queue.push(nb);
      }
    }
  }
  animate(visitedInOrder, found ? end : null);
}

function animate(visited, end) {
  visited.forEach((b, i) => {
    setTimeout(() => b.el.classList.add('visited'), i * 20);
  });

  if (end) {
    setTimeout(() => {
      let curr = end.parent;
      while (curr && !curr.isStart) {
        curr.el.classList.add('path');
        curr = curr.parent;
      }
      statusBox.textContent = "Path Found!";
    }, visited.length * 20);
  } else {
    setTimeout(() => statusBox.textContent = "No Path Found", visited.length * 20);
  }
}

document.getElementById('btn-run').onclick = runBFS;
document.getElementById('btn-clear').onclick = buildGrid;
document.getElementById('btn-reset').onclick = () => {
    grid.flat().forEach(b => {
        b.parent = null;
        if(!b.isWall && !b.isStart && !b.isEnd) b.el.className = 'cell';
    });
};

buildGrid();
