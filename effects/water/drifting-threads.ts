import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';

type ThreadParam = 'count' | 'width' | 'length' | 'travel' | 'spread' | 'curl' | 'bubbles';

function drift(fx: Fx<ThreadParam>) {
  const calm = fx.reduced;
  const { count, width, length, travel, spread, curl, bubbles } = fx.p as Record<ThreadParam, number>;
  const n = Math.max(2, Math.round(count * Math.sqrt(fx.intensity)));
  const close = { size: keys([0, 1], [0.2, 0.51], [0.54, 0]) };
  const flat = fx.look.solid > 0;
  const wakeAlpha = fx.look.backdrop === 'light' ? 0.32 : 0.19;
  const strength = calm ? 0.19 : 1;
  const start = fx.rand.next();
  for (let i = 0; i < n; i++) {
    const lane = ((i * 0.618 + 0.5) % 1 - 0.5) * 2;
    const offset = (start + i / n) % 1;
    const phase = fx.rand.next() * TAU;
    const span = length * (i === 0 ? 1 : 0.65 + 0.35 * fx.rand.next());
    const flex = 5 + 2.6 * fx.rand.next();
    const gauge = width * (1 - 0.25 * Math.abs(lane)) * (flat ? 1.48 : 1.15);
    const depth = spread * 0.82 * Math.sin(i * 1.83 + start * TAU);
    const full = fade(0.18, 0.21);
    // Lay overlapping strokes along the tangent. The slack end rolls around the
    // current, with depth a quarter turn ahead of the vertical displacement.
    const strand = (name: 'threads' | 'wake', color: Role, from: number, to: number) => {
      const wake = name === 'wake';
      // A diffuse wake extends beyond the fibre even on the finest threads.
      const radius = wake ? (flat ? 1.175 * gauge : 1.32 * gauge + 0.074) : 0.56 * gauge;
      fx.sprites({
        name, color, sprite: 'disc', count: Math.ceil(54 * (to - from)), life: fx.duration,
        flight: { from3d: { shape: 'sphere', at: [0, 0, depth], r: 0 } },
        size: radius, alphaOver: 1, alpha: flat ? 1 : wake ? wakeAlpha : 0.71, glow: wake ? 0.27 : 0.77,
        close: { ...close, alpha: keys([0, 1], [0.35, 1], [0.6, 0]) },
        each(p) {
          const ds = (to - from) / p.n;
          const s = from + (p.i + 0.5) * ds;
          const t = calm ? 0.5 + 0.12 * Math.sin(TAU * p.u + phase) : (p.u + offset) % 1;
          const bend = phase + flex * s - TAU * t;
          const r = curl * (1.12 - 0.4 * s);
          const ripple = 12 * s - phase - 9 * t;
          const sway = phase + TAU * t + 2 * s;
          const sn = Math.sin(bend), cs = Math.cos(bend);
          p.x += travel * (t - 0.5) + span * (s - 0.5) + 0.32 * r * cs;
          p.y += spread * lane + r * sn + 0.1 * Math.sin(ripple) + 0.22 * Math.sin(sway);
          // Flight supplies the lane in 3D; keep the flat projection at z = 0.
          if (p.z !== 0) p.z += 0.67 * r * cs + 0.14 * Math.cos(sway);
          const dx = span - 0.32 * (0.4 * curl * cs + flex * r * sn);
          const dy = flex * r * cs - 0.4 * curl * sn + 1.2 * Math.cos(ripple) + 0.44 * Math.cos(sway);
          const taper = Math.sin(Math.PI * s) ** 0.36 * (0.79 + 0.34 * s);
          p.size *= taper * (calm ? 0.86 : full(t));
          p.rot = Math.atan2(dy, dx);
          const dz = -0.67 * (0.4 * curl * cs + flex * r * sn) - 0.28 * Math.sin(sway);
          p.aspect = Math.max(1, 1.45 * ds * Math.hypot(dx, dy, dz) / Math.max(0.001, p.size));
        },
      });
    };
    strand('wake', 'secondary', 0, 0.5);
    strand('wake', 'accent', 0.5, 1);
    strand('threads', 'primary', 0, 0.25);
    strand('threads', 'core', 0.25, 0.92);
    strand('threads', 'primary', 0.92, 1);
  }
  fx.sprites({
    name: 'bubbles', sprite: 'ring', from: { shape: 'box', w: 3.2, h: 1.55 },
    flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 1.22 }, flowZ: 0.13 * strength },
    rate: bubbles * fx.intensity, life: [1.2, 2], size: [0.065, 0.15],
    gravity: -0.5 * strength, dir: 0, spread: 0.32, speed: [0.1 * strength, 0.38 * strength],
    alphaOver: fade(0.22, 0.35), color: ['accent', 'primary', 'core'], glow: 0.48, close,
  });
  fx.sound('rain', { loop: true, volume: 0.12, pitch: 0.62 });
}

