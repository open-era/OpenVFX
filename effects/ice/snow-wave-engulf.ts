import { clamp01, defineEffect } from '../../core/index.ts';
import { snowWaveCrest, snowWaveMist, snowWaveSpray, snowWaveWall } from '../../shapes/snow-wave-engulf.ts';

type Param = 'size' | 'reach' | 'spin' | 'curl' | 'rough' | 'flakes' | 'mist' | 'foam';

const DURATION = 1.6;

/** Smooth 0..1 step, used to sculpt the growth, rolling and clearing of the wave. */
const ss = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Shared builder for the full play and the calm reduced-motion version. */
function wave(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return fx => {
    const { size, reach, spin, curl, rough, flakes, mist, foam } = fx.p as Record<Param, number>;
    const power = clamp01(0.72 + 0.28 * Math.min(1.5, Math.sqrt(fx.intensity)));
    const phase = fx.rand.range(0, 1);
    const drift = fx.rand.range(0, 1);

    // Outer radius of the rolling wall in half-screen heights: a quick swell that swallows the frame, holds while
    // the camera is inside the wave, then expands further as the powder breaks over it. The calm version breathes
    // outward slowly and stays calm while covering the view.
    const growBase = calm
      ? (u: number) => 0.24 + 0.3 * ss(0, 0.14, u) + 0.46 * ss(0.12, 0.34, u) + 0.55 * ss(0.32, 0.56, u)
          + 0.3 * ss(0.78, 1, u)
      : (u: number) => 0.22 + 0.2 * ss(0, 0.1, u) + 0.36 * ss(0.1, 0.24, u) + 0.57 * ss(0.24, 0.38, u)
          + 0.8 * ss(0.38, 0.52, u) + 0.3 * ss(0.52, 0.6, u) + 0.35 * ss(0.82, 0.98, u);
    const grow = (u: number) => reach * growBase(u);
    const roll = calm
      ? (u: number) => spin * 0.4 * u
      : (u: number) => spin * (0.15 + 1.25 * u);

    const envWall = calm
      ? (u: number) => ss(0, 0.14, u) * (1 - ss(0.64, 0.94, u))
      : (u: number) => ss(0, 0.07, u) * (1 - ss(0.68, 0.92, u));
    const envCrest = calm
      ? (u: number) => ss(0.02, 0.18, u) * (1 - ss(0.58, 0.9, u))
      : (u: number) => ss(0.01, 0.1, u) * (1 - ss(0.6, 0.86, u));
    const envSpray = calm
      ? (u: number) => ss(0.02, 0.16, u) * (1 - ss(0.76, 0.97, u))
      : (u: number) => ss(0.02, 0.12, u) * (1 - ss(0.82, 0.98, u));
    const envMist = calm
      ? (u: number) => ss(0.04, 0.22, u) * (1 - ss(0.6, 0.94, u))
      : (u: number) => ss(0.03, 0.16, u) * (1 - ss(0.64, 0.94, u));
    const calmFlag = calm ? 1 : 0;

    // 1. The rolling snow wall swelling toward the viewer until it fills the frame.
    fx.post(snowWaveWall, {
      name: 'wall',
      anchored: true,
      dur: DURATION,
      flash: !calm,
      color: calm ? 'secondary' : 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: (u) => clamp01(envWall(u) * (calm ? 0.45 : 0.97) * power),
      p: { grow, roll, size, curl, rough, phase, calm: calmFlag },
    });

    // 2. Bright froth and spindrift churning along the rolling crest.
    fx.post(snowWaveCrest, {
      name: 'crest',
      anchored: true,
      dur: DURATION,
      flash: !calm,
      color: calm ? 'accent' : 'core',
      color2: calm ? 'secondary' : 'accent',
      color3: calm ? 'secondary' : 'primary',
      alpha: (u) => clamp01(envCrest(u) * (calm ? 0.2 : 0.9) * power),
      p: { grow, roll, size, curl, rough, foam, phase, calm: calmFlag },
    });

    // 3. Flakes and powder streaks rushing outward past the camera.
    fx.post(snowWaveSpray, {
      name: 'spray',
      anchored: true,
      dur: DURATION,
      color: calm ? 'accent' : 'core',
      color2: calm ? 'secondary' : 'primary',
      color3: calm ? 'secondary' : 'accent',
      alpha: (u) => clamp01(envSpray(u) * (calm ? 0.3 : 0.82) * power),
      p: {
        rush: (u: number) => (calm ? 0.5 : 2.2) * u + drift,
        density: flakes,
        size: size * (0.75 + 0.35 * flakes),
        streak: calm ? 1.4 : 2.7,
        phase,
        calm: calmFlag,
      },
    });

    // 4. Swirling snow mist and spindrift boiling around the wall.
    fx.post(snowWaveMist, {
      name: 'mist',
      anchored: true,
      dur: DURATION,
      flash: !calm,
      color: 'secondary',
      color2: calm ? 'secondary' : 'primary',
      color3: 'accent',
      alpha: (u) => clamp01(envMist(u) * (calm ? 0.3 : 0.7) * mist * power),
      p: { grow, roll, size, curl, rough, phase, calm: calmFlag },
    });

    if (!calm) fx.feel({ at: DURATION * 0.38, shake: 0.24, zoom: 0.05 });
    fx.sound('wind', { volume: calm ? 0.32 : 0.58, pitch: 0.82 });
    fx.sound('whoosh', { at: DURATION * 0.22, volume: calm ? 0.28 : 0.55, pitch: 0.72 });
    fx.sound('heavy', { at: DURATION * (calm ? 0.4 : 0.42), volume: calm ? 0.3 : 0.6, pitch: 0.6 });
  };
}

