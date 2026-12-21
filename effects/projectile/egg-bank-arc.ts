import { clamp01, defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { bankEgg } from '../../shapes/bank-egg.ts';

type Params = 'radius' | 'fall' | 'bank' | 'flight' | 'length' | 'width' | 'lean' | 'wobble' | 'count' | 'ripple';

// Fixed one-shot length: the latest landing (flight 1.25 s, or 1.35 s in the calm version) plus its settle and dust.
const DURATION = 1.95;
// Share of the egg quad the body fills in the shader, so the body rests on y = 0.
const EGG_FILL = 0.82;

/** Shared builder for the full and calm versions: one egg drops, banks into a sideways arc and settles in a scuff. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, fall, bank, flight: flightP, length, width, lean: leanP, wobble: wobbleP, count, ripple } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const R = radius * k;
  const flight = calm ? Math.min(1.35, flightP * 1.12) : flightP;
  const trailSecs = length * (calm ? 1.15 : 1);
  const lean = calm ? leanP * 0.65 : leanP;
  const wobble = calm ? 0 : wobbleP;
  const ringR = ripple * k;
  const restH = EGG_FILL * R;

  // Per-play seed: tiny start offsets, a wobble phase and the freckle placement.
  const jx = fx.rand.range(-0.16, 0.16);
  const jy = fx.rand.range(-0.10, 0.10);
  const phase = fx.rand.range(0, TAU);
  const freck = fx.rand.range(0.15, 0.85);

  // ---- Egg motion: a quarter ellipse from (-bank, rest + fall) to the landing at the origin. It drops straight
  // down at first and banks into a flat sideways arc, arriving horizontal.
  const squashAt = (t: number): number => {
    if (t <= flight) return 0;
    return ease.out(clamp01((t - flight) / 0.10)) * (1 - 0.16 * ease.in(clamp01((t - flight - 0.24) / 0.20)));
  };
  const shrinkAt = (t: number): number => 1 - ease.in(clamp01((t - (flight + 0.20)) / 0.20));
  const eggDur = flight + 0.44;
  const eggPos = (t: number): Vec2 => {
    if (t < flight) {
      const s = clamp01(t / flight);
      const a = (s * Math.PI) / 2;
      return [-bank * Math.cos(a) + jx * (1 - s), restH + fall * (1 - Math.sin(a)) + jy * (1 - s)];
    }
    const sq = squashAt(t);
    return [0, EGG_FILL * R * shrinkAt(t) * (1 - 0.32 * sq)];
  };
  const heading = (s: number): number => {
    const a = clamp01(s) * Math.PI / 2;
    return Math.atan2(-fall * Math.cos(a), bank * Math.sin(a) + 1e-6);
  };
  const eggRot = (t: number): number => {
    if (t < flight) {
      const s = clamp01(t / flight);
      const roll = lean + wobble * Math.sin(phase + s * Math.PI * 2.1) * Math.sin(Math.PI * s);
      return heading(s) - Math.PI / 2 + roll;
    }
    const endRot = -Math.PI / 2 + lean;
    return endRot * (1 - ease.out(clamp01((t - flight) / 0.11)));
  };

  // ---- Arc trail: the ribbon keeps the last `length` seconds of the egg's path and closes up as the egg settles.
  const trailEnd = flight + 0.14;
  const trailW = R * width;
  const trailHead = (t: number): number => Math.min(flight, t);
  const trailTail = (t: number): number => {
    const sweep = clamp01((t - flight) / (trailEnd - flight));
    return lerp(Math.max(0, trailHead(t) - trailSecs), flight, ease.in(sweep));
  };
  const trailPoint = (s: number, t: number): Vec2 => {
    const h = trailHead(t);
    const tl = trailTail(t);
    return eggPos(tl + s * (h - tl));
  };
  const trailWidth = (u: number): number => {
    const t = u * trailEnd;
    const enter = Math.sqrt(clamp01(t / 0.10));
    const leave = 1 - ease.in(clamp01((t - flight) / (trailEnd - flight)));
    return trailW * enter * leave;
  };

  // Wide outer band of the wake.
  fx.ribbon({
    name: 'arcTrail', dur: trailEnd,
    path: (s, u) => trailPoint(s, u * trailEnd),
    width: trailWidth,
    taper: s => Math.pow(s, 0.72),
    color: ['secondary', 'primary', 'accent'],
    alpha: flat ? 1 : 0.72,
    glow: soft ? 0.85 : 0.22,
    segments: 28,
  });
  // Bright inner spine tucked right behind the egg.
  fx.ribbon({
    name: 'arcTrail', dur: trailEnd,
    path: (s, u) => trailPoint(s, u * trailEnd),
    width: u => trailWidth(u) * 0.42,
    taper: s => Math.pow(s, 0.85),
    color: ['primary', 'accent', 'core'],
    alpha: flat ? 1 : 0.85,
    glow: soft ? 0.95 : 0.32,
    segments: 28,
  });
  // Soft halo around the wake on soft themes.
  if (soft) {
    fx.ribbon({
      name: 'arcTrail', dur: trailEnd,
      path: (s, u) => trailPoint(s, u * trailEnd),
      width: u => trailWidth(u) * 2.1,
      taper: s => Math.pow(s, 0.6) * (1 - s ** 8),
      color: ['secondary', 'primary', 'secondary'],
      alpha: keys([0, 0], [0.08, 0.30], [0.78, 0.24], [1, 0]),
      glow: 1,
      segments: 24,
    });
  }

  // ---- The egg itself.
  fx.shape(bankEgg, {
    name: 'egg', dur: eggDur,
    pos: u => eggPos(u * eggDur),
    size: u => R * shrinkAt(u * eggDur),
    rot: u => eggRot(u * eggDur),
    color: 'primary', color2: 'secondary', color3: 'core',
    glow: soft ? 0.5 : 0.15,
    p: { squash: u => squashAt(u * eggDur), pick: freck, bloom: soft ? 1 : 0.35 },
  });

  // ---- Landing ripple on the ground.
  const ringDur = 0.40;
  // The ring sits well inside its quad so its soft halo never touches the quad border.
  const ringWuv = Math.max(0.13, 0.091 / Math.max(ringR, 0.2));
  fx.shape(ring, {
    name: 'landing', at: flight, dur: ringDur, space: 'ground',
    size: ringR / 0.70,
    color: 'primary', color2: 'core', color3: 'accent',
    glow: soft ? 0.45 : 0.2,
    alpha: flat ? keys([0, 1], [0.78, 1], [1, 0]) : keys([0, 0.9], [0.22, 1], [0.78, 0.5], [1, 0]),
    p: {
      radius: u => lerp(0.15, 0.70, ease.outCubic(u)),
      width: u => ringWuv * (1 - ease.in(clamp01((u - 0.5) / 0.5))),
      bloom: soft ? 0.45 : 0.3,
    },
  });

  // ---- Scuff of dust kicked up where the egg lands.
  const dustN = Math.round(count * fx.intensity * (calm ? 0.35 : 1));
  if (dustN > 0) {
    fx.sprites({
      name: 'dust', sprite: 'puff', at: flight, count: dustN, emit: 0.05,
      life: [0.28, 0.5],
      from: { shape: 'box', w: R * 1.7, h: R * 0.35, at: [0, R * 0.25] },
      dir: Math.PI / 2, spread: 2.4,
      speed: [0.35, 1.5], gravity: 2.6, drag: 1.9, spin: [-2.5, 2.5],
      size: [R * 0.26, R * 0.5],
      sizeOver: keys([0, 0.45], [0.25, 1], [1, 0.55]),
      alphaOver: keys([0, 0], [0.16, 1], [0.72, 0.72], [1, 0]),
      color: ['accent', 'primary', 'secondary'],
      glow: soft ? 0.35 : 0.1,
    });
  }

  fx.sound('whoosh', { at: 0.02, volume: 0.28, pitch: 0.85 });
  fx.sound('pop', { at: flight, volume: 0.5, pitch: 0.78 });
  if (!calm) fx.feel({ at: flight, shake: 0.07 });
}

export default defineEffect({
  id: 'projectile.egg-bank-arc',
  title: 'Banked egg arc',
  category: 'projectile',
  use: 'Play where an egg drops from above and banks sideways into a curved arc before landing in a puff of dust.',
  find: {
    en: ['falling egg banks into arc', 'egg curving drop', 'banked egg arc', 'egg veering into a curve', 'egg falls in an arc'],
    zh: ['蛋落入弧线', '下落的蛋拐弯', '蛋滑入弧线', '弧形下落的蛋', '蛋落地烟尘'],
  },
  events: ['projectile.fire'],
  timing: 'once',
  duration: DURATION,
  extent: 2.1, extentMax: 3.1, center: [-0.85, 1.05],
  kind: 'trail', objects: ['egg'], elemental: true,
  params: {
    radius: { default: 0.37, min: 0.26, max: 0.5, about: 'Half-size of the egg, which also sets the trail and dust scale.' },
    fall: { default: 2.1, min: 1.3, max: 3.0, about: 'Height the egg drops from above its landing spot.' },
    bank: { default: 2.0, min: 1.2, max: 2.8, about: 'How far sideways the egg veers into its arc.' },
    flight: { default: 1.05, min: 0.85, max: 1.25, about: 'Seconds the egg takes to fall and bank into the landing.' },
    length: { default: 0.62, min: 0.28, max: 0.9, about: 'Seconds of its own path the arc trail keeps behind the egg.' },
    width: { default: 0.95, min: 0.5, max: 1.4, about: 'Width of the arc trail in egg radii at the egg end.' },
    lean: { default: 0.55, min: 0, max: 1.1, about: 'Extra banking tilt of the egg in radians; 0 keeps it on its heading.' },
    wobble: { default: 0.22, min: 0, max: 0.8, about: 'Gentle wobble of the egg around its heading in radians; 0 for none.' },
    count: { default: 9, min: 0, max: 22, about: 'Puffs of dust kicked up where the egg lands; 0 for none.' },
    ripple: { default: 0.75, min: 0.4, max: 1.4, about: 'Half-width of the landing ripple on the ground in units.' },
  },
  variants: {
    gentle: {
      about: 'A slow pastel egg drifts down in a long lazy curve with almost no scuff.',
      colors: ['#8fd3ff', '#5a7bd6', '#fff3c4'],
      params: { fall: 1.5, bank: 2.6, flight: 1.22, length: 0.7, width: 1.0, lean: 0.35, wobble: 0.08, count: 3, ripple: 0.8 },
      speed: 0.9,
    },
    heavy: {
      about: 'A big brown egg drops steeply, lands hard and raises a wide dusty ripple.',
      colors: ['#c9a06a', '#6b4423', '#fff0c8'],
      params: { radius: 0.5, fall: 2.9, bank: 1.4, flight: 0.86, width: 1.1, lean: 0.8, count: 22, ripple: 1.4 },
    },
    comet: {
      about: 'A fast fiery egg sweeps a long glowing arc with no dust at all.',
      colors: ['#ffb347', '#ff5a1f', '#fff6c9'],
      params: { bank: 2.7, fall: 2.4, flight: 0.86, length: 0.85, width: 1.3, lean: 0.95, wobble: 0, count: 0, ripple: 0.6 },
      speed: 1.2,
    },
    rewind: {
      about: 'The same egg rises back out of its dust along the curve, for undo or pickup rewinds.',
      reverse: true,
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
