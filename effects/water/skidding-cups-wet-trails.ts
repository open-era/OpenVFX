import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { trailPuddles } from '../../shapes/skidding-cups-wet-trails.ts';

type Params = 'distance' | 'fan' | 'cupSize' | 'width' | 'slideTime' | 'bend' | 'dryTime' | 'beads' | 'droplets' | 'wobble';

const DURATION = 2.8;

// Two turned cups standing on their bases: a tall tapered tumbler and a rounder mug.
// Local coordinates of a lathe are [radius, height], bottom to top, closed across the rim.
const TUMBLER_PROFILE: readonly [number, number][] = [
  [0, 0], [0.5, 0], [0.55, 0.06], [0.66, 0.74], [0.76, 1.45], [0.84, 1.78], [0.92, 1.98], [0.88, 2.1], [0, 2.1],
];
const MUG_PROFILE: readonly [number, number][] = [
  [0, 0], [0.5, 0], [0.56, 0.05], [0.78, 0.35], [0.92, 0.85], [0.95, 1.3], [0.9, 1.62], [0.98, 1.82], [0.94, 1.95], [0, 2],
];
const TUMBLER = { kind: 'lathe' as const, profile: TUMBLER_PROFILE, segments: 14 };
const MUG = { kind: 'lathe' as const, profile: MUG_PROFILE, segments: 14 };

interface CupCfg {
  geom: typeof TUMBLER | typeof MUG;
  size: number;
  rad: number;
  x0: number;
  y0: number;
  dist: number;
  fanS: number;
  bendS: number;
  w: number;
  phase: number;
  seedShift: number;
}

