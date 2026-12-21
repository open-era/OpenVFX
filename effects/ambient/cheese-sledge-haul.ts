import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { billow } from '../../shapes/matter.ts';
import { cheeseWheel, hauler, sledge } from '../../shapes/ambient-cheese-sledge-haul.ts';

type Params =
  | 'haulers'
  | 'wheelCount'
  | 'cadence'
  | 'stride'
  | 'cheeseScale'
  | 'snowSpray'
  | 'breath'
  | 'flurry'
  | 'drift';

// Three seconds: 45 frames at 15 fps (toon) and 36 frames at 12 fps (pixel), so stepped themes loop cleanly.
const PERIOD = 3;
// Smooth settle and shrink after stop().
const RELEASE = 0.5;
const H = 0.95;
// Shape quad centre so the soles rest on the snow line at y = 0.
const POSE_Y = 0.92 * H;
const SLE_H = 0.44;
const SLE_X = -1.16;
const SLE_Y = 0.42;
// Tow ring at the sledge bow in effect units.
const BOW_X = SLE_X + 1.78 * SLE_H;
const BOW_Y = SLE_Y - 0.14 * SLE_H;
const DECK_TOP = 0.33;
const X0 = 0.5;
const GAP = 0.82;
// Share of the wheel radii and resting places on the deck.
const WHEEL_R = [0.5, 0.42, 0.29];
const WHEEL_X = [-1.5, -0.84, -1.14];

const SHUT = keys([0, 1], [0.5, 1], [0.86, 0], [1, 0]);
const SHUT_RIBBON = { size: SHUT, alpha: keys([0, 1], [0.5, 1], [0.84, 0], [1, 0]) };
const SHUT_SMALL = keys([0, 1], [0.32, 0]);
const CENTER: Vec2 = [0.1, 0.98];

