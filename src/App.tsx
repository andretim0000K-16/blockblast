import { useState, useCallback, useEffect, useRef } from 'react';

// ===== GAME MODES =====
type GameMode = 'classic' | 'mini' | 'mega' | 'blitz';

interface GameModeConfig {
  id: GameMode;
  name: string;
  size: number;
  description: string;
  icon: string;
}

const GAME_MODES: GameModeConfig[] = [
  { id: 'classic', name: 'Классика', size: 8, description: 'Стандартное поле 8×8', icon: '🎮' },
  { id: 'mini', name: 'Мини', size: 5, description: 'Быстрая игра 5×5', icon: '⚡' },
  { id: 'mega', name: 'Мега', size: 10, description: 'Сложное поле 10×10', icon: '🏆' },
  { id: 'blitz', name: 'Блиц', size: 6, description: 'Среднее поле 6×6', icon: '🔥' },
];

// ===== THEMES =====
interface Theme {
  id: string;
  name: string;
  background: string;
  accent: string;
  colors: string[];
}

const THEMES: Theme[] = [
  {
    id: 'neon',
    name: 'Неон',
    background: 'linear-gradient(135deg, #0f0c29, #302b63, #24243e)',
    accent: '#ff6b6b',
    colors: ['#ff6b6b', '#feca57', '#48dbfb', '#1dd1a1', '#ff9ff3', '#f368e0', '#54a0ff', '#ff9f43'],
  },
  {
    id: 'ocean',
    name: 'Океан',
    background: 'linear-gradient(135deg, #0a3d62, #0c5c71, #1e5f74)',
    accent: '#00d2d3',
    colors: ['#00d2d3', '#54a0ff', '#2e86de', '#48dbfb', '#0abde3', '#10ac84', '#1dd1a1', '#00d2d3'],
  },
  {
    id: 'sunset',
    name: 'Закат',
    background: 'linear-gradient(135deg, #2d1b69, #6b2d5b, #c0392b)',
    accent: '#ff9ff3',
    colors: ['#ff9ff3', '#feca57', '#ff6b6b', '#f368e0', '#ee5a6f', '#ff9f43', '#feca57', '#ff6348'],
  },
  {
    id: 'forest',
    name: 'Лес',
    background: 'linear-gradient(135deg, #1e3c72, #2a5298, #134e5e)',
    accent: '#1dd1a1',
    colors: ['#1dd1a1', '#10ac84', '#0abde3', '#48dbfb', '#1dd1a1', '#2ed573', '#7bed9f', '#26de81'],
  },
  {
    id: 'candy',
    name: 'Карамель',
    background: 'linear-gradient(135deg, #6c5ce7, #a29bfe, #fd79a8)',
    accent: '#fd79a8',
    colors: ['#fd79a8', '#e84393', '#a29bfe', '#6c5ce7', '#fdcb6e', '#f39c12', '#ff7675', '#d63031'],
  },
];

// ===== TYPES =====
type CellColor = string | null;
type Board = CellColor[][];
type Shape = number[][];

interface Piece {
  shape: Shape;
  color: string;
  used: boolean;
}

interface LeaderboardEntry {
  name: string;
  score: number;
  mode: GameMode;
  date: string;
}

// ===== SHAPES =====
const SHAPES: Shape[] = [
  [[1]],
  [[1, 1]],
  [[1], [1]],
  [[1, 1, 1]],
  [[1], [1], [1]],
  [[1, 1, 1, 1]],
  [[1], [1], [1], [1]],
  [[1, 1], [1, 1]],
  [[1, 1, 1], [1, 0, 0]],
  [[1, 1, 1], [0, 0, 1]],
  [[1, 0, 0], [1, 1, 1]],
  [[0, 0, 1], [1, 1, 1]],
  [[1, 1], [1, 0]],
  [[1, 1], [0, 1]],
  [[1, 0], [1, 1]],
  [[0, 1], [1, 1]],
  [[1, 1, 1], [1, 1, 1]],
  [[1, 1, 1, 1], [1, 0, 0, 0]],
  [[1, 1, 1], [0, 1, 0], [0, 1, 0]],
  [[1, 1, 1, 1], [0, 0, 1, 1]],
  [[1, 1], [1, 0], [1, 0]],
  [[1, 1], [0, 1], [0, 1]],
  [[1, 0], [1, 0], [1, 1]],
  [[0, 1], [0, 1], [1, 1]],
];

