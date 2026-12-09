import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  CornerDownLeft,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { retroAudio } from './audio/retroAudio';
import { BoardCanvas } from './components/BoardCanvas';
import { MiniPieceGrid } from './components/MiniPieceGrid';
import {
  calculateLineScore,
  createEmptyBoard,
  findCompletedRows,
  generateSevenBag,
  getDropIntervalMs,
  getGhostY,
  isValidPosition,
  lockPieceToBoard,
  removeCompletedRows,
  spawnPiece,
  tryRotatePiece,
} from './engine/tetrisEngine';
import {
  ActivePiece,
  BoardGrid,
  GameState,
  HighScoreEntry,
  RETRO_THEMES,
  RetroThemeId,
  TetrominoType,
} from './types/tetris';

const HIGH_SCORES_KEY = 'retro-tetris-highscores-v1';
const THEME_KEY = 'retro-tetris-theme-v1';
const LOCK_DELAY_MS = 500;
const MAX_LOCK_RESETS = 15;
const LINE_FLASH_MS = 140;
const DAS_MS = 150;
const ARR_MS = 42;

function loadHighScores(): HighScoreEntry[] {
  try {
    const raw = localStorage.getItem(HIGH_SCORES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 5) : [];
  } catch {
    return [];
  }
}

function saveHighScore(entry: HighScoreEntry): { list: HighScoreEntry[]; isNewBest: boolean } {
  const existing = loadHighScores();
  const prevBest = existing[0]?.score ?? 0;
  const updated = [...existing, entry]
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
  try {
    localStorage.setItem(HIGH_SCORES_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage quota errors
  }
  return {
    list: updated,
    isNewBest: entry.score > 0 && entry.score > prevBest,
  };
}

function loadTheme(): RetroThemeId {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'arcade' || saved === 'pocket' || saved === 'amber') {
      return saved;
    }
  } catch {
    // ignore
  }
  return 'arcade';
}

interface EngineState {
  board: BoardGrid;
  activePiece: ActivePiece | null;
  queue: TetrominoType[];
  holdPiece: TetrominoType | null;
  canHold: boolean;
  score: number;
  lines: number;
  level: number;
  startLevel: number;
  combo: number;
  isBackToBack: boolean;
  clearingRows: number[];
  lockElapsed: number;
  lockResets: number;
  dropElapsed: number;
  clearElapsed: number;
}

