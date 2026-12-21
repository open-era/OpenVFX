import { clamp01, defineEffect, ease, keys, lerp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { gobletPool, gobletSurface } from '../../shapes/goblet-pool.ts';

type Controls =
  | 'letterSize' | 'scatter' | 'swirl' | 'gather' | 'flowRate' | 'sheetWidth'
  | 'viscosity' | 'drops' | 'poolSpread' | 'foam';

// The goblet stands on the effect origin in 3D: a foot disk on the floor, a stem and a bowl opening to a
// horizontal rim circle. EL is how much the game's low camera foreshortens a horizontal circle in the view.
const EL = 0.31;
const RIM_R = 0.92;
const RIM_Y = 1.42;
const FOOT_R = 0.58;
const FOOT_Y = 0.16;
const STEM_BOT = 0.10;
const STEM_TOP = 0.56;
const DURATION = 2.8;
// Everything has finished fading out by END, a little before the last step of the play, so nothing pops at the end.
const END = DURATION - 0.07;
const FADE_IN = 0.44;
// Where the spill lands on the floor and where the puddle spreads.
const LAND: readonly [number, number] = [1.12, 0.04];
const POOL: readonly [number, number] = [0.62, 0.16];
const POOL_W = 1.25;
const POOL_H = 0.84;
// The spill runs from inside the rim, over the lip at the front right and down to the floor.
const SPILL: readonly (readonly [number, number])[] = [
  [0.05, 1.34], [0.26, 1.27], [0.44, 1.16], [0.60, 1.10], [0.72, 0.96],
  [0.78, 0.74], [0.83, 0.46], [0.92, 0.22], [1.12, 0.04],
];
// Where along the spill path the liquid leaves the lip.
const LIP_S = 0.25;

interface Slot {
  pos: [number, number];
  rot: number;
  scale: number;
  role: Role;
  order: number;
}

/** Tilt of a letter lying on a projected horizontal circle: tangent angle kept near upright. */
function rimTilt(theta: number) {
  let a = Math.atan2(-Math.cos(theta) * EL, -Math.sin(theta)) - Math.PI;
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  if (a > Math.PI / 2) a -= Math.PI;
  if (a < -Math.PI / 2) a += Math.PI;
  return a;
}

/** Bowl radius at t from the bottom of the bowl (0) to the rim (1). */
function bowlRadius(t: number) {
  return 0.14 + 0.78 * Math.pow(Math.sin(clamp01(t) * Math.PI * 0.5), 0.9);
}

/** The eleven letter places: two on the foot disk, one on the stem, two on the bowl walls, six around the rim. */
function gobletSlots(): Slot[] {
  const slots: Slot[] = [];
  for (const [side, order] of [[-1, 0], [1, 1]] as const) {
    const th = Math.PI / 2 + side * 0.9;
    const x = FOOT_R * Math.cos(th);
    const z = FOOT_R * Math.sin(th);
    slots.push({
      pos: [x, FOOT_Y - z * EL], rot: rimTilt(th), scale: 0.8,
      role: side < 0 ? 'primary' : 'secondary', order,
    });
  }
  slots.push({ pos: [0, (STEM_BOT + STEM_TOP) / 2], rot: 0, scale: 0.78, role: 'accent', order: 2 });
  for (const [side, order] of [[-1, 3], [1, 4]] as const) {
    const t = 0.42;
    slots.push({
      pos: [side * bowlRadius(t), STEM_TOP + (RIM_Y - STEM_TOP) * t], rot: side * 0.34, scale: 0.92,
      role: side < 0 ? 'secondary' : 'primary', order,
    });
  }
  // Rim ring: i = 0 is the front, then counterclockwise. The letters around the spill lip land first.
  const rimRoles: Role[] = ['primary', 'accent', 'secondary', 'accent', 'secondary', 'core'];
  const rimOrder = [6, 7, 9, 10, 8, 5];
  for (let i = 0; i < 6; i++) {
    const th = Math.PI / 2 + i * (2 * Math.PI / 6);
    const x = RIM_R * Math.cos(th);
    const z = RIM_R * Math.sin(th);
    const depth = (z / RIM_R + 1) / 2;
    slots.push({
      pos: [x, RIM_Y - z * EL], rot: rimTilt(th), scale: 0.84 + 0.3 * depth,
      role: rimRoles[i]!, order: rimOrder[i]!,
    });
  }
  return slots;
}

/** A point along a smooth curve through control points, s in 0..1. */
function along(pts: readonly (readonly [number, number])[], s: number): [number, number] {
  const n = pts.length - 1;
  const x = clamp01(s) * n;
  const i = Math.min(n - 1, Math.floor(x));
  const t = x - i;
  const p0 = pts[Math.max(0, i - 1)]!;
  const p1 = pts[i]!;
  const p2 = pts[i + 1]!;
  const p3 = pts[Math.min(n, i + 2)]!;
  const t2 = t * t;
  const t3 = t2 * t;
  const c = (a: number, b: number, d: number, e: number) =>
    0.5 * (2 * b + (-a + d) * t + (2 * a - 5 * b + 4 * d - e) * t2 + (-a + 3 * b - 3 * d + e) * t3);
  return [c(p0[0], p1[0], p2[0], p3[0]), c(p0[1], p1[1], p2[1], p3[1])];
}

// One builder for the plain and the calm (reduced-motion) versions, so the two cannot drift apart.
function goblet(calm: boolean) {
  return (fx: Fx<Controls>) => {
    const { letterSize, scatter, swirl, gather, flowRate, sheetWidth, viscosity, drops, poolSpread, foam } =
      fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const D = DURATION;
    const word = Array.from(fx.label.trim() || 'OVERFLOW');
    const motion = calm ? 0.22 : 1;
    const flight = 0.52;
    const fadeFrom = END - FADE_IN;
    const outAt = (age: number) => 1 - ease.inCubic(clamp01((age - fadeFrom) / (END - fadeFrom)));
    const slots = gobletSlots();
    const lastOrder = 10;
    const stagger = Math.max(0.01, (gather * D - 0.03 - flight) / lastOrder);
    const spillAt = Math.min(D - 1.0, 0.03 + 5 * stagger + flight + 0.07);
    const surfaceAt = Math.max(0.5, spillAt - 0.16);
    const surfaceDur = Math.max(0.3, END - surfaceAt);

    // The liquid wells up inside the rim as a projected horizontal disc, drawn under the rim letters.
    const surface = (u: number) => {
      const age = surfaceAt + u * surfaceDur;
      const grow = ease.outCubic(clamp01((u * surfaceDur) / 0.28));
      return grow * (1 + 0.02 * Math.sin(u * surfaceDur * 9)) * outAt(age);
    };
    fx.shape(gobletSurface, {
      name: 'pour', at: surfaceAt, dur: surfaceDur, pos: [0, 1.36],
      size: [u => 0.9 * surface(u), u => 0.31 * surface(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.3,
      p: { swell: 1, ripple: u => u * 1.8 },
    });

    for (const slot of slots) {
      const ch = word[slot.order % word.length] ?? 'O';
      // Random numbers are drawn in the same order in both builds so plain and calm stay deterministic.
      const dx = scatter * fx.rand.range(-0.18, 0.18) * motion;
      const dy = scatter * fx.rand.range(0.45, 1.2) * motion;
      const twist = fx.rand.sign() * swirl * fx.rand.range(1, 2.3) * motion + fx.rand.range(-0.4, 0.4) * motion;
      const jitter = fx.rand.range(0, 0.016);
      const swing = fx.rand.sign() * swirl * 0.42 * motion;
      const fly = flight * fx.rand.range(0.9, 1.1) * (calm ? 1.15 : 1);
      const start: [number, number] = [slot.pos[0] + dx, slot.pos[1] + dy];
      const at = 0.03 + slot.order * stagger + jitter;
      const dur = D - at;
      const cx = (start[0] + slot.pos[0]) / 2;
      const cy = (start[1] + slot.pos[1]) / 2 - 0.95;
      const ctrl: [number, number] = [
        cx * Math.cos(swing) - cy * Math.sin(swing),
        0.95 + cx * Math.sin(swing) + cy * Math.cos(swing),
      ];
      const base = letterSize * slot.scale * k;
      const pos = (u: number): [number, number] => {
        const f = ease.outCubic(clamp01((u * dur) / fly));
        const g = 1 - f;
        return [
          g * g * start[0] + 2 * g * f * ctrl[0] + f * f * slot.pos[0],
          g * g * start[1] + 2 * g * f * ctrl[1] + f * f * slot.pos[1],
        ];
      };
      const rot = (u: number): number => {
        const f = ease.outCubic(clamp01((u * dur) / fly));
        return slot.rot + twist * (1 - f);
      };
      const size = (u: number): number => {
        const age = at + u * dur;
        const grow = 0.42 + 0.58 * ease.outBack(clamp01((u * dur) / fly));
        return base * grow * outAt(age);
      };
      fx.text({ name: 'goblet', text: ch, at, pos, size, rot, color: slot.role });
    }

    // The spill starts once the letters around the front rim have settled.
    const spillDur = Math.max(0.3, END - spillAt);
    const rush = 0.5 - 0.32 * flowRate;
    const landAt = spillAt + rush * spillDur;

    // The pouring sheet: over the lip, down the outside of the bowl, into the puddle.
    fx.ribbon({
      name: 'pour', at: spillAt, dur: spillDur, segments: 30,
      path: (s, u) => {
        const [x, y] = along(SPILL, s);
        const side = clamp01((s - LIP_S) / 0.22);
        const wave = Math.sin(s * 11 - u * 22) * (0.018 + 0.045 * (1 - viscosity)) * side;
        const bob = Math.cos(s * 14 - u * 18) * 0.008 * side;
        return [x + wave, y + bob];
      },
      head: u => lerp(LIP_S, 1, ease.outCubic(clamp01(u / rush))),
      tail: u => lerp(LIP_S, 1, ease.inOut(clamp01((u - 0.46) / 0.46))),
      width: u => sheetWidth * k * (0.82 + 0.3 * viscosity) *
        keys([0, 0.3], [0.1, 1], [0.7, 0.9], [0.9, 0.2], [0.965, 0])(u),
      taper: s => keys([LIP_S, 1.2], [0.44, 1.02], [0.72, 0.66], [0.9, 0.94], [1, 1.18])(s),
      color: ['core', 'primary', 'accent', 'secondary'], glow: 0.35,
    });

    // Droplets flung off the brimming edge, launched from the lip volume in 3D; they end where they meet the puddle.
    const dropsAt = spillAt + 0.1;
    const dropLife = 0.95;
    const fat = 0.85 + 0.45 * viscosity;
    fx.sprites({
      name: 'drops', at: dropsAt, emit: Math.max(0.1, END - dropLife - dropsAt), sprite: 'mote',
      count: drops * fx.intensity, life: [0.5, dropLife],
      from: { shape: 'box', w: 0.52, h: 0.32, at: [0.66, 1.14] },
      flight: { from3d: { shape: 'sphere', at: [0.66, 1.14, 0.66], r: 0.26 }, tilt: 0.3, dragZ: 0.3 },
      speed: [0.2 * k, 1.0 * k], gravity: 5.0, drag: lerp(0.08, 0.5, viscosity),
      size: [0.04 * k * fat, 0.088 * k * fat], aspect: [1.15, 2.05], rot: 'velocity',
      sizeOver: keys([0, 0.16], [0.12, 1], [0.8, 0.95], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 0.35,
      each: p => {
        if (p.y < 0.2) p.alpha *= clamp01((p.y - 0.02) / 0.18);
      },
    });

    // The puddle spreads on the floor where the pour lands.
    const poolAt = Math.max(spillAt + 0.12, landAt - 0.14);
    const pw = poolSpread * POOL_W * k;
    const ph = poolSpread * POOL_H * k;
    fx.shape(gobletPool, {
      name: 'pool', space: 'ground', at: poolAt,
      pos: [POOL[0], POOL[1]],
      size: [u => pw * outAt(poolAt + u * (END - poolAt)), u => ph * outAt(poolAt + u * (END - poolAt))],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.2,
      p: {
        spread: keys([0, 0.05], [0.4, 0.9], [0.68, 1], [0.84, 0.95], [0.98, 0.05], [1, 0]),
        ripple: u => u * 2.1,
        hitX: (LAND[0] - POOL[0]) / pw,
        hitY: (LAND[1] - POOL[1]) / ph,
      },
    });

    // Bright bubbles rising off the puddle surface.
    const foamAt = Math.max(poolAt + 0.22, landAt + 0.16);
    const foamLife = 0.58;
    fx.field({
      name: 'foam', at: foamAt, emit: Math.max(0.06, END - foamLife - foamAt), sprite: 'mote',
      count: foam * fx.intensity, life: [0.34, foamLife],
      from3d: { shape: 'box', at: [0.7, 0.08, 0.3], w: 1.15 * poolSpread / 0.72, h: 0.08, d: 0.8 },
      speed: [0.04, 0.26], gravity: -0.55, drag: 0.7,
      size: [0.028 * k, 0.066 * k], aspect: [1, 1.4], spin: [-0.8, 0.8],
      sizeOver: keys([0, 0.04], [0.18, 1], [0.78, 0.82], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.5,
    });

    fx.sound('water', { at: spillAt + 0.05, volume: 0.32, pitch: 1.05 });
    fx.sound('splash', { at: landAt - 0.02, volume: 0.3, pitch: 1.12 });
    fx.sound('bubble', { at: foamAt + 0.05, volume: 0.2, pitch: 1.25 });
  };
}

export default defineEffect({
  id: 'text.goblet-overflow',
  title: 'Letters forming an overflowing goblet',
  category: 'text',
  use: 'Play centred on a full cup or treasure reward to let loose letters assemble into a goblet silhouette and spill a glowing liquid over its rim.',
  find: {
    en: ['text forms overflowing goblet', 'letters assemble into a cup', 'goblet brimming over with liquid',
      'words shape a chalice and spill', 'overflowing letter cup'],
    zh: ['文字组成溢出的高脚杯', '字母聚成酒杯', '杯中液体溢出', '文字高脚杯'],
  },
  events: ['ui.confirm', 'pickup.item'],
  timing: 'once',
  duration: DURATION,
  extent: 2.1,
  extentMax: 2.75,
  center: [-0.05, 1.32],
  kind: 'liquid',
  objects: [],
  needs: ['text'],
  params: {
    letterSize: { default: 0.72, min: 0.56, max: 0.96, about: 'Size of each letter that shapes the goblet, in units.' },
    scatter: { default: 0.8, min: 0.25, max: 1.1, about: 'How far loose letters start from their place on the cup before gathering.' },
    swirl: { default: 0.85, min: 0.15, max: 1.35, about: 'How much loose letters spin and arc as they assemble.' },
    gather: { default: 0.36, min: 0.25, max: 0.5, about: 'Share of the play the letters take to finish assembling the cup.' },
    flowRate: { default: 0.5, min: 0.15, max: 0.8, about: 'How quickly the spill crosses the rim and reaches the floor.' },
    sheetWidth: { default: 0.42, min: 0.22, max: 0.62, about: 'Width of the pouring sheet over the rim in units.' },
    viscosity: { default: 0.45, min: 0.1, max: 1, about: 'Thickness of the liquid: fatter slower droplets and a wider, steadier sheet.' },
    drops: { default: 88, min: 24, max: 130, about: 'Number of droplets flung off the overflowing rim.' },
    poolSpread: { default: 0.72, min: 0.5, max: 1.05, about: 'Radius of the puddle that spreads on the floor.' },
    foam: { default: 20, min: 8, max: 32, about: 'Number of bright foam bubbles rising from the puddle.' },
  },
  variants: {
    wine: {
      about: 'A slow deep-crimson pour with a thick sheet and a wide stained puddle.',
      colors: ['#c2103f', '#5b0c33', '#ff7e9d', '#ffe8ee'],
      params: { flowRate: 0.28, viscosity: 0.82, sheetWidth: 0.55, poolSpread: 0.92, foam: 14, drops: 56 },
      speed: 0.9,
    },
    champagne: {
      about: 'A pale gold fizz that pours in a thin quick stream with a lot of rising bubbles.',
      colors: ['#ffd45e', '#b0741e', '#fff3bf', '#ffffff'],
      params: { letterSize: 0.68, sheetWidth: 0.24, viscosity: 0.18, drops: 118, foam: 32, poolSpread: 0.54, scatter: 0.62, swirl: 1.2, flowRate: 0.74 },
      speed: 1.08,
    },
    mini: {
      about: 'A small quick cup that gathers close and spills a short little puddle.',
      scale: 0.72, speed: 1.28,
      params: { scatter: 0.5, letterSize: 0.64, sheetWidth: 0.32, drops: 36, foam: 10, poolSpread: 0.52, gather: 0.3 },
    },
    cascade: {
      about: 'A huge dramatic overflow with far-flung letters, a wide sheet and a flooded floor.',
      colors: ['#7df9ff', '#1d5f8a', '#c7ff5a', '#ffffff'],
      params: { scatter: 1.05, swirl: 1.25, letterSize: 0.94, sheetWidth: 0.58, drops: 124, poolSpread: 1.0, foam: 28, viscosity: 0.55, flowRate: 0.62 },
    },
  },
  build: goblet(false),
  reduced: goblet(true),
});
