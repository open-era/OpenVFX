import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { pearlFilm, pearlGlint } from '../../shapes/bubble-ring-collapse.ts';

export default defineEffect({
  id: 'liquid.bubble-ring-collapse',
  title: 'Sparkling bubble ring collapse',
  category: 'liquid',
  use: 'Center on a watery shield or pickup as its sparkling circle of bubbles shrinks into one last glint.',
  find: {
    en: ['bubble ring sparkles collapsing inward', 'sparkling bubble ring collapse', 'soap bubbles shrinking to center', 'water shield implosion', 'inward bubble twinkles'],
    zh: ['气泡环向内收缩', '闪光泡泡圈', '水泡向中心汇聚', '水盾内爆', '泡泡环消失'],
  },
  events: ['shield.break', 'pickup.powerup'],
  timing: 'once', duration: 1.12, extent: 2.2, extentMax: 3,
  elemental: true, kind: 'bubbles', objects: [],
  params: {
    radius: { default: 1.55, min: 1.12, max: 2.02, about: 'Opening radius of the bubble circle in units.' },
    count: { default: 10, min: 7, max: 11, about: 'Number of bubbles around the circle.' },
    bubbleSize: { default: 0.38, min: 0.29, max: 0.49, about: 'Half-size of the largest bubble before contraction.' },
    rim: { default: 0.16, min: 0.12, max: 0.24, about: 'Thickness of the coloured soap film at the rim.' },
    turn: { default: 0.52, min: -1.15, max: 1.3, about: 'Angle swept in radians as the ring closes, negative for clockwise.' },
    pull: { default: 1.75, min: 1.05, max: 2.8, about: 'How long the bubbles hang back before accelerating inward.' },
    sparkleSize: { default: 0.25, min: 0.15, max: 0.37, about: 'Length of the sparkle rays on the bubbles and at the center.' },
  },
  variants: {
    seaFoam: { about: 'A wide, slow gathering of small mint bubbles for a tide spell.',
      colors: ['#70fbdb', '#168bbf', '#bbffe1'], speed: 0.78, params: { radius: 1.94, count: 11, bubbleSize: 0.35, turn: -1 } },
    rosePearls: { about: 'Eight large pink bubbles with bright lemon glints for a rare pickup.',
      colors: ['#ff85b8', '#b655df', '#ffe17c'], params: { count: 8, bubbleSize: 0.43, sparkleSize: 0.34, rim: 0.21 } },
    snap: { about: 'A compact circle that snaps straight inward when a small barrier breaks.',
      speed: 1.45, params: { radius: 1.13, count: 9, bubbleSize: 0.3, turn: 0, pull: 2.7, sparkleSize: 0.18 } },
    ringBloom: { about: 'A cool glassy bubble circle opens outward around a flask from a central glint.',
      colors: ['#9fe8ff', '#3f6fd8', '#ffe58a'], reverse: true, speed: 0.85,
      params: { radius: 1.62, count: 10, bubbleSize: 0.39, rim: 0.18, turn: 0.7, pull: 1.12, sparkleSize: 0.29 } },
  },
  build(fx) {
    const { radius, count, bubbleSize, rim, turn, pull, sparkleSize } = fx.p as Record<
      'radius' | 'count' | 'bubbleSize' | 'rim' | 'turn' | 'pull' | 'sparkleSize', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const R = radius * k * (calm ? 0.72 : 1);
    const spin = calm ? 0 : turn;
    const start = fx.rand.angle();
    const close = 0.86;
    const gap = radius * (calm ? 0.72 : 1) * Math.sin(Math.PI / n);
    const base = k * Math.min(bubbleSize, Math.sqrt(gap * bubbleSize / 0.8), gap * 1.37);
    const swell = keys([0, 0.46], [0.13, 1.05], [0.23, 1], [1, 1]);
    const inward = (u: number) => Math.pow(u, calm ? 1.15 : pull);
    const envelope = (u: number) => swell(u) * Math.pow(1 - inward(u), 0.72);
    const beads = Array.from({ length: n }, (_, i) => ({
      angle: start + TAU * (i + 0.12 * (fx.rand.next() - 0.5)) / n,
      distance: R * (0.95 + 0.09 * fx.rand.next()),
      size: base * (i % 2 ? 0.52 + 0.27 * fx.rand.next() : 0.89 + 0.21 * fx.rand.next()),
      phase: fx.rand.angle(),
    }));
    for (const [i, bead] of beads.entries()) {
      const { angle, distance, size, phase } = bead;
      const path = (u: number): [number, number] => {
        const t = inward(u);
        const a = angle + spin * (0.3 * u + 0.7 * t);
        const r = distance * (1 - t) * (calm ? 1 : 1 + 0.027 * Math.sin(phase + TAU * u));
        return [r * Math.cos(a), r * Math.sin(a)];
      };
      fx.shape(pearlFilm, {
        name: i % 2 ? 'smallBubbles' : 'bubbles', dur: close, pos: path,
        size: u => 1.24 * size * envelope(u) * (i % 2 ? 1 - u ** 5 : 1),
        color: i % 2 ? 'accent' : 'primary',
        color2: 'secondary', color3: 'core', p: { rim }, glow: 0.26,
      });
      // Four quarter turns catch the light in succession, even at odd bubble counts.
      const quarter = Math.round(4 * i / n);
      if (i === Math.round(n * quarter / 4) && quarter < 4) {
        const offset = quarter / 4 + 0.06 * fx.rand.next();
        fx.shape(pearlGlint, {
          name: 'sparkles', dur: close,
          pos: u => {
            const [x, y] = path(u);
            const s = size * envelope(u) * (i % 2 ? 1 - u ** 5 : 1);
            return [x - 0.65 * s, y + 0.57 * s];
          },
          size: u => sparkleSize * k * Math.pow(envelope(u), 0.74) * (calm ? 0.76 : 0.18 + 1.13 * Math.sin(Math.PI * (u / 0.42 + offset)) ** 2),
          p: { waist: 0.59 },
          rot: u => calm ? 0 : 0.24 * Math.sin(phase + u * TAU),
          color: 'core', color2: 'accent', glow: 0.8,
        });
      }
    }
    // The ring pinches off into a single glint with a short, asymmetric decay.
    fx.shape(pearlGlint, {
      name: 'pinch', at: close - 0.13, dur: 0.35, color: 'core', color2: 'primary', glow: 0.72,
      size: u => sparkleSize * k * (calm ? 1.1 : 2.25) * (u < 0.36 ? ease.smooth(u / 0.36) : (1 - (u - 0.36) / 0.64) ** 2),
      rot: u => calm ? 0 : 0.42 * (u - 0.36), p: { waist: 0.55 },
    });
    fx.sound('pop', { at: 0.08, volume: 0.28, pitch: 1.22 });
    fx.sound('pop', { at: close, volume: 0.65, pitch: 1.65 });
  },
});
