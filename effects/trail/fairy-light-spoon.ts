import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/types.ts';
import { burst, disc, glow, ring } from '../../shapes/basic.ts';

type Knob = 'height' | 'bowl' | 'turns' | 'width' | 'sparkles' | 'rise' | 'spread' | 'bloom' | 'linger';

const smooth = (t: number): number => ease.smooth(clamp01(t));
const smoothstep = (a: number, b: number, t: number): number => smooth((t - a) / (b - a));

function handleOutline(): Vec2[] {
  const side: readonly (readonly [number, number])[] = [
    [0.085, 0], [0.074, 0.12], [0.058, 0.28], [0.049, 0.45], [0.052, 0.62], [0.063, 0.78], [0.07, 0.88],
  ];
  const pts: Vec2[] = side.map(([x, z]): Vec2 => [x, z]);
  // Rounded spoon-handle tip above the side points: a 0.07-radius cap centred at z = 0.92.
  for (let i = 0; i <= 3; i += 1) {
    const a = (i / 3) * (Math.PI / 2);
    pts.push([0.07 * Math.cos(a), 0.92 + 0.07 * Math.sin(a)]);
  }
  for (let i = side.length - 1; i >= 0; i -= 1) {
    const [x, z] = side[i]!;
    pts.push([-x, z]);
  }
  return pts;
}

function bowlOutline(): Vec2[] {
  const pts: Vec2[] = [];
  const n = 22;
  for (let i = 0; i < n; i += 1) {
    const t = (i / n) * TAU;
    const z = Math.sin(t);
    const wf = 0.56 + 0.44 * (1 - smoothstep(-0.15, 0.85, z));
    pts.push([0.78 * Math.cos(t) * wf, z]);
  }
  return pts;
}

function wellOutline(): Vec2[] {
  return bowlOutline().map(([x, z]): Vec2 => [x * 0.56, z * 0.84 - 0.06]);
}

// The spoon stands upright in ground space: local x is right, local z is up, and the extrusion depth lies
// along the away axis, so the bowl and handle are real solids with thickness on both faces.
const HANDLE_SOLID = { kind: 'extrude' as const, outline: handleOutline(), depth: 0.09, bevel: 0.014 };
const BOWL_SOLID = { kind: 'extrude' as const, outline: bowlOutline(), depth: 0.3, bevel: 0.05 };
const WELL_SOLID = { kind: 'extrude' as const, outline: wellOutline(), depth: 0.42, bevel: 0.04 };

const ARRIVE = 0.5;
const CALM_ARRIVE = 0.3;

