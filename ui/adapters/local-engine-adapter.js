class LocalEngineAdapter {
  constructor({ boardSize, randomChoice }) {
    this.boardSize = boardSize;
    this.randomChoice = randomChoice;
    this.state = {
      board: Array.from({ length: boardSize }, () => Array(boardSize).fill(0)),
      choices: [],
      score: 0,
      gameOver: false
    };
    this.nextBlockId = 1;
    this.newTurn();
  }

  async getState() {
    this.state.gameOver = !this.#hasAnyValidMove();
    return structuredClone(this.state);
  }

  async newTurn() {
    this.state.board = Array.from({ length: this.boardSize }, () => Array(this.boardSize).fill(0));
    this.state.score = 0;
    this.nextBlockId = 1;
    this.state.choices = [this.randomChoice(), this.randomChoice(), this.randomChoice()];
    this.state.gameOver = !this.#hasAnyValidMove();
    return this.getState();
  }

  async place(payload) {
    const { choiceIndex, x, y } = payload;
    const idx = Number(choiceIndex) - 1;
    if (idx < 0 || idx >= this.state.choices.length) {
      throw new Error("choiceIndex 必須在 1~3。");
    }

    const block = this.state.choices[idx];
    if (!this.#canPlace(block.cells, x, y)) {
      throw new Error("無法放置：越界或重疊。");
    }

    for (const [dx, dy] of block.cells) {
      this.state.board[y + dy][x + dx] = this.nextBlockId;
    }
    this.nextBlockId += 1;

    this.state.score += block.cells.length;
    this.state.score += this.#clearLines() * 10;
    this.state.choices[idx] = { name: "", cells: [] };
    if (this.state.choices.every((choice) => !choice.cells || choice.cells.length === 0)) {
      this.state.choices = [this.randomChoice(), this.randomChoice(), this.randomChoice()];
    }
    this.state.gameOver = !this.#hasAnyValidMove();

    return this.getState();
  }

  #canPlace(cells, x, y) {
    for (const [dx, dy] of cells) {
      const px = x + dx;
      const py = y + dy;
      if (px < 0 || px >= this.boardSize || py < 0 || py >= this.boardSize) {
        return false;
      }
      if (this.state.board[py][px] !== 0) {
        return false;
      }
    }
    return true;
  }

  #clearLines() {
    const fullRows = Array(this.boardSize).fill(false);
    const fullCols = Array(this.boardSize).fill(false);
    let cleared = 0;

    for (let y = 0; y < this.boardSize; y++) {
      if (this.state.board[y].every((value) => value !== 0)) {
        fullRows[y] = true;
        cleared++;
      }
    }

    for (let x = 0; x < this.boardSize; x++) {
      let allFilled = true;
      for (let y = 0; y < this.boardSize; y++) {
        if (this.state.board[y][x] === 0) {
          allFilled = false;
          break;
        }
      }
      if (allFilled) {
        fullCols[x] = true;
        cleared++;
      }
    }

    if (cleared > 0) {
      for (let y = 0; y < this.boardSize; y++) {
        for (let x = 0; x < this.boardSize; x++) {
          if (fullRows[y] || fullCols[x]) {
            this.state.board[y][x] = 0;
          }
        }
      }
    }

    return cleared;
  }

  #hasAnyValidMove() {
    for (const choice of this.state.choices) {
      if (!choice.cells || choice.cells.length === 0) {
        continue;
      }
      for (let y = 0; y < this.boardSize; y++) {
        for (let x = 0; x < this.boardSize; x++) {
          if (this.#canPlace(choice.cells, x, y)) {
            return true;
          }
        }
      }
    }
    return false;
  }
}

globalThis.LocalEngineAdapter = LocalEngineAdapter;