export default defineEffect({
  id: 'ice.snow-wave-engulf',
  title: 'Snow wave engulf',
  category: 'ice',
  kind: 'grains',
  objects: [],
  elemental: true,
  use: 'Play it on the camera or screen centre when a rolling snow wave rushes at the viewer, swells to swallow the frame and breaks into powder.',
  find: {
    en: [
      'rolling snow wave engulfs camera',
      'avalanche rushing at camera',
      'snow wave fills screen',
      'engulfing blizzard wave',
      'snow wall rushing viewer',
      'whiteout snow surge',
    ],
    zh: ['翻滚雪浪吞没镜头', '雪崩冲向镜头', '雪浪扑面而来', '雪墙吞没画面', '暴雪浪涌', '雪浪翻滚填满屏幕'],
  },
  events: ['hit.heavy', 'player.hurt'],
  timing: 'once',
  duration: DURATION,
  extent: 4,
  params: {
    size: { default: 1, min: 0.7, max: 1.45, about: 'Scale of the rolling billows and the curl pattern.' },
    reach: { default: 1.12, min: 0.85, max: 1.45, about: 'How far the wave front swells outward to swallow the frame.' },
    spin: { default: 1, min: 0.25, max: 2.1, about: 'How far the rolling curl turns over during the play.' },
    curl: { default: 0.7, min: 0.15, max: 1, about: 'Strength of the spiral curl bands twisting through the wave.' },
    rough: { default: 0.55, min: 0.2, max: 1, about: 'Raggedness of the billowed rim and churned shading.' },
    flakes: { default: 1, min: 0.3, max: 1.9, about: 'Density and size of the snow flakes rushing past the camera.' },
    mist: { default: 0.65, min: 0.15, max: 1.2, about: 'Thickness of the swirling snow mist around the wave.' },
    foam: { default: 0.72, min: 0.2, max: 1.25, about: 'Amount of bright froth and spindrift along the rolling crest.' },
  },
  variants: {
    whiteout: {
      about: 'A dense pale wall of powder fills the view sooner and leaves thick snowy mist behind.',
      colors: ['#cfeaff', '#6b9bcc', '#3fc4ff', '#f4fbff'],
      params: { reach: 1.32, mist: 1.15, foam: 1.05, flakes: 1.25, spin: 0.85 },
    },
    powderRush: {
      about: 'A fast low wave flings dense streaks of powder past the camera with little mist.',
      colors: ['#ffe9c9', '#b56f3c', '#ffc65c', '#fffaf0'],
      speed: 1.3,
      params: { flakes: 1.85, size: 0.78, reach: 0.95, spin: 1.8, curl: 0.95, rough: 0.85, mist: 0.2, foam: 0.95 },
    },
    glacierRoll: {
      about: 'A slow deep-blue wall rolls like a glacier with a tight curling crest and sparse spray.',
      colors: ['#a6d6ff', '#25478a', '#43d2ff', '#e8f6ff'],
      speed: 0.65,
      params: { size: 1.3, spin: 0.55, curl: 0.95, rough: 0.35, mist: 0.95, foam: 0.55, flakes: 0.45, reach: 1.2 },
    },
    cleanSwell: {
      about: 'A clean bright swell with a bold curling front and almost no floating haze.',
      colors: ['#bfe6ff', '#4d7fc4', '#7fdcff', '#f6fcff'],
      params: { mist: 0.15, flakes: 0.45, foam: 1.15, rough: 0.4, curl: 0.95, size: 1.15 },
    },
  },
  build: wave(false),
  reduced: wave(true),
});