function laySkid(fx: Fx<Params>, calm: boolean): void {
  const { distance, fan, cupSize, width, slideTime: slideP, bend, dryTime, beads, droplets, wobble } = fx.p as Record<Params, number>;
  const D = DURATION;
  const k = Math.sqrt(fx.intensity);
  const run = distance * k * (calm ? 0.66 : 1);
  const slideTime = slideP * (calm ? 1.06 : 1);
  const wid = width * k;
  const cupA = cupSize * k;
  const cupB = cupA * 0.84;
  const bow = bend * (calm ? 0.55 : 1);
  const wob = wobble * (calm ? 0.25 : 1);
  const soft = fx.look.edge > 0.2;
  const dryEnd = D - 0.06;
  const dryStart = Math.max(slideTime * 0.98, dryEnd - dryTime);
  const drySpan = Math.max(0.08, dryEnd - dryStart);

  const progressAt = (t: number): number => ease.outCubic(clamp01(t / slideTime));
  const progress = (u: number): number => progressAt(u * D);
  const head = (u: number): number => progress(u);
  const tail = (u: number): number => clamp01((u * D - dryStart) / drySpan);
  const headP = (u: number): number => progressAt(u * dryEnd);
  const tailP = (u: number): number => clamp01((u * dryEnd - dryStart) / drySpan);
  const cupEnv = (u: number): number => 1 - ease.smooth(clamp01((u - 0.87) / 0.1));

  const cups: CupCfg[] = [
    {
      geom: TUMBLER, size: cupA, rad: cupA * 0.92,
      x0: 0.18 + fx.rand.range(-0.05, 0.05), y0: 0.24 + fx.rand.range(-0.05, 0.05),
      dist: run, fanS: fan + fx.rand.range(-0.03, 0.03), bendS: bow,
      w: wid * (1 + fx.rand.range(-0.04, 0.04)), phase: fx.rand.range(0, TAU), seedShift: fx.rand.range(0, TAU),
    },
    {
      geom: MUG, size: cupB, rad: cupB * 0.98,
      x0: 0.02 + fx.rand.range(-0.05, 0.05), y0: -0.24 + fx.rand.range(-0.05, 0.05),
      dist: run * (0.93 + fx.rand.range(-0.02, 0.02)), fanS: -fan * 0.94 + fx.rand.range(-0.03, 0.03), bendS: -bow * 0.82,
      w: wid * 0.9, phase: fx.rand.range(0, TAU), seedShift: fx.rand.range(0, TAU),
    },
  ];

  // Floor first: the wet trails, glossy puddles and stop ripples lie on the ground beneath the cups.
  for (const cfg of cups) {
    const { x0, y0, dist, fanS, bendS, w, phase, seedShift, rad } = cfg;
    const xAt = (s: number): number => x0 + dist * s;
    const yAt = (s: number): number => y0 + fanS * s + bendS * Math.sin(Math.PI * s);
    const point = (s: number): Vec2 => [xAt(s), yAt(s)];
    const lateral = (s: number, d: number): Vec2 => {
      const dy = fanS + bendS * Math.PI * Math.cos(Math.PI * s);
      const len = Math.hypot(dist, dy) || 1;
      return [xAt(s) - (dy / len) * d, yAt(s) + (dist / len) * d];
    };
    const narrow = (u: number): number => 1 - 0.55 * tail(u) * tail(u);
    const span = (s: number): number => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.2);

    // Damp outer stain of the wet trail.
    fx.ribbon({
      name: 'wetTrails', space: 'ground', dur: D, segments: 40,
      path: point, head, tail,
      width: (u) => w * 1.18 * narrow(u),
      taper: (s) => span(s) * (0.86 + 0.14 * Math.sin(TAU * 1.6 * s + phase)),
      color: 'secondary', glow: soft ? 0.05 : 0,
    });
    // Wet body: darker at the drying tail and brighter toward the fresh head under the cup.
    fx.ribbon({
      name: 'wetTrails', space: 'ground', dur: D, segments: 40,
      path: point, head, tail,
      width: (u) => w * 0.9 * narrow(u),
      taper: (s) => span(s) * (0.84 + 0.16 * Math.sin(TAU * 2.3 * s + phase * 1.7 + 0.6)),
      color: ['secondary', 'primary', 'accent'], glow: soft ? 0.08 : 0,
    });
    // Glossy sheen streak riding one side of the wet trail.
    fx.ribbon({
      name: 'sheen', space: 'ground', dur: D, segments: 30,
      path: (s) => lateral(s, w * (0.15 + 0.06 * Math.sin(TAU * 1.2 * s + phase))),
      head, tail,
      width: (u) => w * 0.19 * narrow(u),
      taper: (s) => span(s) * (0.3 + 0.7 * Math.pow(Math.abs(Math.sin(TAU * 2.9 * s + phase + seedShift)), 0.7)),
      color: ['core', 'accent', 'core'], glow: soft ? 0.3 : 0.05,
    });

    // Glossy puddles and glints along the trail, laid on the floor above the wet band.
    const ys = [0, 0.25, 0.5, 0.75, 1].map(yAt);
    const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const halfY = (Math.max(...ys) - Math.min(...ys)) / 2 + w * 0.45 + 0.12;
    const cx = x0 + dist / 2;
    const halfX = dist / 2 + w * 0.8 + rad + 0.2;
    fx.shape(trailPuddles, {
      name: 'puddles', space: 'ground', dur: dryEnd,
      pos: [cx, cy], size: [halfX, halfY],
      color: 'accent', color2: 'primary', color3: 'core',
      glow: soft ? 0.2 : 0.02,
      p: {
        count: Math.round(beads), run: dist, x0: x0 - cx, y0: y0 - cy,
        fan: fanS, bend: bendS, width: w, head: headP, tail: tailP,
      },
    });

    // A flat ripple ring spreading on the wet floor where the cup finally stops.
    const ringAt = slideTime * 0.94;
    const ringDur = Math.max(0.3, Math.min(0.55, D - ringAt - 0.2));
    fx.shape(ring, {
      name: 'splashes', space: 'ground', at: ringAt, dur: ringDur,
      pos: [xAt(1), yAt(1)],
      size: [(u) => w * (0.7 + 0.6 * u), (u) => w * (0.42 + 0.36 * u)],
      color: 'accent', color2: 'primary', glow: soft ? 0.25 : 0.02,
      p: { radius: (u) => 0.24 + 0.62 * ease.outCubic(u), width: (u) => 0.26 * (1 - u), bloom: 0 },
    });
  }

  // The two cups standing on the wet floor, leaning into the skid and rocking until they settle flat.
  for (const cfg of cups) {
    const { geom, size, rad, x0, y0, dist, fanS, bendS, phase } = cfg;
    const xAt = (s: number): number => x0 + dist * s;
    const yAt = (s: number): number => y0 + fanS * s + bendS * Math.sin(Math.PI * s);
    const tiltAt = (u: number): number => {
      const t = Math.max(0, u * D);
      const p = progress(u);
      const lean = 0.14 * (1 - p) * (calm ? 0.4 : 1);
      const rock = wob * Math.sin(TAU * 5.4 * t + phase) * Math.pow(1 - p, 1.4);
      return lean + rock;
    };
    const posAt = (u: number): [number, number, number] => {
      const p = progress(u);
      const tl = tiltAt(u);
      return [xAt(p), yAt(p), rad * Math.abs(Math.sin(tl)) * cupEnv(u)];
    };
    fx.mesh({
      name: 'cups', geometry: geom, count: 1, variation: 0,
      size: (u) => size * cupEnv(u),
      pos: posAt,
      tilt: (u) => tiltAt(u),
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.55, emissive: 0.14, fallback: 'none',
    });
  }

  // Airborne droplets flung up and back from the spilling cups along the whole skid.
  for (const cfg of cups) {
    const { x0, y0, dist, fanS, bendS, w, size } = cfg;
    const midX = x0 + dist * 0.48;
    const midY = y0 + fanS * 0.48 + bendS * Math.sin(Math.PI * 0.48);
    const drops = Math.max(1, Math.round(droplets * fx.intensity * (calm ? 0.6 : 1)));
    fx.field({
      name: 'droplets', sprite: 'mote', count: drops, emit: slideTime * 0.92,
      life: [0.26, 0.52],
      from3d: { shape: 'box', at: [midX, 0.12 + size * 0.34, -midY], w: dist * 0.72, h: 0.16, d: w * 0.5 },
      dir: Math.PI - 0.62, spread: 1.05, tilt: 0.12,
      speed: [1.3 * k, 3.1 * k], gravity: 7.8, gravityZ: -0.6, drag: 0.8, dragZ: 0.8,
      size: [0.06 * k, 0.11 * k], aspect: [1, 1.4],
      sizeOver: keys([0, 0.72], [0.14, 1], [0.72, 0.7], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 0.3,
    });
  }

  fx.sound('sweep', { at: 0.02, volume: 0.46, pitch: 1.06 });
  fx.sound('splash', { at: 0.06, volume: 0.34, pitch: 1.12 });
  fx.sound('drip', { at: Math.max(0.24, slideTime + 0.18), volume: 0.24, pitch: 1.08 });
}

