import { defineEffect, ease } from '../../core/index.ts';

export default defineEffect({
  id: 'impact.hand-catch-spark-ring',
  title: 'Hand catch spark ring',
  category: 'impact',
  use: 'Play at the palm as a hand catches a thrown object to snap a ring of sparks around the grip.',
  find: {
    en: ['spark ring on hand catch', 'catch a ball', 'palm catch glints', 'grab a returning weapon', 'catch impact halo'],
    zh: ['手接物品火花环', '接球瞬间', '掌心火花圈', '抓住回旋武器', '接住时闪光'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: 0.52,
  extent: 1.15,
  extentMax: 1.65,
  kind: 'rings',
  objects: [],
  params: {
    radius: { default: 0.53, min: 0.38, max: 0.74, about: 'Radius of the spark ring around the palm.' },
    pinch: { default: 0.4, min: 0.16, max: 0.56, about: 'How far the rim closes in before springing back.' },
    width: { default: 0.068, min: 0.04, max: 0.105, about: 'Thickness of the two curved grip strokes.' },
    glint: { default: 0.17, min: 0.1, max: 0.24, about: 'Reach of the pointed glints along the rim.' },
    count: { default: 16, min: 8, max: 28, about: 'Number of sparks that kick away on contact.' },
    speed: { default: 3.5, min: 1.8, max: 4.8, about: 'Launch speed of the sparks leaving the grip.' },
    linger: { default: 0.32, min: 0.23, max: 0.4, about: 'Seconds the longest sparks stay in the air.' },
  },
  variants: {
    fingertip: { about: 'A quick, tight twinkle for a small object caught between two fingers.', scale: 0.86, speed: 1.3, params: { count: 11, radius: 0.48, width: 0.097, glint: 0.21, speed: 2.55, pinch: 0.24 } },
    perfectCatch: { about: 'A generous gold and coral crown for a precisely timed catch.', colors: ['#ffbd32', '#ff662b', '#ffe678'], params: { count: 25, glint: 0.23, pinch: 0.52, speed: 4.4 } },
    softGrip: { about: 'A slower, blue pearl ring for a gentle magical catch.', colors: ['#77edff', '#476bc9', '#dcbaff'], speed: 0.8, params: { width: 0.045, pinch: 0.18, speed: 1.9, linger: 0.39 } },
    ivyGrip: {
      about: 'Leafy green vine crescents that tighten slowly and shed bright ivy sparks as they cling.',
      colors: ['#6fdc4a', '#1f7a3a', '#e6ff8a'],
      speed: 0.85,
      params: { radius: 0.44, pinch: 0.54, width: 0.1, glint: 0.18, count: 28, speed: 2.3, linger: 0.4 },
      parts: {
        grip: { colors: ['#4fd94a', '#1c6b35', '#b8f27a'], size: 1.22, glow: 0.45, brightness: 0.85 },
        glints: { colors: ['#d9ff6a', '#f6ffd0', '#9cff5c'], size: 1.05, glow: 0.8 },
        sparks: { colors: ['#f2ff7a', '#84e84c', '#2e9e43'], size: 1.4, glow: 1.25, brightness: 1.1 },
      },
    },
  },
  build(fx) {
    const { radius, pinch, width, glint, count, speed, linger } = fx.p as Record<'radius' | 'pinch' | 'width' | 'glint' | 'count' | 'speed' | 'linger', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(-0.48, 0.48);
    const reach = radius * k;
    const close = 0.075;
    const span = 0.35;
    const grip = (t: number) => t < close
      ? reach * (1 - pinch + pinch * (1 - t / close) ** 2)
      : reach * (1 - pinch + (pinch + 0.12) * ease.outCubic((t - close) / (span - close)));
    // The hoop around the palm is no card: it leans toward the viewer on one side and folds back on the
    // other, with a saddle ripple around the rim. In 2D only x/y are read, so the projection stays the ring.
    const lean = phase;
    const tilt = 0.3;
    const fold = 0.3;
    const hoopZ = (a: number) => tilt * Math.cos(a - lean) + fold * Math.sin(2 * (a - lean) + 0.7);
    const hoopSlope = (a: number) => -tilt * Math.sin(a - lean) + 2 * fold * Math.cos(2 * (a - lean) + 0.7);

    // Opposing crescents fold around the catch, then peel away at the fingertips.
    for (let i = 0; i < 2; i++) {
      const axis = phase + i * Math.PI;
      fx.ribbon({
        name: 'grip', dur: span,
        path: (s, u) => {
          const a = axis + (s - 0.5) * (2.94 - 1.65 * u ** 3) * (1 - u ** 6) + 0.28 * u;
          const r = grip(u * span);
          return [r * Math.cos(a), r * Math.sin(a), r * hoopZ(a)];
        },
        width: u => k * width * (0.93 + 0.6 * Math.sin(Math.PI * Math.min(1, u * 1.55))) * Math.max(0, 1 - (u / 0.86) ** 2.5),
        taper: s => Math.sin(Math.PI * s) ** 0.55,
        color: ['primary', 'secondary', 'primary', 'core', 'secondary', 'primary'], glow: 0.7,
      });
    }

    // Four-point glints have a long radial tip and a short transverse facet.
    for (let i = 0; i < 8; i++) {
      const a = phase + i * Math.PI / 4 + fx.rand.range(-0.1, 0.1);
      const size = k * glint * fx.rand.range(0.85, 1.12) * (i % 2 ? 0.64 : 1);
      const at = fx.rand.range(0.01, 0.05);
      const dur = span - at;
      for (let arm = 0; arm < 2; arm++) {
        const b = a + arm * Math.PI / 2;
        const weight = (u: number) => Math.min(1, u * 4.5) * (1 - u ** 1.6);
        fx.ribbon({
          name: 'glints', at, dur,
          path: (s, u) => {
            const t = at + u * dur;
            const angle = a + 0.28 * t / span;
            const r = grip(t);
            const d = (2 * s - 1) * size * (arm ? 0.62 : 1) * weight(u);
            // Each glint sits on the hoop's 3D rim: its arms follow the rim's local radial and tangential
            // slopes into depth, so the star is tilted with the ring instead of pasted flat on it.
            const rel = b - angle;
            const dz = d * (Math.cos(rel) * hoopZ(angle) + Math.sin(rel) * hoopSlope(angle));
            return [r * Math.cos(angle) + d * Math.cos(b), r * Math.sin(angle) + d * Math.sin(b), r * hoopZ(angle) + dz];
          },
          width: u => size * 0.72 * weight(u), taper: s => (1 - Math.abs(2 * s - 1)) ** 1.35,
          color: ['accent', 'core', 'accent'], glow: 0.9,
        });
      }
    }
    const rimR = grip(close) + 0.085 * k;
    fx.sprites({
      name: 'sparks', at: close, emit: 0.043, sprite: 'spark', count: count * fx.intensity,
      from: { shape: 'ring', r: rimR }, life: [linger * 0.56, linger],
      speed: [speed * 0.72 * k, speed * 1.18 * k], spread: 0.18, gravity: 1.9, drag: 3.6,
      // Sparks leave the rim at its depth and fan out in front of and behind it over their life.
      depthOffset: p => rimR * hoopZ(Math.atan2(p.y, p.x)) + (p.r[3] - 0.5) * (0.16 + 0.5 * p.u) * k,
      size: [0.036 * k, 0.058 * k], aspect: [1.45, 2.55], sizeOver: u => 1 - u ** 1.6,
      color: ['accent', 'primary', 'secondary'], glow: 0.72,
    });
    fx.feel({ shake: 0.045 });
    fx.sound('hit', { volume: 0.45 });
  },
});
