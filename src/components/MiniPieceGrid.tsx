import { useEffect, useRef } from 'react';
import { RetroTheme, TetrominoType } from '../types/tetris';
import { TETROMINO_SHAPES } from '../engine/tetrisEngine';
import { drawRetroBlock } from './BoardCanvas';

interface MiniPieceGridProps {
  type: TetrominoType | null;
  theme: RetroTheme;
  cellSize?: number;
  dimmed?: boolean;
}

export function MiniPieceGrid({
  type,
  theme,
  cellSize = 18,
  dimmed = false,
}: MiniPieceGridProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const width = cellSize * 4;
  const height = cellSize * 3;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.clearRect(0, 0, width, height);

    if (!type) return;

    const matrix = TETROMINO_SHAPES[type][0];
    let minR = 4;
    let maxR = -1;
    let minC = 4;
    let maxC = -1;

    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (matrix[r][c]) {
          minR = Math.min(minR, r);
          maxR = Math.max(maxR, r);
          minC = Math.min(minC, c);
          maxC = Math.max(maxC, c);
        }
      }
    }

    const pieceW = (maxC - minC + 1) * cellSize;
    const pieceH = (maxR - minR + 1) * cellSize;
    const offsetX = Math.floor((width - pieceW) / 2);
    const offsetY = Math.floor((height - pieceH) / 2);

    ctx.save();
    if (dimmed) {
      ctx.globalAlpha = 0.45;
    }

    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (!matrix[r][c]) continue;
        drawRetroBlock(
          ctx,
          offsetX + (c - minC) * cellSize,
          offsetY + (r - minR) * cellSize,
          cellSize,
          type,
          theme,
        );
      }
    }
    ctx.restore();
  }, [type, theme, cellSize, dimmed, width, height]);

  return (
    <canvas
      ref={canvasRef}
      className="block mx-auto w-[72px] h-[54px]"
    />
  );
}