export default defineEffect({
  id: 'water.skidding-cups-wet-trails',
  title: 'Skidding cups wet trails',
  category: 'water',
  use: 'Play at the spill point on a floor or table when one or two cups are knocked and skid along +x, each leaving a wet trail behind it.',
  find: {
    en: ['skidding cups leave wet trails', 'skidding cups wet trails', 'cups skidding leaving wet trails', 'spilled cups slide wet track', 'sliding cups leave water trails', 'knocked over cups skid'],
    zh: ['滑行杯子留下水痕', '杯子滑行留下湿痕', '打翻的杯子滑出水迹', '杯子滑行水痕', '滑动的杯子留下水渍'],
  },
  events: ['water.splash', 'dash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.45,
  extentMax: 3.5,
  center: [1.55, 0],
  elemental: true,
  kind: 'trail',
  objects: ['cups'],
  params: {
    distance: { default: 3, min: 2, max: 4.2, about: 'How far the cups skid along +x.' },
    fan: { default: 0.56, min: 0.2, max: 0.86, about: 'How far the two trails fan apart to the sides.' },
    cupSize: { default: 0.44, min: 0.32, max: 0.56, about: 'Size of the two skidding cups.' },
    width: { default: 0.58, min: 0.34, max: 0.78, about: 'Width of each wet trail.' },
    slideTime: { default: 1.3, min: 0.85, max: 1.75, about: 'Seconds for the cups to skid to a stop.' },
    bend: { default: 0.12, min: 0, max: 0.32, about: 'Sideways bow of the skid and its trail; 0 for straight runs.' },
    dryTime: { default: 0.8, min: 0.45, max: 1.1, about: 'Seconds the trails take to dry back from their tails.' },
    beads: { default: 7, min: 4, max: 12, about: 'Glossy puddles left along each trail.' },
    droplets: { default: 18, min: 8, max: 32, about: 'Droplets thrown up per cup along the skid.' },
    wobble: { default: 0.16, min: 0.05, max: 0.28, about: 'How much each cup rocks and tilts as it skids.' },
  },
  variants: {
    fastSkid: {
      about: 'Light cups skid fast and far, leaving narrow streaks that dry quickly.',
      speed: 1.16,
      params: { distance: 3.9, slideTime: 0.88, width: 0.36, dryTime: 0.5, cupSize: 0.4, fan: 0.7, wobble: 0.26 },
    },
    heavyPour: {
      about: 'Big heavy cups slide slowly, spilling broad wet trails that linger.',
      speed: 0.85,
      params: { cupSize: 0.56, width: 0.78, distance: 2.6, slideTime: 1.7, dryTime: 1.08, fan: 0.4, beads: 11, droplets: 8 },
    },
    wideFan: {
      about: 'The cups veer far apart, fanning two long curved trails wide.',
      params: { fan: 0.86, bend: 0.32, distance: 4, width: 0.62, wobble: 0.26 },
    },
    redWine: {
      about: 'A dark red wine splashes from the cups in a messy wet spill.',
      colors: ['#ff5a7a', '#7a0f2e', '#ffd0b0'],
      params: { width: 0.66, droplets: 26, beads: 9 },
    },
  },
  build(fx) { laySkid(fx, false); },
  reduced(fx) { laySkid(fx, true); },
});
