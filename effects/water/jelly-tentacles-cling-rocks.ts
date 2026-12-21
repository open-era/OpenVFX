import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { clingBell, clingGrip, clingRock } from '../../shapes/jelly-tentacles-cling-rocks.ts';

type Knob = 'count' | 'length' | 'thickness' | 'coilTurns' | 'rockSize' | 'bellSize' | 'suckers' | 'grip' | 'slack' | 'motes' | 'grit';

const DURATION = 2.8;
const ROCK_BASE = 0.58;
const BELL_W = 0.72;
const BELL_H = 0.54;
const S_ENTRY = 0.42;

const smooth01 = (x: number): number => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

const bez = (a: number, b: number, c: number, d: number, t: number): number => {
  const v = 1 - t;
  return v * v * (v * a + 3 * t * b) + t * t * (3 * v * c + t * d);
};

const bump = (u: number, c: number, w: number): number => Math.exp(-(((u - c) / w) ** 2));

interface Tendril {
  rootX: number;
  rootY: number;
  theta0: number;
  dir: number;
  sweep: number;
  rTip: number;
  hook: number;
  phase: number;
  delay: number;
  h0: number;
  weight: number;
}

interface Pad {
  tr: Tendril;
  s: number;
  size: number;
  phase: number;
}

interface RockPart {
  pos: [number, number, number];
  size: number;
  rot: number;
  tilt: number;
  seed: number;
}