function make(fx: Fx<Params>, calm: boolean): void {
  const haulers = Math.max(1, Math.min(3, Math.round(fx.p.haulers)));
  const wheels = Math.max(1, Math.min(3, Math.round(fx.p.wheelCount)));
  const cadence = Math.max(1, Math.round(fx.p.cadence));
  const stride = fx.p.stride * (calm ? 0.55 : 1);
  const lift = 0.14 * (calm ? 0.45 : 1);
  const cs = fx.p.cheeseScale;
  const spray = fx.p.snowSpray;
  const breath = fx.p.breath;
  const flurry = fx.p.flurry;
  const drift = fx.p.drift;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const phase = fx.rand.next();
  const ang = (u: number): number => TAU * cadence * u;
  const offs: number[] = [];
  for (let i = 0; i < 3; i++) offs.push(phase * TAU + i * 2.1);
  const hPhase = (u: number, i: number): number => ang(u) + offs[i]!;
  const hBob = (u: number, i: number): number => (calm ? 0.35 : 1) * -0.05 * Math.sin(hPhase(u, i)) ** 2;
  const sBob = (u: number): number => (calm ? 0.3 : 1) * 0.012 * Math.sin(ang(u) * 2 + 0.7);
  const sTilt = (u: number): number => (calm ? 0.2 : 1) * 0.012 * Math.sin(ang(u) * 2 + 1.4);
  const shutShape = { size: SHUT };

  // ---- 1. Snowfield band, twin runner grooves and pushed-up ridge streaming behind (`furrow`) ----
  const span = 2.5;
  // Shadowed snow bank at the back of the lane.
  fx.ribbon({
    name: 'furrow',
    space: 'ground',
    segments: 30,
    path: (s) => [-span + 2 * span * s, 0.06 + 0.04 * Math.sin(s * 8.0 + phase * 2.0)],
    width: 0.5,
    taper: (s) => 0.78 + 0.16 * Math.sin(s * 10.0 + phase) + 0.06 * Math.sin(s * 23.0 + 1.3),
    color: ['secondary', 'primary', 'secondary'],
    alpha: 1,
    glow: soft ? 0.06 : 0,
    close: SHUT_RIBBON,
  });
  // Lit snow drift closer to the viewer.
  fx.ribbon({
    name: 'furrow',
    space: 'ground',
    segments: 30,
    path: (s) => [-span + 2 * span * s, -0.26 + 0.035 * Math.sin(s * 11.0 + phase * 3.0)],
    width: 0.34,
    taper: (s) => 0.8 + 0.14 * Math.sin(s * 13.0 + 0.7) + 0.06 * Math.sin(s * 27.0),
    color: ['accent', 'primary', 'accent'],
    alpha: 1,
    glow: soft ? 0.08 : 0,
    close: SHUT_RIBBON,
  });
  // Compressed runner track trailing behind the sled.
  fx.ribbon({
    name: 'furrow',
    space: 'ground',
    segments: 18,
    path: (s) => [-2.45 + 1.95 * s, 0.0],
    width: 0.2,
    taper: (s) => Math.sin(Math.PI * Math.min(1, Math.max(0, s))) ** 0.45 * (0.82 + 0.18 * Math.sin(s * 19.0 + phase * 2.0)),
    color: ['secondary', 'secondary', 'primary'],
    alpha: 1,
    glow: soft ? 0.05 : 0,
    close: SHUT_RIBBON,
  });
  fx.ribbon({
    name: 'furrow',
    space: 'ground',
    segments: 18,
    path: (s) => [-2.35 + 1.75 * s, 0.0],
    width: 0.055,
    taper: (s) => Math.sin(Math.PI * Math.min(1, Math.max(0, s))) ** 0.6,
    color: ['core', 'primary', 'accent'],
    alpha: 1,
    glow: soft ? 0.3 : 0.06,
    close: SHUT_RIBBON,
  });
  fx.ribbon({
    name: 'furrow',
    space: 'ground',
    segments: 26,
    path: (s) => [-span + 2 * span * s, -0.43 + 0.02 * Math.sin(s * 9.0 + phase)],
    width: 0.08,
    taper: (s) => 0.65 + 0.35 * Math.sin(s * 13.0 + 0.5),
    color: ['core', 'primary', 'core'],
    alpha: 1,
    glow: soft ? 0.25 : 0.05,
    close: SHUT_RIBBON,
  });
  // Snow shavings skimming backwards along the runner grooves (bounds change with `drift`).
  const shardRate = 28 * drift * fx.intensity;
  fx.sprites({
    name: 'furrow',
    space: 'ground',
    sprite: 'shard',
    rate: shardRate,
    life: [0.5, 0.75],
    from: { shape: 'line', from: [-2.1, 0], to: [-0.6, 0] },
    flight: { from3d: { shape: 'sphere', at: [-1.3, 0, 0.04], r: 0.5 }, dragZ: 1.0 },
    dir: Math.PI,
    spread: 0.3,
    speed: [0.5 * drift * k, 1.0 * drift * k],
    drag: 0.3,
    size: [0.032 * Math.sqrt(chunk), 0.062 * Math.sqrt(chunk)],
    aspect: [1.4, 2.4],
    rot: 'velocity',
    sizeOver: keys([0, 0.5], [0.4, 1], [1, 0.55]),
    alphaOver: fade(0.12, 0.3),
    color: ['primary', 'accent', 'core'],
    glow: soft ? 0.35 : 0.05,
    close: { size: SHUT_SMALL },
  });

  // ---- 2. Snow powder and tumbling clods kicked up behind the runners (`snowSpray`) ----
  if (spray > 0) {
    const sprayStation = (sx: number): void => {
      fx.sprites({
        name: 'snowSpray',
        sprite: 'puff',
        rate: spray * 0.55 * fx.intensity,
        life: [0.5, 1.0],
        from: { shape: 'disc', at: [sx, 0.12], r: 0.14 },
        flight: { from3d: { shape: 'sphere', at: [sx, 0.1, 0.08], r: 0.16 }, dragZ: 1.4 },
        dir: 2.25,
        spread: 0.9,
        speed: [0.7 * k, 1.6 * k],
        gravity: 1.7,
        drag: 1.2,
        size: [0.1 * chunk, 0.21 * chunk],
        sizeOver: keys([0, 0.32], [0.24, 1], [0.7, 0.85], [0.92, 0], [1, 0]),
        alphaOver: pix ? undefined : fade(0.12, 0.36),
        wobble: { amp: calm ? 0.015 : 0.05, freq: 1.4 },
        color: ['core', 'primary', 'accent'],
        glow: soft ? 0.28 : 0,
        close: { size: SHUT_SMALL },
      });
      fx.sprites({
        name: 'snowSpray',
        sprite: 'mote',
        rate: spray * 0.4 * fx.intensity,
        life: [0.5, 1.0],
        from: { shape: 'disc', at: [sx, 0.14], r: 0.12 },
        flight: { from3d: { shape: 'sphere', at: [sx, 0.12, 0.06], r: 0.14 }, dragZ: 1.6 },
        dir: 2.15,
        spread: 1.1,
        speed: [0.7 * k, 1.7 * k],
        gravity: 1.7,
        drag: 1.5,
        size: [0.04 * Math.sqrt(chunk), 0.07 * Math.sqrt(chunk)],
        sizeOver: keys([0, 0.35], [0.3, 1], [0.85, 0.85], [1, 0]),
        alphaOver: pix ? undefined : fade(0.1, 0.32),
        color: ['core', 'accent', 'primary'],
        glow: soft ? 0.7 : 0.1,
        close: { size: SHUT_SMALL },
      });
    };
    sprayStation(-1.86);
    sprayStation(-0.58);

    const clodCount = Math.max(1, Math.round(spray * 0.14 * fx.intensity));
    const clodR = 0.085 * k;
    fx.mesh({
      name: 'snowSpray',
      geometry: 'chunks',
      dur: 1.0,
      count: clodCount,
      pos: [-1.55, 0.1, 0.06],
      radius: 0.5,
      size: (u) => clodR * (0.6 + 0.4 * (1 - u)),
      speed: 0.3 * k,
      lift: 1.55 * k,
      gravity: 7.2,
      drag: 1.0,
      spin: 8,
      variation: 0.45,
      color: 'core',
      color2: 'primary',
      color3: 'secondary',
      rim: 0.65,
      emissive: 0.15,
      erode: keys([0, 0], [0.55, 0], [0.95, 1], [1, 1]),
      alpha: 1,
      fallback: {
        shape: disc,
        spec: {
          dur: 1.0,
          pos: (u) => [-1.55 - 0.22 * ease.outCubic(u), 0.08 + 0.34 * Math.sin(Math.PI * u)],
          size: (u) => 0.1 * k * (0.7 + 0.3 * (1 - Math.abs(u - 0.5) * 2)),
          color: 'core',
          color2: 'primary',
          alpha: keys([0, 0], [0.08, 1], [0.7, 0.9], [0.95, 0], [1, 0]),
          p: { radius: 0.62, hole: -0.1, bloom: 0.2 },
        },
      },
      close: { size: SHUT_SMALL },
    });
  }

  // ---- 3. Taut hemp tow lines fanning from the sledge bow to every hauler's harness (`sledge`) ----
  for (let i = 0; i < haulers; i++) {
    const hx0 = X0 + i * GAP;
    fx.ribbon({
      name: 'sledge',
      segments: 16,
      path: (s, u) => {
        const bx = BOW_X;
        const by = BOW_Y + sBob(u);
        const ax = hx0 + 0.2375 + 0.019 * Math.sin(hPhase(u, i) * 2.0 + 0.5);
        const ay = POSE_Y + (-0.25 + hBob(u, i)) * H;
        const sag = 0.06 * Math.sin(Math.PI * s) +
          (calm ? 0 : 0.012 * Math.sin(ang(u) * 2 + i * 1.3) * Math.sin(Math.PI * s));
        return [bx + (ax - bx) * s, by + (ay - by) * s - sag];
      },
      width: 0.06,
      taper: (s) => 0.72 + 0.28 * Math.sin(Math.PI * s),
      color: ['accent', 'core', 'accent'],
      alpha: 1,
      glow: soft ? 0.25 : 0.05,
      close: SHUT_RIBBON,
    });
  }

  // ---- 4. Wooden runner sledge (`sledge`) ----
  fx.shape(sledge, {
    name: 'sledge',
    pos: (u) => [SLE_X, SLE_Y + sBob(u)],
    rot: sTilt,
    size: [0.88 * 1.12, SLE_H * 1.12],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.16 : 0,
    close: shutShape,
  });

  // ---- 5. Waxed cheese wheels stacked on the deck (`cheeseWheels`) ----
  for (let w = 0; w < wheels; w++) {
    const r = WHEEL_R[w]! * cs;
    const x = WHEEL_X[w]!;
    let y: number;
    if (w < 2) y = DECK_TOP + r;
    else {
      const r1 = WHEEL_R[0]! * cs;
      const dx = WHEEL_X[0]! - WHEEL_X[2]!;
      y = DECK_TOP + r1 + Math.sqrt(Math.max(0.01, (r1 + r) ** 2 - dx * dx));
    }
    fx.shape(cheeseWheel, {
      name: 'cheeseWheels',
      pos: (u) => [x + 0.011 * Math.sin(ang(u) * 2 + w * 1.7), y + sBob(u) + 0.006 * Math.sin(ang(u) * 4 + w)],
      rot: (u) => sTilt(u) + 0.025 * Math.sin(ang(u) * 2 + w * 2.2),
      size: r * 1.1,
      color: 'primary',
      color2: 'core',
      color3: 'secondary',
      glow: soft ? 0.14 : 0,
      p: { variant: w, cut: 2.45 + 0.35 * w },
      close: shutShape,
    });
  }

  // ---- 6. Haulers leaning into stride in file ahead of the sledge (`haulers`) ----
  for (let i = 0; i < haulers; i++) {
    const hx = X0 + i * GAP;
    fx.shape(hauler, {
      name: 'haulers',
      pos: [hx, POSE_Y],
      size: [0.58 * H * 1.12, H * 1.12],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: soft ? 0.12 : 0,
      p: { phase: (u) => hPhase(u, i), stride, lift },
      close: shutShape,
    });
  }

  // ---- 7. Breath vapour puffs blown back from each hauler's mouth (`breath`) ----
  if (breath > 0) {
    const puff = keys([0, 0], [0.1, 1], [0.5, 0.9], [0.85, 0.32], [1, 0]);
    for (let i = 0; i < haulers; i++) {
      const hx = X0 + i * GAP;
      const ph = (u: number): number => (u + 0.12 + i * 0.37) % 1;
      fx.volume({
        name: 'breath',
        material: 'steam',
        fallback: billow,
        dur: 1.5,
        loop: true,
        pos: (u) => {
          const t = ease.outCubic(ph(u));
          return [hx + 0.43 - 0.24 * t, 1.36 + 0.42 * t];
        },
        size: (u) => 0.12 + 0.24 * ease.outCubic(ph(u)),
        thickness: 0.8,
        density: (u) => breath * puff(ph(u)) * 1.15,
        turbulence: 0.85,
        flow: 0.5,
        alpha: (u) => puff(ph(u)),
        color: 'core',
        color2: 'core',
        color3: 'primary',
        glow: soft ? 0.15 : 0,
        p: { age: (u) => ph(u) * 0.85, light: 2.15, relief: 0.85 },
        close: { size: keys([0, 1], [0.4, 0]), alpha: keys([0, 1], [0.4, 0]) },
      });
    }
  }

  // ---- 8. Wind-blown snowflakes streaming back across the whole scene (`flurry`) ----
  if (flurry > 0) {
    fx.field({
      name: 'flurry',
      sprite: 'mote',
      rate: flurry * fx.intensity,
      life: [0.5, 0.75],
      from3d: { shape: 'box', at: [0.5, 1.05, 0.12], w: 4.0, h: 2.1, d: 1.0 },
      dir: Math.PI,
      spread: 0.26,
      speed: [0.7 * drift * k, 1.35 * drift * k],
      gravity: 0.32,
      drag: 0.2,
      size: [0.022 * Math.sqrt(chunk), 0.05 * Math.sqrt(chunk)],
      sizeOver: keys([0, 0.5], [0.35, 1], [1, 0.85]),
      alphaOver: fade(0.1, 0.34),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.62 : 0.08,
      close: { size: SHUT_SMALL },
    });
  }

  fx.sound('wind', { loop: true, pitch: 0.86, volume: 0.22 });
}