export default defineEffect({
  id: 'water.drifting-threads',
  title: 'Drifting white threads in water',
  category: 'water',
  use: 'Centre on a slow underwater current to show pale strands of suspended fibre curling downstream.',
  find: {
    en: ['drifting white threads in water', 'underwater filaments', 'floating silk fibres', 'wisps in a current'],
    zh: ['水中漂浮的白丝', '随水流飘动的纤维', '水下丝线'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 4,
  release: 0.65,
  extent: 2.9,
  extentMax: 3.7,
  kind: 'cord',
  objects: [],
  params: {
    count: { default: 7, min: 3, max: 10, about: 'Number of drifting filaments.' },
    width: { default: 0.115, min: 0.074, max: 0.17, about: 'Thickness of each filament.' },
    length: { default: 3.1, min: 1.9, max: 3.8, about: 'Length of the longest thread.' },
    travel: { default: 2.4, min: 1.2, max: 3.2, about: 'Distance carried downstream per cycle.' },
    spread: { default: 1.28, min: 0.19, max: 1.75, about: 'Vertical separation of the currents.' },
    curl: { default: 0.37, min: 0.12, max: 0.63, about: 'Radius of the eddies twisting the loose ends.' },
    bubbles: { default: 9, min: 3, max: 18, about: 'Air bubbles released per second.' },
  },
  variants: {
    lightTrail: { about: 'A tight white streak slips through water behind a passing light.',
      colors: ['#c1f6ff', '#3674ae', '#e6fffe', '#ffffff'], speed: 1.55,
      params: { count: 3, spread: 0.19, width: 0.13, curl: 0.12, length: 3.8, travel: 3.2 } },
    vortex: { about: 'Loose curls tangle together in churning turquoise water.',
      colors: ['#10dfd2', '#188eaa', '#7bfbb6'], params: { curl: 0.63, length: 2, count: 10, bubbles: 17 } },
    silk: { about: 'Long, widely spaced strands of golden silk float in still water.',
      colors: ['#ffd989', '#b56839', '#fff2b9'], speed: 0.6,
      params: { spread: 1.75, travel: 1.2, length: 3.8, bubbles: 3, count: 5 } },
    silkUpdraft: { about: 'Slender sunlit silk threads curl upward on a warm rising air current.',
      colors: ['#ffe8b0', '#e09b42', '#fff7dc', '#ffffff'], speed: 1.25,
      params: { count: 3, width: 0.085, length: 3.5, travel: 2.9, spread: 0.65, curl: 0.48 },
      parts: { threads: { rotation: 1.5708, size: 1 }, wake: { rotation: 1.5708, opacity: 0.48, size: 0.9 }, bubbles: { off: true } } },
    silverSilk: { about: 'Fine silver gossamer silk threads float gently upward in open air.',
      colors: ['#d2d8de', '#646e78', '#edf1f5', '#ffffff'], speed: 0.75,
      params: { count: 7, width: 0.095, length: 3.4, travel: 1.9, spread: 1.45, curl: 0.26 },
      parts: { threads: { rotation: 1.5708, size: 1 }, wake: { rotation: 1.5708, opacity: 0.55, size: 0.9 }, bubbles: { off: true } } },
    thrashingWorms: { about: 'Tiny pink worms thrash in tight curves among rising bubbles.',
      colors: ['#bc354f', '#80334c', '#40c5f1', '#ffa481'], speed: 4.8, scale: 0.58, glow: 0.08,
      params: { count: 5, width: 0.17, length: 1.9, travel: 1.6, spread: 1.75, curl: 0.49, bubbles: 10 },
      parts: { threads: { size: 1.45 }, wake: { opacity: 0.48, size: 0.85 }, bubbles: { size: 1.6 } } },
    twistingFibers: { about: 'Pale dry fibers twist tightly together along a horizontal bridge span.',
      colors: ['#d9ccb0', '#7a6648', '#e8dec5', '#f8f3e3'], speed: 0.95, glow: 0.15,
      params: { count: 9, width: 0.085, length: 3.8, travel: 1.5, spread: 0.19, curl: 0.34 },
      parts: { threads: { size: 1 }, wake: { opacity: 0.58, size: 0.85 }, bubbles: { off: true } } },
    greenVeil: { about: 'A translucent green veil ripples slowly downstream among rising bubbles.',
      colors: ['#6acb96', '#0e885d', '#57dd78', '#c8ffe6'], speed: 0.64, glow: 0.12,
      params: { count: 10, width: 0.17, length: 3.8, travel: 1.55, spread: 0.46, curl: 0.24, bubbles: 5 },
      parts: { threads: { opacity: 0.085, size: 1.4 }, wake: { opacity: 0.61, size: 2.5 }, bubbles: { size: 1.05 } } },
    floatingCloth: { about: 'Rose silk floats on a breeze, curling back in broad folds.',
      colors: ['#83123d', '#790f39', '#c93152', '#ec7067'], speed: 0.78, glow: 0,
      params: { count: 8, width: 0.17, length: 3.6, travel: 1.2, spread: 0.19, curl: 0.32 },
      parts: { threads: { size: 3.2, rotation: 0.24, opacity: 0.52 }, wake: { size: 2.7, rotation: 0.24 }, bubbles: { off: true } } },
    planktonGlow: { about: 'Pale blue bioluminescent plankton drift through the water in glowing swirls.',
      colors: ['#a5dcff', '#459fff', '#8cd7ff', '#d0f4ff'], speed: 0.72, glow: 2.8, density: 2.8,
      params: { count: 5, width: 0.15, length: 2.6, travel: 1.85, spread: 0.96, curl: 0.24, bubbles: 18 },
      parts: { threads: { opacity: 0.24, size: 0.85 }, wake: { opacity: 0.8, size: 2 }, bubbles: { size: 0.52 } } },
    seagrassFoam: { about: 'Pale froth strands weave across slow green seagrass blades swaying in the water.',
      colors: ['#228c4c', '#c9f0ea', '#ffffff', '#6fd980'], speed: 0.62, glow: 0.38,
      params: { count: 10, width: 0.1, length: 3.7, travel: 1.35, spread: 1.3, curl: 0.3, bubbles: 4 },
      parts: { threads: { rotation: 1.5708, size: 1.45 }, wake: { rotation: 0.45, opacity: 0.92, size: 1.65 }, bubbles: { size: 0.7 } } },
  },
  build: drift,
  reduced: drift,
});
