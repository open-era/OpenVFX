import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glintStar } from '../../shapes/glint.ts';
import { hairspring } from '../../shapes/hairspring.ts';

type Params = 'radius' | 'turns' | 'tremble' | 'shimmer' | 'glints' | 'glintSize' | 'motes' | 'sweep';

const DURATION = 2;
/** Geometry of the spiral inside its quad, in quad half-sizes (uv). Mirrors shapes/hairspring.ts. */
const INNER = 0.16;
const OUTER = 0.7;
const WIDTH = 0.032;

/** A soft pulse centred on `peak` (in loops 0..1), wrapping cleanly round the loop; 0 outside `half`. */
function pulse(u: number, peak: number, half: number): number {
  const d = Math.abs(u - peak);
  const dist = Math.min(d, 1 - d);
  if (dist >= half) return 0;
  const x = 1 - dist / half;
  return x * x * (3 - 2 * x);
}

/** Shared builder for the normal and reduced-motion versions, so parts, colours and sounds never drift. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, turns, tremble, shimmer, glints, glintSize, motes, sweep } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const scale = radius * k;
  const tr = tremble * (calm ? 0.32 : 1);
  const pixels = fx.look.theme.pixel > 0;
  const coils = pixels ? Math.max(2.5, Math.round(turns * 0.72 * 2) / 2) : Math.round(turns * 2) / 2;
  const wire = WIDTH * Math.min(1, Math.max(0.62, 4 / coils));
  const seed = fx.rand.next();
  const startAngle = fx.rand.range(0, TAU);
  const glintSeed = fx.rand.range(0, 1);
  const sd = seed * TAU;

  // The wire's own twist and breath at loop time u; the glints ride the same motion so they stay on it.
  const wirePoint = (s: number, u: number): [number, number] => {
    const ph = (u + seed) * TAU;
    const twist = 0.12 * tr * (Math.sin(ph * 2 + sd) + 0.4 * Math.sin(ph * 5 + sd * 2.1) + 0.25 * Math.sin(ph * 7 + sd * 1.3));
    const breath = 1 + 0.115 * tr * Math.sin(ph * 2 + sd + 1.2);
    const angle = startAngle + twist + TAU * coils * s;
    const r = (INNER + (OUTER - INNER) * s) * breath * scale;
    return [Math.cos(angle) * r, Math.sin(angle) * r];
  };

  // ---- 1. The hairspring wire: a flat spiral coil lying on the ground plane, shivering and breathing.
  fx.shape(hairspring, {
    name: 'spring',
    space: 'ground',
    dur: DURATION,
    size: scale,
    rot: startAngle,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.68 : 0.1,
    p: {
      turns: coils,
      inner: INNER,
      outer: OUTER,
      width: wire,
      tremble: tr,
      shimmer,
      beads: Math.max(1, sweep),
      ripple: 1,
      phase: (u: number) => u + seed,
      seed,
    },
  });

  // ---- 2. Star glints flickering along the trembling wire, each pulsing at its own beat in the loop.
  const count = Math.max(3, Math.round(glints));
  const shown = calm ? Math.max(3, Math.ceil(count * 0.6)) : count;
  for (let i = 0; i < shown; i += 1) {
    const s = Math.min(0.97, Math.max(0.05, 0.06 + ((i + 0.5) / shown) * 0.9 + fx.rand.range(-0.06, 0.06)));
    const peak = (glintSeed + (i + 0.5 + fx.rand.range(-0.3, 0.3)) / shown) % 1;
    const half = (0.62 / shown) * (calm ? 1.3 : 1);
    const baseRot = startAngle * 0.6 + s * 2.4 + fx.rand.range(-0.4, 0.4);
    const spin = fx.rand.sign() * (calm ? 0.1 : 0.26);
    const bright = fx.rand.range(0.72, 1);
    fx.shape(glintStar, {
      name: 'glints',
      space: 'ground',
      dur: DURATION,
      pos: (u: number) => wirePoint(s, u),
      size: (u: number) => glintSize * k * bright * pulse(u, peak, half),
      rot: (u: number) => baseRot + spin * pulse(u, peak, half),
      color: 'primary',
      color2: 'core',
      color3: 'accent',
      glow: soft ? 0.85 : 0.12,
      p: {
        rays: 4,
        reach: 0.86,
        width: 0.1,
        hub: 0.13,
        pinch: 0.72,
        bloom: 1,
      },
    });
  }

  // ---- 3. Fine twinkling sparkle dust lifting off the coils in 3D above the spring plane.
  fx.field({
    name: 'sparkle',
    sprite: 'flare',
    space: 'ground',
    rate: Math.max(1, Math.round(motes)) * fx.intensity,
    life: [0.5, 1],
    from3d: { shape: 'box', w: 1.5 * scale, h: 1.5 * scale, d: 0.06, at: [0, 0, 0.03] },
    tilt: Math.PI / 2,
    speed: [0.14, 0.5],
    drag: 1.7,
    dragZ: 1.7,
    size: [0.036, 0.08],
    sizeOver: keys([0, 0], [0.18, 1], [0.62, 0.8], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 1], [0.55, 0.9], [1, 0]),
    rot: [0, TAU],
    spin: [-1.4, 1.4],
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.9 : 0.2,
  });

  // ---- 4. A soft host light breathing with the spring.
  fx.light({
    name: 'glow',
    dur: DURATION,
    color: 'primary',
    radius: 1.55 * radius,
    intensity: (u: number) => 0.55 + 0.3 * Math.sin((u + seed) * TAU * 2),
  });

  fx.sound('shimmer', { loop: true, volume: 0.2, pitch: 1.3 });
  fx.sound('tick', { at: 0, volume: 0.12, pitch: 1.45 });
}

export default defineEffect({
  id: 'light.trembling-spring-shimmer',
  title: 'Trembling spring shimmer',
  category: 'light',
  use: 'Place on the ground at a watch, timer or lucky charm: a hairspring quivers and breathes while light sparkles along its coils.',
  find: {
    en: ['trembling watch spring', 'hairspring shimmer', 'trembling spiral spring', 'watch spring glints', 'shivering coil of light'],
    zh: ['颤抖的发条游丝', '游丝微光', '发条闪光', '颤动的螺旋弹簧', '钟表游丝'],
  },
  events: ['ambient.fireflies', 'ui.target', 'buff.luck'],
  timing: 'loop',
  duration: DURATION,
  release: 0.5,
  extent: 1.3,
  extentMax: 1.8,
  kind: 'glints',
  objects: [],
  params: {
    radius: { default: 1.15, min: 0.75, max: 1.5, about: 'Outer radius of the spring in units.' },
    turns: { default: 4, min: 3, max: 6.5, about: 'Number of wire coils wound from the centre out.' },
    tremble: { default: 0.6, min: 0.15, max: 1.1, about: 'How strongly the coils shiver, breathe and wobble.' },
    shimmer: { default: 0.7, min: 0.2, max: 1, about: 'Brightness of the gleams and twinkling facets running along the wire.' },
    glints: { default: 7, min: 3, max: 11, about: 'Star glints flickering along the coils.' },
    glintSize: { default: 0.42, min: 0.26, max: 0.62, about: 'Size of each star glint in units.' },
    motes: { default: 24, min: 8, max: 44, about: 'Sparkle motes lifting off the spring each second.' },
    sweep: { default: 3, min: 1, max: 6, about: 'Gleam waves sweeping outward along the wire each loop.' },
  },
  variants: {
    quiet: {
      about: 'A calm, barely trembling coil with a faint sheen and only a few glints.',
      params: { tremble: 0.2, sweep: 1, shimmer: 0.4, glints: 4, motes: 10 },
    },
    frantic: {
      about: 'A hard-shivering spring throwing a dense shower of bright glints and motes.',
      params: { tremble: 1.1, sweep: 6, shimmer: 1, glints: 11, glintSize: 0.58, motes: 44 },
    },
    amber: {
      about: 'A warm brass-gold shimmer, as if lit by a watchmaker lamp.',
      colors: ['#ffc561', '#8a4a16', '#fff2b8'],
      params: { tremble: 0.45, shimmer: 0.85 },
    },
    frost: {
      about: 'A cold pale-ice glint over smaller, tightly wound, barely shivering coils.',
      colors: ['#bfe9ff', '#2d4a6b', '#f2fbff'],
      params: { radius: 0.9, turns: 6, glintSize: 0.34, tremble: 0.35 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
