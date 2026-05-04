import { useCallback, useEffect, useRef, useState } from 'react';

type GameStatus = 'ready' | 'running' | 'paused' | 'over';

type Pipe = {
  x: number;
  gapY: number;
  scored: boolean;
};

type GameState = {
  birdY: number;
  birdVelocity: number;
  pipes: Pipe[];
  score: number;
  groundOffset: number;
};

type RenderSize = {
  width: number;
  height: number;
  scale: number;
};

const WORLD_WIDTH = 420;
const WORLD_HEIGHT = 620;
const BIRD_X = 112;
const BIRD_RADIUS = 17;
const PIPE_WIDTH = 72;
const PIPE_GAP = 156;
const PIPE_DISTANCE = 238;
const GRAVITY = 1750;
const FLAP_VELOCITY = -520;
const PIPE_SPEED = 175;
const GROUND_HEIGHT = 78;
const HIGH_SCORE_KEY = 'flappy-bird-canvas-high-score';

const createInitialState = (): GameState => ({
  birdY: WORLD_HEIGHT * 0.43,
  birdVelocity: 0,
  pipes: [
    { x: WORLD_WIDTH + 80, gapY: 230, scored: false },
    { x: WORLD_WIDTH + 80 + PIPE_DISTANCE, gapY: 315, scored: false },
  ],
  score: 0,
  groundOffset: 0,
});

const clampGap = (gapY: number) => {
  const topLimit = 132;
  const bottomLimit = WORLD_HEIGHT - GROUND_HEIGHT - PIPE_GAP - 58;
  return Math.max(topLimit, Math.min(bottomLimit, gapY));
};

const nextGapY = (score: number) => {
  const wave = Math.sin(score * 1.72) * 74;
  const stagger = ((score * 47) % 116) - 58;
  return clampGap(244 + wave + stagger);
};

const circleIntersectsRect = (
  cx: number,
  cy: number,
  radius: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
) => {
  const nearestX = Math.max(rx, Math.min(cx, rx + rw));
  const nearestY = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  return dx * dx + dy * dy < radius * radius;
};

const drawRoundedPipe = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  lipAtBottom: boolean,
) => {
  const gradient = ctx.createLinearGradient(x, 0, x + width, 0);
  gradient.addColorStop(0, '#197b49');
  gradient.addColorStop(0.45, '#39b86b');
  gradient.addColorStop(1, '#0f653d');

  ctx.fillStyle = gradient;
  ctx.strokeStyle = '#0a4b32';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 8);
  ctx.fill();
  ctx.stroke();

  const lipHeight = 24;
  const lipY = lipAtBottom ? y + height - lipHeight : y;
  ctx.fillStyle = '#46c873';
  ctx.strokeStyle = '#0a4b32';
  ctx.beginPath();
  ctx.roundRect(x - 8, lipY, width + 16, lipHeight, 7);
  ctx.fill();
  ctx.stroke();
};

