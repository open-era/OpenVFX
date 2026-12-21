import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { cakeBoard, cakeFlame, cakeTier } from '../../shapes/cake-tier.ts';

type Controls = 'tiers' | 'size' | 'tall' | 'lean' | 'stagger' | 'tempo' | 'settle' | 'frosting' | 'sprinkles' | 'sparkles';

const DURATION = 2.9;
// Camera raised 30 degrees above the floor, matching the flat host's view of ground meshes.
const ELEV = Math.PI / 6;
const COS_E = Math.cos(ELEV);
const SIN_E = Math.sin(ELEV);

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const smooth01 = (x: number): number => { const c = clamp01(x); return c * c * (3 - 2 * c); };

/** Project a world point (right, up, away) onto the 2D billboard frame. */
const project = (p: readonly [number, number, number]): [number, number] => [p[0], p[1] * COS_E + p[2] * SIN_E];

interface TierPose {
  base: [number, number, number];
  top: [number, number, number];
  phi: number;
  psi: number;
  r: number;
  h: number;
}

function makeBuild(calm: boolean) {
  return function build(fx: Fx<Controls>): void {
    const { tiers, size, tall, lean, stagger, tempo, settle, frosting, sprinkles, sparkles } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.max(2, Math.round(tiers));
    const R0 = size * k;
    const H0 = 0.42 * tall * k;
    const baseY = 0.05 * k;
    const sign = fx.rand.sign();
    const boardRot = fx.rand.angle();
    const pace = tempo * (calm ? 0.85 : 1);
    const omega = TAU * pace;
    const step = stagger * (calm ? 1.08 : 1);
    const damp = settle;

    const startJit: number[] = [];
    const ampJit: number[] = [];
    const twist0: number[] = [];
    const wobbleJit: number[] = [];
    for (let i = 0; i <= n; i++) {
      startJit.push(fx.rand.range(-0.03, 0.03));
      ampJit.push(fx.rand.range(0.9, 1.1));
      twist0.push(fx.rand.range(0, TAU));
      wobbleJit.push(fx.rand.range(0.94, 1.06));
    }

    const radiusOf = (i: number): number => R0 * Math.pow(0.74, i);
    const heightOf = (i: number): number => H0 * Math.pow(0.9, i);
    const startOf = (i: number): number => 0.04 + i * step + startJit[i]!;
    const decayPeak = Math.max(0.25, Math.exp(-damp * 0.25 / pace));
    const leanAmp = lean * (calm ? 0.55 : 1);
    const ampOf = (i: number): number => leanAmp * (1.05 + 0.24 * i) * ampJit[i]! / decayPeak;

    const relRoll = (i: number, t: number): number => {
      const tau = t - startOf(i);
      if (tau <= 0) return 0;
      const w = omega * wobbleJit[i]!;
      return sign * ampOf(i) * Math.exp(-damp * tau) * Math.sin(w * tau) * (1 - Math.exp(-26 * tau));
    };
    const relPitch = (i: number, t: number): number => {
      const tau = t - startOf(i);
      if (tau <= 0) return 0;
      const w = omega * wobbleJit[i]!;
      return sign * ampOf(i) * 0.45 * Math.exp(-damp * tau)
        * (Math.sin(w * tau + 0.9) - Math.sin(0.9) * Math.exp(-20 * tau)) * (1 - Math.exp(-26 * tau));
    };

    const candleH = 0.40 * tall * k;
    const candleStart = startOf(n - 1) + step * 0.55 + 0.04;
    const candleAmp = ampOf(n - 1) * 1.15;
    const relCandleRoll = (t: number): number => {
      const tau = t - candleStart;
      if (tau <= 0) return 0;
      const w = omega * wobbleJit[n]!;
      return sign * candleAmp * Math.exp(-damp * tau) * Math.sin(w * tau) * (1 - Math.exp(-26 * tau));
    };
    const relCandlePitch = (t: number): number => {
      const tau = t - candleStart;
      if (tau <= 0) return 0;
      const w = omega * wobbleJit[n]!;
      return sign * candleAmp * 0.45 * Math.exp(-damp * tau)
        * (Math.sin(w * tau + 0.9) - Math.sin(0.9) * Math.exp(-20 * tau)) * (1 - Math.exp(-26 * tau));
    };

    const stackAt = (t: number) => {
      let bx = 0, by = baseY, bz = 0, phi = 0, psi = 0;
      const list: TierPose[] = [];
      for (let i = 0; i < n; i++) {
        phi += relRoll(i, t);
        psi += relPitch(i, t);
        const upx = Math.sin(phi), upy = Math.cos(phi) * Math.cos(psi), upz = Math.cos(phi) * Math.sin(psi);
        const h = heightOf(i), r = radiusOf(i);
        const base: [number, number, number] = [bx, by, bz];
        const top: [number, number, number] = [bx + h * upx, by + h * upy, bz + h * upz];
        list.push({ base, top, phi, psi, r, h });
        bx = top[0]; by = top[1]; bz = top[2];
      }
      const last = list[n - 1]!;
      const cphi = last.phi + relCandleRoll(t);
      const cpsi = last.psi + relCandlePitch(t);
      const cux = Math.sin(cphi), cuy = Math.cos(cphi) * Math.cos(cpsi), cuz = Math.cos(cphi) * Math.sin(cpsi);
      const cBase = last.top;
      const cTop: [number, number, number] = [cBase[0] + candleH * cux, cBase[1] + candleH * cuy, cBase[2] + candleH * cuz];
      return { tiers: list, candle: { base: cBase, top: cTop, phi: cphi, psi: cpsi } };
    };

    const shrink = (u: number): number => 1 - smooth01((u - 0.86) / 0.10);
    const openOf = (psi: number): number => Math.max(0.14, Math.min(0.72, Math.sin(ELEV - psi)));

    const tierFrame = (i: number, u: number) => {
      const kSh = shrink(u);
      const p = stackAt(u * DURATION).tiers[i]!;
      const a = project(p.base);
      const b = project(p.top);
      const dx = (b[0] - a[0]) * kSh;
      const dy = (b[1] - a[1]) * kSh;
      const len = Math.hypot(dx, dy);
      const r = p.r * kSh;
      const open = openOf(p.psi);
      return {
        pos: [0.5 * (a[0] + b[0]) * kSh, 0.5 * (a[1] + b[1]) * kSh] as [number, number],
        rot: -Math.atan2(b[0] - a[0], b[1] - a[1]),
        len, r, open,
        phi: p.phi,
        halfW: r * 1.14,
        halfH: 0.5 * len + r * open + r * 0.10,
      };
    };

    const candleFrame = (u: number) => {
      const kSh = shrink(u);
      const s = stackAt(u * DURATION);
      const a = project(s.candle.base);
      const b = project(s.candle.top);
      const ax = a[0] * kSh, ay = a[1] * kSh, bx = b[0] * kSh, by = b[1] * kSh;
      const dx = bx - ax, dy = by - ay;
      const len = Math.hypot(dx, dy);
      return { a, b, ax, ay, bx, by, dx, dy, len, phi: s.candle.phi, psi: s.candle.psi, kSh };
    };

    const boardW = R0 * 1.22;
    const candleR = Math.max(0.042 * k, R0 * 0.10);
    const flameH = 0.22 * k;
    const twistCandle = twist0[n]!;

    // Ground: soft shadow, doily board and a 3D torus rim, all lying on the floor.
    fx.shape(disc, {
      name: 'platter', space: 'ground', dur: DURATION, pos: [0, -0.02 * k],
      size: [u => R0 * 1.40 * shrink(u), u => R0 * 0.68 * shrink(u)],
      color: 'dark', alpha: 0.42, glow: 0, p: { radius: 0.86, hole: -0.1, bloom: 0 },
    });
    fx.shape(cakeBoard, {
      name: 'platter', space: 'ground', dur: DURATION, rot: boardRot,
      size: [u => boardW * shrink(u), u => boardW * 0.5 * shrink(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', p: { lobes: 18, radius: 0.9 }, glow: 0.08,
    });
    fx.mesh({
      name: 'platter', geometry: 'ring3', dur: DURATION, pos: [0, 0, 0.05 * k], rot: boardRot,
      size: u => 1.10 * R0 * shrink(u), color: 'accent', color2: 'primary', color3: 'core',
      rim: 0.65, emissive: 0.22,
      fallback: { shape: ring, spec: {
        name: 'platter', dur: DURATION, pos: [0, 0.04 * k], color: 'accent', color2: 'primary',
        size: [u => 1.10 * R0 * shrink(u), u => 0.55 * R0 * shrink(u)],
        p: { radius: 0.92, width: 0.10, bloom: 0.6 },
      } },
    });

    // Stacked tiers: each layer is the projected 3D cylinder posed on the tier below.
    for (let i = 0; i < n; i++) {
      const body = i % 2 === 0 ? 'primary' : 'accent';
      const frost = i % 2 === 0 ? 'accent' : 'primary';
      fx.shape(cakeTier, {
        name: 'tiers', dur: DURATION,
        pos: u => tierFrame(i, u).pos,
        rot: u => tierFrame(i, u).rot,
        size: [u => tierFrame(i, u).halfW, u => tierFrame(i, u).halfH],
        color: body, color2: 'secondary', color3: frost,
        p: {
          r: u => tierFrame(i, u).r,
          h: u => tierFrame(i, u).len,
          open: u => tierFrame(i, u).open,
          frost: frosting,
          twist: u => { const f = tierFrame(i, u); return twist0[i]! + 1.6 * f.phi; },
          lobes: 2.6 + (i % 3) * 0.5,
          gloss: -0.36,
        },
      });
    }

    // Candle on the top tier, whipping after the tiers themselves.
    fx.shape(cakeTier, {
      name: 'candle', dur: DURATION,
      pos: u => { const f = candleFrame(u); return [(f.ax + f.bx) * 0.5, (f.ay + f.by) * 0.5]; },
      rot: u => { const f = candleFrame(u); return -Math.atan2(f.dx, f.dy); },
      size: [u => {
        const f = candleFrame(u);
        const r = candleR * f.kSh;
        const open = openOf(f.psi);
        return r * 1.14;
      }, u => {
        const f = candleFrame(u);
        const r = candleR * f.kSh;
        const open = openOf(f.psi);
        return 0.5 * f.len + r * open + r * 0.10;
      }],
      color: 'core', color2: 'secondary', color3: 'accent',
      p: {
        r: u => candleR * candleFrame(u).kSh,
        h: u => candleFrame(u).len,
        open: u => openOf(candleFrame(u).psi),
        frost: 0.42,
        twist: u => twistCandle + 1.6 * candleFrame(u).phi,
        lobes: 2.2,
        gloss: -0.36,
      },
    });
    fx.shape(cakeFlame, {
      name: 'candle', dur: DURATION,
      pos: u => {
        const f = candleFrame(u);
        const m = f.len || 1;
        return [f.bx + (f.dx / m) * flameH * 0.78, f.by + (f.dy / m) * flameH * 0.78];
      },
      rot: u => { const f = candleFrame(u); return -Math.atan2(f.dx, f.dy); },
      size: [u => flameH * 0.62 * shrink(u), u => flameH * shrink(u)],
      color: 'core', color2: 'accent', color3: 'primary', glow: 0.6,
      p: { sway: u => 0.34 * Math.sin(u * DURATION * 10.5 + twistCandle) },
    });
    fx.light({
      name: 'candle', color: 'core', pos: [0, 1.05 * k], radius: 2.0 * k, dur: DURATION,
      intensity: u => (0.8 + 0.2 * Math.sin(u * DURATION * 9.0 + twistCandle)) * shrink(u),
    });

    // Wobble lines hugging the side each tier tips toward.
    for (let i = Math.max(0, n - 2); i < n; i++) {
      fx.ribbon({
        name: 'wobbles', dur: DURATION, segments: 18,
        path: (s, u) => {
          const t = u * DURATION;
          const kSh = shrink(u);
          const pose = stackAt(t).tiers[i]!;
          const rel = relRoll(i, t);
          const side = rel >= 0 ? sign : -sign;
          const a = project(pose.base);
          const b = project(pose.top);
          const ax = (b[0] - a[0]) * kSh, ay = (b[1] - a[1]) * kSh;
          const len = Math.hypot(ax, ay) || 1;
          const ux = ax / len, uy = ay / len;
          const px = uy * side, py = -ux * side;
          const bow = Math.sin(Math.PI * s);
          const off = pose.r * kSh * (1.07 + 0.10 * bow) + 0.07 * k * kSh;
          return [a[0] * kSh + ax * s + px * off, a[1] * kSh + ay * s + py * off] as [number, number];
        },
        width: u => {
          const t = u * DURATION;
          const kSh = shrink(u);
          const a = Math.max(1e-4, ampOf(i));
          const r = Math.min(1, Math.abs(relRoll(i, t)) / a);
          return 0.11 * k * kSh * Math.pow(r, 0.85);
        },
        taper: s => Math.pow(Math.sin(Math.PI * s), 0.7),
        alpha: u => shrink(u),
        color: ['core', 'accent', 'primary'], glow: 0.55,
      });
    }

    // Glints and sprinkles shaken loose when each tier reaches its first swing.
    let totalH = 0;
    for (let i = 0; i < n; i++) totalH += heightOf(i);
    const midY = (baseY + totalH * 0.55) * COS_E;
    const rockStart = startOf(0) + 0.03;
    const lastPeak = startOf(n - 1) + 0.25 / pace + 0.06;
    const rockSpan = Math.max(0.12, lastPeak - rockStart);
    const sprinkleCount = Math.round(sprinkles * fx.intensity * (calm ? 0.6 : 1));
    fx.field({
      name: 'sprinkles', at: rockStart, emit: rockSpan, count: sprinkleCount, sprite: 'spark',
      life: [0.4, 0.72],
      from3d: { shape: 'box', at: [0, midY, 0], w: 2 * R0 * 0.82, h: totalH * 0.78 * COS_E, d: R0 * 1.1 },
      speed: [0.45 * k, 1.6 * k], drag: 1.6, gravity: 6.2 * k,
      size: [0.032 * k, 0.058 * k], aspect: [1.3, 2.4], rot: [0, TAU], spin: [-5, 5],
      color: ['core', 'accent', 'primary'], alphaOver: u => 1 - u * u, glow: 0.35,
    });
    fx.sprites({
      name: 'glints', at: rockStart, emit: rockSpan + 0.08, count: Math.max(1, Math.round(sparkles * fx.intensity)),
      sprite: 'flare', life: [0.2, 0.32],
      from: { shape: 'disc', r: R0 * 1.02, at: [0, midY + totalH * 0.18 * COS_E] },
      speed: [0.2 * k, 0.7 * k], drag: 2.5,
      size: [0.045 * k, 0.085 * k], rot: [0, TAU],
      color: ['core', 'accent', 'primary'], alphaOver: u => Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, u))), 0.8), glow: 1,
    });

    fx.sound('hit', { at: 0.02, pitch: 0.62, volume: 0.38 });
    for (let i = 1; i < n; i++) fx.sound('tick', { at: startOf(i), pitch: 0.95 + 0.12 * i, volume: 0.22 });
    fx.sound('sparkle', { at: candleStart, pitch: 1.25, volume: 0.16 });
    fx.feel({ at: 0.02, shake: 0.08 });
  };
}

