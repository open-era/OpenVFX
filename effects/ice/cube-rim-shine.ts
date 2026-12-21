import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { cubeGlint, cubeShine, iceCube } from '../../shapes/ice-cube-shine.ts';

type Control = 'size' | 'pitch' | 'bevel' | 'focus' | 'glintSize' | 'frost' | 'crackle' | 'laps';

const W = 0.76;
const MID = 0.42;
const H = 0.78;

function angularGap(a: number, b: number): number {
  return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
}

function illuminate(fx: Fx<Control>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();
  const tilt = fx.rand.range(-0.16, 0.16);
  const sizeBase = p.size * k;
  const viewFocus = p.focus * (calm ? 1.25 : 1);

  const open = (u: number) => ease.outCubic(clamp01(u / 0.11));
  const close = (u: number) => 1 - ease.smooth(clamp01((u - 0.84) / 0.14));
  const env = (u: number) => open(u) * close(u);
  const size = (u: number) => sizeBase * env(u);
  const sweep = (u: number) => phase + p.laps * ease.smooth(clamp01((u - 0.06) / 0.86));
  const sweepAngle = (u: number) => -Math.PI / 2 + Math.PI * 2 * sweep(u);

  fx.shape(iceCube, {
    name: 'cube', size, color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: u => clamp01(env(u)), glow: 0.18,
    p: { pitch: p.pitch, bevel: p.bevel, crackle: p.crackle },
  });

  fx.shape(cubeShine, {
    name: 'shine', size, color: 'accent',
    color2: fx.recoloured('shine', true) ? 'primary' : 'core', color3: 'primary',
    alpha: u => clamp01(env(u)), glow: 0.85,
    p: { pitch: p.pitch, bevel: p.bevel, focus: viewFocus, sweep },
  });

  // Each corner star lights up as the travelling reflection passes its direction.
  const centerY = MID - p.pitch;
  const corners: Vec2[] = [
    [0, MID + p.pitch],
    [W, MID],
    [W, MID - H],
    [0, centerY - H],
    [-W, MID - H],
    [-W, MID],
  ];
  const peakAt = (angle: number) => {
    let best = -1;
    let bestU = 0.5;
    for (let s = 0; s <= 48; s++) {
      const u = 0.08 + (0.82 * s) / 48;
      const gap = angularGap(angle, sweepAngle(u));
      const g = clamp01(1 - gap / (p.focus * 1.25));
      if (g > best) {
        best = g;
        bestU = u;
      }
    }
    return bestU;
  };
  for (const [i, corner] of corners.entries()) {
    const [cx, cy] = corner as [number, number];
    const angle = Math.atan2(cy, cx);
    const pulse = (u: number) => {
      const gap = angularGap(angle, sweepAngle(u));
      const g = clamp01(1 - gap / (viewFocus * 1.25));
      return g * g * g * env(u) * (calm ? 0.68 : 1);
    };
    fx.shape(cubeGlint, {
      name: 'glints', color: 'accent',
      color2: fx.recoloured('glints', true) ? 'primary' : 'core', color3: 'primary',
      pos: u => [cx * size(u), cy * size(u)],
      rot: u => tilt + (calm ? 0 : u * 0.85 + i * 0.55),
      size: u => size(u) * p.glintSize * pulse(u),
      glow: 0.8,
    });
    fx.sound('sparkle', { at: peakAt(angle) * fx.duration, volume: 0.16, pitch: 1.26 - i * 0.08 });
  }

  const frostCount = Math.max(2, Math.round(p.frost * fx.intensity * (calm ? 0.45 : 1)));
  fx.sprites({
    name: 'sparkles', sprite: 'spark', count: frostCount, emit: calm ? 0.9 : 1.25,
    life: [0.5, 0.85], from: { shape: 'ring', r: sizeBase * 0.86 },
    speed: calm ? [0.01, 0.04] : [0.08, 0.22], drag: 1.6,
    gravity: calm ? 0 : -0.22, orbit: calm ? [0.15, 0.3] : [0.5, 1.1],
    size: [0.038, 0.07], aspect: [1.1, 1.9], spin: [0.3, 0.9],
    color: ['core', 'primary', 'accent'], alphaOver: u => clamp01(Math.min(1, u * 6) * Math.min(1, (1 - u) * 3.2)),
    glow: 0.85,
  });

  fx.sound('shimmer', { at: 0.05 * fx.duration, volume: 0.26, pitch: 1.12 });
}

export default defineEffect({
  id: 'ice.cube-rim-shine',
  title: 'Shine traveling around ice cube',
  category: 'ice',
  use: 'Place on a glassy ice block or frozen puzzle piece to show a glint of light running around its edges.',
  find: {
    en: [
      'shine traveling around ice cube',
      'moving edge reflection on ice cube',
      'glint circling a frozen block',
      'ice cube rim shine sweep',
      'shimmer around glass cube',
    ],
    zh: ['绕冰块边缘移动的闪光', '冰块表面反光扫过', '冰立方边缘高光', '冰晶方块闪亮'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 2.2, extent: 1.45, extentMax: 2.15,
  kind: 'sweep',
  objects: ['cube'],
  elemental: true,
  params: {
    size: { default: 1.16, min: 0.78, max: 1.42, about: 'Half-size of the ice cube and its reflections.' },
    pitch: { default: 0.34, min: 0.24, max: 0.46, about: 'Depth of the diamond cap on the top face.' },
    bevel: { default: 0.07, min: 0.035, max: 0.13, about: 'Width of the frosted rim around each edge.' },
    focus: { default: 0.55, min: 0.28, max: 0.95, about: 'How wide the travelling reflection band is, in radians.' },
    glintSize: { default: 0.34, min: 0.16, max: 0.54, about: 'Reach of the star reflections at the cube corners.' },
    frost: { default: 9, min: 4, max: 18, about: 'Number of frost sparkles drifting around the cube.' },
    crackle: { default: 0.5, min: 0.1, max: 1, about: 'Strength of the inner frost veins across the faces.' },
    laps: { default: 1, min: 0.65, max: 2.4, about: 'How many trips the reflection makes around the cube.' },
  },
  variants: {
    warmGlass: {
      about: 'Amber glass catches a broad golden reflection that circles twice before fading.',
      colors: ['#ffc95c', '#a45a1c', '#fff0bd'],
      params: { laps: 1.8, focus: 0.85, glintSize: 0.5, crackle: 0.22 }, speed: 0.85,
    },
    hoarfrost: {
      about: 'A thick matte rime block veined with cracks wears a thin sharp glint and many frost sparkles.',
      colors: ['#dff8ff', '#7aa7c4', '#b6f1ff'],
      params: { crackle: 1, frost: 18, glintSize: 0.2, focus: 0.3, bevel: 0.12 }, speed: 0.8,
    },
    quickFlash: {
      about: 'A small violet block flashes one sharp swipe of light with fast corner stars and no drifting sparkles.',
      colors: ['#c69bff', '#5a3fa8', '#f1e6ff'],
      params: { size: 0.86, focus: 0.28, glintSize: 0.52, laps: 2.1, crackle: 0.35 },
      parts: { sparkles: { off: true } }, speed: 1.5,
    },
  },
  build(fx) { illuminate(fx, false); },
  reduced(fx) { illuminate(fx, true); },
});