// ===== HELPERS =====
function createEmptyBoard(size: number): Board {
  return Array.from({ length: size }, () => Array<CellColor>(size).fill(null));
}

function randomPiece(colors: string[]): Piece {
  const shape = SHAPES[Math.floor(Math.random() * SHAPES.length)];
  const color = colors[Math.floor(Math.random() * colors.length)];
  return { shape, color, used: false };
}

function spawnPieces(colors: string[]): Piece[] {
  return [randomPiece(colors), randomPiece(colors), randomPiece(colors)];
}

function canPlace(board: Board, shape: Shape, r: number, c: number, size: number): boolean {
  for (let dr = 0; dr < shape.length; dr++) {
    for (let dc = 0; dc < shape[0].length; dc++) {
      if (!shape[dr][dc]) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= size || nc < 0 || nc >= size) return false;
      if (board[nr][nc]) return false;
    }
  }
  return true;
}

function canPlaceAnywhere(board: Board, piece: Piece, size: number): boolean {
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (canPlace(board, piece.shape, r, c, size)) return true;
    }
  }
  return false;
}

function findClearableCells(board: Board, size: number): Set<string> {
  const toClear = new Set<string>();

  // Horizontal lines
  for (let r = 0; r < size; r++) {
    if (board[r].every((v) => v !== null)) {
      for (let c = 0; c < size; c++) toClear.add(`${r},${c}`);
    }
  }

  // Vertical lines
  for (let c = 0; c < size; c++) {
    let full = true;
    for (let r = 0; r < size; r++) {
      if (!board[r][c]) {
        full = false;
        break;
      }
    }
    if (full) {
      for (let r = 0; r < size; r++) toClear.add(`${r},${c}`);
    }
  }

  return toClear;
}

function getLeaderboard(mode: GameMode): LeaderboardEntry[] {
  const data = localStorage.getItem(`bb_leaderboard_${mode}`);
  return data ? JSON.parse(data) : [];
}

function saveLeaderboard(mode: GameMode, entries: LeaderboardEntry[]) {
  localStorage.setItem(`bb_leaderboard_${mode}`, JSON.stringify(entries));
}

function addLeaderboardEntry(mode: GameMode, name: string, score: number) {
  const entries = getLeaderboard(mode);
  entries.push({
    name,
    score,
    mode,
    date: new Date().toLocaleDateString('ru-RU'),
  });
  entries.sort((a, b) => b.score - a.score);
  const top10 = entries.slice(0, 10);
  saveLeaderboard(mode, top10);
}