export default defineEffect({
  id: 'ambient.cheese-sledge-haul',
  title: 'Cheese sledge haul',
  category: 'ambient',
  kind: 'figure',
  objects: ['haulers', 'sledge', 'cheeseWheels'],
  use: 'Place on a snowy stretch or farm lane to show bundled workers trudging in file while they haul a wooden sledge stacked with waxed cheese wheels.',
  find: {
    en: [
      'workers hauling cheese sledges',
      'cheese sledge haul',
      'winter workers pulling a sledge',
      'cheese wheels on a sled',
      'hauling cheese through snow',
      'farm team pulling sled',
    ],
    zh: ['工人运送奶酪雪橇', '拉奶酪雪橇', '奶酪轮雪橇', '雪地运送奶酪', '雪橇拉奶酪'],
  },
  events: ['ambient.dust', 'weather.snow'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.72,
  extentMax: 2.8,
  center: CENTER,
  elemental: true,
  params: {
    haulers: {
      default: 2,
      min: 1,
      max: 3,
      about: 'Number of bundled workers pulling in file ahead of the sledge; rounded to a whole number.',
    },
    wheelCount: {
      default: 2,
      min: 1,
      max: 3,
      about: 'Number of waxed cheese wheels stacked on the sledge deck; rounded to a whole number.',
    },
    cadence: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Full stride cycles per 3 s pass; rounded to a whole number.',
    },
    stride: {
      default: 0.24,
      min: 0.12,
      max: 0.34,
      about: 'Reach of each worker step, in figure units.',
    },
    cheeseScale: {
      default: 1,
      min: 0.75,
      max: 1.3,
      about: 'Size of the cheese wheels stacked on the sledge.',
    },
    snowSpray: {
      default: 24,
      min: 0,
      max: 60,
      about: 'Snow powder puffs and tumbling clods kicked up behind the runners per second; 0 for none.',
    },
    breath: {
      default: 1,
      min: 0,
      max: 1.6,
      about: 'Thickness of the cold breath vapour puffing from the haulers; 0 for none.',
    },
    flurry: {
      default: 180,
      min: 0,
      max: 280,
      about: 'Blowing snowflakes streaming across the scene per second; 0 for none.',
    },
    drift: {
      default: 1,
      min: 0.4,
      max: 1.5,
      about: 'How fast the blowing snow and the shavings skim back off the runners.',
    },
  },
  variants: {
    heavyLoad: {
      about: 'Three straining haulers drag a towering stack of three giant wheels slowly through thick powder.',
      colors: ['#f6b73c', '#6b3f22', '#ff6a2b', '#fff4cf'],
      speed: 0.75,
      params: { haulers: 3, wheelCount: 3, cheeseScale: 1.25, stride: 0.16, cadence: 1, snowSpray: 38, breath: 1.4, flurry: 40 },
    },
    frostDrift: {
      about: 'Two haulers hurry a small load through a pale blue blizzard with dense blowing snow and fast drift.',
      colors: ['#9fe8ff', '#2b4c7a', '#e8fbff', '#ffffff'],
      params: { haulers: 2, wheelCount: 2, cadence: 3, stride: 0.28, snowSpray: 34, breath: 0.8, flurry: 130, drift: 1.45 },
    },
    loneRunner: {
      about: 'A single small worker trots ahead of one little wheel with light snow and sparse breath.',
      colors: ['#ffd166', '#3d5a80', '#ff8c42', '#fffbe6'],
      scale: 0.85,
      params: { haulers: 1, wheelCount: 1, cheeseScale: 0.8, cadence: 4, stride: 0.3, snowSpray: 12, breath: 0.5, flurry: 26 },
    },
    marketNight: {
      about: 'A quiet violet evening round: three wheels, two steady walkers, low snow and a thick curling breath.',
      colors: ['#c9a7ff', '#3a2a63', '#ff9ad5', '#f6f0ff'],
      speed: 0.85,
      params: { haulers: 2, wheelCount: 3, cheeseScale: 1.05, cadence: 1, stride: 0.22, snowSpray: 14, breath: 1.5, flurry: 20, drift: 0.6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