export default function App() {
  const [themeId, setThemeId] = useState<RetroThemeId>(loadTheme);
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [startLevel, setStartLevel] = useState<number>(1);
  const [board, setBoard] = useState<BoardGrid>(createEmptyBoard);
  const [activePiece, setActivePiece] = useState<ActivePiece | null>(null);
  const [nextQueue, setNextQueue] = useState<TetrominoType[]>(() => generateSevenBag().slice(0, 3));
  const [holdPiece, setHoldPiece] = useState<TetrominoType | null>(null);
  const [canHold, setCanHold] = useState<boolean>(true);
  const [clearingRows, setClearingRows] = useState<number[]>([]);

  const [score, setScore] = useState<number>(0);
  const [lines, setLines] = useState<number>(0);
  const [level, setLevel] = useState<number>(1);
  const [actionCallout, setActionCallout] = useState<string>('');
  const [highScores, setHighScores] = useState<HighScoreEntry[]>(loadHighScores);
  const [isNewBest, setIsNewBest] = useState<boolean>(false);

  const [sfxEnabled, setSfxEnabled] = useState<boolean>(true);
  const [bgmEnabled, setBgmEnabled] = useState<boolean>(false);
  const [showGhost, setShowGhost] = useState<boolean>(true);
  const [scanlines, setScanlines] = useState<boolean>(true);

  const theme = RETRO_THEMES[themeId];
  const gameStateRef = useRef<GameState>(gameState);
  gameStateRef.current = gameState;

  const calloutTimerRef = useRef<number | null>(null);

  const engineRef = useRef<EngineState>({
    board: createEmptyBoard(),
    activePiece: null,
    queue: [],
    holdPiece: null,
    canHold: true,
    score: 0,
    lines: 0,
    level: 1,
    startLevel: 1,
    combo: 0,
    isBackToBack: false,
    clearingRows: [],
    lockElapsed: 0,
    lockResets: 0,
    dropElapsed: 0,
    clearElapsed: 0,
  });

  const keysHeldRef = useRef<{
    left: boolean;
    right: boolean;
    down: boolean;
    dir: -1 | 1 | 0;
    dasElapsed: number;
    arrElapsed: number;
  }>({
    left: false,
    right: false,
    down: false,
    dir: 0,
    dasElapsed: 0,
    arrElapsed: 0,
  });

  const triggerCallout = useCallback((text: string) => {
    setActionCallout(text);
    if (calloutTimerRef.current !== null) {
      window.clearTimeout(calloutTimerRef.current);
    }
    if (text) {
      calloutTimerRef.current = window.setTimeout(() => {
        setActionCallout('');
      }, 1400);
    }
  }, []);

  const syncUiFromEngine = useCallback(() => {
    const st = engineRef.current;
    setBoard(st.board);
    setActivePiece(st.activePiece);
    setNextQueue(st.queue.slice(0, 3));
    setHoldPiece(st.holdPiece);
    setCanHold(st.canHold);
    setClearingRows(st.clearingRows);
    setScore(st.score);
    setLines(st.lines);
    setLevel(st.level);
  }, []);

  const ensureQueueLength = (queue: TetrominoType[]): TetrominoType[] => {
    const next = [...queue];
    while (next.length < 7) {
      next.push(...generateSevenBag());
    }
    return next;
  };

  const finishGameOver = useCallback(() => {
    const st = engineRef.current;
    st.activePiece = null;
    retroAudio.stopBgm();
    retroAudio.playGameOver();

    if (st.score > 0) {
      const today = new Date();
      const dateStr = `${today.getMonth() + 1}/${today.getDate()}`;
      const result = saveHighScore({
        score: st.score,
        lines: st.lines,
        level: st.level,
        date: dateStr,
      });
      setHighScores(result.list);
      setIsNewBest(result.isNewBest);
    } else {
      setIsNewBest(false);
    }

    gameStateRef.current = 'GAME_OVER';
    setGameState('GAME_OVER');
    syncUiFromEngine();
  }, [syncUiFromEngine]);

  const spawnNextPiece = useCallback(() => {
    const st = engineRef.current;
    st.queue = ensureQueueLength(st.queue);
    const [nextType, ...rest] = st.queue;
    st.queue = ensureQueueLength(rest);
    const spawned = spawnPiece(nextType);
    st.lockElapsed = 0;
    st.lockResets = 0;
    st.dropElapsed = 0;
    st.canHold = true;

    if (!isValidPosition(st.board, spawned)) {
      finishGameOver();
      return;
    }

    st.activePiece = spawned;
    syncUiFromEngine();
  }, [finishGameOver, syncUiFromEngine]);

  const lockActivePiece = useCallback(() => {
    const st = engineRef.current;
    if (!st.activePiece) return;

    const lockedBoard = lockPieceToBoard(st.board, st.activePiece);
    st.board = lockedBoard;
    st.activePiece = null;
    st.lockElapsed = 0;
    st.lockResets = 0;

    const completed = findCompletedRows(lockedBoard);
    if (completed.length > 0) {
      st.clearingRows = completed;
      st.clearElapsed = 0;
      retroAudio.playLineClear(completed.length);
      syncUiFromEngine();
    } else {
      st.combo = 0;
      retroAudio.playLock();
      spawnNextPiece();
    }
  }, [spawnNextPiece, syncUiFromEngine]);

  const completeLineClear = useCallback(() => {
    const st = engineRef.current;
    const count = st.clearingRows.length;
    if (count === 0) return;

    const clearedBoard = removeCompletedRows(st.board, st.clearingRows);
    st.board = clearedBoard;
    st.clearingRows = [];
    st.clearElapsed = 0;

    st.combo += 1;
    const { points, nextBackToBack, label } = calculateLineScore(
      count,
      st.level,
      st.combo,
      st.isBackToBack,
    );
    st.score += points;
    st.lines += count;
    st.isBackToBack = nextBackToBack;

    const computedLevel = Math.max(st.startLevel, 1 + Math.floor(st.lines / 10));
    if (computedLevel > st.level) {
      st.level = computedLevel;
      retroAudio.playLevelUp();
    }

    if (label) {
      triggerCallout(label);
    }

    spawnNextPiece();
  }, [spawnNextPiece, triggerCallout]);

  const startNewGame = useCallback(
    (chosenStartLevel = startLevel) => {
      const initialQueue = [...generateSevenBag(), ...generateSevenBag()];
      const [firstType, ...rest] = initialQueue;
      const firstPiece = spawnPiece(firstType);

      engineRef.current = {
        board: createEmptyBoard(),
        activePiece: firstPiece,
        queue: ensureQueueLength(rest),
        holdPiece: null,
        canHold: true,
        score: 0,
        lines: 0,
        level: chosenStartLevel,
        startLevel: chosenStartLevel,
        combo: 0,
        isBackToBack: false,
        clearingRows: [],
        lockElapsed: 0,
        lockResets: 0,
        dropElapsed: 0,
        clearElapsed: 0,
      };

      setIsNewBest(false);
      triggerCallout('');
      gameStateRef.current = 'PLAYING';
      setGameState('PLAYING');
      syncUiFromEngine();

      retroAudio.resetBgmPosition();
      retroAudio.setBgmEnabled(bgmEnabled, true);
    },
    [bgmEnabled, startLevel, syncUiFromEngine, triggerCallout],
  );

  const togglePause = useCallback(() => {
    if (gameStateRef.current === 'PLAYING') {
      gameStateRef.current = 'PAUSED';
      setGameState('PAUSED');
      retroAudio.stopBgm();
    } else if (gameStateRef.current === 'PAUSED') {
      gameStateRef.current = 'PLAYING';
      setGameState('PLAYING');
      retroAudio.setBgmEnabled(bgmEnabled, true);
    }
  }, [bgmEnabled]);

  const moveHorizontal = useCallback(
    (dx: -1 | 1): boolean => {
      const st = engineRef.current;
      if (gameStateRef.current !== 'PLAYING' || !st.activePiece || st.clearingRows.length > 0) {
        return false;
      }
      if (isValidPosition(st.board, st.activePiece, dx, 0)) {
        st.activePiece = { ...st.activePiece, x: st.activePiece.x + dx };
        if (!isValidPosition(st.board, st.activePiece, 0, 1) && st.lockResets < MAX_LOCK_RESETS) {
          st.lockElapsed = 0;
          st.lockResets += 1;
        }
        retroAudio.playMove();
        setActivePiece(st.activePiece);
        return true;
      }
      return false;
    },
    [],
  );

  const rotateActive = useCallback((dir: 1 | -1) => {
    const st = engineRef.current;
    if (gameStateRef.current !== 'PLAYING' || !st.activePiece || st.clearingRows.length > 0) {
      return;
    }
    const rotated = tryRotatePiece(st.board, st.activePiece, dir);
    if (rotated) {
      st.activePiece = rotated;
      if (!isValidPosition(st.board, st.activePiece, 0, 1) && st.lockResets < MAX_LOCK_RESETS) {
        st.lockElapsed = 0;
        st.lockResets += 1;
      }
      retroAudio.playRotate();
      setActivePiece(st.activePiece);
    }
  }, []);

  const softDropStep = useCallback((awardPoint = true): boolean => {
    const st = engineRef.current;
    if (gameStateRef.current !== 'PLAYING' || !st.activePiece || st.clearingRows.length > 0) {
      return false;
    }
    if (isValidPosition(st.board, st.activePiece, 0, 1)) {
      st.activePiece = { ...st.activePiece, y: st.activePiece.y + 1 };
      st.dropElapsed = 0;
      st.lockElapsed = 0;
      if (awardPoint) {
        st.score += 1;
        setScore(st.score);
      }
      setActivePiece(st.activePiece);
      return true;
    }
    return false;
  }, []);

  const hardDrop = useCallback(() => {
    const st = engineRef.current;
    if (gameStateRef.current !== 'PLAYING' || !st.activePiece || st.clearingRows.length > 0) {
      return;
    }
    const ghostY = getGhostY(st.board, st.activePiece);
    const distance = Math.max(0, ghostY - st.activePiece.y);
    st.activePiece = { ...st.activePiece, y: ghostY };
    st.score += distance * 2;
    retroAudio.playHardDrop();
    lockActivePiece();
  }, [lockActivePiece]);

  const holdCurrentPiece = useCallback(() => {
    const st = engineRef.current;
    if (
      gameStateRef.current !== 'PLAYING' ||
      !st.activePiece ||
      !st.canHold ||
      st.clearingRows.length > 0
    ) {
      return;
    }
    const currentType = st.activePiece.type;
    if (st.holdPiece === null) {
      st.holdPiece = currentType;
      st.canHold = false;
      retroAudio.playHold();
      spawnNextPiece();
      st.canHold = false;
      setCanHold(false);
    } else {
      const swapType = st.holdPiece;
      st.holdPiece = currentType;
      st.canHold = false;
      st.lockElapsed = 0;
      st.lockResets = 0;
      st.dropElapsed = 0;
      const spawned = spawnPiece(swapType);
      if (!isValidPosition(st.board, spawned)) {
        finishGameOver();
        return;
      }
      st.activePiece = spawned;
      retroAudio.playHold();
      syncUiFromEngine();
    }
  }, [finishGameOver, spawnNextPiece, syncUiFromEngine]);

  // Persist theme choice
  const handleSelectTheme = (id: RetroThemeId) => {
    setThemeId(id);
    try {
      localStorage.setItem(THEME_KEY, id);
    } catch {
      // ignore
    }
  };

  // Sync audio toggles
  useEffect(() => {
    retroAudio.setSfxEnabled(sfxEnabled);
  }, [sfxEnabled]);

  useEffect(() => {
    retroAudio.setBgmEnabled(bgmEnabled, gameState === 'PLAYING');
  }, [bgmEnabled, gameState]);

  useEffect(() => {
    return () => {
      retroAudio.stopBgm();
      if (calloutTimerRef.current !== null) {
        window.clearTimeout(calloutTimerRef.current);
      }
    };
  }, []);

  // Main requestAnimationFrame loop (gravity, lock delay, line flash, DAS/ARR)
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(now - lastTime, 100);
      lastTime = now;

      if (gameStateRef.current === 'PLAYING') {
        const st = engineRef.current;

        if (st.clearingRows.length > 0) {
          st.clearElapsed += dt;
          if (st.clearElapsed >= LINE_FLASH_MS) {
            completeLineClear();
          }
        } else if (st.activePiece) {
          // DAS / ARR horizontal movement
          const keys = keysHeldRef.current;
          if (keys.dir !== 0) {
            keys.dasElapsed += dt;
            if (keys.dasElapsed >= DAS_MS) {
              keys.arrElapsed += dt;
              while (keys.arrElapsed >= ARR_MS) {
                keys.arrElapsed -= ARR_MS;
                moveHorizontal(keys.dir);
              }
            }
          }

          // Gravity / Soft drop
          const interval = keys.down
            ? Math.min(45, getDropIntervalMs(st.level))
            : getDropIntervalMs(st.level);

          st.dropElapsed += dt;
          if (st.dropElapsed >= interval) {
            st.dropElapsed = 0;
            if (isValidPosition(st.board, st.activePiece, 0, 1)) {
              st.activePiece = { ...st.activePiece, y: st.activePiece.y + 1 };
              st.lockElapsed = 0;
              if (keys.down) {
                st.score += 1;
                setScore(st.score);
              }
              setActivePiece(st.activePiece);
            }
          }

          // Lock delay when grounded
          if (st.activePiece && !isValidPosition(st.board, st.activePiece, 0, 1)) {
            st.lockElapsed += dt;
            if (st.lockElapsed >= LOCK_DELAY_MS) {
              lockActivePiece();
            }
          } else {
            st.lockElapsed = 0;
          }
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [completeLineClear, lockActivePiece, moveHorizontal]);

  // Keyboard listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
        e.preventDefault();
      }

      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (gameStateRef.current === 'PLAYING' || gameStateRef.current === 'PAUSED') {
          togglePause();
        }
        return;
      }

      if (gameStateRef.current === 'TITLE_MENU') {
        if (e.code === 'Enter' || e.code === 'Space') {
          startNewGame(startLevel);
        }
        return;
      }

      if (gameStateRef.current === 'GAME_OVER') {
        if (e.code === 'Enter') {
          startNewGame(startLevel);
        }
        return;
      }

      if (gameStateRef.current !== 'PLAYING') return;

      if (e.repeat) return;

      switch (e.code) {
        case 'ArrowLeft':
          keysHeldRef.current.left = true;
          keysHeldRef.current.dir = -1;
          keysHeldRef.current.dasElapsed = 0;
          keysHeldRef.current.arrElapsed = 0;
          moveHorizontal(-1);
          break;
        case 'ArrowRight':
          keysHeldRef.current.right = true;
          keysHeldRef.current.dir = 1;
          keysHeldRef.current.dasElapsed = 0;
          keysHeldRef.current.arrElapsed = 0;
          moveHorizontal(1);
          break;
        case 'ArrowDown':
          keysHeldRef.current.down = true;
          softDropStep(true);
          break;
        case 'ArrowUp':
        case 'KeyX':
          rotateActive(1);
          break;
        case 'KeyZ':
          rotateActive(-1);
          break;
        case 'Space':
          hardDrop();
          break;
        case 'KeyC':
        case 'ShiftLeft':
        case 'ShiftRight':
          holdCurrentPiece();
          break;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft') {
        keysHeldRef.current.left = false;
        keysHeldRef.current.dir = keysHeldRef.current.right ? 1 : 0;
        keysHeldRef.current.dasElapsed = 0;
        keysHeldRef.current.arrElapsed = 0;
      } else if (e.code === 'ArrowRight') {
        keysHeldRef.current.right = false;
        keysHeldRef.current.dir = keysHeldRef.current.left ? -1 : 0;
        keysHeldRef.current.dasElapsed = 0;
        keysHeldRef.current.arrElapsed = 0;
      } else if (e.code === 'ArrowDown') {
        keysHeldRef.current.down = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    hardDrop,
    holdCurrentPiece,
    moveHorizontal,
    rotateActive,
    softDropStep,
    startLevel,
    startNewGame,
    togglePause,
  ]);

  const handleClearHighScores = () => {
    try {
      localStorage.removeItem(HIGH_SCORES_KEY);
    } catch {
      // ignore
    }
    setHighScores([]);
    setIsNewBest(false);
  };

  return (
    <div
      data-theme={themeId}
      className="min-h-screen bg-[var(--bg-outer)] text-[var(--text-primary)] flex flex-col transition-colors duration-200"
    >
      {/* Top Bar: Clean 3-Zone Hardware Header */}
      <header className="border-b-2 border-[var(--border-outer)] bg-[var(--bg-cabinet)]">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          {/* Zone 1: Single-line Wordmark */}
          <span className="font-pixel text-base sm:text-lg tracking-wide text-[var(--text-primary)] whitespace-nowrap shrink-0">
            블록 1989
          </span>

          {/* Zone 2: Retro Hardware Palette Selector */}
          <nav
            aria-label="레트로 화면 테마"
            className="hidden sm:flex items-center gap-1 p-1 bg-[var(--bg-well)] border border-[var(--border-inner)]"
          >
            {(Object.keys(RETRO_THEMES) as RetroThemeId[]).map((id) => {
              const active = themeId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectTheme(id)}
                  className={`px-3 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-bg)] ${
                    active
                      ? 'bg-[var(--accent-bg)] text-[var(--accent-text)] font-bold'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {RETRO_THEMES[id].label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            {gameState === 'PLAYING' || gameState === 'PAUSED' ? (
              <button
                type="button"
                onClick={togglePause}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold bg-[var(--accent-bg)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-bg)]"
              >
                {gameState === 'PAUSED' ? (
                  <>
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    계속하기
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                    일시정지
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => startNewGame(startLevel)}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold bg-[var(--accent-bg)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-bg)]"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                게임 시작
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Arcade Cabinet Stage */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-4 sm:py-6">
        {/* Mobile Theme Switcher */}
        <div className="sm:hidden flex items-center gap-1 p-1 mb-3 bg-[var(--bg-well)] border border-[var(--border-inner)]">
          {(Object.keys(RETRO_THEMES) as RetroThemeId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => handleSelectTheme(id)}
              className={`px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                themeId === id
                  ? 'bg-[var(--accent-bg)] text-[var(--accent-text)] font-bold'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              {RETRO_THEMES[id].label}
            </button>
          ))}
        </div>

        <div className="w-full max-w-[920px] bg-[var(--bg-cabinet)] border-2 border-[var(--border-outer)] p-4 sm:p-6 shadow-2xl">
          <div className="grid grid-cols-1 md:grid-cols-[200px_minmax(0,300px)_200px] justify-center items-start gap-5 sm:gap-6">
            {/* Left Column: Hold, Audio/Display Options, Key Guide */}
            <aside className="order-2 md:order-1 flex flex-col gap-4">
              {/* Hold Box */}
              <section className="bg-[var(--bg-panel)] border-2 border-[var(--border-inner)] p-3">
                <div className="flex items-center justify-between mb-2">
                  <h2 className="font-pixel text-xs tracking-wider text-[var(--text-primary)]">
                    HOLD
                  </h2>
                  <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                    C / Shift
                  </span>
                </div>
                <div className="bg-[var(--bg-well)] border border-[var(--border-inner)] py-3 min-h-[78px] flex items-center justify-center">
                  <MiniPieceGrid type={holdPiece} theme={theme} dimmed={!canHold} />
                </div>
              </section>

              {/* Audio & Display Settings */}
              <section className="bg-[var(--bg-panel)] border-2 border-[var(--border-inner)] p-3">
                <h2 className="font-pixel text-xs tracking-wider text-[var(--text-primary)] mb-2.5">
                  옵션
                </h2>
                <div className="flex flex-col gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setBgmEnabled((v) => !v)}
                    className="flex items-center justify-between px-2.5 py-2 bg-[var(--bg-well)] border border-[var(--border-inner)] hover:border-[var(--accent-bg)] cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-2 text-[var(--text-primary)]">
                      {bgmEnabled ? (
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      배경 음악
                    </span>
                    <span className="font-mono-num font-bold text-[var(--accent-bg)]">
                      {bgmEnabled ? '켜짐' : '꺼짐'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSfxEnabled((v) => !v)}
                    className="flex items-center justify-between px-2.5 py-2 bg-[var(--bg-well)] border border-[var(--border-inner)] hover:border-[var(--accent-bg)] cursor-pointer transition-colors"
                  >
                    <span className="text-[var(--text-primary)]">효과음</span>
                    <span className="font-mono-num font-bold text-[var(--accent-bg)]">
                      {sfxEnabled ? '켜짐' : '꺼짐'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowGhost((v) => !v)}
                    className="flex items-center justify-between px-2.5 py-2 bg-[var(--bg-well)] border border-[var(--border-inner)] hover:border-[var(--accent-bg)] cursor-pointer transition-colors"
                  >
                    <span className="text-[var(--text-primary)]">착지 가이드</span>
                    <span className="font-mono-num font-bold text-[var(--accent-bg)]">
                      {showGhost ? '켜짐' : '꺼짐'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setScanlines((v) => !v)}
                    className="flex items-center justify-between px-2.5 py-2 bg-[var(--bg-well)] border border-[var(--border-inner)] hover:border-[var(--accent-bg)] cursor-pointer transition-colors"
                  >
                    <span className="text-[var(--text-primary)]">CRT 주사선</span>
                    <span className="font-mono-num font-bold text-[var(--accent-bg)]">
                      {scanlines ? '켜짐' : '꺼짐'}
                    </span>
                  </button>
                </div>
              </section>

              {/* Desktop Key Reference */}
              <section className="hidden md:block bg-[var(--bg-panel)] border-2 border-[var(--border-inner)] p-3">
                <h2 className="font-pixel text-xs tracking-wider text-[var(--text-primary)] mb-2.5">
                  조작키
                </h2>
                <dl className="grid grid-cols-[1fr_auto] gap-y-1.5 gap-x-2 text-xs">
                  <dt className="text-[var(--text-muted)]">좌우 이동</dt>
                  <dd className="font-mono-num text-[var(--text-primary)] text-right">← →</dd>
                  <dt className="text-[var(--text-muted)]">회전 / 역회전</dt>
                  <dd className="font-mono-num text-[var(--text-primary)] text-right">↑ · Z</dd>
                  <dt className="text-[var(--text-muted)]">빠른 낙하</dt>
                  <dd className="font-mono-num text-[var(--text-primary)] text-right">↓</dd>
                  <dt className="text-[var(--text-muted)]">즉시 낙하</dt>
                  <dd className="font-mono-num text-[var(--text-primary)] text-right">Space</dd>
                  <dt className="text-[var(--text-muted)]">블록 보관</dt>
                  <dd className="font-mono-num text-[var(--text-primary)] text-right">C</dd>
                  <dt className="text-[var(--text-muted)]">일시정지</dt>
                  <dd className="font-mono-num text-[var(--text-primary)] text-right">P / Esc</dd>
                </dl>
              </section>
            </aside>

            {/* Center Column: Primary 10x20 Retro Playfield */}
            <div className="order-1 md:order-2 flex flex-col items-center">
              {/* Mobile Quick Score Strip */}
              <div className="w-full max-w-[300px] md:hidden grid grid-cols-3 gap-2 mb-2 bg-[var(--bg-panel)] border-2 border-[var(--border-inner)] p-2 text-center">
                <div>
                  <div className="text-[10px] text-[var(--text-muted)]">SCORE</div>
                  <div className="font-mono-num text-sm font-bold">{score.toLocaleString()}</div>
                </div>
                <div>
                  <div className="text-[10px] text-[var(--text-muted)]">LEVEL</div>
                  <div className="font-mono-num text-sm font-bold">{level}</div>
                </div>
                <div>
                  <div className="text-[10px] text-[var(--text-muted)]">LINES</div>
                  <div className="font-mono-num text-sm font-bold">{lines}</div>
                </div>
              </div>

              <div className="relative w-full max-w-[300px] bg-[var(--bg-well)] border-4 border-[var(--border-outer)] p-1">
                <BoardCanvas
                  board={board}
                  activePiece={activePiece}
                  clearingRows={clearingRows}
                  showGhost={showGhost}
                  scanlines={scanlines}
                  theme={theme}
                />

                {/* Line Clear Callout Banner */}
                {actionCallout && gameState === 'PLAYING' && (
                  <div className="pointer-events-none absolute top-4 inset-x-0 flex justify-center">
                    <span className="font-pixel text-xs px-3 py-1 bg-[var(--accent-bg)] text-[var(--accent-text)] border border-[var(--border-outer)]">
                      {actionCallout}
                    </span>
                  </div>
                )}

                {/* TITLE_MENU Overlay */}
                {gameState === 'TITLE_MENU' && (
                  <div className="absolute inset-0 bg-[var(--bg-well)]/92 flex flex-col items-center justify-center p-6 text-center">
                    <h1 className="font-pixel text-2xl leading-snug text-[var(--text-primary)] mb-2 text-balance">
                      블록 1989
                    </h1>
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed mb-6">
                      떨어지는 테트로미노를 회전하고 배치해 가로줄을 완성하세요.
                    </p>

                    <div className="w-full bg-[var(--bg-panel)] border-2 border-[var(--border-inner)] p-3 mb-5">
                      <div className="flex items-center justify-between text-xs mb-2">
                        <span className="text-[var(--text-muted)]">시작 레벨</span>
                        <span className="font-mono-num font-bold text-[var(--text-primary)]">
                          Lv. {startLevel}
                        </span>
                      </div>
                      <div className="grid grid-cols-5 gap-1">
                        {[1, 3, 5, 7, 10].map((lv) => (
                          <button
                            key={lv}
                            type="button"
                            onClick={() => setStartLevel(lv)}
                            className={`py-1.5 font-mono-num text-xs font-bold cursor-pointer border transition-colors ${
                              startLevel === lv
                                ? 'bg-[var(--accent-bg)] text-[var(--accent-text)] border-[var(--accent-bg)]'
                                : 'bg-[var(--bg-well)] text-[var(--text-primary)] border-[var(--border-inner)] hover:border-[var(--accent-bg)]'
                            }`}
                          >
                            {lv}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => startNewGame(startLevel)}
                      className="w-full py-3 px-6 font-bold text-sm bg-[var(--accent-bg)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] cursor-pointer transition-colors"
                    >
                      게임 시작
                    </button>
                    <p className="mt-3 text-[11px] text-[var(--text-muted)]">
                      Enter 또는 Space 키로 바로 시작
                    </p>
                  </div>
                )}

                {/* PAUSED Overlay */}
                {gameState === 'PAUSED' && (
                  <div className="absolute inset-0 bg-[var(--bg-well)]/90 flex flex-col items-center justify-center p-6 text-center">
                    <h2 className="font-pixel text-xl text-[var(--text-primary)] mb-2">
                      일시정지
                    </h2>
                    <p className="text-xs text-[var(--text-muted)] mb-6">
                      P 또는 Esc 키를 누르면 계속 진행합니다.
                    </p>
                    <div className="w-full flex flex-col gap-2.5">
                      <button
                        type="button"
                        onClick={togglePause}
                        className="w-full py-2.5 px-4 font-bold text-sm bg-[var(--accent-bg)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] cursor-pointer transition-colors"
                      >
                        계속하기
                      </button>
                      <button
                        type="button"
                        onClick={() => startNewGame(startLevel)}
                        className="w-full py-2.5 px-4 font-medium text-sm bg-[var(--bg-panel)] border border-[var(--border-inner)] text-[var(--text-primary)] hover:border-[var(--accent-bg)] cursor-pointer transition-colors"
                      >
                        다시 시작
                      </button>
                    </div>
                  </div>
                )}

                {/* GAME_OVER Overlay */}
                {gameState === 'GAME_OVER' && (
                  <div className="absolute inset-0 bg-[var(--bg-well)]/94 flex flex-col items-center justify-center p-6 text-center">
                    <h2 className="font-pixel text-xl text-[var(--text-primary)] mb-1">
                      GAME OVER
                    </h2>
                    {isNewBest && (
                      <p className="text-xs font-bold text-[var(--accent-bg)] mb-3">
                        신기록 달성!
                      </p>
                    )}

                    <div className="w-full bg-[var(--bg-panel)] border-2 border-[var(--border-inner)] p-3.5 my-4 flex flex-col gap-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-[var(--text-muted)]">최종 점수</span>
                        <span className="font-mono-num font-bold text-sm text-[var(--text-primary)]">
                          {score.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--text-muted)]">도달 레벨</span>
                        <span className="font-mono-num font-bold text-[var(--text-primary)]">
                          Lv. {level}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--text-muted)]">제거한 줄</span>
                        <span className="font-mono-num font-bold text-[var(--text-primary)]">
                          {lines}줄
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => startNewGame(startLevel)}
                      className="w-full py-3 px-6 font-bold text-sm bg-[var(--accent-bg)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] cursor-pointer transition-colors whitespace-nowrap"
                    >
                      다시 하기
                    </button>
                  </div>
                )}
              </div>

              {/* Mobile / Touch Arcade Controls */}
              <div className="md:hidden w-full max-w-[300px] mt-3 grid grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => moveHorizontal(-1)}
                  aria-label="왼쪽 이동"
                  className="min-h-[44px] flex items-center justify-center bg-[var(--bg-panel)] border-2 border-[var(--border-inner)] active:bg-[var(--accent-bg)] active:text-[var(--accent-text)]"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => softDropStep(true)}
                  aria-label="아래로 이동"
                  className="min-h-[44px] flex items-center justify-center bg-[var(--bg-panel)] border-2 border-[var(--border-inner)] active:bg-[var(--accent-bg)] active:text-[var(--accent-text)]"
                >
                  <ArrowDown className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveHorizontal(1)}
                  aria-label="오른쪽 이동"
                  className="min-h-[44px] flex items-center justify-center bg-[var(--bg-panel)] border-2 border-[var(--border-inner)] active:bg-[var(--accent-bg)] active:text-[var(--accent-text)]"
                >
                  <ArrowRight className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => rotateActive(1)}
                  aria-label="시계 방향 회전"
                  className="min-h-[44px] flex items-center justify-center bg-[var(--bg-panel)] border-2 border-[var(--border-inner)] active:bg-[var(--accent-bg)] active:text-[var(--accent-text)]"
                >
                  <RotateCw className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={() => rotateActive(-1)}
                  aria-label="반시계 회전"
                  className="min-h-[44px] flex items-center justify-center gap-1 text-xs font-bold bg-[var(--bg-panel)] border-2 border-[var(--border-inner)] active:bg-[var(--accent-bg)] active:text-[var(--accent-text)]"
                >
                  <RotateCcw className="w-4 h-4" />
                  역회전
                </button>
                <button
                  type="button"
                  onClick={holdCurrentPiece}
                  className="min-h-[44px] flex items-center justify-center text-xs font-bold bg-[var(--bg-panel)] border-2 border-[var(--border-inner)] active:bg-[var(--accent-bg)] active:text-[var(--accent-text)]"
                >
                  보관
                </button>
                <button
                  type="button"
                  onClick={hardDrop}
                  className="col-span-2 min-h-[44px] flex items-center justify-center gap-1.5 text-xs font-bold bg-[var(--accent-bg)] text-[var(--accent-text)] border-2 border-[var(--border-outer)]"
                >
                  <CornerDownLeft className="w-4 h-4" />
                  즉시 낙하
                </button>
              </div>
            </div>

            {/* Right Column: Scoreboard, Next Queue, High Scores */}
            <aside className="order-3 flex flex-col gap-4">
              {/* Next 3 Pieces */}
              <section className="bg-[var(--bg-panel)] border-2 border-[var(--border-inner)] p-3">
                <h2 className="font-pixel text-xs tracking-wider text-[var(--text-primary)] mb-2">
                  NEXT
                </h2>
                <div className="bg-[var(--bg-well)] border border-[var(--border-inner)] py-2 flex flex-col gap-2">
                  {nextQueue.slice(0, 3).map((pieceType, idx) => (
                    <div key={`${pieceType}-${idx}`} className="py-0.5">
                      <MiniPieceGrid type={pieceType} theme={theme} />
                    </div>
                  ))}
                </div>
              </section>

              {/* Score / Level / Lines (Desktop) */}
              <section className="hidden md:flex flex-col gap-3 bg-[var(--bg-panel)] border-2 border-[var(--border-inner)] p-3">
                <div>
                  <div className="font-pixel text-[11px] text-[var(--text-muted)] mb-0.5">
                    SCORE
                  </div>
                  <div className="font-mono-num text-2xl font-bold text-[var(--text-primary)]">
                    {score.toLocaleString()}
                  </div>
                </div>
                <div className="h-px bg-[var(--border-inner)]" />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="font-pixel text-[11px] text-[var(--text-muted)] mb-0.5">
                      LEVEL
                    </div>
                    <div className="font-mono-num text-lg font-bold text-[var(--text-primary)]">
                      {level}
                    </div>
                  </div>
                  <div>
                    <div className="font-pixel text-[11px] text-[var(--text-muted)] mb-0.5">
                      LINES
                    </div>
                    <div className="font-mono-num text-lg font-bold text-[var(--text-primary)]">
                      {lines}
                    </div>
                  </div>
                </div>
              </section>

              {/* Local Top 5 High Scores */}
              <section className="bg-[var(--bg-panel)] border-2 border-[var(--border-inner)] p-3">
                <div className="flex items-center justify-between mb-2">
                  <h2 className="font-pixel text-xs tracking-wider text-[var(--text-primary)]">
                    최고 기록
                  </h2>
                  {highScores.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearHighScores}
                      className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      초기화
                    </button>
                  )}
                </div>

                {highScores.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)] py-2">
                    아직 기록이 없습니다.
                  </p>
                ) : (
                  <ol className="flex flex-col gap-1.5 text-xs">
                    {highScores.map((entry, idx) => (
                      <li
                        key={`${entry.score}-${entry.date}-${idx}`}
                        className="flex items-center justify-between py-1 border-b border-[var(--border-inner)] last:border-b-0"
                      >
                        <span className="font-mono-num text-[var(--text-muted)]">
                          {idx + 1}. <span className="text-[var(--text-primary)] font-bold">{entry.score.toLocaleString()}</span>
                        </span>
                        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                          Lv.{entry.level} · {entry.lines}줄
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </aside>
          </div>
        </div>
      </main>
    </div>
  );
}
