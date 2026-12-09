import { useEffect, useRef } from 'react';
import {
  ActivePiece,
  BOARD_COLS,
  BOARD_ROWS,
  BoardGrid,
  HIDDEN_ROWS,
  RetroTheme,
  TetrominoType,
} from '../types/tetris';
import { getGhostY, getPieceMatrix } from '../engine/tetrisEngine';

interface BoardCanvasProps {
  board: BoardGrid;
  activePiece: ActivePiece | null;
  clearingRows: number[];
  showGhost: boolean;
  scanlines: boolean;
  theme: RetroTheme;
  cellSize?: number;
}

export function drawRetroBlock(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  size: number,
  type: TetrominoType,
  theme: RetroTheme,
  flash = false,
): void {
  if (flash) {
    ctx.fillStyle = theme.textPrimary;
    ctx.fillRect(px + 1, py + 1, size - 2, size - 2);
    return;
  }

  const style = theme.blocks[type];
  const bevel = Math.max(2, Math.floor(size * 0.14));

  // Outer pixel gap for crisp tile separation
  const x = px + 1;
  const y = py + 1;
  const w = size - 2;
  const h = size - 2;

  // Base fill
  ctx.fillStyle = style.base;
  ctx.fillRect(x, y, w, h);

  // Top & Left bright bevel
  ctx.fillStyle = style.light;
  ctx.fillRect(x, y, w, bevel);
  ctx.fillRect(x, y, bevel, h);

  // Bottom & Right dark bevel
  ctx.fillStyle = style.dark;
  ctx.fillRect(x, y + h - bevel, w, bevel);
  ctx.fillRect(x + w - bevel, y, bevel, h);

  // Inner recessed pixel core
  const inset = bevel + Math.max(1, Math.floor(size * 0.08));
  if (w - inset * 2 > 2) {
    ctx.fillStyle = style.inner;
    ctx.fillRect(x + inset, y + inset, w - inset * 2, h - inset * 2);

    // Tiny retro glint pixel in top-left of inner core
    ctx.fillStyle = style.light;
    const glint = Math.max(2, Math.floor(size * 0.1));
    ctx.fillRect(x + inset, y + inset, glint, glint);
  }
}

export function BoardCanvas({
  board,
  activePiece,
  clearingRows,
  showGhost,
  scanlines,
  theme,
  cellSize = 30,
}: BoardCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const width = BOARD_COLS * cellSize;
  const height = BOARD_ROWS * cellSize;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1. Well background
    ctx.fillStyle = theme.bgWell;
    ctx.fillRect(0, 0, width, height);

    // 2. Subtle grid lines
    ctx.strokeStyle = theme.gridLine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < BOARD_COLS; c++) {
      const x = c * cellSize + 0.5;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let r = 1; r < BOARD_ROWS; r++) {
      const y = r * cellSize + 0.5;
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    // 3. Locked board cells (skip hidden top rows)
    const clearingSet = new Set(clearingRows);
    for (let r = HIDDEN_ROWS; r < board.length; r++) {
      const visibleRow = r - HIDDEN_ROWS;
      const isFlash = clearingSet.has(r);
      for (let c = 0; c < BOARD_COLS; c++) {
        const cell = board[r][c];
        if (cell) {
          drawRetroBlock(
            ctx,
            c * cellSize,
            visibleRow * cellSize,
            cellSize,
            cell,
            theme,
            isFlash,
          );
        }
      }
    }

    // 4. Ghost piece
    if (activePiece && showGhost && clearingRows.length === 0) {
      const ghostY = getGhostY(board, activePiece);
      if (ghostY !== activePiece.y) {
        const matrix = getPieceMatrix(activePiece);
        ctx.strokeStyle = theme.ghostStroke;
        ctx.lineWidth = 1.5;
        for (let r = 0; r < matrix.length; r++) {
          for (let c = 0; c < matrix[r].length; c++) {
            if (!matrix[r][c]) continue;
            const visibleRow = ghostY + r - HIDDEN_ROWS;
            if (visibleRow < 0) continue;
            const gx = (activePiece.x + c) * cellSize + 2.5;
            const gy = visibleRow * cellSize + 2.5;
            ctx.strokeRect(gx, gy, cellSize - 5, cellSize - 5);
          }
        }
      }
    }

    // 5. Active falling piece
    if (activePiece && clearingRows.length === 0) {
      const matrix = getPieceMatrix(activePiece);
      for (let r = 0; r < matrix.length; r++) {
        for (let c = 0; c < matrix[r].length; c++) {
          if (!matrix[r][c]) continue;
          const visibleRow = activePiece.y + r - HIDDEN_ROWS;
          if (visibleRow < 0) continue;
          drawRetroBlock(
            ctx,
            (activePiece.x + c) * cellSize,
            visibleRow * cellSize,
            cellSize,
            activePiece.type,
            theme,
          );
        }
      }
    }

    // 6. Optional subtle CRT scanlines
    if (scanlines) {
      ctx.fillStyle = `rgba(0, 0, 0, ${theme.scanlineAlpha})`;
      for (let y = 0; y < height; y += 3) {
        ctx.fillRect(0, y, width, 1);
      }
    }
  }, [board, activePiece, clearingRows, showGhost, scanlines, theme, cellSize, width, height]);

  return (
    <canvas
      ref={canvasRef}
      className="block w-full aspect-[1/2]"
      aria-label="테트리스 게임 보드"
    />
  );
}