/** Shared builder for full motion and the calm reduced-motion version. */
function make(fx: Fx<Knob>, calm: boolean): void {
  const { count, length, thickness, coilTurns, rockSize, bellSize, suckers, grip, slack, motes, grit } = fx.p as Record<Knob, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const motion = calm ? 0.25 : 1;

  const rockR = ROCK_BASE * rockSize * k;
  const rockTop = 1.645 * rockR;
  const cy = 0.82 * rockR;
  const rx = 1.06 * rockR;
  const ry = 0.92 * rockR;
  const thick = thickness * k;
  const bellW = BELL_W * bellSize * k;
  const bellH = BELL_H * bellSize * k;
  const rimY = rockTop + (0.28 + 0.28 * length + 0.06 * bellSize) * k;
  const bellY = rimY + 0.46 * bellH;

  // ---- timeline: reach and curl, clamp hold with two clenches, then loosen and let go.
  const rel = (u: number): number => smooth01((u - 0.85) / 0.11);
  const clench = (u: number): number => smooth01((u - 0.44) / 0.10) * (1 - smooth01((u - 0.84) / 0.10));
  const squeeze = (u: number): number => clench(u) * (bump(u, 0.50, 0.034) + 0.85 * bump(u, 0.655, 0.042) + 0.32);
  const outer = (u: number): number => smooth01((u - 0.88) / 0.095);
  const headOf = (tr: Tendril, u: number): number => {
    const r = clamp01((u - (0.03 + tr.delay)) / 0.36);
    return tr.h0 + (1 - tr.h0) * ease.outCubic(r);
  };

  // ---- tentacle layout: spread across the bell rim, outer ones drawn first so the middle ones sit on top.
  const n = Math.max(1, Math.round(count));
  const spread: number[] = [];
  for (let i = 0; i < n; i++) spread.push(n === 1 ? 0 : (2 * i) / (n - 1) - 1);
  spread.sort((a, b) => Math.abs(b) - Math.abs(a));
  const tendrils: Tendril[] = [];
  for (const rawF of spread) {
    const f = Math.max(-1, Math.min(1, rawF + fx.rand.range(-0.05, 0.05)));
    const theta0 = Math.PI / 2 - f * 0.88 + fx.rand.range(-0.08, 0.08);
    const dir = f < -0.08 ? 1 : f > 0.08 ? -1 : fx.rand.next() < 0.5 ? 1 : -1;
    const sweepMag = (1.05 + 0.42 * fx.rand.next() + 0.30 * (1 - Math.abs(f))) * coilTurns;
    tendrils.push({
      rootX: (f * 0.52 + fx.rand.range(-0.04, 0.04)) * bellSize * k,
      rootY: rimY + 0.04 * bellH,
      theta0,
      dir,
      sweep: dir * sweepMag,
      rTip: Math.max(0.55, 1 - 0.26 * grip * (0.85 + 0.30 * fx.rand.next())),
      hook: fx.rand.range(0.72, 1.18),
      phase: fx.rand.angle(),
      delay: 0.05 * (1 - Math.abs(f)) + fx.rand.range(0, 0.03),
      h0: 0.10 + 0.06 * fx.rand.next(),
      weight: 0.78 + 0.44 * fx.rand.next(),
    });
  }

  // ---- the full path of one tentacle: a swaying drop from the bell to its entry point, then a spiral wrap over the rock.
  const rawAt = (tr: Tendril, sRaw: number, u: number): [number, number] => {
    const s = clamp01(sRaw);
    const relax = rel(u);
    const sq = squeeze(u);
    const rootYNow = tr.rootY + (0.14 + 0.09 * length) * bellSize * k * relax;
    const ex = rx * Math.cos(tr.theta0);
    const ey = cy + ry * Math.sin(tr.theta0);
    let tx = -rx * Math.sin(tr.theta0) * tr.dir;
    let ty = ry * Math.cos(tr.theta0) * tr.dir;
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl;
    ty /= tl;
    const drop = Math.max(0, rootYNow - ey);
    const p0x = tr.rootX;
    const p0y = rootYNow;
    const p1x = tr.rootX + (ex - tr.rootX) * 0.18;
    const p1y = rootYNow - drop * (0.42 + 0.16 * length);
    const hand = 0.27 * length * k * (0.7 + 0.4 * tr.hook);
    const p2x = ex - tx * hand;
    const p2y = ey - ty * hand;

    if (s <= S_ENTRY) {
      const t = clamp01(s / S_ENTRY);
      const x = bez(p0x, p1x, p2x, ex, t);
      const y = bez(p0y, p1y, p2y, ey, t);
      const t2 = Math.min(1, t + 0.002);
      const dx = bez(p0x, p1x, p2x, ex, t2) - x;
      const dy = bez(p0y, p1y, p2y, ey, t2) - y;
      const dl = Math.hypot(dx, dy) || 1;
      const env = Math.pow(Math.sin(Math.PI * t), 0.8);
      const amp = slack * k * 0.12 * env * (1 + 0.5 * relax) * motion;
      const wave = Math.sin(tr.phase + 4.4 * t - TAU * 0.75 * u + 0.5 * Math.sin(2.1 * u + tr.phase));
      const off = amp * wave;
      return [x - (dy / dl) * off, y + (dx / dl) * off];
    }

    const w = clamp01((s - S_ENTRY) / (1 - S_ENTRY));
    const sweepNow = tr.sweep * (1 - 0.42 * relax);
    const tip = smooth01((w - 0.80) / 0.20);
    const theta = tr.theta0 + sweepNow * Math.pow(w, 0.92)
      + tr.dir * 0.55 * tr.hook * tip * (0.5 + 0.5 * grip) * (1 - 0.5 * relax);
    const shrink = 1 - (1 - tr.rTip) * Math.pow(w, 1.2) - 0.042 * grip * sq * w + 0.11 * relax * w;
    const rad = Math.max(0.44, shrink - 0.10 * tip * grip * tr.hook * (1 - 0.5 * relax));
    let x = rx * Math.cos(theta) * rad;
    let y = cy + ry * Math.sin(theta) * rad;
    y += (0.14 * length + 0.09) * bellSize * k * relax * w * w;
    x += 0.007 * k * sq * Math.sin(tr.phase + 9 * w);
    y += 0.007 * k * sq * Math.cos(tr.phase + 9 * w);
    return [x, y];
  };

  const taperOf = (s: number): number => {
    const root = 0.55 + 0.45 * Math.sin(Math.min(1, s / 0.08) * Math.PI * 0.5);
    return root * (1 - 0.80 * Math.pow(s, 1.5));
  };

  const widthOf = (tr: Tendril, u: number): number => {
    const vis = 1 - outer(u);
    const ext = smooth01((u - (0.015 + tr.delay)) / 0.14);
    return thick * tr.weight * 1.18 * vis * ext;
  };

  const sheenAt = (tr: Tendril, raw: number, u: number): [number, number] => {
    const [x0, y0] = rawAt(tr, raw - 0.012, u);
    const [x1, y1] = rawAt(tr, raw + 0.012, u);
    const [px, py] = rawAt(tr, raw, u);
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dl = Math.hypot(dx, dy) || 1;
    const nx = -dy / dl;
    const ny = dx / dl;
    const side = nx * -0.5 + ny * 0.86 >= 0 ? 1 : -1;
    const off = 0.20 * thick * tr.weight * (0.55 + 0.45 * Math.sin(Math.min(1, raw / 0.08) * Math.PI * 0.5));
    return [px + nx * side * off, py + ny * side * off];
  };

  // ---- sucker pads: placed along each tentacle's wrapped part and lit as its head reaches them.
  const perTentacle = Math.max(1, Math.round(suckers));
  const pads: Pad[] = [];
  for (const tr of tendrils) {
    const shift = fx.rand.range(0, 0.3);
    for (let j = 0; j < perTentacle; j++) {
      const frac = clamp01((j + 0.55 + shift * fx.rand.next()) / (perTentacle + 0.35));
      const w = 0.16 + 0.74 * frac;
      pads.push({
        tr,
        s: S_ENTRY + (1 - S_ENTRY) * w,
        size: thick * tr.weight * (0.44 + 0.20 * fx.rand.next()),
        phase: fx.rand.angle(),
      });
    }
  }

  // ---- 1. The glowing grip pool on the ground beneath the boulder, in ground space.
  const gripR = 1.28 * rockR;
  const gripLive = (u: number): number => smooth01(u / 0.07) * (1 - smooth01((u - 0.87) / 0.10));
  const ringWeight = (u: number): number =>
    smooth01((u - 0.44) / 0.06) * (1 - smooth01((u - 0.76) / 0.12)) * (0.55 + 0.45 * grip);
  const poolLevel = (u: number): number =>
    gripLive(u) * (0.42 + 0.34 * clench(u) + 0.52 * squeeze(u)) * (0.62 + 0.38 * grip);
  const ringSpread = (u: number): number =>
    Math.max(ease.outCubic(clamp01((u - 0.46) / 0.34)), ease.outCubic(clamp01((u - 0.63) / 0.30)) * 0.9);
  fx.shape(clingGrip, {
    name: 'grip',
    space: 'ground',
    dur: DURATION,
    pos: [0, 0.02 * k],
    size: [gripR, gripR * 0.64],
    color: 'primary', color2: 'accent', color3: 'core',
    glow: 0.55,
    alpha: gripLive,
    p: { spread: ringSpread, weight: ringWeight, pool: poolLevel, rays: Math.max(6, Math.round(6 + count * 0.8)) },
  });

  // ---- 2. The boulder itself (the object the tentacles grip): a 3D mesh boulder of faceted chunks on the ground,
  // with the faceted rock shape as the fallback where no solid mesh is drawn.
  const rockSeed = fx.rand.next();
  const rockSpin = fx.rand.range(-0.04, 0.04);
  const shudder = (u: number): number => motion * 0.016 * squeeze(u) * Math.sin(TAU * 6.5 * u);
  const rockVis = (u: number): number => 1 - smooth01((u - 0.915) / 0.08);
  const rockParts: RockPart[] = [
    { pos: [0, 0, 0.9 * rockR], size: rockR, rot: 0.3 + rockSpin, tilt: 0, seed: rockSeed },
    { pos: [0.52 * rockR, 0.16 * rockR, 0.56 * rockR], size: 0.64 * rockR, rot: 1.75 + rockSpin, tilt: 0.16, seed: (rockSeed + 0.31) % 1 },
    { pos: [-0.52 * rockR, -0.12 * rockR, 0.50 * rockR], size: 0.58 * rockR, rot: 3.85 + rockSpin, tilt: -0.14, seed: (rockSeed + 0.63) % 1 },
  ];
  for (const part of rockParts) {
    const [px, py, pz] = part.pos;
    const flatPos: [number, number] = [px, 0.5 * py + 0.866 * (pz + 0.05 * part.size)];
    fx.mesh({
      name: 'rock', geometry: 'chunks', dur: DURATION,
      pos: part.pos, size: (u) => part.size * rockVis(u), count: 1, variation: 0,
      speed: 0, lift: 0, gravity: 0, spin: 0,
      rot: (u) => part.rot + shudder(u), tilt: part.tilt,
      rim: 0.55, emissive: 0.03,
      color: 'primary', color2: 'secondary', color3: 'accent',
      fallback: {
        shape: clingRock,
        spec: {
          name: 'rock', dur: DURATION,
          pos: flatPos,
          size: [u => part.size * 1.03 * rockVis(u), u => part.size * 0.96 * rockVis(u)],
          color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.06,
          p: { turn: part.rot - 0.3, rough: 0.32, seed: part.seed },
        },
      },
    });
  }

  // ---- 3. The jellyfish bell above the rock: it swells as it settles, squashes as the tentacles clench.
  const bellVis = (u: number): number => smooth01(u / 0.07) * (1 - outer(u));
  const bellLift = (u: number): number => (0.14 + 0.09 * length) * bellSize * k * rel(u) * rel(u);
  const bellYAt = (u: number): number => bellY + bellLift(u) + motion * 0.024 * bellSize * k * Math.sin(TAU * 1.05 * u + 0.4);
  const bellSquish = (u: number): number => clench(u) * (0.16 + 0.14 * squeeze(u)) + motion * 0.03 * Math.sin(TAU * 0.85 * u);
  const bellCharge = (u: number): number => 0.22 + 0.42 * clench(u) + 0.45 * squeeze(u);
  fx.shape(clingBell, {
    name: 'bell', dur: DURATION,
    pos: (u) => [motion * 0.02 * bellSize * k * Math.sin(TAU * 0.37 * u + 1.1), bellYAt(u)],
    size: [u => bellW * bellVis(u) * (1 - 0.07 * bellSquish(u)), u => bellH * bellVis(u) * (1 + 0.07 * bellSquish(u))],
    rot: (u) => motion * 0.045 * Math.sin(TAU * 0.62 * u + 0.8),
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0.3,
    p: { flutes: Math.max(5, Math.round(4 + count * 0.35)), charge: bellCharge, squish: bellSquish },
  });

  // ---- 4. The tentacles: each a tapering ribbon that stretches to the rock, curls around and hooks onto it,
  // with a wet sheen ribbon along its lit side. All ribbons are drawn together so they batch into one run.
  for (const tr of tendrils) {
    fx.ribbon({
      name: 'tentacles', dur: DURATION, segments: 20,
      path: (s, u) => rawAt(tr, s * headOf(tr, u), u),
      width: (u) => widthOf(tr, u),
      alpha: (u) => 1 - smooth01((u - 0.90) / 0.08),
      taper: taperOf,
      color: ['secondary', 'accent', 'accent', 'core'],
      glow: 0.3,
    });
    fx.ribbon({
      name: 'tentacles', dur: DURATION, segments: 12,
      path: (s, u) => sheenAt(tr, s * headOf(tr, u), u),
      width: (u) => widthOf(tr, u) * 0.32,
      alpha: (u) => 1 - smooth01((u - 0.90) / 0.08),
      taper: taperOf,
      color: ['accent', 'core'],
      glow: 0.6,
    });
  }

  // ---- 5. The glowing sucker pads that light up along each wrapped tentacle as the grip tightens.
  fx.sim({
    name: 'suckers',
    init: () => 0,
    step: () => {},
    draw: (_state, pen, t) => {
      const u = clamp01(t / DURATION);
      const vis = 1 - smooth01((u - 0.88) / 0.095);
      const sq = squeeze(u);
      const settle = clench(u);
      for (const pad of pads) {
        const h = headOf(pad.tr, u);
        const reveal = smooth01((h - pad.s) / 0.06);
        const alpha = reveal * vis;
        if (alpha > 0.01) {
          const press = settle * (0.35 + 0.65 * sq);
          const pulse = 0.5 + 0.5 * Math.sin(TAU * 3.4 * u + pad.phase);
          const grow = (0.78 + 0.42 * reveal) * (1 + 0.22 * press) * (0.92 + 0.12 * grip);
          const size = pad.size * grow;
          const [px, py] = rawAt(pad.tr, pad.s, u);
          const glow = 0.55 + 0.45 * press + motion * 0.15 * settle * pulse;
          if (soft) {
            pen.mark({ x: px, y: py, sprite: 'glow', size: size * 1.5, color: 'primary', alpha: 0.11 * alpha * glow, glow: 0.85 });
          }
          pen.mark({ x: px, y: py, sprite: 'ring', size: size * 0.95, color: 'accent', alpha: Math.min(1, alpha * (0.82 + 0.18 * glow)), glow: 0.7 });
          pen.mark({ x: px, y: py, sprite: 'mote', size: size * 0.44, color: 'core', alpha, glow: 0.85 });
        }
      }
    },
  });

  // ---- 6. Drifting bioluminescent motes: a 3D volume of motes around the bell and rock, rising slowly in the water.
  const moteTop = bellY + 0.32 * bellH;
  const moteBot = Math.max(0.15 * k, rockTop * 0.35);
  const midY = (moteTop + moteBot) / 2;
  const spanY = Math.max(1.2 * k, moteTop - moteBot);
  fx.field({
    name: 'motes', sprite: 'mote',
    at: 0.06, emit: 1.45, count: Math.max(5, Math.round(48 * motes * fx.intensity)),
    life: [0.5, 0.95],
    from3d: { shape: 'box', at: [0, midY, 0.08], w: (1.15 * rockR + 0.85 * bellW) * 1.05, h: spanY, d: 0.9 },
    speed: [0.04 * k, 0.28 * k],
    gravity: -0.20 * k, gravityZ: 0.08, drag: 0.8, dragZ: 0.8,
    flow: { strength: 0.16, scale: 0.8, scroll: 0.9, z: 0.12 },
    size: [0.045 * k, 0.095 * k],
    sizeOver: (u) => 0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, u)),
    alphaOver: (u) => Math.min(1, u / 0.12) * (1 - smooth01((u - 0.55) / 0.45)),
    color: ['core', 'accent', 'primary'],
    glow: 0.95,
  });

  // ---- 7. Rock grit and chips knocked loose from the boulder when the tentacles clench, in two pulses.
  const emitGrit = (pulseAt: number, weight: number): void => {
    const t = pulseAt * DURATION;
    fx.field({
      name: 'grit', sprite: 'shard',
      at: t, emit: 0.07, count: Math.max(4, Math.round(grit * weight * fx.intensity)),
      life: [0.34, 0.58],
      from3d: { shape: 'box', at: [0, cy * 0.95, 0.04], w: rx * 1.7, h: 0.46 * rockR, d: 0.6 * rockR },
      dir: Math.PI / 2, spread: 2.3,
      speed: [0.7 * k, 2.1 * k],
      tilt: 0.28,
      gravity: 3.6 * k, gravityZ: -0.7 * k,
      drag: 0.5, dragZ: 0.6,
      size: [0.036 * k, 0.075 * k],
      sizeOver: (u) => 1 - 0.7 * u * u,
      alphaOver: (u) => Math.min(1, u / 0.08) * (1 - smooth01((u - 0.45) / 0.55)),
      spin: [-10, 10],
      color: ['core', 'accent', 'primary'],
      glow: 0.4,
    });
  };
  emitGrit(0.50, 0.65);
  emitGrit(0.655, 0.55);

  // ---- light and sound: a soft bioluminescent light at the grip, and the wet clamp of the tentacles.
  const lightLevel = (u: number): number =>
    (0.3 + 0.85 * squeeze(u) + 0.5 * clench(u)) * (0.55 + 0.45 * grip) * gripLive(u);
  fx.light({
    name: 'suckers', dur: DURATION, pos: [0, cy + 0.05 * k],
    color: 'accent', intensity: lightLevel, radius: (2.1 + 0.9 * grip) * rockR * 1.35,
  });
  fx.sound('bubble', { at: 0.16, volume: 0.24, pitch: 0.82 });
  fx.sound('pop', { at: 0.50 * DURATION, volume: 0.42, pitch: 0.78 });
  fx.feel({ at: 0.48 * DURATION, shake: motion * 0.06 * grip });
}

