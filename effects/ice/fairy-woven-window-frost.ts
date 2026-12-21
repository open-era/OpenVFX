import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { fairyFigure, frostGlass, iceCrystal, wovenFrost } from '../../shapes/fairy-woven-window-frost.ts';

type Params =
  | 'span' | 'count' | 'width' | 'speed' | 'roughness' | 'glowHead' | 'persist' | 'fairySize' | 'motes' | 'shards';

/** Total run of the one-shot. */
const DURATION = 3.0;
/** Quiet beat before the fairy starts to weave. */
const T0 = 0.18;
/** The thaw is fully done by this time, leaving a short clean tail before the effect ends. */
const THAW_END = 2.96;
/** The woven rosette is an ellipse: half-height over half-width. */
const SQUASH = 0.56;
/** Height of the rosette and pane centre above the origin. */
const CY = 1.36;
/** Pane half-size in units: 4.3 wide by 2.7 high, its base on the ground at y = 0. */
const HW = 2.15;
const HH = 1.35;

/** One builder for the full play and the calm reduced-motion version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { span, count, width, speed, roughness, glowHead, persist, fairySize, motes, shards } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const seed = fx.rand.range(0, 1);
  const th0 = fx.rand.angle();
  const dir = fx.rand.sign();
  const turns = (1.7 + 1.0 * roughness) * dir;

  // ---- Timeline: the fairy spirals outward from the centre, the frost front follows her radius, then it holds
  // glowing and thaws from the rim inward.
  const weaveDur = Math.min(2.4, 1.65 / Math.max(0.3, speed));
  const weaveEnd = T0 + weaveDur;
  const thawStart = Math.min(2.55, weaveEnd + 0.18 + 0.55 * persist);
  const thawDur = Math.max(0.22, THAW_END - thawStart);

  const ts = (u: number): number => u * DURATION;
  const growAt = (t: number): number =>
    calm ? ease.smooth(clamp01(t / 1.1)) : ease.inOut(clamp01((t - T0) / weaveDur));
  const meltAt = (t: number): number => ease.smooth(clamp01((t - thawStart) / thawDur));
  const frontAt = (t: number): number => growAt(t) * (1 - meltAt(t));
  const headAt = (t: number): number => {
    if (calm) {
      const p = clamp01(t / 1.15);
      return Math.sin(Math.PI * p);
    }
    const on = ease.outCubic(clamp01((t - T0) / 0.1));
    const off = 1 - ease.smooth(clamp01((t - weaveEnd) / 0.22));
    return on * off;
  };

  const rx = span;
  const ry = span * SQUASH;
  const spiralPoint = (s: number): [number, number] => {
    const p = clamp01(s);
    const a = th0 + turns * TAU * p;
    const rho = 0.08 + 0.84 * p;
    return [Math.cos(a) * rx * rho, CY + Math.sin(a) * ry * rho];
  };

  const fairyPos = (t: number): [number, number] => {
    if (calm) {
      const a = th0 + Math.PI * 0.55 + 0.3 * Math.sin(t * 1.3);
      const r = 0.7 + 0.03 * Math.sin(t * 1.7);
      return [Math.cos(a) * rx * r, CY + Math.sin(a) * ry * r];
    }
    let x: number;
    let y: number;
    if (t <= weaveEnd) {
      [x, y] = spiralPoint(growAt(t));
    } else {
      const a = th0 + turns * TAU + dir * 0.85 * (t - weaveEnd);
      const r = 0.92 + 0.02 * Math.sin(t * 3.1);
      x = Math.cos(a) * rx * r;
      y = CY + Math.sin(a) * ry * r;
    }
    const leave = ease.in(clamp01((t - thawStart) / Math.max(0.2, thawDur)));
    return [x + leave * 0.5, y + leave * 0.8];
  };

  const flapAt = (t: number): number => {
    if (calm) return 0.62 + 0.09 * Math.sin(t * 2.1);
    const beat = t < weaveEnd ? 1.9 : 1.2;
    return 0.55 + 0.38 * Math.sin(t * beat * TAU + 0.4);
  };

  // ---- 1. The window pane (object): framed glass the fairy frosts over. Fades in at the start and out at the end.
  const windowFade = keys([0, 0], [0.09, 1], [0.88, 1], [0.985, 0], [1, 0]);
  fx.shape(frostGlass, {
    name: 'window', dur: DURATION, pos: [0, CY], size: [HW, HH],
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: windowFade, glow: soft ? 0.12 : 0.03,
    p: { frame: 0.17, bar: 0.055 },
  });

  // ---- 2. The woven frost rosette: body of interlaced glowing strands and crystal needles, the hot growth front,
  // and twinkling four-point glints on the lattice. All three share one seed so they stay registered.
  const frostP = {
    span, squash: SQUASH, count, twist: 1.6 + 0.9 * roughness, width,
    rough: roughness, seed, glowHead, twinkle: calm ? 0.32 : 1,
    grow: (u: number): number => growAt(ts(u)),
    melt: (u: number): number => meltAt(ts(u)),
    head: (u: number): number => headAt(ts(u)),
  };
  const frostFade = keys([0, 1], [thawStart / DURATION, 1], [0.992, 0], [1, 0]);
  fx.shape(wovenFrost, {
    name: 'frost', dur: DURATION, pos: [0, CY], size: [HW, HH],
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: frostFade, glow: soft ? 0.24 : 0.07,
    p: { ...frostP, pass: 0 },
  });
  fx.shape(wovenFrost, {
    name: 'frost', dur: DURATION, pos: [0, CY], size: [HW, HH],
    color: 'core', color2: 'accent', color3: 'primary',
    alpha: frostFade, glow: soft ? 0.92 : 0.14,
    p: { ...frostP, pass: 1 },
  });
  fx.shape(wovenFrost, {
    name: 'frost', dur: DURATION, pos: [0, CY], size: [HW, HH],
    color: 'core', color2: 'accent', color3: 'primary',
    alpha: frostFade, glow: soft ? 0.86 : 0.13,
    p: { ...frostP, pass: 2 },
  });

  // ---- 3. The glowing thread the fairy weaves, trailing her along the same spiral; it closes up behind her.
  const trailHead = (t: number): number => {
    if (calm) return 0.84 * ease.smooth(clamp01((t - 0.1) / 0.9)) * (1 - meltAt(t));
    return clamp01(growAt(t));
  };
  const trailTail = (t: number): number => {
    if (calm) return Math.max(0, 0.84 * ease.smooth(clamp01((t - 0.1) / 0.9)) * (1 - meltAt(t)) * 0.83);
    const consume = ease.smooth(clamp01((t - weaveEnd) / 0.28));
    return clamp01(growAt(t) - 0.16 * (1 - consume));
  };
  fx.ribbon({
    name: 'trail', dur: DURATION, segments: 64,
    path: (s) => spiralPoint(s),
    head: (u) => trailHead(ts(u)),
    tail: (u) => trailTail(ts(u)),
    width: (0.09 + 0.03 * glowHead) * k,
    taper: (s) => 0.35 + 0.65 * s,
    color: ['secondary', 'accent', 'primary', 'core'], alpha: 1, glow: soft ? 0.86 : 0.13,
  });

  // ---- 4. The fairy: a winged star of light riding the front, a soft pool of her glow on the floor, and a light.
  const fairyFade = keys([0, 0], [0.05, 1], [0.9, 1], [0.965, 0], [1, 0]);
  fx.shape(fairyFigure, {
    name: 'fairy', dur: DURATION, pos: (u) => fairyPos(ts(u)), size: fairySize * k,
    color: 'accent', color2: 'secondary', color3: 'core',
    alpha: fairyFade, glow: soft ? 0.88 : 0.14,
    p: { flap: (u) => flapAt(ts(u)), halo: 0.8 },
  });
  if (soft) {
    fx.shape(disc, {
      name: 'fairy', space: 'ground', dur: DURATION, pos: [0, 0.35], size: [2.1 * k, 0.85 * k],
      color: 'accent', color2: 'primary',
      alpha: (u) => 0.4 * frontAt(ts(u)), glow: 0.52,
      p: { radius: 0.86, hole: -0.1, bloom: 0.7 },
    });
  }
  fx.light({
    name: 'fairy', dur: DURATION, color: 'accent', radius: 3.0 * k, pos: [0, CY],
    intensity: (u) => 0.85 * frontAt(ts(u)),
  });

  // ---- 5. Fairy dust motes drifting in a shallow 3D slab in front of and behind the glass, twinkling.
  if (motes > 0) {
    fx.field({
      name: 'dust', sprite: 'mote', at: 0.14, dur: 1.95, rate: motes * fx.intensity,
      life: [0.55, 0.85],
      from3d: { shape: 'box', at: [0, CY, 0], w: 4.0, h: 2.5, d: 0.9 },
      speed: [0.06, 0.3], gravity: -0.8, drag: 1.0, dragZ: 1.1,
      size: [0.035, 0.075], sizeOver: (u) => 0.75 + 0.35 * Math.sin(Math.PI * u),
      alphaOver: keys([0, 0], [0.2, 1], [0.65, 0.9], [1, 0]),
      color: ['core', 'accent', 'secondary'], glow: soft ? 0.86 : 0.28,
      flow: { strength: 0.14, scale: 0.7, scroll: 0.5, z: 0.25 },
    });
  }

  // ---- 6. Ice crystals flaking off as the frost thaws: a true 3D shard batch that lifts, tumbles and shrinks away.
  const crystalAt = Math.max(0.2, thawStart - 0.06);
  const crystalDur = Math.max(0.35, DURATION - 0.03 - crystalAt);
  const shardSize = (0.13 + 0.35 * fairySize) * k;
  fx.mesh({
    name: 'crystals', geometry: 'shards', at: crystalAt, dur: crystalDur,
    count: Math.max(1, Math.round(shards * fx.intensity)),
    size: (u) => shardSize * (1 - u * u * u),
    pos: [0, 0, CY / 0.866], radius: span * 0.62,
    speed: 0.7 * k, lift: 0.8 * k, gravity: -0.35, drag: 1.6, spin: 5.5, variation: 0.5,
    color: 'accent', color2: 'secondary', color3: 'core',
    rim: 0.8, emissive: soft ? 0.55 : 0.14, alpha: 1,
    fallback: {
      shape: iceCrystal,
      spec: {
        pos: [0, CY], size: (u) => 0.38 * k * (1 - u * u * u),
        color: 'accent', color2: 'secondary', color3: 'core',
        glow: soft ? 0.4 : 0.08, p: { aspect: 1 },
      },
    },
  });

  fx.sound('sparkle', { at: 0.06, volume: 0.3, pitch: 1.12 });
  fx.sound('shimmer', { at: Math.min(2.5, weaveEnd), volume: 0.26, pitch: calm ? 0.95 : 1.06 });
  fx.sound('hiss', { at: Math.min(2.72, thawStart), volume: 0.16, pitch: 1.25 });
}

export default defineEffect({
  id: 'ice.fairy-woven-window-frost',
  title: 'Fairy woven window frost',
  category: 'ice',
  use: 'Play over a window pane when a fairy spell weaves a glowing frost rosette across the glass and lets it thaw away.',
  find: {
    en: [
      'fairy weaving glowing window frost',
      'glowing frost rosette on a window',
      'fairy weaves frost pattern on glass',
      'enchanted window frost',
      'sparkling woven ice pattern',
    ],
    zh: ['仙子编织发光窗花', '精灵在玻璃窗上织出冰霜', '发光冰霜窗花', '仙女编织霜花', '魔法窗花'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  elemental: true,
  extent: 2.6,
  center: [0, 1.35],
  kind: 'trace',
  objects: ['window'],
  params: {
    span: { default: 1.68, min: 1.2, max: 1.82, about: 'Half-width of the woven frost rosette across the glass.' },
    count: { default: 8, min: 6, max: 10, about: 'Number of spiral strands woven into the frost rosette.' },
    width: { default: 0.045, min: 0.028, max: 0.055, about: 'Thickness of each glowing frost strand.' },
    speed: { default: 1, min: 0.8, max: 1.3, about: 'How fast the fairy weaves the pattern; higher finishes the weave sooner.' },
    roughness: { default: 0.45, min: 0, max: 1, about: 'Waviness and curl of the woven strands; 0 for smooth arcs.' },
    glowHead: { default: 0.75, min: 0.15, max: 1, about: 'Brightness and width of the glowing front where the fairy is weaving.' },
    persist: { default: 0.6, min: 0.2, max: 1, about: 'How long the finished frost holds glowing before it thaws.' },
    fairySize: { default: 0.32, min: 0.22, max: 0.42, about: 'Size of the glowing fairy light.' },
    motes: { default: 9, min: 0, max: 20, about: 'Fairy dust motes per second drifting around the glass; 0 for none.' },
    shards: { default: 12, min: 4, max: 24, about: 'Number of ice crystals that lift off as the frost thaws.' },
  },
  variants: {
    hoarfrost: {
      about: 'A dense pale-blue hoarfrost of many thin, almost straight strands that holds long before it thaws.',
      colors: ['#4aa3dd', '#1f5a8f', '#d8f4ff', '#ffffff'],
      params: { count: 10, width: 0.032, roughness: 0.06, speed: 1.1, persist: 0.95, span: 1.8, motes: 4, shards: 8, glowHead: 0.55, fairySize: 0.27 },
    },
    quickWeave: {
      about: 'A quick, bright weave with a wide glowing front and a few thick strands that thaws fast.',
      params: { speed: 1.3, glowHead: 1, width: 0.055, persist: 0.2, count: 6, span: 1.45, roughness: 0.3 },
    },
    warmFairy: {
      about: 'A rosy-gold fairy weaving thick, curling warm strands over the glass with a larger, brighter sprite.',
      colors: ['#f26a96', '#9c2a5c', '#ffd34d', '#fff5dc'],
      params: { count: 9, width: 0.046, roughness: 0.85, speed: 0.9, glowHead: 0.9, fairySize: 0.38, shards: 18, persist: 0.75 },
    },
    mini: {
      about: 'A small quiet rosette with few strands, a tiny fairy and plenty of drifting dust that lingers long.',
      params: { span: 1.24, count: 6, width: 0.045, speed: 0.8, persist: 1, motes: 16, fairySize: 0.24, shards: 6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
