import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { crow } from '../../shapes/crow.ts';

type Params = 'count' | 'span' | 'radius' | 'height' | 'turns' | 'flapRate' | 'landSpread' | 'dust' | 'feathers';
const tau = Math.PI * 2;
const GROUND = -1.15;
const FOOT = 0.432;
const APPROACH = 0.95;
const EXIT_AT = 0.9;
const smooth = (v: number) => ease.smooth(clamp01(v));

interface Bird {
  phase0: number;
  rJit: number;
  hJit: number;
  szJit: number;
  wingPhase: number;
  flapJit: number;
  tLand: number;
  tPeel: number;
  aPeel: number;
  face: number;
  landX: number;
}

function build(fx: Fx<Params>) {
  const { count, span, radius, height, turns, flapRate, landSpread, dust, feathers } = fx.p as Record<Params, number>;
  const calm = fx.reduced === true;
  const D = fx.duration;
  const n = Math.max(1, Math.min(12, Math.round(count)));
  const size0 = (span / 1.9) * Math.pow(fx.intensity, 0.15);
  const cy = GROUND + height;
  const ry = Math.min(radius * 0.42, height * 0.45);
  const tLandCenter = D * 0.7;
  const peelCenter = tLandCenter - APPROACH;
  const omega = (tau * turns / Math.max(0.9, peelCenter)) * (calm ? 0.35 : 1);
  const spreadWindow = Math.min(landSpread, 0.95);
  const spacing = 0.4 * span;
  const start = fx.rand.angle();

  const birds: Bird[] = [];
  for (let i = 0; i < n; i += 1) {
    const tLand = tLandCenter + (n > 1 ? (i - (n - 1) / 2) * (spreadWindow / (n - 1)) : 0);
    const tPeel = tLand - APPROACH;
    const phase0 = start + (tau * i) / n + fx.rand.range(-0.1, 0.1);
    const rJit = fx.rand.range(-0.05, 0.05);
    const hJit = fx.rand.range(-0.05, 0.05);
    const szJit = fx.rand.range(0.92, 1.06);
    const wingPhase = fx.rand.angle();
    const flapJit = fx.rand.range(0.93, 1.07);
    const aPeel = phase0 + omega * tPeel;
    birds.push({ phase0, rJit, hJit, szJit, wingPhase, flapJit, tLand, tPeel, aPeel, face: 1, landX: 0 });
  }

  // Land each crow on a free spot in the cluster, in the order they leave the circle from left to right.
  const order = birds.map((_, i) => i).sort((a, b) => {
    const ba = birds[a] as Bird;
    const bb = birds[b] as Bird;
    return Math.cos(ba.aPeel) - Math.cos(bb.aPeel);
  });
  for (let k = 0; k < n; k += 1) {
    const idx = order[k] as number;
    const b = birds[idx] as Bird;
    b.landX = (n > 1 ? (k - (n - 1) / 2) * spacing : 0) + fx.rand.range(-0.04, 0.04);
  }

  for (let i = 0; i < n; i += 1) {
    const b = birds[i] as Bird;
    const r = radius * (1 + b.rJit);
    const ryB = ry * (1 + b.hJit);
    const size = size0 * b.szJit;
    const landY = GROUND + FOOT * size;
    const ang = (t: number): number => b.phase0 + omega * t;
    const x0 = Math.cos(b.aPeel) * r;
    const y0 = cy + Math.sin(b.aPeel) * ryB;
    const tx = -Math.sin(b.aPeel) * r;
    const ty = Math.cos(b.aPeel) * ryB;
    const tl = Math.hypot(tx, ty) || 1;
    const ux = tx / tl;
    const uy = ty / tl;
    const landX = b.landX;
    const face: number = Math.abs(landX - x0) > 0.25 ? (landX > x0 ? 1 : -1) : (i % 2 === 0 ? 1 : -1);
    const run = Math.max(0.55, span * 0.55);
    const p1x = x0 + ux * (0.7 + 0.25 * span);
    const p1y = y0 + uy * (0.7 + 0.25 * span) + 0.12;
    const p2x = landX - face * run;
    const p2y = landY + 0.78;
    const flapHz = flapRate * b.flapJit;
    const flapAmp = calm ? 0.35 : 0.82;

    const state = (u: number) => {
      const t = u * D;
      const leaveK = 1 - smooth(clamp01((t - D * EXIT_AT) / (D * (1 - EXIT_AT))));
      if (t <= b.tPeel) {
        const a = ang(t);
        const depth = 0.92 + 0.1 * (0.5 - 0.5 * Math.sin(a));
        const heading = Math.atan2(Math.cos(a) * ryB, -Math.sin(a) * r);
        const beat = Math.sin(tau * flapHz * t + b.wingPhase) * flapAmp;
        return {
          x: Math.cos(a) * r,
          y: cy + Math.sin(a) * ryB + 0.035 * Math.sin(2 * a + b.wingPhase),
          sizeK: size * depth * leaveK,
          rot: heading - Math.PI / 2,
          fold: 0,
          beat,
          bank: 0.3 * (calm ? 0.4 : 1),
          fan: 0.35,
          head: 0,
        };
      }
      if (t < b.tLand) {
        const v = clamp01((t - b.tPeel) / APPROACH);
        const s = ease.outCubic(v);
        const iv = 1 - s;
        const bx = iv * iv * iv * x0 + 3 * iv * iv * s * p1x + 3 * iv * s * s * p2x + s * s * s * landX;
        const by = iv * iv * iv * y0 + 3 * iv * iv * s * p1y + 3 * iv * s * s * p2y + s * s * s * landY;
        const dx = 3 * iv * iv * (p1x - x0) + 6 * iv * s * (p2x - p1x) + 3 * s * s * (landX - p2x);
        const dy = 3 * iv * iv * (p1y - y0) + 6 * iv * s * (p2y - p1y) + 3 * s * s * (landY - p2y);
        const heading = Math.atan2(dy, dx);
        const landB = smooth((v - 0.78) / 0.22);
        const flare = smooth((v - 0.5) / 0.35) * (1 - landB);
        const rot = (heading - Math.PI / 2) * (1 - landB) + face * 0.35 * flare;
        const beat = Math.sin(tau * flapHz * t + b.wingPhase) * (flapAmp + 0.2 * flare) * (1 - landB);
        const bank = 0.3 * (1 - smooth(v / 0.35)) * (calm ? 0.4 : 1);
        const fan = (0.35 + 0.55 * flare) * (1 - landB) + 0.28 * landB;
        return { x: bx, y: by, sizeK: size * leaveK, rot, fold: landB, beat, bank, fan, head: 0 };
      }
      const dt = t - b.tLand;
      const sizeK = size * leaveK;
      const settle = smooth(clamp01(dt / 0.16));
      const bob = -0.03 * size * Math.exp(-dt * 8) * Math.sin(dt * 18);
      return {
        x: landX,
        y: GROUND + FOOT * sizeK + bob * leaveK,
        sizeK,
        rot: 0,
        fold: 1,
        beat: 0,
        bank: 0,
        fan: 0.28 + 0.06 * Math.sin(tau * 0.3 * dt + b.wingPhase) * settle,
        head: 0.28 * Math.sin(tau * 0.38 * dt + b.wingPhase) * settle,
      };
    };

    fx.shape(crow, {
      name: 'crows', dur: D, glow: 0,
      color: 'primary', color2: 'secondary', color3: 'accent',
      pos: (u) => {
        const s = state(u);
        return [s.x, s.y];
      },
      size: (u) => state(u).sizeK,
      rot: (u) => state(u).rot,
      alpha: 1,
      p: {
        beat: (u) => state(u).beat,
        bank: (u) => state(u).bank,
        fold: (u) => state(u).fold,
        fan: (u) => state(u).fan,
        head: (u) => state(u).head,
        face,
      },
    });

    fx.sound('whoosh', { at: b.tPeel + APPROACH * 0.55, volume: 0.1, pitch: 1.05 + 0.05 * i });
    fx.sound('step', { at: b.tLand, volume: 0.08, pitch: 1.4 - 0.05 * i });
  }

  const xs = birds.map((b) => b.landX);
  const minX = Math.min(...xs) - 0.12;
  const maxX = Math.max(...xs) + 0.12;
  const tMin = Math.min(...birds.map((b) => b.tLand));
  const tMax = Math.max(...birds.map((b) => b.tLand));
  const landWindow = Math.max(0.02, tMax - tMin);
  const dustK = Math.sqrt(Math.max(0, dust));
  const featherK = Math.sqrt(Math.max(0, feathers));

  if (dust > 0) {
    fx.sprites({
      name: 'dust', sprite: 'puff', at: tMin - 0.02, emit: landWindow + 0.04,
      count: 4.5 * dust * n * fx.intensity, life: [0.4, 0.65],
      from: { shape: 'line', from: [minX, GROUND + 0.06], to: [maxX, GROUND + 0.06] },
      dir: Math.PI / 2, spread: 2.7, speed: [0.4, 1.5], gravity: 1.2, drag: 2.2,
      size: [0.055 * dustK, 0.125 * dustK], sizeOver: keys([0, 0.35], [0.16, 1], [0.7, 0.8], [1, 0.05]),
      alphaOver: fade(0.08, 0.45), color: ['core', 'primary', 'secondary'], glow: 0.12,
    });
  }
  if (feathers > 0) {
    fx.sprites({
      name: 'feathers', sprite: 'shard', at: tMin + 0.01, emit: landWindow + 0.02,
      count: 1.7 * feathers * n * fx.intensity, life: [0.7, 1.0],
      from: { shape: 'line', from: [minX, GROUND + FOOT * size0 + 0.16], to: [maxX, GROUND + FOOT * size0 + 0.16] },
      dir: Math.PI / 2, spread: 2.4, speed: [0.35, 1.2], gravity: 1.15, drag: 2.2,
      wobble: { amp: 0.1, freq: 3.2 }, aspect: [1.8, 2.6], rot: [0, Math.PI], spin: [-4, 4],
      size: [0.032 * featherK, 0.058 * featherK],
      sizeOver: keys([0, 0.5], [0.14, 1], [0.72, 0.85], [1, 0.15]),
      alphaOver: fade(0.06, 0.45), color: ['secondary', 'primary', 'accent'], glow: 0.05,
    });
  }

  fx.sound('wind', { volume: 0.18 });
}