const drawGame = (
  ctx: CanvasRenderingContext2D,
  state: GameState,
  status: GameStatus,
  highScore: number,
) => {
  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  const sky = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  sky.addColorStop(0, '#81d9ef');
  sky.addColorStop(0.58, '#b8f3df');
  sky.addColorStop(1, '#f3c96d');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
  [
    [68, 92, 30],
    [236, 78, 38],
    [350, 154, 28],
  ].forEach(([x, y, r]) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.arc(x + r * 0.95, y + 8, r * 0.75, 0, Math.PI * 2);
    ctx.arc(x - r * 0.8, y + 10, r * 0.68, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.fillStyle = 'rgba(30, 111, 127, 0.16)';
  ctx.beginPath();
  ctx.moveTo(0, 440);
  ctx.lineTo(88, 334);
  ctx.lineTo(164, 440);
  ctx.lineTo(230, 350);
  ctx.lineTo(338, 440);
  ctx.lineTo(420, 382);
  ctx.lineTo(420, 520);
  ctx.lineTo(0, 520);
  ctx.closePath();
  ctx.fill();

  state.pipes.forEach((pipe) => {
    const topHeight = pipe.gapY;
    const bottomY = pipe.gapY + PIPE_GAP;
    drawRoundedPipe(ctx, pipe.x, -12, PIPE_WIDTH, topHeight + 12, true);
    drawRoundedPipe(ctx, pipe.x, bottomY, PIPE_WIDTH, WORLD_HEIGHT - GROUND_HEIGHT - bottomY, false);
  });

  ctx.fillStyle = '#d8a04d';
  ctx.fillRect(0, WORLD_HEIGHT - GROUND_HEIGHT, WORLD_WIDTH, GROUND_HEIGHT);
  ctx.fillStyle = '#5caf5a';
  ctx.fillRect(0, WORLD_HEIGHT - GROUND_HEIGHT, WORLD_WIDTH, 18);
  ctx.fillStyle = 'rgba(105, 69, 28, 0.28)';
  for (let x = -40 - state.groundOffset; x < WORLD_WIDTH + 40; x += 38) {
    ctx.beginPath();
    ctx.ellipse(x, WORLD_HEIGHT - 25, 16, 6, -0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  const tilt = Math.max(-0.45, Math.min(0.65, state.birdVelocity / 720));
  ctx.save();
  ctx.translate(BIRD_X, state.birdY);
  ctx.rotate(tilt);
  ctx.fillStyle = '#ffd84d';
  ctx.strokeStyle = '#8d5e10';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, 20, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f4aa2f';
  ctx.beginPath();
  ctx.ellipse(-5, 7, 11, 7, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f46f34';
  ctx.beginPath();
  ctx.moveTo(16, -2);
  ctx.lineTo(36, 6);
  ctx.lineTo(16, 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(8, -8, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1f2f38';
  ctx.beginPath();
  ctx.arc(10, -8, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = 'rgba(20, 40, 48, 0.78)';
  ctx.font = '700 22px Inter, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 22, 42);
  ctx.textAlign = 'right';
  ctx.fillText(`Best ${highScore}`, WORLD_WIDTH - 22, 42);

  if (status === 'ready' || status === 'paused' || status === 'over') {
    ctx.fillStyle = 'rgba(10, 29, 36, 0.42)';
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    ctx.fillStyle = '#fff8db';
    ctx.textAlign = 'center';
    ctx.font = '800 38px Inter, system-ui, sans-serif';
    const title = status === 'over' ? 'Game Over' : status === 'paused' ? 'Paused' : 'Flappy Bird';
    ctx.fillText(title, WORLD_WIDTH / 2, 250);
    ctx.font = '700 23px Inter, system-ui, sans-serif';
    ctx.fillText(`Score ${state.score}`, WORLD_WIDTH / 2, 292);
  }
};

const updateState = (state: GameState, deltaSeconds: number) => {
  let score = state.score;
  const birdY = state.birdY + state.birdVelocity * deltaSeconds;
  const birdVelocity = state.birdVelocity + GRAVITY * deltaSeconds;
  const groundOffset = (state.groundOffset + PIPE_SPEED * deltaSeconds) % 38;

  const pipes = state.pipes.map((pipe) => ({
    ...pipe,
    x: pipe.x - PIPE_SPEED * deltaSeconds,
  }));

  pipes.forEach((pipe) => {
    if (!pipe.scored && pipe.x + PIPE_WIDTH < BIRD_X - BIRD_RADIUS) {
      pipe.scored = true;
      score += 1;
    }
  });

  const sorted = [...pipes].sort((a, b) => b.x - a.x);
  pipes.forEach((pipe) => {
    if (pipe.x + PIPE_WIDTH < -16) {
      const farthestX = sorted[0]?.x ?? WORLD_WIDTH;
      pipe.x = farthestX + PIPE_DISTANCE;
      pipe.gapY = nextGapY(score + pipe.x);
      pipe.scored = false;
      sorted.unshift(pipe);
    }
  });

  const hitGround = birdY + BIRD_RADIUS >= WORLD_HEIGHT - GROUND_HEIGHT;
  const hitCeiling = birdY - BIRD_RADIUS <= 0;
  const hitPipe = pipes.some((pipe) => {
    const topHit = circleIntersectsRect(BIRD_X, birdY, BIRD_RADIUS, pipe.x, 0, PIPE_WIDTH, pipe.gapY);
    const bottomHit = circleIntersectsRect(
      BIRD_X,
      birdY,
      BIRD_RADIUS,
      pipe.x,
      pipe.gapY + PIPE_GAP,
      PIPE_WIDTH,
      WORLD_HEIGHT - GROUND_HEIGHT - pipe.gapY - PIPE_GAP,
    );
    return topHit || bottomHit;
  });

  return {
    state: {
      birdY,
      birdVelocity,
      pipes,
      score,
      groundOffset,
    },
    collided: hitGround || hitCeiling || hitPipe,
  };
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<GameState>(createInitialState());
  const statusRef = useRef<GameStatus>('ready');
  const lastFrameRef = useRef<number | null>(null);
  const [status, setStatus] = useState<GameStatus>('ready');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => {
    const stored = window.localStorage.getItem(HIGH_SCORE_KEY);
    return stored ? Number.parseInt(stored, 10) || 0 : 0;
  });
  const [renderSize, setRenderSize] = useState<RenderSize>({
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    scale: 1,
  });

  const syncStatus = useCallback((nextStatus: GameStatus) => {
    statusRef.current = nextStatus;
    setStatus(nextStatus);
  }, []);

  const resetGame = useCallback(() => {
    const fresh = createInitialState();
    stateRef.current = fresh;
    setScore(0);
    lastFrameRef.current = null;
    syncStatus('running');
  }, [syncStatus]);

  const flap = useCallback(() => {
    if (statusRef.current === 'ready' || statusRef.current === 'over') {
      resetGame();
      stateRef.current.birdVelocity = FLAP_VELOCITY;
      return;
    }

    if (statusRef.current === 'running') {
      stateRef.current.birdVelocity = FLAP_VELOCITY;
    }
  }, [resetGame]);

  const togglePause = useCallback(() => {
    if (statusRef.current === 'running') {
      syncStatus('paused');
      lastFrameRef.current = null;
      return;
    }

    if (statusRef.current === 'paused') {
      syncStatus('running');
    }
  }, [syncStatus]);

  useEffect(() => {
    const resize = () => {
      const container = containerRef.current;
      if (!container) {
        return;
      }

      const bounds = container.getBoundingClientRect();
      const availableWidth = Math.max(280, bounds.width);
      const availableHeight = Math.max(420, window.innerHeight - 210);
      const scale = Math.min(availableWidth / WORLD_WIDTH, availableHeight / WORLD_HEIGHT, 1.05);
      setRenderSize({
        width: Math.round(WORLD_WIDTH * scale),
        height: Math.round(WORLD_HEIGHT * scale),
        scale,
      });
    };

    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(WORLD_WIDTH * ratio);
    canvas.height = Math.round(WORLD_HEIGHT * ratio);
    canvas.style.width = `${renderSize.width}px`;
    canvas.style.height = `${renderSize.height}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawGame(ctx, stateRef.current, statusRef.current, highScore);
  }, [highScore, renderSize]);

  useEffect(() => {
    let animationFrame = 0;

    const tick = (time: number) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');

      if (ctx) {
        if (statusRef.current === 'running') {
          const lastFrame = lastFrameRef.current ?? time;
          const deltaSeconds = Math.min((time - lastFrame) / 1000, 0.032);
          lastFrameRef.current = time;
          const next = updateState(stateRef.current, deltaSeconds);
          stateRef.current = next.state;

          if (next.state.score !== score) {
            setScore(next.state.score);
          }

          if (next.collided) {
            const nextHighScore = Math.max(highScore, next.state.score);
            if (nextHighScore !== highScore) {
              setHighScore(nextHighScore);
              window.localStorage.setItem(HIGH_SCORE_KEY, String(nextHighScore));
            }
            syncStatus('over');
          }
        } else {
          lastFrameRef.current = null;
        }

        drawGame(ctx, stateRef.current, statusRef.current, highScore);
      }

      animationFrame = window.requestAnimationFrame(tick);
    };

    animationFrame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(animationFrame);
  }, [highScore, score, syncStatus]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code === 'Space' || event.code === 'ArrowUp') {
        event.preventDefault();
        flap();
      }

      if (event.code === 'KeyP') {
        togglePause();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [flap, togglePause]);

  const primaryAction = status === 'ready' ? 'Start' : status === 'over' ? 'Restart' : 'Flap';

  return (
    <main className="app-shell">
      <section className="game-layout" aria-label="Flappy Bird game">
        <div className="hud" aria-live="polite">
          <div>
            <span>Score</span>
            <strong>{score}</strong>
          </div>
          <h1>Flappy Bird</h1>
          <div>
            <span>Best</span>
            <strong>{highScore}</strong>
          </div>
        </div>

        <div ref={containerRef} className="canvas-wrap">
          <canvas
            ref={canvasRef}
            className="game-canvas"
            width={WORLD_WIDTH}
            height={WORLD_HEIGHT}
            onPointerDown={flap}
            aria-label={`Flappy Bird canvas. Current score ${score}.`}
          />
        </div>

        <div className="controls">
          <button type="button" className="primary-button" onClick={flap}>
            {primaryAction}
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={togglePause}
            disabled={status === 'ready' || status === 'over'}
          >
            {status === 'paused' ? 'Resume' : 'Pause'}
          </button>
        </div>
      </section>
    </main>
  );
}
