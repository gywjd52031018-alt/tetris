import {
  ActivePiece,
  BOARD_COLS,
  BoardGrid,
  TOTAL_ROWS,
  TetrominoType,
} from '../types/tetris';

export const TETROMINO_SHAPES: Record<TetrominoType, number[][][]> = {
  I: [
    [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 0, 1, 0],
      [0, 0, 1, 0],
      [0, 0, 1, 0],
      [0, 0, 1, 0],
    ],
    [
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
    ],
    [
      [0, 1, 0, 0],
      [0, 1, 0, 0],
      [0, 1, 0, 0],
      [0, 1, 0, 0],
    ],
  ],
  O: [
    [
      [0, 1, 1, 0],
      [0, 1, 1, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 1, 1, 0],
      [0, 1, 1, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 1, 1, 0],
      [0, 1, 1, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 1, 1, 0],
      [0, 1, 1, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
  ],
  T: [
    [
      [0, 1, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
    [
      [0, 1, 0],
      [0, 1, 1],
      [0, 1, 0],
    ],
    [
      [0, 0, 0],
      [1, 1, 1],
      [0, 1, 0],
    ],
    [
      [0, 1, 0],
      [1, 1, 0],
      [0, 1, 0],
    ],
  ],
  S: [
    [
      [0, 1, 1],
      [1, 1, 0],
      [0, 0, 0],
    ],
    [
      [0, 1, 0],
      [0, 1, 1],
      [0, 0, 1],
    ],
    [
      [0, 0, 0],
      [0, 1, 1],
      [1, 1, 0],
    ],
    [
      [1, 0, 0],
      [1, 1, 0],
      [0, 1, 0],
    ],
  ],
  Z: [
    [
      [1, 1, 0],
      [0, 1, 1],
      [0, 0, 0],
    ],
    [
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
    [
      [0, 0, 0],
      [1, 1, 0],
      [0, 1, 1],
    ],
    [
      [0, 1, 0],
      [1, 1, 0],
      [1, 0, 0],
    ],
  ],
  J: [
    [
      [1, 0, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
    [
      [0, 1, 1],
      [0, 1, 0],
      [0, 1, 0],
    ],
    [
      [0, 0, 0],
      [1, 1, 1],
      [0, 0, 1],
    ],
    [
      [0, 1, 0],
      [0, 1, 0],
      [1, 1, 0],
    ],
  ],
  L: [
    [
      [0, 0, 1],
      [1, 1, 1],
      [0, 0, 0],
    ],
    [
      [0, 1, 0],
      [0, 1, 0],
      [0, 1, 1],
    ],
    [
      [0, 0, 0],
      [1, 1, 1],
      [1, 0, 0],
    ],
    [
      [1, 1, 0],
      [0, 1, 0],
      [0, 1, 0],
    ],
  ],
};

// SRS Wall Kick tables (y inverted because grid row 0 is at the top)
const JLSTZ_KICKS: Record<string, [number, number][]> = {
  '0->1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  '1->0': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  '1->2': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  '2->1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  '2->3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
  '3->2': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  '3->0': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  '0->3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
};

const I_KICKS: Record<string, [number, number][]> = {
  '0->1': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  '1->0': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  '1->2': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
  '2->1': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  '2->3': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  '3->2': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  '3->0': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  '0->3': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
};

export function createEmptyBoard(): BoardGrid {
  return Array.from({ length: TOTAL_ROWS }, () =>
    Array.from({ length: BOARD_COLS }, () => null),
  );
}

export function generateSevenBag(): TetrominoType[] {
  const bag: TetrominoType[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

export function spawnPiece(type: TetrominoType): ActivePiece {
  return {
    type,
    rotation: 0,
    x: type === 'I' || type === 'O' ? 3 : 3,
    y: type === 'I' ? 0 : 1,
  };
}

export function getPieceMatrix(piece: ActivePiece): number[][] {
  return TETROMINO_SHAPES[piece.type][piece.rotation];
}

export function isValidPosition(
  board: BoardGrid,
  piece: ActivePiece,
  offsetX = 0,
  offsetY = 0,
  rotation: 0 | 1 | 2 | 3 = piece.rotation,
): boolean {
  const matrix = TETROMINO_SHAPES[piece.type][rotation];
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix[r].length; c++) {
      if (!matrix[r][c]) continue;
      const nx = piece.x + c + offsetX;
      const ny = piece.y + r + offsetY;
      if (nx < 0 || nx >= BOARD_COLS || ny >= TOTAL_ROWS) {
        return false;
      }
      if (ny >= 0 && board[ny][nx] !== null) {
        return false;
      }
    }
  }
  return true;
}

export function tryRotatePiece(
  board: BoardGrid,
  piece: ActivePiece,
  dir: 1 | -1,
): ActivePiece | null {
  if (piece.type === 'O') return piece;
  const nextRot = (((piece.rotation + dir) % 4 + 4) % 4) as 0 | 1 | 2 | 3;
  const key = `${piece.rotation}->${nextRot}`;
  const kicks = piece.type === 'I' ? I_KICKS[key] : JLSTZ_KICKS[key];

  for (const [dx, dy] of kicks) {
    if (isValidPosition(board, piece, dx, dy, nextRot)) {
      return {
        ...piece,
        rotation: nextRot,
        x: piece.x + dx,
        y: piece.y + dy,
      };
    }
  }
  return null;
}

export function getGhostY(board: BoardGrid, piece: ActivePiece): number {
  let yOffset = 0;
  while (isValidPosition(board, piece, 0, yOffset + 1)) {
    yOffset++;
  }
  return piece.y + yOffset;
}

export function lockPieceToBoard(board: BoardGrid, piece: ActivePiece): BoardGrid {
  const next = board.map((row) => [...row]);
  const matrix = getPieceMatrix(piece);
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix[r].length; c++) {
      if (!matrix[r][c]) continue;
      const ny = piece.y + r;
      const nx = piece.x + c;
      if (ny >= 0 && ny < TOTAL_ROWS && nx >= 0 && nx < BOARD_COLS) {
        next[ny][nx] = piece.type;
      }
    }
  }
  return next;
}

export function findCompletedRows(board: BoardGrid): number[] {
  const rows: number[] = [];
  for (let r = 0; r < TOTAL_ROWS; r++) {
    if (board[r].every((cell) => cell !== null)) {
      rows.push(r);
    }
  }
  return rows;
}

export function removeCompletedRows(board: BoardGrid, rowsToRemove: number[]): BoardGrid {
  const removeSet = new Set(rowsToRemove);
  const remaining = board.filter((_, idx) => !removeSet.has(idx));
  const emptyRows = Array.from({ length: rowsToRemove.length }, () =>
    Array.from({ length: BOARD_COLS }, () => null),
  );
  return [...emptyRows, ...remaining];
}

export function calculateLineScore(
  linesCleared: number,
  level: number,
  combo: number,
  isBackToBack: boolean,
): { points: number; nextBackToBack: boolean; label: string } {
  if (linesCleared === 0) {
    return { points: 0, nextBackToBack: isBackToBack, label: '' };
  }

  const baseTable: Record<number, number> = {
    1: 100,
    2: 300,
    3: 500,
    4: 800,
  };

  let base = (baseTable[linesCleared] ?? 800) * level;
  let nextB2B = isBackToBack;
  let label = '';

  if (linesCleared === 4) {
    if (isBackToBack) {
      base = Math.round(base * 1.5);
      label = 'BACK-TO-BACK TETRIS!';
    } else {
      label = 'TETRIS!';
    }
    nextB2B = true;
  } else {
    nextB2B = false;
    if (linesCleared === 3) label = 'TRIPLE';
    else if (linesCleared === 2) label = 'DOUBLE';
    else label = 'SINGLE';
  }

  const comboBonus = combo > 0 ? 50 * combo * level : 0;
  if (combo > 1) {
    label = `${label} · ${combo} COMBO`;
  }

  return {
    points: base + comboBonus,
    nextBackToBack: nextB2B,
    label,
  };
}

export function getDropIntervalMs(level: number): number {
  const clamped = Math.max(1, Math.min(level, 20));
  const seconds = Math.pow(0.8 - (clamped - 1) * 0.007, clamped - 1);
  return Math.max(45, Math.round(seconds * 1000));
}
