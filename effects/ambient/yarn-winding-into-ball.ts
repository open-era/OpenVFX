import { defineEffect, ease, keys, ramp, type Fx, type Vec3 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

const TAU = Math.PI * 2;
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const vadd = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vsub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const vscale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
const vdot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vcross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const vunit = (a: Vec3): Vec3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

// The ball of yarn is a lathe-turned solid: a soft, slightly squashed ball resting on the floor, local [radius, height].
const BALL_H = 0.78;
const BALL_PROFILE: readonly (readonly [number, number])[] = [
  [0, 0], [0.35, 0.047], [0.59, 0.14], [0.77, 0.28], [0.92, 0.452], [0.985, 0.624],
  [1.02, 0.78], [0.97, 0.936], [0.91, 1.108], [0.78, 1.279], [0.56, 1.42], [0.33, 1.513], [0, 1.56],
];
const BALL_SOLID = { kind: 'lathe' as const, profile: BALL_PROFILE, segments: 14 };

// The winding anchor on the ball: a unit direction [right, up, depth] at the lower-left front, toward the loose yarn.
const ANCHOR = vunit([-0.62, -0.55, 0.56]);
const A0 = vunit(vcross(ANCHOR, [0, 1, 0]));
const B0 = vcross(ANCHOR, A0);
const UP: Vec3 = [0, 1, 0];
const GOLDEN = 2.399963229728653;

export default defineEffect({
  id: 'ambient.yarn-winding-into-ball',
  title: 'Yarn winding into a ball',
  category: 'ambient',
  use: 'A craft or cosy scene wants the moment a loose strand of yarn is wound up: place the origin on the spot of floor where the growing ball of yarn rests.',
  find: {
    en: ['yarn winding into a ball', 'wool ball winding up', 'loose yarn coiling into a ball', 'knitting yarn balling up', 'strand winding into ball of yarn', 'ball of yarn forming'],
    zh: ['毛线缠绕成球', '毛线团', '绕毛线', '毛线卷成球', '毛线球', '把毛线绕成球'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: 2.8,
  center: [-0.3, 0.33],
  extent: 1.28,
  extentMax: 1.85,
  kind: 'cord',
  objects: [],
  params: {
    ballSize: { default: 0.62, min: 0.44, max: 0.84, about: 'Radius of the finished ball of yarn.' },
    length: { default: 1.32, min: 0.9, max: 1.78, about: 'How far the loose yarn end reaches out across the floor.' },
    wraps: { default: 4.5, min: 3, max: 7.5, about: 'How many loops of yarn wind around the ball.' },
    thickness: { default: 0.15, min: 0.1, max: 0.22, about: 'Diameter of the yarn strand.' },
    curl: { default: 0.28, min: 0.16, max: 0.44, about: 'Radius of the lazy curls in the loose strand.' },
    loops: { default: 1.6, min: 0.8, max: 2.4, about: 'Number of curls the loose strand makes before it winds on.' },
    windTime: { default: 0.66, min: 0.48, max: 0.76, about: 'Share of the play spent winding the yarn before the ball is done.' },
    fuzz: { default: 16, min: 6, max: 28, about: 'How many loose fibres lift off the wool while it winds.' },
  },
  variants: {
    chunky: {
      about: 'Thick, fuzzy wool wound into a big, loose ball.',
      params: { thickness: 0.22, ballSize: 0.78, wraps: 3.5, curl: 0.38, loops: 1.1, fuzz: 24 },
      speed: 0.86,
    },
    quick: {
      about: 'Fine yarn snapped into a tight, fast-wound ball.',
      params: { thickness: 0.11, ballSize: 0.5, wraps: 6.5, curl: 0.2, loops: 2.2, windTime: 0.5, fuzz: 8 },
      speed: 1.28,
    },
    berry: {
      about: 'Berry-pink wool for a cosy craft or reward moment.',
      colors: ['#d63b5a', '#8a1c3a', '#ff9bb3', '#f5e6ea'],
      params: { wraps: 5, thickness: 0.17 },
    },
    moss: {
      about: 'Moss-green yarn trailing wide curls across the floor.',
      colors: ['#5fae5a', '#2f6e3c', '#c8e87a', '#f0f5e0'],
      params: { length: 1.45, curl: 0.4, loops: 2.0, ballSize: 0.68 },
    },
  },
  build(fx: Fx) {
    const { ballSize, length, wraps, thickness, curl, loops, windTime, fuzz } = fx.p as Record<
      'ballSize' | 'length' | 'wraps' | 'thickness' | 'curl' | 'loops' | 'windTime' | 'fuzz', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const D = fx.duration;
    const ballR = ballSize * k;
    const th = thickness * k;
    const L = length * k;
    const coil = curl * k * (calm ? 0.6 : 1);
    const tiltPhase = fx.rand.range(0, TAU);
    const coilPhase = fx.rand.range(0, TAU);
    const flip = fx.rand.range(0, 1) < 0.5 ? -1 : 1;
    const r0 = 0.24;
    const W0 = 0.02;
    const fade0 = Math.max(0.8, windTime + 0.08);
    const fade1 = Math.min(0.94, fade0 + 0.1);

    const wind = (u: number): number => ease.smooth(clamp01((u - W0) / (windTime - W0)));
    const bounce = (u: number): number => (calm ? 1 : 1 + 0.055 * Math.sin(Math.PI * clamp01((u - windTime) / 0.06)));
    const endScale = (u: number): number => 1 - ease.smooth(clamp01((u - fade0) / (fade1 - fade0)));
    // Radius and centre height of the growing ball resting on the floor.
    const radius = (u: number): number => ballR * (r0 + (1 - r0) * wind(u)) * bounce(u) * endScale(u);

    // A point on the ball surface for winding progress q (in loops): each loop is a great circle through the
    // lower-left anchor direction, its plane turned by the golden angle from the last so the wraps criss-cross.
    const dirAt = (q: number): Vec3 => {
      const kIdx = Math.floor(q);
      const f = q - kIdx;
      const beta = kIdx * GOLDEN + tiltPhase;
      const ax = vadd(vscale(A0, Math.cos(beta)), vscale(B0, Math.sin(beta)));
      const v = vcross(ax, ANCHOR);
      const a = f * TAU * flip;
      return vadd(vscale(ANCHOR, Math.cos(a)), vscale(v, Math.sin(a)));
    };
    const ballPoint = (dir: Vec3, r: number, cy: number): Vec3 => [dir[0] * r, cy + dir[1] * r * BALL_H, dir[2] * r];

    const wound = (s: number, u: number, lift: number): Vec3 => {
      const R = radius(u);
      return ballPoint(dirAt(s * wraps), R * lift, BALL_H * R);
    };

    // The loose strand: a Bézier from its resting tip on the floor to the live winding head, coiled like a
    // slack singer, and zero-radius at both ends so it meets the tip and the ball surface exactly.
    const tip: Vec3 = [-L, 0.02 + 0.55 * th, 0.34];
    const looseAt = (s: number, u: number, lift: number, hi: boolean): Vec3 => {
      const w = wind(u);
      const R = radius(u);
      const cy = BALL_H * R;
      const qh = w * wraps;
      const rH = Math.max(0.001, R * lift);
      const headP = ballPoint(dirAt(qh), rH, cy);
      let fwd: Vec3;
      if (qh > 0.081) {
        const backP = ballPoint(dirAt(qh - 0.08), rH, cy);
        fwd = vunit(vsub(headP, backP));
      } else {
        const aheadP = ballPoint(dirAt(qh + 0.08), rH, cy);
        fwd = vunit(vsub(aheadP, headP));
      }
      const gap = Math.max(0.2, Math.hypot(headP[0] - tip[0], headP[1] - tip[1], headP[2] - tip[2]));
      const ctrl = vsub(headP, vscale(fwd, Math.min(0.95, gap * 0.48)));
      const a = 1 - s;
      const bx = a * a * tip[0] + 2 * a * s * ctrl[0] + s * s * headP[0];
      const by = a * a * tip[1] + 2 * a * s * ctrl[1] + s * s * headP[1];
      const bz = a * a * tip[2] + 2 * a * s * ctrl[2] + s * s * headP[2];
      const tvec = vunit(vadd(vscale(vsub(ctrl, tip), a), vscale(vsub(headP, ctrl), s)));
      const uraw = vsub(UP, vscale(tvec, vdot(UP, tvec)));
      const uvec = Math.hypot(uraw[0], uraw[1], uraw[2]) > 1e-4 ? vunit(uraw) : ([1, 0, 0] as Vec3);
      const vvec = vcross(tvec, uvec);
      const env = Math.pow(Math.sin(Math.PI * clamp01(s)), 0.9);
      const ang = TAU * loops * s + coilPhase;
      const off = vscale(vadd(vscale(uvec, Math.cos(ang)), vscale(vvec, Math.sin(ang))), coil * env);
      const p: Vec3 = [bx + off[0], by + off[1], bz + off[2]];
      if (!hi) return p;
      const away = vunit([p[0], p[1] - cy, p[2]]);
      return [p[0] + away[0] * 0.012, p[1] + away[1] * 0.012, p[2] + away[2] * 0.012];
    };

    // ---- contact shadow on the floor, under the growing ball
    fx.shape(disc, {
      name: 'shadow', space: 'ground', pos: [0, 0],
      size: (u: number) => radius(u) * 1.44,
      color: 'secondary', color2: 'secondary', color3: 'secondary',
      alpha: flat ? 0.9 : 0.42, glow: 0,
      p: { radius: 0.78, hole: -0.1, bloom: 0 },
    });

    // ---- a soft ring of contact on the floor when the ball is complete
    fx.shape(ring, {
      name: 'ripple', at: windTime * D, dur: Math.min(0.55, (fade1 - windTime) * D),
      space: 'ground', pos: [0, 0], size: (u: number) => radius(u) * 1.5 + ballR * 0.12,
      color: 'accent', color2: 'core', glow: 0.5,
      p: { radius: ramp(0.5, 0.9, ease.outCubic), width: keys([0, 0], [0.16, 0.11], [1, 0]), bloom: 0.35 },
    });

    // ---- the wound ball of yarn: a solid lathe resting on the floor and growing as the yarn feeds in
    fx.mesh({
      name: 'ball', dur: D, geometry: BALL_SOLID,
      size: (u: number) => radius(u), pos: [0, 0, 0], variation: 0,
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.55, emissive: flat ? 0.1 : 0.16, fallback: 'none',
    });

    // ---- the yarn itself: the wound loops on the ball surface, and the loose strand feeding onto its head
    const woundSegs = Math.max(24, Math.ceil(wraps * 20));
    const woundHiSegs = Math.max(12, Math.ceil(wraps * 10));
    const widthEnd = (u: number): number => endScale(u);
    const alphaEnd = (u: number): number => 1 - ease.smooth(clamp01((u - (fade0 + 0.5 * (fade1 - fade0))) / (0.5 * (fade1 - fade0))));
    const woundTaper = (s: number): number => Math.min(1, 0.55 + 0.45 * Math.min(1, s / 0.04));
    const looseTaper = (s: number): number => Math.min(1, 0.5 + 0.5 * Math.min(1, s / 0.1));
    fx.ribbon({
      name: 'yarn', dur: D, segments: woundSegs, taper: woundTaper,
      head: (u: number) => wind(u), tail: 0,
      path: (s: number, u: number) => wound(s, u, 1.025),
      width: (u: number) => th * widthEnd(u), alpha: alphaEnd,
      color: 'accent', glow: 0.16,
    });
    fx.ribbon({
      name: 'yarn', dur: D, segments: woundHiSegs, taper: woundTaper,
      head: (u: number) => wind(u), tail: 0,
      path: (s: number, u: number) => wound(s, u, 1.042),
      width: (u: number) => th * 0.34 * widthEnd(u), alpha: alphaEnd,
      color: 'core', glow: 0.24,
    });
    fx.ribbon({
      name: 'yarn', dur: D, segments: 44, taper: looseTaper,
      head: 1, tail: (u: number) => Math.pow(wind(u), 1.7),
      path: (s: number, u: number) => looseAt(s, u, 1.025, false),
      width: (u: number) => th * widthEnd(u), alpha: alphaEnd,
      color: 'accent', glow: 0.16,
    });
    fx.ribbon({
      name: 'yarn', dur: D, segments: 32, taper: looseTaper,
      head: 1, tail: (u: number) => Math.pow(wind(u), 1.7),
      path: (s: number, u: number) => looseAt(s, u, 1.042, true),
      width: (u: number) => th * 0.34 * widthEnd(u), alpha: alphaEnd,
      color: 'core', glow: 0.24,
    });

    // ---- loose wool fibres drifting off the ball as it is wound
    const fuzzCount = Math.max(1, Math.round(fuzz * fx.intensity));
    const emitEnd = Math.max(0.25, Math.min(windTime * D - 0.2, fade1 * D - 1.1));
    fx.sprites({
      name: 'fuzz', sprite: 'mote', count: fuzzCount, at: 0.05 * D, emit: emitEnd,
      life: [0.45, 0.8],
      from: { shape: 'ring', r: ballR * 0.86, at: [0, BALL_H * ballR] },
      flight: { from3d: { shape: 'sphere', at: [0, (BALL_H + 0.12) * ballR, 0], r: ballR * 0.92 }, tilt: 0.12, dragZ: 1.6, flowZ: 0.08 },
      speed: [0.2, 0.55], gravity: -0.14, drag: 1.8,
      size: [0.045, 0.09],
      sizeOver: keys([0, 0.5], [0.16, 1], [0.7, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 1], [0.62, 0.9], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.35,
    });

    fx.sound('sweep', { volume: 0.18, pitch: 1.05 });
    fx.sound('pop', { at: windTime * D, volume: 0.26, pitch: 1.25 });
    fx.signal('wound', windTime * D);
  },
});