function spoonLight(calm: boolean) {
  return function build(fx: Fx<Knob>) {
    const { height, bowl, turns, width, sparkles, rise, spread, bloom, linger } = fx.p as Record<Knob, number>;
    const k = Math.sqrt(fx.intensity);
    const D = fx.duration;
    const H = height * k;
    const bowlR = H * 0.24 * bowl;
    const bowlC = bowlR + H * 0.008;
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const yaw = 0.54 + fx.rand.range(-0.1, 0.1);
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const arrive = calm ? CALM_ARRIVE : ARRIVE;
    const arriveT = arrive * D;
    const topY = H * 0.995;
    const bowlY = bowlC;

    // A point in the spoon's own plane, carried into the ribbon's right/height/depth axes by the spoon's yaw.
    const onSpoon = (lx: number, y: number, toward = 0): [number, number, number] =>
      [lx * cy + toward * sy, y, -lx * sy + toward * cy];

    // ---- 1. The solid spoon: a beveled handle, a teardrop bowl and its raised inner well.
    // The spoon dissolves away over the last third of a second as the fairy light finishes draining into the bowl.
    const dissolve = (u: number): number => ease.inCubic(clamp01((u - 0.84) / 0.14));
    fx.mesh({
      name: 'spoon', geometry: HANDLE_SOLID, size: H * 0.66, pos: [0, 0, H * 0.34],
      rot: yaw, tilt: 0, variation: 0, color: 'primary', color2: 'secondary', color3: 'core',
      rim: 0.6, emissive: 0.24, erode: dissolve, fallback: 'none',
    });
    fx.mesh({
      name: 'spoon', geometry: BOWL_SOLID, size: bowlR, pos: [0, 0, bowlC],
      rot: yaw, tilt: 0, variation: 0, color: 'secondary', color2: 'primary', color3: 'core',
      rim: 0.7, emissive: 0.3, erode: dissolve, fallback: 'none',
    });
    fx.mesh({
      name: 'spoon', geometry: WELL_SOLID, size: bowlR, pos: [0, 0, bowlC],
      rot: yaw, tilt: 0, variation: 0, color: 'accent', color2: 'secondary', color3: 'core',
      rim: 0.5, emissive: 0.16, erode: dissolve, fallback: 'none',
    });

    // ---- 2. The fairy light trail: a ribbon winding down the handle in 3D, flaring around the bowl and curling
    // into its centre. s = 0 is the handle tip, s = 1 the bowl centre; head sweeps down, tail drains after it.
    const phase = fx.rand.range(0, TAU);
    const turnCount = turns * (calm ? 0.14 : 1);
    const helixR = H * 0.058;
    const spiral = (s: number, spin: number): [number, number, number] => {
      const flare = Math.sin(Math.PI * clamp01((s - 0.8) / 0.2));
      const sink = smoothstep(0.9, 1, s);
      const rad = (helixR * spin + bowlR * 0.4 * flare) * (1 - 0.94 * sink);
      const ang = phase + spin * 0.9 + TAU * turnCount * s;
      const y = topY + (bowlY - topY) * s + H * 0.018 * Math.sin(Math.PI * s * 2) * Math.sin(Math.PI * s);
      return [rad * Math.cos(ang), y, rad * Math.sin(ang)];
    };
    const head = (u: number): number => ease.outCubic(clamp01((u - 0.03) / (arrive - 0.03)));
    const tail = (u: number): number => ease.inOut(clamp01((u - linger) / (0.97 - linger)));
    const open = (u: number): number => smooth(u / 0.07) * (1 - smooth((u - 0.92) / 0.07));
    const trailW = width * k * (flat ? 1.2 : 1);
    fx.ribbon({
      name: 'trail', dur: D, segments: 64, head, tail,
      path: (s: number) => spiral(s, 1),
      width: (u: number) => trailW * open(u),
      taper: (s: number) => 0.42 + 0.58 * Math.sin(Math.PI * Math.pow(s, 0.82)),
      color: ['secondary', 'primary', 'accent', 'core'],
      glow: 0.78,
    });
    fx.ribbon({
      name: 'trail', dur: D, segments: 48, head, tail,
      path: (s: number) => {
        const p = spiral(s, 1);
        return [p[0] * 1.07, p[1] + H * 0.012, p[2] * 1.07];
      },
      width: (u: number) => trailW * 0.28 * open(u),
      taper: (s: number) => 0.3 + 0.7 * Math.sin(Math.PI * Math.pow(s, 0.9)),
      color: ['accent', 'core'],
      glow: 0.95,
    });

    // ---- 3. Fairy sparkles: motes shed along the descending light, a bright pop at the bowl, then slow rising drift.
    const dustCount = Math.max(2, Math.round(sparkles * 0.55 * fx.intensity));
    fx.field({
      name: 'sparkles', sprite: 'mote', at: 0.04, emit: Math.max(0.2, 0.86 * arriveT - 0.04), count: dustCount,
      life: [0.42, 0.78],
      from: { shape: 'box', w: H * 0.14, h: H * 0.74, at: [0, 0.61 * H] },
      from3d: { shape: 'box', at: [0, 0.61 * H, 0], w: H * 0.26, h: H * 0.74, d: H * 0.26 },
      speed: [0.6 * spread * k, 2.0 * spread * k], drag: 1.6, gravity: -rise * k,
      size: [0.07 * k, 0.135 * k],
      sizeOver: keys([0, 0], [0.16, 1], [0.62, 0.82], [1, 0]),
      alphaOver: keys([0, 0], [0.1, 1], [0.7, 0.85], [1, 0]),
      spin: [-2.2, 2.2], color: ['core', 'accent', 'primary', 'secondary'], glow: 0.85,
    });
    fx.field({
      name: 'sparkles', sprite: 'flare', at: arriveT - 0.02, emit: 0.11,
      count: Math.max(2, Math.round(sparkles * 0.3 * fx.intensity)), life: [0.42, 0.78],
      from: { shape: 'disc', r: bowlR * 0.62 },
      from3d: { shape: 'sphere', at: [0, bowlY + bowlR * 0.1, 0], r: bowlR * 0.5 },
      speed: [0.8 * k, 2.1 * k], drag: 2.0, gravity: -rise * k * 1.25,
      size: [0.06 * k, 0.12 * k],
      sizeOver: keys([0, 0], [0.14, 1], [0.6, 0.78], [1, 0]),
      alphaOver: keys([0, 0], [0.08, 1], [0.66, 0.86], [1, 0]),
      spin: [-3.2, 3.2], color: ['core', 'accent', 'primary'], glow: 0.9,
    });
    fx.field({
      name: 'sparkles', sprite: 'mote', at: arriveT + 0.03, emit: 0.36,
      count: Math.max(2, Math.round(sparkles * 0.36 * fx.intensity)), life: [0.4, 0.64],
      from: { shape: 'disc', r: bowlR * 0.7 },
      from3d: { shape: 'sphere', at: [0, bowlY + bowlR * 0.15, 0], r: bowlR * 0.55 },
      speed: [0.18 * k, 0.55 * k], drag: 1.1, gravity: -rise * k * 1.3,
      flow: { strength: 0.16 * k, scale: 0.55, scroll: 0.7, z: 0.08 },
      size: [0.052 * k, 0.1 * k],
      sizeOver: keys([0, 0], [0.16, 1], [0.66, 0.8], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 1], [0.68, 0.8], [1, 0]),
      spin: [-1.6, 1.6], color: ['core', 'accent', 'primary', 'secondary'], glow: 0.85,
    });

    // ---- 4. The bowl catching the light: a hard core flash in every theme and a soft halo where the style is soft.
    const glowDur = 0.86;
    const glowEnv = (u: number): number => Math.pow(Math.sin(Math.PI * clamp01(u)), 0.62);
    fx.shape(disc, {
      name: 'glow', at: arriveT - 0.05, dur: glowDur, pos: [0, bowlY, 0],
      size: (u: number) => bowlR * bloom * 0.56 * glowEnv(u),
      color: 'accent', color2: 'core', glow: soft ? 0.9 : 0.25,
      p: { radius: 0.74, hole: -0.22, bloom: 0.85 },
    });
    if (soft) {
      fx.shape(glow, {
        name: 'glow', at: arriveT - 0.06, dur: glowDur, pos: [0, bowlY, 0],
        size: (u: number) => bowlR * bloom * 1.15 * glowEnv(u),
        color: 'accent', color2: 'core', glow: 1,
        p: { radius: 0.92, power: 2.1 },
      });
    }

    // ---- 5. Star glints twinkling on the bowl rim and at its centre just as the light arrives.
    const rimPoints: readonly (readonly [number, number, number, number])[] = [
      [0.85, 0.0, 0.74, 0.0],
      [2.95, 0.07, 0.58, 0.29],
      [5.05, 0.12, 0.64, -0.36],
    ];
    for (const [ang, lag, scale, turn] of rimPoints) {
      const lx = bowlR * 0.74 * Math.cos(ang);
      const ly = bowlY + bowlR * 0.74 * Math.sin(ang);
      const toward = H * 0.055 + H * 0.012 * Math.sin(ang);
      const dur = 0.56;
      fx.shape(burst, {
        name: 'glints', at: arriveT + lag, dur,
        pos: onSpoon(lx, ly, toward),
        size: (u: number) => H * 0.07 * scale * bloom * Math.pow(Math.sin(Math.PI * clamp01(u)), 0.85),
        rot: (u: number) => turn + (calm ? 0 : 0.32 * u),
        color: 'accent', color2: 'core', glow: soft ? 0.9 : 0.35,
        p: { spikes: 4, sharp: 2.4, inner: 0.1, radius: 0.95, jitter: 0.25 },
      });
    }
    fx.shape(burst, {
      name: 'glints', at: arriveT - 0.01, dur: 0.62, pos: [0, bowlY, H * 0.07],
      size: (u: number) => H * 0.095 * bloom * Math.pow(Math.sin(Math.PI * clamp01(u)), 0.8),
      rot: (u: number) => (calm ? 0.2 : 0.4) + (calm ? 0 : 0.5 * u),
      color: 'accent', color2: 'core', glow: soft ? 0.95 : 0.35,
      p: { spikes: 4, sharp: 2.6, inner: 0.12, radius: 0.95, jitter: 0.2 },
    });

    // ---- 6. Contact pool on the floor beneath the bowl, marking where the spoon rests.
    const poolDur = Math.min(0.8, D - arriveT + 0.01);
    fx.shape(ring, {
      name: 'pool', at: arriveT - 0.03, dur: poolDur, space: 'ground', pos: [0, 0],
      size: (u: number) => bowlR * bloom * (0.62 + 0.52 * ease.outCubic(u)) * (1 - smoothstep(0.68, 1, u)),
      color: 'accent', color2: 'primary', glow: soft ? 0.6 : 0.2,
      p: { radius: 0.72, width: (u: number) => 0.19 * (1 - 0.5 * u), bloom: 0.8 },
    });

    // ---- 7. Scenelight and sounds timed to the light reaching the bowl.
    fx.light({
      name: 'glow', at: arriveT, dur: 0.85, color: 'accent',
      intensity: keys([0, 0], [0.14, 1.5], [0.55, 0.6], [1, 0]), radius: H * 1.5 * bloom,
    });
    fx.sound('shimmer', { at: 0.05, volume: 0.2, pitch: 1.3 });
    fx.sound('sparkle', { at: arriveT, volume: 0.42, pitch: 1.25 });
    fx.sound('chime', { at: arriveT + 0.04, volume: 0.32, pitch: 1.3 });
  };
}

