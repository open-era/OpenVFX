// A chunky toy car rolls forward along the floor with its wheels turning, slows evenly by friction and settles
// with a small nose dip. Twin rubber scuffs and a dust wake stay on the floor behind it, small grit bounces out
// from under the wheels in 3D, and a soft ground ring marks the moment it comes to rest.
import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { rollTrack, toyCarBody, toyWheel } from '../../shapes/toy-car-roll-stop.ts';

type Params = 'travel' | 'size' | 'rollTime' | 'turns' | 'settle' | 'dust' | 'grit' | 'puff' | 'track';

const DURATION = 2.6;
const EXIT = 0.52; // seconds of the final shrink-out
// Design units at size 1: wheel radius, body quad half-size, where the body quad sits, wheel axle x offsets.
const WHEEL_R = 0.21;
const WHEEL_FILL = 0.87; // outer tire radius in the wheel quad's uv
const BODY_HW = 0.76;
const BODY_HH = 0.56;
const BODY_SIT = 0.50;
const REAR_X = -0.40;
const FRONT_X = 0.42;
const TRACK_DEPTH = 0.26;

function make(fx: Fx<Params>, calm: boolean): void {
  const { travel, size, rollTime, turns, settle, dust, grit, puff, track } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const S = size * (0.62 + 0.38 * k);
  const travelEff = travel * (calm ? 0.38 : 1);
  const spinTurns = turns * (calm ? 0.22 : 1);
  const dipAmp = settle * 0.20 * (calm ? 0.42 : 1);
  const rollT = Math.max(0.4, rollTime);
  const exitStart = DURATION - EXIT;

  // Constant-friction slowing: fast out, easing smoothly to rest at rollT.
  const progress = (age: number): number => ease.out(clamp01(age / rollT));
  const xAt = (age: number): number => travelEff * progress(age);
  const shrink = (age: number): number => 1 - ease.smooth(clamp01((age - exitStart) / EXIT));

  // Body settle after the stop: a quick nose dip that rocks back to level with a slight sink.
  const body = (age: number): { rot: number; sink: number } => {
    const s = age - rollT;
    if (s <= 0) return { rot: 0, sink: 0 };
    const env = Math.exp(-5.6 * s) * (1 - ease.smooth(clamp01((s - 0.38) / 0.20)));
    return { rot: -dipAmp * env * Math.sin(15 * s), sink: -0.030 * S * settle * env * Math.sin(14 * s) };
  };

  const phaseR = fx.rand.angle();
  const phaseF = fx.rand.angle();
  const trackShift = fx.rand.next();

  // ---- 1. Contact shadow on the floor plane, following the car.
  fx.shape(disc, {
    name: 'shadow', space: 'ground', dur: DURATION, glow: 0,
    pos: u => [xAt(u * DURATION), 0],
    size: [0.82 * S, 0.30 * S],
    color: 'dark', color2: 'dark', alpha: flat ? 1 : 0.52,
    p: { radius: u => 0.86 * shrink(u * DURATION), hole: -0.1, bloom: 0 },
  });

  // ---- 2. Twin tire scuff marks and dust wake laid along the floor as the wheels roll.
  const trackX0 = REAR_X * S;
  const span = travelEff + (FRONT_X - REAR_X) * S;
  const trackMid = trackX0 + span / 2;
  fx.shape(rollTrack, {
    name: 'track', space: 'ground', dur: DURATION, glow: 0,
    pos: u => [trackMid, 0],
    size: [u => (span / 2) * shrink(u * DURATION), u => TRACK_DEPTH * S * track * shrink(u * DURATION)],
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: flat ? 1 : 0.86,
    p: {
      reach: u => {
        const front = xAt(u * DURATION) + FRONT_X * S;
        return clamp01((front - trackX0) / span);
      },
      len: span / S,
      band: 0.145,
      shift: trackShift,
    },
  });

  // ---- 3. A soft ground ring settles out from under the car at the moment it stops.
  const ringDur = Math.max(0.3, Math.min(0.72, DURATION - rollT - 0.06));
  fx.shape(ring, {
    name: 'settle', space: 'ground', at: rollT, dur: ringDur, glow: 0.45,
    pos: [travelEff, 0],
    size: u => S * (0.26 + 0.36 * ease.outCubic(u)),
    color: 'accent', color2: 'accent',
    alpha: u => 1 - u * u,
    p: { radius: 0.80, width: u => 0.13 * (1 - u) * (1 - u), bloom: 0.9 },
  });

  // ---- 4. Dust puffs kicked up behind the rear wheel from 3D stations along the path, plus a low puff at the stop.
  const stations = 4;
  const stationCount = Math.max(1, Math.round((dust * n) / (stations + 1)));
  const lifeFor = (atT: number, want: number): number => Math.max(0.24, Math.min(want, DURATION - atT - 0.05));
  const speedK = (0.75 + 0.25 * k) * (calm ? 0.6 : 1);
  for (let i = 0; i < stations; i++) {
    const frac = 0.07 + 0.72 * (i / (stations - 1));
    const t = frac * rollT;
    const wx = xAt(t) + (REAR_X - 0.02) * S;
    fx.field({
      name: 'dust', sprite: 'puff', at: t, emit: 0.09,
      count: stationCount,
      life: [lifeFor(t, 0.50), lifeFor(t, 0.92)],
      from3d: { shape: 'sphere', at: [wx, 0.07 * S, 0.05 * S], r: 0.065 * S },
      dir: Math.PI * 0.90, spread: 1.05, tilt: 0.34,
      speed: [0.45 * S * speedK, 1.25 * S * speedK],
      gravity: [0, 0.22], gravityZ: 0.10,
      drag: 2.2, dragZ: 2.2,
      flow: { strength: 0.2 * S, scale: 0.7 * S, scroll: 1.5, z: 0.18 },
      size: [0.12 * S * puff, 0.25 * S * puff],
      sizeOver: keys([0, 0.4], [0.18, 0.86], [0.55, 1], [1, 0]),
      alphaOver: keys([0, 0], [0.08, 0.95], [0.45, 0.76], [1, 0]),
      color: ['core', 'primary', 'secondary'], glow: soft ? 0.15 : 0,
    });
  }
  fx.field({
    name: 'dust', sprite: 'puff', at: rollT, emit: 0.12,
    count: stationCount,
    life: [lifeFor(rollT, 0.46), lifeFor(rollT, 0.86)],
    from3d: { shape: 'box', at: [travelEff, 0.07 * S, 0.05 * S], w: 0.95 * S, h: 0.14 * S, d: 0.14 * S },
    dir: Math.PI * 0.5, spread: 2.4, tilt: 0.45,
    speed: [0.12 * S * speedK, 0.5 * S * speedK],
    gravity: [0, 0.28], gravityZ: 0.12,
    drag: 2.5, dragZ: 2.5,
    flow: { strength: 0.15 * S, scale: 0.6 * S, scroll: 1.2, z: 0.15 },
    size: [0.10 * S * puff, 0.22 * S * puff],
    sizeOver: keys([0, 0.35], [0.2, 0.85], [0.6, 1], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 0.92], [0.5, 0.72], [1, 0]),
    color: ['core', 'primary', 'secondary'], glow: soft ? 0.15 : 0,
  });

  // ---- 5. The toy car body and its two spinning wheels.
  fx.shape(toyCarBody, {
    name: 'car', dur: DURATION, glow: 0.05,
    pos: u => {
      const t = u * DURATION;
      return [xAt(t), BODY_SIT * S + body(t).sink];
    },
    size: [u => BODY_HW * S * shrink(u * DURATION), u => BODY_HH * S * shrink(u * DURATION)],
    rot: u => body(u * DURATION).rot,
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { shine: soft ? 1 : 0.6 },
  });
  const wr = WHEEL_R * S;
  for (const [ox, phase] of [[REAR_X, phaseR], [FRONT_X, phaseF]] as const) {
    fx.shape(toyWheel, {
      name: 'wheels', dur: DURATION, glow: 0.04,
      pos: u => [xAt(u * DURATION) + ox * S, wr],
      size: u => (wr / WHEEL_FILL) * shrink(u * DURATION),
      rot: u => phase - (xAt(u * DURATION) / wr) * spinTurns,
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { tread: soft ? 1 : 0.4 },
    });
  }

  // ---- 6. Small grit chunks kicked out from under the wheels in 3D, hopping and dropping back to the floor.
  const gritStations = [
    { t: 0.12 * rollT, x: xAt(0.12 * rollT) + REAR_X * S },
    { t: rollT, x: travelEff - 0.10 * S },
  ];
  const gritEach = Math.max(1, Math.round((grit * n) / gritStations.length));
  for (const g of gritStations) {
    fx.mesh({
      name: 'grit', geometry: 'chunks', at: g.t, dur: 0.55,
      count: gritEach,
      pos: [g.x, 0.05 * S, 0.05 * S],
      speed: 0.62 * S * (calm ? 0.5 : 1), lift: 0.62 * S * (calm ? 0.5 : 1), gravity: 8.5, spin: 8, drag: 0.5,
      variation: 0.5, size: u => 0.036 * S * (1 - 0.9 * u * u),
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.4, emissive: 0.08,
      alpha: u => 1 - u * u * u,
      fallback: {
        shape: disc,
        spec: {
          space: 'ground', at: g.t, dur: 0.55, pos: [g.x, 0.04 * S],
          size: u => 0.060 * S * Math.max(0, 1 - (u * 1.18) ** 2),
          color: 'primary', color2: 'secondary', p: { radius: 0.72, hole: -0.1, bloom: 0 },
        },
      },
    });
  }

  fx.feel({ at: rollT, shake: 0.05 * settle });
  fx.sound('whoosh', { volume: 0.22, pitch: 1.35 });
  fx.sound('click', { at: rollT, volume: 0.34, pitch: 1.05 });
  fx.sound('tick', { at: rollT + 0.07, volume: 0.2, pitch: 1.2 });
}

