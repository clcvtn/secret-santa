import { useEffect, useRef } from 'react';

interface SnowfallCanvasProps {
  enabled: boolean;
  /** Stronger gentle snow on dark evening scenes (hero/standalone envelope) */
  density?: 'subtle' | 'festive';
}

interface Snowflake {
  x: number;
  y: number;
  r: number;
  speedY: number;
  driftAmp: number;
  driftSpeed: number;
  phase: number;
  alpha: number;
  tint: string;
}

export function SnowfallCanvas({ enabled, density = 'subtle' }: SnowfallCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const baseCount = density === 'festive' ? 68 : 42;
    const count = Math.min(baseCount, Math.max(22, Math.floor(width / 26)));

    const makeFlake = (randomY: boolean): Snowflake => {
      const isWarmBokeh = Math.random() < 0.16;
      const isForeground = Math.random() < 0.22;
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -12 - Math.random() * 40,
        r: isForeground ? 2.4 + Math.random() * 2.2 : 0.9 + Math.random() * 1.6,
        speedY: isForeground ? 0.55 + Math.random() * 0.55 : 0.26 + Math.random() * 0.42,
        driftAmp: 12 + Math.random() * 24,
        driftSpeed: 0.00055 + Math.random() * 0.00075,
        phase: Math.random() * Math.PI * 2,
        alpha: density === 'festive'
          ? isForeground ? 0.65 : 0.42
          : isForeground ? 0.52 : 0.34,
        tint: isWarmBokeh ? '248, 229, 186' : '255, 255, 255',
      };
    };

    const flakes: Snowflake[] = Array.from({ length: count }, () => makeFlake(true));

    let rafId = 0;
    let lastTime = performance.now();
    let paused = document.hidden;

    const onVisibility = () => {
      paused = document.hidden;
      if (!paused) lastTime = performance.now();
    };
    document.addEventListener('visibilitychange', onVisibility);

    const draw = (now: number) => {
      rafId = window.requestAnimationFrame(draw);
      if (paused) return;

      const dt = Math.min(36, now - lastTime);
      lastTime = now;
      const step = dt / 16.67;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.speedY * step;
        const swayX = Math.sin(now * f.driftSpeed + f.phase) * f.driftAmp * 0.025;
        f.x += swayX * step;

        if (f.y > height + 14) {
          flakes[i] = makeFlake(false);
          continue;
        }
        if (f.x < -20) f.x = width + 18;
        if (f.x > width + 20) f.x = -18;

        ctx.beginPath();
        const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 1.9);
        grad.addColorStop(0, `rgba(${f.tint}, ${f.alpha})`);
        grad.addColorStop(0.55, `rgba(${f.tint}, ${f.alpha * 0.55})`);
        grad.addColorStop(1, `rgba(${f.tint}, 0)`);
        ctx.fillStyle = grad;
        ctx.arc(f.x, f.y, f.r * 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enabled, density]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="no-print fixed inset-0 z-40 pointer-events-none"
    />
  );
}