export default defineEffect({
  id: 'trail.fairy-light-spoon',
  title: 'Fairy light trail down spoon',
  category: 'trail',
  use: 'Play on a tabletop where a polished spoon stands upright: a trail of fairy light winds down its handle from the tip and blooms in the bowl with sparkles and a floor glow.',
  find: {
    en: ['fairy light trail down spoon', 'fairy lights running down a spoon handle', 'sparkling light down cutlery', 'magic dust down a spoon', 'fairy sparkle on a spoon'],
    zh: ['仙光沿汤匙滑下', '精灵光沿勺子', '勺子上的魔法光轨', '仙尘滑落勺柄', '发光汤匙'],
  },
  events: ['pickup.item'],
  timing: 'once', duration: 2.2, center: [0, 1.02], extent: 1.35, extentMax: 1.6,
  kind: 'trail', objects: ['spoon'],
  params: {
    height: { default: 1.55, min: 1.2, max: 1.95, about: 'Full height of the standing spoon in units.' },
    bowl: { default: 1, min: 0.78, max: 1.28, about: 'Size of the spoon bowl relative to the handle.' },
    turns: { default: 1.35, min: 0.8, max: 2.2, about: 'Turns the light winds around the handle as it descends.' },
    width: { default: 0.13, min: 0.075, max: 0.21, about: 'Thickness of the light ribbon.' },
    sparkles: { default: 46, min: 18, max: 85, about: 'Number of fairy sparkles shed along the trail and around the bowl.' },
    rise: { default: 0.35, min: 0.1, max: 0.9, about: 'Buoyant upward drift of the loose sparkles in units per second squared.' },
    spread: { default: 0.38, min: 0.2, max: 0.65, about: 'How far loose sparkles scatter away from the spoon.' },
    bloom: { default: 0.9, min: 0.5, max: 1.25, about: 'Size of the bowl glow, star glints and floor pool.' },
    linger: { default: 0.62, min: 0.42, max: 0.85, about: 'Share of the play the full trail stays lit before it drains down into the bowl.' },
  },
  variants: {
    candlelight: {
      about: 'Warm candle-gold light winds slowly down a tall spoon with many drifting embers.',
      colors: ['#ffb347', '#8a3c1f', '#ffd98a', '#fff5dc'], speed: 0.78,
      params: { height: 1.68, turns: 2.05, width: 0.18, sparkles: 76, rise: 0.6, bloom: 1.12, linger: 0.74 },
    },
    quickSpark: {
      about: 'A quick bright cyan spark zips down a small spoon with only a handful of motes.',
      colors: ['#7de8ff', '#2a5fa8', '#b7f7ff', '#ffffff'], speed: 1.5,
      params: { height: 1.38, turns: 0.85, width: 0.1, sparkles: 24, rise: 0.18, spread: 0.24, bloom: 0.68, linger: 0.46 },
    },
    silverMoon: {
      about: 'A silver spoon catches a cool pale moonlit trail that lingers and drains slowly.',
      colors: ['#cdd8ff', '#4a5a8c', '#e8edff', '#ffffff'], speed: 0.86,
      params: { height: 1.78, bowl: 1.2, turns: 1.9, width: 0.12, sparkles: 34, rise: 0.5, bloom: 0.95, linger: 0.78 },
    },
    tinyTeaspoon: {
      about: 'A small teaspoon carries a tight sparkling trail and a compact bowl glow.',
      scale: 0.78,
      params: { height: 1.3, bowl: 0.82, turns: 1.15, width: 0.11, sparkles: 30, spread: 0.28, bloom: 0.72 },
    },
  },
  build(fx) { spoonLight(false)(fx); },
  reduced(fx) { spoonLight(true)(fx); },
});