export default defineEffect({
  id: 'nature.crows-landing',
  title: 'Crows circling and landing together',
  category: 'nature',
  use: 'Play at a landing spot as a flock of crows circles overhead, then swoops down together to settle in a cluster on the ground.',
  find: {
    en: ['crows circling and landing together', 'crow flock circling then landing', 'crows gathering to roost', 'black birds circling and settling', 'a murder of crows landing'],
    zh: ['乌鸦盘旋后一起降落', '群鸦盘旋落地', '乌鸦群归巢', '乌鸦一起落下', '黑鸟盘旋聚集落地'],
  },
  events: ['land'],
  timing: 'once',
  duration: 5.4,
  extent: 2.85,
  extentMax: 3.65,
  center: [0, 0.45],
  kind: 'flock',
  objects: ['crows'],
  params: {
    count: { default: 6, min: 3, max: 9, about: 'Number of crows in the flock.' },
    span: { default: 1.3, min: 1, max: 1.65, about: 'Wingspan of a crow in units.' },
    radius: { default: 2, min: 1.35, max: 2.6, about: 'Radius of the circling flock in units.' },
    height: { default: 1.6, min: 1.05, max: 1.95, about: 'Height of the circling flock above the ground in units.' },
    turns: { default: 1.45, min: 0.75, max: 2.2, about: 'Revolutions a crow makes before peeling off to land.' },
    flapRate: { default: 2.6, min: 1.4, max: 4, about: 'Wing beats per second in flight.' },
    landSpread: { default: 0.45, min: 0, max: 0.95, about: 'Seconds between the first and last touchdown; 0 when the whole flock lands at once.' },
    dust: { default: 1, min: 0, max: 2, about: 'Landing dust kicked up by each crow; 0 for none.' },
    feathers: { default: 1, min: 0, max: 2, about: 'Loose feathers shaken free at touchdown; 0 for none.' },
  },
  variants: {
    gathering: {
      about: 'A large flock wheels in a wide, slow circle before dropping into a long row.',
      params: { count: 8, radius: 2.45, turns: 1, landSpread: 0.8, flapRate: 2.1 },
      speed: 0.92,
    },
    stormSwoop: {
      about: 'Four crows dive in fast, kicking up thick dust on a quick touchdown.',
      params: { count: 4, radius: 1.6, height: 1.9, turns: 0.85, flapRate: 3.6, landSpread: 0.3, dust: 2, feathers: 1.4 },
      speed: 1.15,
    },
    ashFall: {
      about: 'Pale grey crows drift down quietly with a swirl of loose feathers and no dust.',
      colors: ['#d9d6cf', '#55565e', '#f4e3c2'],
      params: { dust: 0, feathers: 2, flapRate: 1.8, turns: 1.1 },
      speed: 0.95,
    },
    midnightRookery: {
      about: 'A dusky blue-black flock glides lower and lands in two quick waves.',
      colors: ['#3b4b7a', '#10131f', '#8fa7ff'],
      params: { count: 7, landSpread: 0.9, radius: 1.8, height: 1.35, turns: 1.8 },
    },
  },
  build,
  reduced: build,
});