export default defineEffect({
  id: 'water.jelly-tentacles-cling-rocks',
  title: 'Jellyfish tentacles cling to rocks',
  category: 'water',
  use: 'Place beside a jellyfish hovering over a boulder when its trailing tentacles curl onto the rock and hold it fast.',
  find: {
    en: ['jellyfish tentacles cling to rocks', 'tentacles curling onto a boulder', 'jelly arms gripping a rock', 'bioluminescent tentacles hold a stone', 'jellyfish grasping rocks underwater'],
    zh: ['水母触手缠绕岩石', '水母触手抓住礁石', '触手攀附石头', '海底水母抱石'],
  },
  events: ['spawn.enemy', 'attack.warning'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.98],
  extent: 1.47,
  extentMax: 2.2,
  kind: 'cord',
  objects: ['rock'],
  params: {
    count: { default: 7, min: 5, max: 10, about: 'Number of tentacles that wrap around the rock.' },
    length: { default: 1, min: 0.7, max: 1.3, about: 'Length of the drop from the bell to the rock and the sweep of the tentacles.' },
    thickness: { default: 0.115, min: 0.08, max: 0.17, about: 'Width of each tentacle and its sucker pads.' },
    coilTurns: { default: 1, min: 0.5, max: 1.6, about: 'How far each tentacle coils around the rock; 0.5 a short hug, 1.6 a long coil.' },
    rockSize: { default: 1, min: 0.72, max: 1.35, about: 'Size of the boulder the tentacles grip.' },
    bellSize: { default: 1, min: 0.75, max: 1.3, about: 'Size of the jellyfish bell above the rock.' },
    suckers: { default: 3, min: 1, max: 5, about: 'Number of glowing sucker pads along each tentacle.' },
    grip: { default: 1, min: 0.55, max: 1.45, about: 'How hard the tentacles clench: deeper curl, tighter squeeze and a brighter grip.' },
    slack: { default: 1, min: 0.35, max: 1.8, about: 'Looseness of the trailing tentacles as they drift and sway.' },
    motes: { default: 1, min: 0.4, max: 2, about: 'Amount of drifting bioluminescent motes around the grip.' },
    grit: { default: 14, min: 4, max: 28, about: 'Number of rock chips knocked loose as the grip tightens.' },
  },
  variants: {
    deepGrip: {
      about: 'A violet deep-sea jelly clenches a larger basalt boulder with long tight coils and bright sucker lights.',
      colors: ['#8a5cff', '#2c1f66', '#4ef2e0', '#e6fffb'],
      speed: 0.86,
      params: { coilTurns: 1.45, grip: 1.35, rockSize: 1.18, suckers: 4, bellSize: 1.1, thickness: 0.13, motes: 1.4, grit: 18 },
    },
    shallowCling: {
      about: 'A small pale moon jelly barely wraps a low pebble with loose, swaying tentacles.',
      colors: ['#cfe9ff', '#4b6fa8', '#9ff3ff', '#ffffff'],
      scale: 0.78,
      speed: 1.25,
      params: { count: 5, length: 0.8, rockSize: 0.74, coilTurns: 0.6, slack: 1.6, thickness: 0.085, grip: 0.65, bellSize: 0.8, suckers: 2, motes: 0.6, grit: 5 },
    },
    crimsonClench: {
      about: 'A scarlet jelly whips ten thick tentacles fast around a jagged rock, flooding its suckers gold.',
      colors: ['#ff4f5e', '#6e1b3f', '#ffcf5a', '#fff4c9'],
      speed: 1.3,
      params: { count: 10, thickness: 0.165, coilTurns: 1.35, grip: 1.4, rockSize: 1.25, length: 1.25, bellSize: 1.15, suckers: 5, slack: 0.6, motes: 1.5, grit: 26 },
    },
    slowDrift: {
      about: 'A slow cyan jelly lets its tentacles drift down and settle gently onto a pale rock for a long hold.',
      colors: ['#5fe4ff', '#17497a', '#a5ffe9', '#ffffff'],
      speed: 0.62,
      params: { slack: 1.75, grip: 0.8, coilTurns: 0.85, motes: 1.8, bellSize: 1.2, length: 1.2, thickness: 0.12, rockSize: 0.92, suckers: 3, grit: 8 },
    },
    bareGrip: {
      about: 'The wrapping tentacles, bell and glowing suckers alone, for a game that draws its own boulder.',
      parts: { rock: { off: true }, grip: { off: true } },
      params: { coilTurns: 1.15, grip: 1.1, motes: 1.2 },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