// ===== MAIN COMPONENT =====
export default function App() {
  const [gameMode, setGameMode] = useState<GameMode>('classic');
  const [boardSize, setBoardSize] = useState(8);
  const [theme, setTheme] = useState<Theme>(THEMES[0]);
  const [board, setBoard] = useState<Board>(createEmptyBoard(8));
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [linesCount, setLinesCount] = useState(0);
  const [pieces, setPieces] = useState<Piece[]>(spawnPieces(THEMES[0].colors));
  const [clearingCells, setClearingCells] = useState<Set<string>>(new Set());
  const [gameOver, setGameOver] = useState(false);
  const [previewCells, setPreviewCells] = useState<{ cells: Set<string>; valid: boolean }>({
    cells: new Set(),
    valid: false,
  });
  const [dragPieceIdx, setDragPieceIdx] = useState<number | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [combo, setCombo] = useState(0);
  const [showCombo, setShowCombo] = useState(false);
  const [scorePopup, setScorePopup] = useState<{ value: number; key: number } | null>(null);
  const [showMenu, setShowMenu] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [playerName, setPlayerName] = useState('');
  const [cellSize, setCellSize] = useState(40);

  const boardRef = useRef<HTMLDivElement>(null);
  const popupKey = useRef(0);

  // Calculate cell size based on board
  useEffect(() => {
    const calculateCellSize = () => {
      if (boardRef.current) {
        const rect = boardRef.current.getBoundingClientRect();
        const padding = 16; // p-2 = 8px * 2
        const gap = 3 * (boardSize - 1); // gap between cells
        const availableWidth = rect.width - padding - gap;
        const newCellSize = Math.floor(availableWidth / boardSize);
        setCellSize(newCellSize);
      }
    };

    calculateCellSize();
    window.addEventListener('resize', calculateCellSize);
    return () => window.removeEventListener('resize', calculateCellSize);
  }, [boardSize]);

  // Load best score for current mode
  useEffect(() => {
    const saved = localStorage.getItem(`bb_best_${gameMode}`);
    setBest(saved ? +saved : 0);
  }, [gameMode]);

  const modeDef = MODES.find((m) => m.id === mode)!;
  const bestKey = `bb_best_${mode}`;

  // Update best score & count NEW RECORDS
  useEffect(() => {
    if (score > 0 && score > best) {
      setBest(score);
      localStorage.setItem(`bb_best_${gameMode}`, String(score));
    }
  }, [score, best, gameMode]);

  // Check game over
  useEffect(() => {
    recordShownRef.current = false;
  }, [mode]);

  // Timers: countdown (time attack) and stopwatch (other modes)
  useEffect(() => {
    if (paused || gameOver) return;
    const interval = setInterval(() => {
      setElapsed((e) => e + 1);
      if (modeDef.timeLimit) {
        setTimeLeft((t) => {
          if (t === null) return t;
          if (t <= 1) {
            clearInterval(interval);
            setGameOver(true);
            return 0;
          }
          return t - 1;
        });
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [paused, gameOver, modeDef.timeLimit, mode]);

  // Check game over when pieces/board change (not in Zen — pieces reroll instead)
  useEffect(() => {
    if (gameOver || paused) return;
    const remaining = pieces.filter((p) => !p.used);
    if (remaining.length === 0) return;
    const anyCanPlace = remaining.some((p) => canPlaceAnywhere(board, p, boardSize));
    if (!anyCanPlace) {
      if (mode === 'zen') {
        // In Zen mode pieces never end the game — just reroll them
        setPieces(spawnPieces());
      } else {
        setGameOver(true);
      }
    }
  }, [pieces, board, boardSize]);

  const restartGame = useCallback(() => {
    // Random theme on restart
    const newTheme = THEMES[Math.floor(Math.random() * THEMES.length)];
    setTheme(newTheme);
    setBoard(createEmptyBoard(boardSize));
    setScore(0);
    setLinesCount(0);
    setPieces(spawnPieces(newTheme.colors));
    setGameOver(false);
    setPaused(false);
    setClearingCells(new Set());
    setCombo(0);
    setScorePopup(null);
    setShowMenu(false);
  }, [boardSize]);

  const changeMode = useCallback((mode: GameMode) => {
    const config = GAME_MODES.find((m) => m.id === mode);
    if (!config) return;
    setGameMode(mode);
    setBoardSize(config.size);
    setBoard(createEmptyBoard(config.size));
    setScore(0);
    setLinesCount(0);
    setPieces(spawnPieces(theme.colors));
    setGameOver(false);
    setClearingCells(new Set());
    setCombo(0);
    setScorePopup(null);
    setShowMenu(false);
  }, [theme.colors]);

  const restartGame = useCallback(() => {
    startGame(mode);
  }, [mode, startGame]);

  const togglePause = useCallback(() => {
    if (gameOver) return;
    setPaused((p) => {
      const next = !p;
      if (next) {
        // cancel any active drag when pausing
        setDragPieceIdx(null);
        setDragPos(null);
        setPreviewCells({ cells: new Set(), valid: false, row: -1, col: -1 });
      }
      return next;
    });
  }, [gameOver]);

  // Space / P hotkeys for pause
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key.toLowerCase() === 'p' || e.key.toLowerCase() === 'з') {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'IFRAME') return;
        e.preventDefault();
        togglePause();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [togglePause]);

  const handlePlace = useCallback(
    (pieceIdx: number, r: number, c: number) => {
      const piece = pieces[pieceIdx];
      if (!piece || piece.used) return;
      if (!canPlace(board, piece.shape, r, c, boardSize)) return;

      const newBoard = board.map((row) => [...row]);
      let cellsPlaced = 0;
      piece.shape.forEach((row, dr) => {
        row.forEach((v, dc) => {
          if (v) {
            newBoard[r + dr][c + dc] = piece.color;
            cellsPlaced++;
          }
        });
      });

      setBoard(newBoard);
      setScore((s) => s + cellsPlaced);

      const newPieces = pieces.map((p, i) => (i === pieceIdx ? { ...p, used: true } : p));
      setPieces(newPieces);

      const toClear = findClearableCells(newBoard, boardSize);
      if (toClear.size > 0) {
        setClearingCells(toClear);
        const newCombo = combo + 1;
        setCombo(newCombo);
        setShowCombo(true);
        setTimeout(() => setShowCombo(false), 1500);

        const bonus = toClear.size * 10 + (newCombo > 1 ? newCombo * 20 : 0);

        popupKey.current += 1;
        setScorePopup({ value: bonus, key: popupKey.current });
        setTimeout(() => setScorePopup(null), 1200);

        setTimeout(() => {
          const clearedBoard = newBoard.map((row) => [...row]);
          toClear.forEach((key) => {
            const [cr, cc] = key.split(',').map(Number);
            clearedBoard[cr][cc] = null;
          });
          setBoard(clearedBoard);
          setScore((s) => s + bonus);
          setLinesCount((l) => l + 1);
          setClearingCells(new Set());
        }, 500);
      } else {
        setCombo(0);
      }

      if (newPieces.every((p) => p.used)) {
        setTimeout(() => {
          setPieces(spawnPieces(theme.colors));
        }, 300);
      }
    },
    [board, pieces, combo, boardSize, theme.colors]
  );

  const getCellFromPointer = useCallback(
    (clientX: number, clientY: number, pieceShape: Shape): { r: number; c: number } | null => {
      if (!boardRef.current) return null;
      const rect = boardRef.current.getBoundingClientRect();
      const padding = 8;
      const innerWidth = rect.width - padding * 2;
      const innerHeight = rect.height - padding * 2;
      const cellW = innerWidth / boardSize;
      const cellH = innerHeight / boardSize;

      const offsetY = -cellH * 2;
      const offsetX = -(pieceShape[0].length * cellW) / 2;

      const x = clientX - rect.left - padding + offsetX;
      const y = clientY - rect.top - padding + offsetY;

      const c = Math.floor(x / cellW);
      const r = Math.floor(y / cellH);

      if (r < 0 || r >= boardSize || c < 0 || c >= boardSize) return null;
      return { r, c };
    },
    [boardSize]
  );

  // Global pointer handlers
  useEffect(() => {
    const handleGlobalMove = (e: PointerEvent) => {
      if (dragPieceIdx === null) return;
      e.preventDefault();

      setDragPos({ x: e.clientX, y: e.clientY });

      const piece = pieces[dragPieceIdx];
      if (!piece) return;

      const cellPos = getCellFromPointer(e.clientX, e.clientY, piece.shape);
      if (!cellPos) {
        setPreviewCells({ cells: new Set(), valid: false });
        return;
      }

      const { r, c } = cellPos;
      const valid = canPlace(board, piece.shape, r, c, boardSize);
      const cells = new Set<string>();

      piece.shape.forEach((row, dr) => {
        row.forEach((v, dc) => {
          if (v) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < boardSize && nc >= 0 && nc < boardSize) {
              cells.add(`${nr},${nc}`);
            }
          }
        });
      });

      setPreviewCells({ cells, valid });
    };

    const handleGlobalUp = (e: PointerEvent) => {
      if (dragPieceIdx === null) return;
      e.preventDefault();

      const piece = pieces[dragPieceIdx];
      if (piece) {
        const cellPos = getCellFromPointer(e.clientX, e.clientY, piece.shape);
        if (cellPos && canPlace(board, piece.shape, cellPos.r, cellPos.c, boardSize)) {
          handlePlace(dragPieceIdx, cellPos.r, cellPos.c);
        }
      }

      setDragPieceIdx(null);
      setDragPos(null);
      setPreviewCells({ cells: new Set(), valid: false });
    };

    if (dragPieceIdx !== null) {
      window.addEventListener('pointermove', handleGlobalMove, { passive: false });
      window.addEventListener('pointerup', handleGlobalUp, { passive: false });
      window.addEventListener('pointercancel', handleGlobalUp, { passive: false });
    }

    return () => {
      window.removeEventListener('pointermove', handleGlobalMove);
      window.removeEventListener('pointerup', handleGlobalUp);
      window.removeEventListener('pointercancel', handleGlobalUp);
    };
  }, [dragPieceIdx, pieces, board, getCellFromPointer, handlePlace, boardSize]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent, idx: number) => {
      e.preventDefault();
      if (paused || gameOver) return;
      const piece = pieces[idx];
      if (piece.used) return;

      setDragPieceIdx(idx);
      setDragPos({ x: e.clientX, y: e.clientY });
    },
    [pieces, paused, gameOver]
  );

  const handleSaveScore = () => {
    if (playerName.trim()) {
      addLeaderboardEntry(gameMode, playerName.trim(), score);
      setPlayerName('');
    }
  };

  const dragPiece = dragPieceIdx !== null ? pieces[dragPieceIdx] : null;
  const currentMode = GAME_MODES.find((m) => m.id === gameMode);

  // Measure the board so the dragged piece renders at EXACTLY board-cell size (no shrinking)
  const [boardPx, setBoardPx] = useState(0);
  useEffect(() => {
    const el = boardRef.current;
    if (!el) return;
    const update = () => setBoardPx(el.getBoundingClientRect().width);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const boardPadding = 8;
  const boardGap = 3;
  const cellPx = boardPx > 0 ? (boardPx - boardPadding * 2 - boardGap * (SIZE - 1)) / SIZE : 36;
  const dragOffsetY = cellPx * 2; // piece floats above the cursor, matching the preview offset

  return (
    <div
      className="min-h-screen text-white overflow-x-hidden select-none transition-all duration-1000"
      style={{ background: theme.background }}
    >
      {/* Header with Menu */}
      <header className="relative px-4 pt-6 pb-2">
        <div className="max-w-lg mx-auto flex justify-between items-center">
          <h1
            className="text-3xl sm:text-4xl font-extrabold bg-clip-text text-transparent"
            style={{
              backgroundImage: `linear-gradient(90deg, ${theme.colors[0]}, ${theme.colors[1]}, ${theme.colors[2]})`,
              animation: 'glow 3s ease-in-out infinite',
            }}
          >
            BLOCK BLAST
          </h1>
          <button
            onClick={() => setShowMenu(!showMenu)}
            className="p-2 bg-white/10 rounded-xl hover:bg-white/20 transition-colors"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-6 w-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        </div>

        {/* Dropdown Menu */}
        {showMenu && (
          <div
            className="absolute top-20 right-4 bg-black/80 backdrop-blur-md rounded-2xl border border-white/10 p-4 shadow-2xl z-50 min-w-[200px]"
            style={{ animation: 'fadeIn 0.3s ease-out' }}
          >
            <button
              onClick={restartGame}
              className="w-full text-left px-4 py-2 hover:bg-white/10 rounded-lg transition-colors flex items-center gap-2"
            >
              <span>🔄</span> Новая игра
            </button>
            <button
              onClick={() => {
                setShowLeaderboard(true);
                setShowMenu(false);
              }}
              className="w-full text-left px-4 py-2 hover:bg-white/10 rounded-lg transition-colors flex items-center gap-2"
            >
              <span>🏆</span> Таблица лидеров
            </button>
            <hr className="my-2 border-white/10" />
            <p className="text-xs text-gray-400 px-4 mb-2">Режим игры:</p>
            {GAME_MODES.map((mode) => (
              <button
                key={mode.id}
                onClick={() => changeMode(mode.id)}
                className={`w-full text-left px-4 py-2 hover:bg-white/10 rounded-lg transition-colors flex items-center gap-2 ${
                  gameMode === mode.id ? 'bg-white/10' : ''
                }`}
              >
                <span>{mode.icon}</span> {mode.name}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Game Info */}
      <section className="text-center px-5 pb-4">
        <p className="text-sm text-gray-400">
          {currentMode?.icon} {currentMode?.name} — {currentMode?.description}
        </p>
      </section>

      {/* Game Modes */}
      <section className="max-w-lg mx-auto px-4 pb-4">
        <h2 className="text-center text-sm uppercase tracking-widest text-[#b8b8d4] mb-3">Выбери режим</h2>
        <div className="grid grid-cols-2 gap-2">
          {MODES.map((m) => {
            const active = m.id === mode;
            const modeBest = +(localStorage.getItem(`bb_best_${m.id}`) || 0);
            return (
              <button
                key={m.id}
                onClick={() => startGame(m.id)}
                className={`text-left p-3 rounded-2xl border transition-all cursor-pointer ${
                  active
                    ? 'bg-white/[0.12] border-[#48dbfb]/60 shadow-[0_0_15px_rgba(72,219,251,0.25)] scale-[1.02]'
                    : 'bg-white/[0.04] border-white/10 hover:bg-white/[0.08] hover:scale-[1.02]'
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xl">{m.icon}</span>
                  <span className={`font-bold text-sm ${active ? 'text-[#48dbfb]' : 'text-white'}`}>{m.label}</span>
                  {active && <span className="ml-auto text-[10px] bg-[#48dbfb]/20 text-[#48dbfb] px-2 py-0.5 rounded-full">активен</span>}
                </div>
                <p className="text-[11px] text-gray-400 leading-snug mb-1">{m.desc}</p>
                <p className="text-[10px] text-[#feca57]">🏆 Рекорд режима: {modeBest}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Game Container */}
      <section className="max-w-lg mx-auto px-4 pb-6">
        <div className="bg-black/30 rounded-3xl border border-white/10 p-4 sm:p-5 shadow-[0_20px_60px_rgba(0,0,0,0.5)]">
          {/* Score Bar */}
          <div className="flex justify-between mb-4 gap-2 relative">
            <div className="bg-white/[0.08] px-3 py-2 rounded-xl text-center flex-1">
              <small className="block text-gray-400 text-[10px] uppercase tracking-wider">Счёт</small>
              <strong className="text-xl sm:text-2xl text-yellow-400">{score}</strong>
            </div>
            <div className="bg-white/[0.08] px-3 py-2 rounded-xl text-center flex-1">
              <small className="block text-gray-400 text-[10px] uppercase tracking-wider">Рекорд</small>
              <strong className="text-xl sm:text-2xl text-yellow-400">{best}</strong>
            </div>
            <div className="bg-white/[0.08] px-3 py-2 rounded-xl text-center flex-1">
              <small className="block text-gray-400 text-[10px] uppercase tracking-wider">Линий</small>
              <strong className="text-xl sm:text-2xl text-yellow-400">{linesCount}</strong>
            </div>

            {scorePopup && (
              <div
                key={scorePopup.key}
                className="absolute -top-2 left-1/2 -translate-x-1/2 text-green-400 font-bold text-lg pointer-events-none"
                style={{ animation: 'scoreFloat 1.2s ease-out forwards' }}
              >
                +{scorePopup.value}
              </div>
            )}
          </div>

          {showCombo && combo > 1 && (
            <div className="text-center mb-2">
              <span className="inline-block text-lg font-bold text-pink-400" style={{ animation: 'comboShake 0.5s ease-in-out' }}>
                🔥 COMBO x{combo}!
              </span>
            </div>
          )}

          {/* Control buttons: pause / restart */}
          <div className="flex justify-center gap-2 mb-3">
            <button
              onClick={togglePause}
              disabled={gameOver}
              className={`px-4 py-2 rounded-xl font-semibold text-sm transition-all cursor-pointer ${
                gameOver
                  ? 'opacity-40 cursor-not-allowed bg-white/5'
                  : paused
                    ? 'bg-gradient-to-r from-[#1dd1a1] to-[#48dbfb] text-black hover:scale-105 active:scale-95'
                    : 'bg-white/10 hover:bg-white/20 border border-white/10'
              }`}
            >
              {paused ? '▶ Продолжить' : '⏸ Пауза'}
            </button>
            <button
              onClick={restartGame}
              className="px-4 py-2 rounded-xl font-semibold text-sm bg-white/10 hover:bg-white/20 border border-white/10 transition-all cursor-pointer active:scale-95"
            >
              🔄 Заново
            </button>
          </div>

          {/* Game Board */}
          <div
            ref={boardRef}
            className="grid gap-[3px] bg-black/40 p-2 rounded-2xl aspect-square mb-5 relative touch-none"
            style={{ gridTemplateColumns: `repeat(${boardSize}, 1fr)` }}
          >
            {board.map((row, r) =>
              row.map((cell, c) => {
                const key = `${r},${c}`;
                const isClearing = clearingCells.has(key);
                const isPreview = previewCells.cells.has(key);
                const previewValid = previewCells.valid;

                return (
                  <div
                    key={key}
                    className={`rounded-[4px] transition-all duration-150 relative
                      ${!cell && !isPreview ? 'bg-white/[0.06]' : ''}
                      ${isClearing ? 'animate-[clearAnim_0.5s_ease-out_forwards]' : ''}
                      ${isPreview && previewValid ? 'bg-white/25' : ''}
                      ${isPreview && !previewValid ? 'bg-red-400/30' : ''}
                    `}
                    style={{
                      ...(cell && !isClearing
                        ? {
                            background: cell,
                            boxShadow: `inset 0 0 10px rgba(255,255,255,0.3), 0 0 8px ${cell}`,
                          }
                        : {}),
                      ...(isPreview && previewValid && !cell
                        ? { boxShadow: 'inset 0 0 10px rgba(255,255,255,0.5)' }
                        : {}),
                    }}
                  />
                );
              })
            )}

            {/* Pause overlay on the board */}
            {paused && !gameOver && (
              <div
                className="absolute inset-0 z-30 rounded-2xl bg-black/70 backdrop-blur-sm flex flex-col items-center justify-center gap-3"
                style={{ animation: 'fadeIn 0.3s ease-out' }}
              >
                <div className="text-5xl">⏸</div>
                <div className="text-2xl font-bold text-[#48dbfb]">Пауза</div>
                <div className="text-sm text-gray-300">Игра остановлена — таймер тоже</div>
                <button
                  onClick={togglePause}
                  className="mt-2 px-8 py-3 bg-gradient-to-r from-[#1dd1a1] to-[#48dbfb] rounded-full text-black font-bold text-lg hover:scale-105 active:scale-95 transition-transform cursor-pointer shadow-lg"
                >
                  ▶ Продолжить
                </button>
                <div className="text-xs text-gray-500">или клавиша Пробел / P</div>
              </div>
            )}
          </div>

          {/* Pieces Panel */}
          <div className="flex justify-around items-center bg-white/[0.05] rounded-2xl p-3 sm:p-4">
            {pieces.map((piece, idx) => {
              if (piece.used) {
                const placeholderSize = cellSize * Math.max(piece.shape.length, piece.shape[0].length);
                return <div key={idx} style={{ width: placeholderSize, height: placeholderSize }} />;
              }
              const isDragging = dragPieceIdx === idx;
              return (
                <div
                  key={idx}
                  className={`cursor-grab active:cursor-grabbing transition-opacity duration-200 rounded-xl
                    ${isDragging ? 'opacity-20' : 'opacity-100'}
                  `}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${piece.shape[0].length}, ${cellSize}px)`,
                    gap: '3px',
                    padding: '4px',
                  }}
                  onPointerDown={(e) => handlePointerDown(e, idx)}
                >
                  {piece.shape.map((row, dr) =>
                    row.map((v, dc) => (
                      <div
                        key={`${dr}-${dc}`}
                        className="rounded-[4px]"
                        style={{
                          width: cellSize,
                          height: cellSize,
                          background: v ? piece.color : 'transparent',
                          boxShadow: v ? 'inset 0 0 5px rgba(255,255,255,0.3)' : 'none',
                        }}
                      />
                    ))
                  )}
                </div>
              );
            })}
          </div>

          {/* Dragging piece overlay — rendered at EXACT board cell size so it never shrinks */}
          {dragPiece && dragPos && !paused && (
            <div
              className="fixed pointer-events-none z-50"
              style={{
                left: dragPos.x - (dragPiece.shape[0].length * cellSize) / 2 - 4,
                top: dragPos.y - cellSize * 2.5,
                display: 'grid',
                gridTemplateColumns: `repeat(${dragPiece.shape[0].length}, ${cellSize}px)`,
                gap: '3px',
                padding: '4px',
              }}
            >
              {dragPiece.shape.map((row, dr) =>
                row.map((v, dc) => (
                  <div
                    key={`${dr}-${dc}`}
                    className="rounded-[4px]"
                    style={{
                      width: cellSize,
                      height: cellSize,
                      background: v ? dragPiece.color : 'transparent',
                      boxShadow: v
                        ? `inset 0 0 10px rgba(255,255,255,0.4), 0 0 15px ${dragPiece.color}`
                        : 'none',
                      opacity: v ? 0.95 : 0,
                    }}
                  />
                ))
              )}
            </div>
          )}

          {/* Game Over */}
          {gameOver && (
            <div className="text-center p-5 bg-red-500/20 rounded-2xl mt-4" style={{ animation: 'fadeIn 0.5s ease-out' }}>
              <h2 className="text-2xl font-bold mb-2">💥 Игра окончена!</h2>
              <p className="text-lg mb-3">
                Ваш счёт: <span className="text-yellow-400 font-bold text-xl">{score}</span>
              </p>
              {score > 0 && (
                <div className="mb-4">
                  <input
                    type="text"
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="Введите ваше имя"
                    className="w-full px-4 py-2 bg-white/10 border border-white/20 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-white/30 mb-2"
                  />
                  <button
                    onClick={handleSaveScore}
                    disabled={!playerName.trim()}
                    className="w-full py-2 px-4 bg-gradient-to-r from-green-500 to-green-600 rounded-xl text-white font-bold hover:scale-105 active:scale-95 transition-transform disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Сохранить в таблицу лидеров
                  </button>
                </div>
              )}
              <button
                onClick={restartGame}
                className="w-full py-3 px-6 bg-gradient-to-r from-red-500 to-yellow-500 rounded-full text-white font-bold text-lg hover:scale-105 active:scale-95 transition-transform cursor-pointer shadow-lg"
              >
                Играть снова
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Leaderboard Modal */}
      {showLeaderboard && (
        <div
          className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          style={{ animation: 'fadeIn 0.3s ease-out' }}
          onClick={() => setShowLeaderboard(false)}
        >
          <div
            className="bg-gradient-to-br from-gray-900 to-gray-800 rounded-3xl border border-white/10 p-6 max-w-md w-full max-h-[80vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-2xl font-bold">🏆 Таблица лидеров</h2>
              <button
                onClick={() => setShowLeaderboard(false)}
                className="p-2 hover:bg-white/10 rounded-lg transition-colors"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="mb-4">
              <p className="text-sm text-gray-400 mb-2">Режим: {currentMode?.name}</p>
              <div className="flex gap-2 flex-wrap">
                {GAME_MODES.map((mode) => (
                  <button
                    key={mode.id}
                    onClick={() => setGameMode(mode.id)}
                    className={`px-3 py-1 rounded-lg text-sm transition-colors ${
                      gameMode === mode.id ? 'bg-white/20' : 'bg-white/5 hover:bg-white/10'
                    }`}
                  >
                    {mode.icon} {mode.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              {getLeaderboard(gameMode).length === 0 ? (
                <p className="text-center text-gray-500 py-8">Пока нет результатов</p>
              ) : (
                getLeaderboard(gameMode).map((entry, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-3 p-3 bg-white/5 rounded-xl"
                  >
                    <div className="text-2xl font-bold text-yellow-400 w-8">
                      {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold">{entry.name}</p>
                      <p className="text-xs text-gray-400">{entry.date}</p>
                    </div>
                    <div className="text-xl font-bold text-yellow-400">{entry.score}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Feedback Section */}
      <section className="max-w-lg mx-auto px-4 pb-8">
        <FeedbackSection />
      </section>

      {/* Footer */}
      <footer className="text-center py-6 text-gray-500 text-sm">
        <p>© 2026 Block Blast — Сделано с ❤️ для любителей головоломок</p>
      </footer>
    </div>
  );
}

// ===== FEEDBACK SECTION COMPONENT =====
function FeedbackSection() {
  const [isFormOpen, setIsFormOpen] = useState(false);

  return (
    <div className="bg-black/30 rounded-3xl border border-white/10 p-4 sm:p-6 shadow-[0_20px_60px_rgba(0,0,0,0.5)]">
      <div className="text-center mb-4">
        <div className="text-4xl mb-2">💬</div>
        <h2 className="text-2xl sm:text-3xl font-bold mb-2">
          <span className="bg-clip-text text-transparent" style={{ backgroundImage: 'linear-gradient(90deg, #48dbfb, #1dd1a1)' }}>
            Обратная связь
          </span>
        </h2>
        <p className="text-gray-400 text-sm max-w-md mx-auto mb-4">
          Есть вопросы, предложения или нашли ошибку? Поделитесь своим мнением!
        </p>

        <button
          onClick={() => setIsFormOpen(!isFormOpen)}
          className="inline-flex items-center gap-2 py-3 px-8 bg-gradient-to-r from-[#48dbfb] to-[#1dd1a1] rounded-xl text-white font-bold text-lg hover:scale-105 active:scale-95 transition-transform cursor-pointer shadow-lg"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
          {isFormOpen ? 'Скрыть форму' : 'Оставить отзыв'}
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className={`h-4 w-4 transition-transform duration-300 ${isFormOpen ? 'rotate-180' : ''}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </button>
      </div>

      <div className={`overflow-hidden transition-all duration-500 ease-in-out ${isFormOpen ? 'max-h-[700px] opacity-100 mt-4' : 'max-h-0 opacity-0'}`}>
        <div className="relative w-full overflow-hidden rounded-2xl border border-white/10 bg-white/5">
          <iframe
            src="https://docs.google.com/forms/d/e/1FAIpQLSfvjKKFakcGvGHes5p9SRr_SMdrS6aFxCGR43h2BAajgTs8hA/viewform?embedded=true"
            className="w-full border-0"
            style={{ minHeight: '600px', height: '650px' }}
            title="Форма обратной связи"
            frameBorder="0"
            loading="lazy"
          >
            Загрузка…
          </iframe>
        </div>
        <p className="text-center text-gray-500 text-xs mt-3">
          Форма защищена Google. Ваши данные в безопасности 🔒
        </p>
      </div>
    </div>
  );
}