export default defineEffect({
  id: 'vehicle.toy-car-roll-stop',
  title: 'Toy car rolls to a stop',
  category: 'vehicle',
  use: 'Place on the floor at a toy car\'s starting point when it rolls forward, slows gently and settles to a stop.',
  find: {
    en: ['toy car rolls to a stop', 'toy car rolling then stopping', 'wheeled toy slows and stops', 'small car coasting to rest', 'toy vehicle rolls forward and settles'],
    zh: ['玩具车滚动后停下', '小车滚一段停下', '玩具汽车慢慢停下', '惯性小车滑行停住', '玩具车滚动减速'],
  },
  events: ['item.drop', 'dash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.05,
  extentMax: 3.05,
  center: [1.10, 0.32],
  kind: 'trail',
  objects: ['car', 'wheels'],
  params: {
    travel: { default: 2.0, min: 1.1, max: 3.0, about: 'Distance the car rolls forward before it stops, in units.' },
    size: { default: 1, min: 0.72, max: 1.32, about: 'Scale of the car, its wheels and its shadow.' },
    rollTime: { default: 1.35, min: 0.85, max: 1.8, about: 'Seconds the car takes to slow to a full stop.' },
    turns: { default: 1, min: 0.5, max: 1.8, about: 'How much the wheels spin for the distance rolled.' },
    settle: { default: 0.6, min: 0.2, max: 1.1, about: 'Depth of the nose dip and rock as the car comes to rest.' },
    dust: { default: 18, min: 6, max: 34, about: 'Number of dust puffs kicked up behind the wheels.' },
    grit: { default: 8, min: 2, max: 18, about: 'Number of small grit chunks flicked out under the wheels.' },
    puff: { default: 1, min: 0.55, max: 1.5, about: 'Size of the rolled dust puffs.' },
    track: { default: 1, min: 0.45, max: 1.5, about: 'Width of the twin tire scuffs and dust wake on the floor.' },
  },
  variants: {
    windUp: {
      about: 'A wound-up toy car zips a short way with fast-spinning wheels and a quick hard stop that kicks out grit.',
      colors: ['#ff8a3d', '#5a2447', '#ffe47a'], speed: 1.12,
      params: { travel: 1.5, rollTime: 0.95, turns: 1.7, settle: 1.05, dust: 22, grit: 16, puff: 0.9 },
    },
    longGlide: {
      about: 'A heavy toy car glides a long way and eases to a soft stop with a lazy dust trail.',
      colors: ['#ffb347', '#6e2a3a', '#fff0b8'], speed: 0.9,
      params: { travel: 2.95, rollTime: 1.78, turns: 0.72, settle: 0.32, dust: 28, grit: 5, puff: 1.35, track: 1.15 },
    },
    mini: {
      about: 'A tiny pocket car barely rolls and settles quickly with only a few puffs.',
      colors: ['#5fd4ff', '#23406e', '#ffe7a8'], speed: 1.08,
      params: { travel: 1.2, size: 0.72, rollTime: 1.0, turns: 0.8, settle: 0.45, dust: 8, grit: 3, puff: 0.72, track: 0.8 },
    },
    bare: {
      about: 'Only the scuffs, dust and stop ring on the floor, for a game that draws its own toy car.',
      parts: { car: { off: true }, wheels: { off: true } },
      params: { dust: 22, track: 1.15 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
