import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { timberBeam } from '../../shapes/timber-beam.ts';

type Param = 'span' | 'wall' | 'pitch' | 'girth' | 'travel' | 'seat' | 'angular' | 'sawdust' | 'puff' | 'chips';

const DURATION = 1.8;
/** Seconds after the start when the finished frame begins to sink away. */
const END = 1.38;
/** Seconds the frame takes to shrink shut. */
const COLLAPSE = 0.34;
/** Share of a beam quad its drawn body fills. */
const BODY_X = 0.92;
const BODY_Y = 0.76;
const HALF_PI = Math.PI / 2;

interface BeamPlan {
  home: readonly [number, number];
  rot: number;
  len: number;
  dir: readonly [number, number];
  spin: number;
  at: number;
}

interface Joint {
  x: number;
  y: number;
  at: number;
  ground: boolean;
}

/** Shared builder for the normal and the reduced-motion plays. */
function assemble(fx: Fx<Param>, calm: boolean): void {
  const W = fx.p.span;
  const H = fx.p.wall;
  const R = fx.p.pitch;
  const T = fx.p.girth;
  const travel = fx.p.travel;
  const seat = fx.p.seat;
  const angular = fx.p.angular;
  const sawdust = fx.p.sawdust;
  const puff = fx.p.puff;
  const chips = fx.p.chips;
  const k = Math.sqrt(fx.intensity);

  // Reduced motion: beams come straight in over a short way and barely turn, but every part still shows.
  const move = calm ? 0.62 : 1;
  const turn = calm ? 0.3 : 1;
  const kickAmt = calm ? 0.012 : 0.06;

  // Soft themes draw a small soft mark at the size asked; flat themes enlarge small marks, so keep dust modest there.
  const soft = fx.look.edge > 0.2;
  const puffSize = soft ? 1.8 : 0.78;
  const grainSize = soft ? 1.25 : 0.9;

  const over = 2.4 * T;
  const tieHalf = W + over;
  const roofLen = Math.hypot(W, R);
  const ux = W / roofLen;
  const uy = R / roofLen;
  const rafterRot = Math.atan2(R, W);
  const rafterHalf = (roofLen + 0.55 * T) / 2;
  const rafterShift = 0.55 * T * 0.5;
  const ridgeY = H + R;

  const tPostL = seat * 0.4;
  const tPostR = seat * 0.5;
  const tTie = seat * 0.7;
  const tRafterL = seat * 0.86;
  const tRidge = seat;

  // Back to front: posts, then the two rafters, then the tie beam laid across the top of the posts.
  const beams: BeamPlan[] = [
    { home: [-W, H / 2], rot: HALF_PI, len: H, dir: [-0.62, -0.82], spin: 0.85, at: tPostL },
    { home: [W, H / 2], rot: HALF_PI, len: H, dir: [0.62, -0.82], spin: -0.85, at: tPostR },
    {
      home: [-W / 2 + rafterShift * ux, H + R / 2 + rafterShift * uy],
      rot: rafterRot, len: 2 * rafterHalf, dir: [-0.85, 0.38], spin: -0.45, at: tRafterL,
    },
    {
      home: [W / 2 - rafterShift * ux, H + R / 2 + rafterShift * uy],
      rot: Math.PI - rafterRot, len: 2 * rafterHalf, dir: [0.85, 0.38], spin: 0.45, at: tRidge,
    },
    { home: [0, H], rot: 0, len: 2 * tieHalf, dir: [-0.85, 0.55], spin: 0.55, at: tTie },
  ];

  // The finished frame settles, holds a beat, then sinks shut into the ground instead of fading to a ghost.
  const endScale = (t: number): number => {
    if (t <= END) return 1;
    return 1 - ease.in(clamp01((t - END) / COLLAPSE));
  };

  beams.forEach((b) => {
    // Each play sends every beam in from a slightly different bearing and reach.
    const bearing = fx.rand.range(-0.2, 0.2);
    const reach = fx.rand.range(0.88, 1.12);
    const spin = fx.rand.range(0.86, 1.14);
    const cb = Math.cos(bearing);
    const sb = Math.sin(bearing);
    const dx = (b.dir[0] * cb - b.dir[1] * sb) * travel * move * reach;
    const dy = (b.dir[0] * sb + b.dir[1] * cb) * travel * move * reach;
    const spinRad = b.spin * angular * turn * spin;
    const halfW = b.len / (2 * BODY_X);
    const halfH = T / BODY_Y;

    // 1 at the start, 0 once home, with a damped kick just past home so the beam slams and rings.
    const travelAt = (t: number): number => {
      const p = clamp01(t / b.at);
      const back = 1 - ease.inCubic(p);
      const q = t - b.at;
      const kick = q > 0 ? -kickAmt * Math.exp(-q * 20) * Math.sin(q * 58) : 0;
      return back + kick;
    };

    fx.shape(timberBeam, {
      name: 'beams',
      dur: DURATION,
      pos: (u: number): readonly [number, number] => {
        const t = u * DURATION;
        const f = travelAt(t);
        const s = endScale(t);
        return [(b.home[0] + dx * f) * s, (b.home[1] + dy * f) * s];
      },
      rot: (u: number): number => b.rot + spinRad * travelAt(u * DURATION),
      size: [(u: number): number => halfW * endScale(u * DURATION), (u: number): number => halfH * endScale(u * DURATION)],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
    });
  });

  // One sawdust burst at every joint as the member that closes it snaps home.
  const joints: Joint[] = [
    { x: -W, y: 0, at: tPostL, ground: true },
    { x: W, y: 0, at: tPostR, ground: true },
    { x: -W, y: H, at: tTie, ground: false },
    { x: W, y: H, at: tTie, ground: false },
    { x: 0, y: ridgeY, at: tRidge, ground: false },
  ];
  const fan = (ground: boolean): { dir?: number; spread?: number } =>
    (ground ? { dir: HALF_PI, spread: 4.2 } : {});

  for (const j of joints) {
    fx.sprites({
      name: 'sawdust',
      at: j.at,
      count: Math.max(1, Math.round(sawdust * fx.intensity)),
      emit: 0.05,
      sprite: 'mote',
      from: { shape: 'point', at: [j.x, j.y] },
      ...fan(j.ground),
      speed: [0.5 * k, 2.6 * k],
      drag: 2.6,
      gravity: 5.2,
      life: [0.26, 0.46],
      size: [0.05 * grainSize, 0.09 * grainSize],
      sizeOver: keys([0, 1], [0.35, 0.9], [1, 0]),
      alphaOver: keys([0, 0.95], [0.55, 0.85], [1, 0]),
      color: ['accent', 'core', 'primary'],
      glow: 0.5,
    });
    fx.sprites({
      name: 'dust',
      at: j.at,
      count: Math.max(2, Math.round(5 * fx.intensity)),
      emit: 0.07,
      sprite: 'puff',
      from: { shape: 'point', at: [j.x, j.y] },
      ...(j.ground ? { dir: HALF_PI, spread: 3.4 } : {}),
      speed: [0.25 * k, 0.95 * k],
      drag: 3,
      gravity: -0.25,
      life: [0.3, 0.5],
      size: [0.075 * puff * puffSize * k, 0.15 * puff * puffSize * k],
      aspect: [1, 1.4],
      rot: [0, Math.PI],
      sizeOver: keys([0, 0.55], [0.18, 1], [0.7, 1.22], [1, 0.12]),
      alpha: 0.95,
      alphaOver: keys([0, 0], [0.08, 1], [0.58, 0.72], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: 0.4,
    });
    if (j.ground && chips > 0) {
      fx.sprites({
        name: 'chips',
        at: j.at,
        count: Math.round(chips * fx.intensity),
        emit: 0.03,
        sprite: 'shard',
        from: { shape: 'point', at: [j.x, j.y] },
        dir: HALF_PI,
        spread: 2.5,
        speed: [1.4 * k, 3.8 * k],
        gravity: 8.5,
        drag: 1.4,
        life: [0.18, 0.28],
        size: [0.045, 0.082],
        aspect: [1.5, 2.8],
        rot: [0, 6.28],
        spin: [-10, 10],
        sizeOver: keys([0, 1], [0.5, 0.85], [1, 0]),
        color: ['accent', 'primary', 'secondary'],
        glow: 0.1,
      });
    }
  }

  fx.sound('whoosh', { at: 0.02, pitch: 0.62, volume: 0.28 });
  fx.sound('pop', { at: tPostL, pitch: 0.72, volume: 0.52 });
  fx.sound('pop', { at: tPostR, pitch: 0.8, volume: 0.52 });
  fx.sound('hit', { at: tTie, pitch: 0.62, volume: 0.5 });
  fx.sound('pop', { at: tRafterL, pitch: 0.9, volume: 0.42 });
  fx.sound('hit', { at: tRidge, pitch: 0.7, volume: 0.9 });
  fx.feel({ at: tTie, shake: 0.05 });
  fx.feel({ at: tRidge, shake: 0.14, hitstop: 18 });
  fx.signal('locked', tRidge);
}

export default defineEffect({
  id: 'earth.barn-frame-snap',
  title: 'Barn beams snap together',
  category: 'earth',
  use: 'Play where a timber barn frame should lock together: five beams fly in and snap at their joints, throwing sawdust and wood chips.',
  find: {
    en: ['barn beams snap together', 'timber frame raising', 'wooden beam joint lock', 'barn frame assembly', 'sawdust puff at timber joints'],
    zh: ['木梁拼合谷仓框架', '谷仓木架合拢', '木梁接头木屑飞溅', '木结构搭建'],
  },
  events: ['spawn', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 2.5,
  extentMax: 3.45,
  center: [0, 0.95],
  kind: 'debris',
  objects: [],
  params: {
    span: { default: 1.1, min: 0.78, max: 1.5, about: 'Half the spacing between the two posts, in world units.' },
    wall: { default: 1.15, min: 0.8, max: 1.5, about: 'Height of the posts from the floor to the tie beam.' },
    pitch: { default: 0.72, min: 0.42, max: 1.05, about: 'Height of the roof peak above the tie beam.' },
    girth: { default: 0.12, min: 0.08, max: 0.165, about: 'Half-thickness of every timber beam.' },
    travel: { default: 1, min: 0.45, max: 1.6, about: 'How far each beam flies in before it snaps home.' },
    seat: { default: 0.68, min: 0.45, max: 0.95, about: 'Seconds until the last rafter locks at the ridge.' },
    angular: { default: 0.55, min: 0.15, max: 1.05, about: 'Turning, in radians, each beam swings through as it lands.' },
    sawdust: { default: 16, min: 6, max: 32, about: 'Fine sawdust grains loosed at each joint.' },
    puff: { default: 1, min: 0.55, max: 1.6, about: 'Size of the dust puff at each joint.' },
    chips: { default: 5, min: 0, max: 12, about: 'Wood chips kicked up at the foot joints; 0 for none.' },
  },
  variants: {
    snappy: {
      about: 'Dry seasoned beams whip in fast and crack home with a burst of chips.',
      colors: ['#c58a4c', '#5a3520', '#ffe0a8', '#fff5dc'],
      params: { seat: 0.46, travel: 0.68, angular: 0.95, sawdust: 24, chips: 11, girth: 0.125 },
    },
    roughCut: {
      about: 'A broad weathered grey-oak frame slams together slowly in heavy clouds of sawdust.',
      colors: ['#a08a6f', '#4a4038', '#e6d6b4', '#f7efe0'],
      params: { span: 1.42, wall: 1.4, pitch: 0.98, girth: 0.16, travel: 1.4, seat: 0.9, sawdust: 30, puff: 1.5, chips: 10, angular: 0.8 },
    },
    littleKit: {
      about: 'A small quick model frame that pops together like a craft kit.',
      scale: 0.75,
      colors: ['#e8a55c', '#7a4a24', '#fff0c4', '#fffbe8'],
      params: { span: 0.95, wall: 0.98, pitch: 0.58, girth: 0.11, travel: 0.7, seat: 0.46, angular: 0.4, sawdust: 12, puff: 0.8, chips: 4 },
    },
    dusty: {
      about: 'Old hayloft timbers shed a thick drifting haze of sawdust as they lock.',
      colors: ['#8f6a45', '#3b2c20', '#f3d9a4'],
      params: { sawdust: 32, puff: 1.6, seat: 0.86, travel: 1.25, wall: 1.32, span: 1.28, pitch: 0.86, chips: 8 },
    },
  },
  build(fx) { assemble(fx, false); },
  reduced(fx) { assemble(fx, true); },
});
