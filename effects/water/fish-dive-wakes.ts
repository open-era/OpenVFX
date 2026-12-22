import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { diveRipples } from '../../shapes/fish-dive-wakes.ts';
import { dartFish } from '../../shapes/fish-scatter-trails.ts';
import { splash } from '../../shapes/matter.ts';

type Param =
  | 'fish' | 'drop' | 'span' | 'reach' | 'length'
  | 'width' | 'trail' | 'swirl' | 'ripple' | 'splash';

const DIVE = 0.95;
const SURF = 0.78;
const STAGGER = 0.16;
const MERGE_DUR = 0.85;
const RING_DUR = 0.80;
const W_DIV = DIVE / (DIVE + SURF);

const smooth = (t: number): number => {
  const v = Math.min(1, Math.max(0, t));
  return v * v * (3 - 2 * v);
};

function make(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p as Record<Param, number>;
  const n = Math.max(2, Math.min(4, Math.round(p.fish)));
  const k = Math.sqrt(fx.intensity);
  const high = p.drop * k * (calm ? 0.58 : 1);
  const rEntryMax = p.reach * k;
  const rFan = p.span * k;
  const dirSign = fx.rand.next() < 0.5 ? -1 : 1;
  const swirl = p.swirl * (calm ? 0.58 : 1);
  const slot = (i: number): number => (2 * i + 1) / n - 1;
  // The seed decides which side enters first; positions stay aligned with the ripples.
  const flip = fx.rand.next() < 0.5 ? 1 : -1;
  const atOf = (i: number): number => {
    const order = flip > 0 ? i : n - 1 - i;
    return order * STAGGER / Math.max(1, n - 1);
  };
  const mergeAt = DIVE + SURF + STAGGER - 0.16;
  const mergePhase = fx.rand.range(0, TAU);

  for (let i = 0; i < n; i++) {
    const at = atOf(i);
    const xEntry = rEntryMax * slot(i);
    const xStart = rFan * slot(i);
    const zPattern = (i % 2 === 0 ? 1 : -1) * (0.55 + 0.45 * i / Math.max(1, n - 1));
    const zStart = p.span * k * 0.95 * (zPattern + fx.rand.range(-0.1, 0.1));
    const dx = xEntry - xStart;
    const fishScale = fx.rand.range(0.88, 1.1) * (calm ? 0.88 : 1);
    const fishPhase = fx.rand.range(0, TAU);
    const wakePhase = fx.rand.range(0, TAU);

    const xp = (v: number): number => xStart + dx * v * (0.35 + 0.65 * v);
    const yp = (v: number): number => high * (1 - v * (0.12 + 0.88 * v));
    const zp = (v: number): number => zStart * (1 - v * v);
    const dxdp = (v: number): number => dx * (0.35 + 1.3 * v);
    const dydp = (v: number): number => -high * (0.12 + 1.76 * v);
    const phi0 = xEntry >= 0 ? 0 : Math.PI;
    const r0 = Math.abs(xEntry);
    const surface = (q: number): Vec3 => {
      const r = r0 * Math.pow(1 - q, 1.18);
      const phi = phi0 + dirSign * swirl * q;
      const lift = 0.052 * k + 0.032 * k * Math.sin(TAU * 1.5 * q + wakePhase);
      return [r * Math.cos(phi), lift, r * Math.sin(phi)];
    };
    const curve = (s: number): Vec3 => {
      if (s <= W_DIV) {
        const v = s / W_DIV;
        return [xp(v), yp(v), zp(v)];
      }
      return surface((s - W_DIV) / (1 - W_DIV));
    };

    // The fish itself: an upright card riding its curved path, growing at the start and
    // slipping under the surface at the end.
    const grow = keys([0, 0], [0.1, 1], [0.84, 1], [1, 0]);
    fx.shape(dartFish, {
      name: 'fish', at, dur: DIVE, facing: 'upright',
      pos: (u): Vec3 => {
        const v = Math.min(1, Math.max(0, u));
        return [xp(v), yp(v), zp(v)];
      },
      rot: (u): number => {
        const v = Math.min(1, Math.max(0, u));
        return Math.atan2(dydp(v), dxdp(v));
      },
      size: (u): number => p.length * fishScale * grow(u),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.16,
      p: { bend: (u): number => (calm ? 0.07 : 0.2) * Math.sin(fishPhase + TAU * 2.4 * u) },
    });

    // Its wake: the trail behind the fish in the air, then the same ribbon keeps
    // curling across the water to the centre where all wakes meet and collapse.
    const trail = p.trail;
    fx.ribbon({
      name: 'wakes', at, dur: DIVE + SURF, segments: 36,
      path: (s): Vec3 => curve(s),
      head: (u): number => u,
      tail: (u): number => Math.max(0, u - trail * (1 - smooth((u - 0.72) / 0.28))),
      width: (u): number => p.width * k * (calm ? 0.88 : 1) * Math.min(1, u * 7) * (0.85 + 0.15 * Math.sin(Math.PI * u)),
      taper: (s): number => (0.4 + 0.6 * Math.pow(s, 0.9)) * (0.86 + 0.14 * Math.sin(TAU * 2.4 * s + wakePhase)),
      color: ['secondary', 'primary', 'core'], glow: 0.62,
    });

    // Droplets thrown up as the fish breaks the surface, with real depth around the entry.
    const drops = Math.max(2, Math.round(p.splash * fx.intensity / n));
    fx.sprites({
      name: 'spray', sprite: 'drop', at: at + DIVE - 0.02, emit: 0.06, count: drops,
      from: { shape: 'disc', at: [xEntry, 0.03 * k], r: 0.12 * k },
      flight: { from3d: { shape: 'sphere', at: [xEntry, 0.03 * k, 0], r: 0.12 * k }, tilt: 0, dragZ: 1.15 },
      dir: Math.PI / 2, spread: 1.15 * (calm ? 0.5 : 1),
      speed: [2.0 * k, 3.9 * k],
      gravity: 10 * k, drag: 0.6, life: [0.3, 0.55],
      size: [0.045 * k, 0.088 * k], aspect: [1.25, 2.0], rot: 'velocity',
      sizeOver: keys([0, 0.45], [0.12, 1], [0.78, 0.82], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.5,
    });
    fx.sound('splash', { at: at + DIVE, pitch: 1.02 + 0.07 * i, volume: 0.16 });
  }

  // Surface ripples: one ring set per entry along the waterline, then the merged swell.
  const rReach = p.ripple * k;
  const ringReach = rReach * 0.62;
  const maxX = rEntryMax * (1 - 1 / n);
  const Q = (maxX + ringReach + 0.14 * k) * 1.03;
  const rippleDur = mergeAt + MERGE_DUR - DIVE;
  const gapFrac = n > 1 ? (STAGGER / (n - 1)) / rippleDur : 0;
  fx.shape(diveRipples, {
    name: 'ripples', space: 'ground', at: DIVE, dur: rippleDur, size: Q,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.32,
    p: {
      spread: rEntryMax / Q,
      count: n,
      radius: ringReach / Q,
      width: (0.16 * k) / Q,
      gap: gapFrac,
      span: RING_DUR / rippleDur,
      merge: (mergeAt - DIVE) / rippleDur,
      mergeSpan: MERGE_DUR / rippleDur,
      mergeRadius: rReach / Q,
      mergeWidth: (0.28 * k) / Q,
    },
  });

  // The merged wake rises from the centre as a twisting column when the last ribbon arrives.
  fx.ribbon({
    name: 'wakes', at: mergeAt - 0.05, dur: 0.72, segments: 32,
    path: (s): Vec3 => {
      const ang = mergePhase + dirSign * TAU * 1.2 * s;
      const rad = 0.05 * k + 0.42 * k * Math.sin(Math.PI * s) * (0.45 + 0.55 * s);
      return [rad * Math.cos(ang), 1.35 * k * s * (calm ? 0.7 : 1), rad * Math.sin(ang)];
    },
    head: (u): number => u,
    tail: (u): number => Math.max(0, u - 0.68),
    width: (u): number => 0.26 * k * Math.sqrt(Math.max(0, Math.sin(Math.PI * u))),
    taper: (s): number => 0.22 + 0.78 * Math.sin(Math.PI * Math.min(1, s)),
    color: ['accent', 'primary', 'core'], glow: 0.6,
  });

  // Foam crown of the merge.
  fx.shape(splash, {
    name: 'foam', at: mergeAt - 0.02, dur: 0.68, pos: [0, 0.56 * k, 0],
    size: [1.2 * k, 1.0 * k],
    color: 'core', color2: 'primary', color3: 'secondary', glow: 0.35,
    p: { age: (u): number => u, lift: calm ? 0.72 : 1, spread: 1 },
  });
  fx.sound('splash', { at: mergeAt, pitch: 0.78, volume: 0.34 });
}

export default defineEffect({
  id: 'water.fish-dive-wakes',
  title: 'Diving fish merging wakes',
  category: 'water',
  use: 'Place on a pond, pool or shoreline where fish dive in from different depths and their glowing wakes curl together into one merging swell.',
  find: {
    en: ['diving fish leaving merging wakes', 'fish plunge into the water', 'converging fish wakes', 'fish diving with ripples merging', 'koi diving wakes'],
    zh: ['鱼潜入水中留下汇合的尾迹', '群鱼入水尾迹交汇', '锦鲤俯冲入水', '鱼入水涟漪合并'],
  },
  events: ['water.splash'],
  kind: 'trail',
  objects: ['fish'],
  elemental: true,
  timing: 'once',
  duration: 2.8,
  extent: 3.15,
  extentMax: 3.65,
  center: [0, 0.85],
  params: {
    fish: { default: 3, min: 2, max: 4, about: 'Number of fish diving into the pool.' },
    drop: { default: 2.6, min: 1.7, max: 3.3, about: 'Height above the water where each fish begins its dive.' },
    span: { default: 2.0, min: 1.35, max: 2.6, about: 'Distance from the centre where each fish starts its dive.' },
    reach: { default: 1.35, min: 0.85, max: 1.85, about: 'Distance from the centre where each fish breaks the surface.' },
    length: { default: 0.9, min: 0.6, max: 1.15, about: 'Half-length of each fish.' },
    width: { default: 0.36, min: 0.22, max: 0.55, about: 'Width of the wake ribbon behind each fish.' },
    trail: { default: 0.62, min: 0.36, max: 0.86, about: 'Share of the dive and surface path kept as a glowing wake.' },
    swirl: { default: 1.15, min: 0.4, max: 1.8, about: 'Radians each wake curls around the centre as it merges.' },
    ripple: { default: 2.0, min: 1.45, max: 2.6, about: 'Reach of the surface ripples and the final merged ring.' },
    splash: { default: 30, min: 14, max: 52, about: 'Number of droplets thrown up at each entry.' },
  },
  variants: {
    nightPlunge: {
      about: 'Two pale silver fish dive from opposite depths and leave blue wakes across a dark pool.',
      colors: ['#8fe7ff', '#2c5fd6', '#e7fbff'], speed: 0.88,
      params: { fish: 2, span: 2.35, reach: 1.15, drop: 2.95, width: 0.28, swirl: 1.55, ripple: 2.35, trail: 0.78 },
    },
    goldKoi: {
      about: 'Four golden koi plunge close together and spill a wide swirl of amber foam.',
      colors: ['#ffb23c', '#c23d1c', '#fff1a6'],
      params: { fish: 4, drop: 1.95, span: 1.65, reach: 1.15, length: 0.8, width: 0.31, trail: 0.78, swirl: 1.4, splash: 46 },
    },
    stillPool: {
      about: 'Two quiet fish barely disturb the pond, leaving long slow ripples and thin wakes.',
      colors: ['#58e0cf', '#1c6f9e', '#ecfff9'], speed: 1.12,
      params: { fish: 2, drop: 2.2, span: 1.6, reach: 1.05, width: 0.23, trail: 0.44, swirl: 0.48, ripple: 2.55, splash: 14 },
    },
    lowSkim: {
      about: 'A fast low school skims the surface and darts straight into a compact central swell.',
      colors: ['#c6d4ff', '#5b49c9', '#fff0ff'], speed: 1.18,
      params: { fish: 4, drop: 1.72, span: 2.5, reach: 1.8, width: 0.23, trail: 0.5, swirl: 0.75, ripple: 1.6, splash: 24 },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