export default defineEffect({
  id: 'ambient.cake-tier-wobble',
  title: 'Cake tiers wobbling in sequence',
  category: 'ambient',
  use: 'Play at the foot of a tiered cake on a table when a bump sends its stacked tiers rocking one after another and settling.',
  find: {
    en: ['cake tiers wobbling in sequence', 'tiered cake wobbles', 'stacked cake layers rocking', 'wedding cake jiggle', 'tall cake sways and settles'],
    zh: ['蛋糕层依次摇晃', '多层蛋糕晃动', '蛋糕塔摇摆后站稳', '蛋糕胚层层抖动'],
  },
  events: ['hit.light', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 1.4,
  extentMax: 2.2,
  center: [0, 0.68],
  kind: 'jolt',
  objects: ['platter', 'tiers', 'candle'],
  params: {
    tiers: { default: 3, min: 2, max: 5, about: 'Number of stacked cake tiers.' },
    size: { default: 0.74, min: 0.56, max: 1.0, about: 'Radius of the bottom tier in units.' },
    tall: { default: 1.0, min: 0.75, max: 1.2, about: 'Height of the stack relative to its default.' },
    lean: { default: 0.2, min: 0.07, max: 0.24, about: 'Peak rocking tilt of the bottom tier in radians; higher tiers rock more.' },
    stagger: { default: 0.22, min: 0.10, max: 0.40, about: 'Seconds between each higher tier starting to wobble.' },
    tempo: { default: 2.2, min: 1.4, max: 3.2, about: 'Wobble oscillations per second.' },
    settle: { default: 2.4, min: 1.4, max: 4.5, about: 'How quickly the rocking dies away.' },
    frosting: { default: 0.5, min: 0.12, max: 0.8, about: 'How far the icing drips down each tier as a share of its height.' },
    sprinkles: { default: 12, min: 0, max: 30, about: 'Sprinkles shaken loose as the tiers rock (0 for none).' },
    sparkles: { default: 6, min: 2, max: 16, about: 'Glints that flash around the stack as the tiers tilt.' },
  },
  variants: {
    tallTower: {
      about: 'A tall five-tier cake whips hard and jiggles for longer.',
      colors: ['#ffd9e8', '#b84a78', '#fff4c2'],
      params: { tiers: 5, tall: 1.18, size: 0.86, lean: 0.2, stagger: 0.17, tempo: 1.9, settle: 2.2, frosting: 0.6, sprinkles: 22, sparkles: 10 },
    },
    gentleNudge: {
      about: 'A slow, soft nudge that barely rocks the cake and shakes nothing loose.',
      speed: 0.9,
      params: { lean: 0.075, stagger: 0.34, tempo: 1.6, settle: 3.8, sprinkles: 0, sparkles: 2, frosting: 0.32 },
    },
    cupcakeJiggle: {
      about: 'A small two-tier cupcake jiggles fast and sheds a shower of sprinkles.',
      colors: ['#ff8fbf', '#9b2f62', '#fff0a8'], speed: 1.1,
      params: { tiers: 2, size: 0.62, tall: 0.85, lean: 0.2, stagger: 0.14, tempo: 3.0, settle: 3.0, frosting: 0.26, sprinkles: 30, sparkles: 14 },
    },
    berryTower: {
      about: 'A four-tier berry cake with thick dripping icing and extra sparkles.',
      colors: ['#e2496b', '#7a1c3c', '#ffe6d2'],
      params: { tiers: 4, size: 0.9, tall: 1.12, lean: 0.16, stagger: 0.2, tempo: 2.0, settle: 2.4, frosting: 0.76, sprinkles: 10, sparkles: 9 },
    },
    pressedAppleTower: {
      about: 'A tall stack of pressed apple layers in apple red and pale pulp cream that rocks heavily without a candle or sprinkles.',
      colors: ['#a63a22', '#5f2614', '#e8c670'],
      speed: 1.08,
      params: { tiers: 5, size: 0.78, tall: 1.18, lean: 0.23, stagger: 0.2, tempo: 1.9, settle: 2.2, frosting: 0.12, sprinkles: 0, sparkles: 4 },
      parts: { candle: { off: true } },
    },
  },
  build: makeBuild(false),
  reduced: makeBuild(true),
});
