import { clamp01, defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { sonicWardCracks, sonicWardCrest, sonicWardSigil } from '../../shapes/sonic-ward-break.ts';

type Params = 'radius' | 'waves' | 'speed' | 'crest' | 'echoes' | 'shards' | 'motes' | 'sparks' | 'shock';

const DURATION = 2;
// Seconds between successive sound fronts.
const SPACING = 0.24;
// The sound front's leading apex runs from SX to EX along the scene; the ward stands on the origin.
const SX = -2;
const EX = 2;
// Height of the air front's centre and half-size of its quad.
const SY = 0.64;
const AIR = 1.55;
// Half-size of the ground front's quad.
const FLOOR = 1.15;
// The crest shape curves around a centre to the left of its quad; R0..R1 is its radius through the run.
const CURVE = 0.9;
const R0 = 1.02;
const R1 = 1.48;
const CREST_W = 0.16;
// The uv height of the floor under the air front (world y = 0.02).
const CUT = -0.4;

function make(fx: Fx<Params>, calm: boolean): void {
  const { radius: R, waves: rawWaves, speed, crest, echoes, shards, motes, sparks, shock } = fx.p as Record<Params, number>;
  const waves = Math.max(1, Math.round(rawWaves));
  const flat = fx.look.solid > 0;
  const travel = (EX - SX) / speed;
  const hits: number[] = [];
  for (let i = 0; i < waves; i += 1) hits.push(0.02 + i * SPACING + (-R - SX) / speed);
  const breakT = hits[hits.length - 1] as number;

  // Short bright bumps right after each impact, used to shudder the ward and pulse its seal.
  const pulseAt = (t: number): number => {
    let p = 0;
    for (const h of hits) if (t >= h) p += Math.exp(-(t - h) / 0.12);
    return clamp01(p);
  };
  const breakFrac = (t: number): number => clamp01((t - breakT) / 0.26);

  // ---- 1. The sound fronts: a bright crescent crest with trailing echo arcs, upright in the air and sweeping the
  // floor on the ground. Each front's leading apex travels at a constant speed from SX to EX, striking the ward's
  // left face on the way.
  const rad = (u: number): number => R0 + (R1 - R0) * u;
  const wx = (u: number): number => SX + (EX - SX) * u;
  const crestFade = keys([0, 0], [0.06, 1], [0.8, 1], [1, 0]);
  const crestP = { radius: rad, curve: CURVE, gap: 0.24, width: CREST_W * crest, echoes, flutter: 3.4 };
  for (let i = 0; i < waves; i += 1) {
    const launch = 0.02 + i * SPACING;
    fx.shape(sonicWardCrest, {
      name: 'sonic', at: launch, dur: travel, pos: (u) => [wx(u) - (rad(u) - CURVE) * AIR, SY], size: AIR,
      color: 'primary', color2: 'core', color3: 'accent', glow: 0.55, alpha: crestFade,
      p: { ...crestP, cut: CUT },
    });
    fx.shape(sonicWardCrest, {
      name: 'sonic', at: launch, dur: travel, space: 'ground',
      pos: (u) => [wx(u) - (rad(u) - CURVE) * FLOOR, 0], size: FLOOR,
      color: 'primary', color2: 'core', color3: 'accent', glow: 0.4, alpha: crestFade,
      p: { ...crestP, cut: -2 },
    });
  }

  // ---- 2. The ward: a glowing magical dome standing on the ground, firmer than a card in 3D. It recoils slightly
  // with every hit, then swells and dissolves away the moment the last front reaches it.
  const breakU = breakT / DURATION;
  const domeSize = (u: number): number => {
    const t = u * DURATION;
    if (t < breakT) return R * (1 + 0.03 * pulseAt(t));
    return R * (1.03 + 0.08 * ease.outCubic(clamp01((t - breakT) / 0.22)));
  };
  const domeErode = (u: number): number => {
    const t = u * DURATION;
    return t <= breakT ? 0 : clamp01((t - breakT) / 0.34);
  };
  const domeEnd = Math.min(1, breakU + 0.09);
  fx.mesh({
    name: 'ward', geometry: 'dome', dur: DURATION, pos: [0, 0, 0], size: domeSize, erode: domeErode,
    color: 'secondary', color2: 'primary', color3: 'core', rim: 0.78, emissive: 0.5,
    fallback: {
      shape: ring,
      spec: {
        name: 'ward', pos: [0, R * 0.52], size: R * 1.04, color: 'secondary', color2: 'primary', glow: 0.5,
        alpha: keys([0, 1], [breakU, 1], [domeEnd, 0]), p: { radius: 0.66, width: 0.16 },
      },
    },
  });

  // The ward's ground seal lies on the floor under the dome; its runes turn, its rings pulse with each hit and it
  // flares, swells and vanishes as the ward ruptures.
  const Sq = R * 1.24;
  const sigPulse = (u: number): number => {
    const t = u * DURATION;
    const flare = t >= breakT ? Math.exp(-(t - breakT) / 0.12) * 0.75 : 0;
    return clamp01(pulseAt(t) * 0.9 + flare);
  };
  const sigVanish = (t: number): number => 1 - ease.smooth(clamp01((t - breakT - 0.32) / 0.3));
  const sigSize = (u: number): number => {
    const t = u * DURATION;
    const swell = 1 + 0.1 * ease.outCubic(breakFrac(t));
    return Sq * swell * (flat ? sigVanish(t) : 1);
  };
  fx.shape(sonicWardSigil, {
    name: 'ward', space: 'ground', pos: [0, 0], dur: DURATION, size: sigSize,
    alpha: flat ? 1 : (u) => sigVanish(u * DURATION),
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.55,
    p: { width: 0.09 * crest, runes: 12, turn: (u) => (calm ? 0 : 0.22 * u), pulse: sigPulse },
  });

  // Cracks spread across the ward's left face where the fronts strike: they lengthen with every hit and flare hot
  // at the rupture, then vanish with the dome.
  const crackSize = R * 0.86;
  const crackDur = breakT + 0.28;
  const growAt = (u: number): number => {
    const t = u * crackDur;
    let g = 0;
    for (let i = 0; i < hits.length; i += 1) {
      const h = hits[i] as number;
      if (t >= h) g = Math.max(g, (0.34 + (0.66 * (i + 1)) / hits.length) * clamp01((t - h) / 0.05));
    }
    return g;
  };
  const flashAt = (u: number): number => {
    const t = u * crackDur;
    let f = 0;
    for (let i = 0; i < hits.length; i += 1) {
      const h = hits[i] as number;
      if (t >= h) f = Math.max(f, (0.6 + (0.4 * (i + 1)) / hits.length) * Math.exp(-(t - h) / 0.14));
    }
    return clamp01(f);
  };
  const crackVanish = (t: number): number => 1 - ease.smooth(clamp01((t - breakT - 0.02) / 0.22));
  fx.shape(sonicWardCracks, {
    name: 'ward', pos: [-R * 0.60, R * 0.56], dur: crackDur,
    size: (u) => (flat ? crackSize * crackVanish(u * crackDur) : crackSize),
    alpha: flat ? 1 : (u) => crackVanish(u * crackDur),
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.5,
    p: { cracks: 7, grow: growAt, flash: flashAt, width: 0.075 * crest },
  });

  // ---- 3. The rupture: solid shards of the dome blow outward and drop, a hot ring bursts along the floor and a
  // spray of sparks and motes of ward light scatter through the air in every direction.
  const shardScale = Math.sqrt(R / 1.1);
  fx.mesh({
    name: 'shards', at: breakT, geometry: 'shards', dur: 0.7,
    count: Math.max(6, Math.round(shards * fx.intensity)),
    pos: [0, 0, R * 0.5], radius: (u) => R * (0.68 + 0.2 * ease.outCubic(u)),
    size: (u) => R * 0.27 * (1.06 - 0.22 * u) * (1 - 0.85 * ease.inCubic(clamp01((u - 0.76) / 0.24))),
    variation: 0.55, speed: calm ? 1.2 : 2.4, lift: calm ? 1.0 : 1.9, gravity: 5.6, drag: 1.15, spin: calm ? 2.5 : 8.5,
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.75, emissive: 0.5,
    fallback: {
      shape: burst,
      spec: {
        name: 'shards', pos: [0, R * 0.5], size: (u) => R * 1.9 * (0.55 + 0.55 * ease.outCubic(u)),
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0.4,
        alpha: keys([0, 1], [0.7, 1], [1, 0]), p: { radius: 0.9, spikes: 10, sharp: 1.5, inner: 0.45, jitter: 0.55 },
      },
    },
  });

  const shockSize = (u: number): number => R * (0.62 + (0.85 + 0.55 * shock) * ease.outCubic(u));
  fx.mesh({
    name: 'shock', at: breakT, geometry: 'ring3', dur: 0.6, pos: [0, 0, 0.06], count: 1, variation: 0,
    size: shockSize, erode: (u) => 0.95 * ease.inCubic(clamp01((u - 0.45) / 0.55)),
    color: 'primary', color2: 'core', color3: 'accent', rim: 0.85, emissive: 0.55,
    alpha: flat ? 1 : keys([0, 0.55], [0.12, 1], [0.55, 0.85], [1, 0]),
    fallback: {
      shape: ring,
      spec: {
        name: 'shock', space: 'ground', pos: [0, 0], size: (u) => shockSize(u) / 0.9,
        color: 'primary', color2: 'core', glow: 0.7,
        alpha: keys([0, 0.6], [0.12, 1], [0.6, 0.8], [1, 0]), p: { radius: 0.9, width: 0.14 },
      },
    },
  });

  // A bright burst of light at the breach, part of the shock: a soft glow in soft themes and a solid spiky star in
  // the flat ones, where an alpha gradient would dither.
  if (flat) {
    fx.shape(burst, {
      name: 'shock', at: breakT, dur: 0.26, pos: [0, R * 0.5],
      size: (u) => R * (0.85 + 0.95 * ease.outCubic(clamp01(u / 0.45))) * (1 - ease.smooth(clamp01((u - 0.45) / 0.55))),
      color: 'core', color2: 'primary', glow: 0.7, alpha: 1,
      p: { radius: 0.95, spikes: 11, sharp: 1.6, inner: 0.28, jitter: 0.5 },
    });
  } else {
    fx.shape(glow, {
      name: 'shock', at: breakT, dur: 0.24, pos: [0, R * 0.5], size: R * 1.6,
      color: 'core', color2: 'primary', glow: 1, alpha: keys([0, 0.85], [0.35, 0.45], [1, 0]), p: { radius: 1, power: 1.8 },
    });
  }
  const tail = Math.max(0.34, DURATION - breakT - 0.04);
  fx.field({
    name: 'motes', sprite: 'mote', at: breakT, count: Math.max(12, Math.round(motes * fx.intensity)),
    life: [Math.min(0.5, tail * 0.6), tail], from3d: { shape: 'sphere', r: R * 0.8, at: [0, R * 0.46, 0] },
    speed: [0.7 * shardScale, 2.6 * shardScale], drag: 1.5, gravity: 0.65,
    size: [0.055 * shardScale, 0.105 * shardScale], sizeOver: fall(0.28), alphaOver: fall(0.22),
    color: ['core', 'primary', 'accent', 'secondary'], glow: 0.9,
  });
  fx.field({
    name: 'sparks', sprite: 'spark', at: breakT, count: Math.max(8, Math.round(sparks * fx.intensity)),
    life: [0.2, Math.min(0.5, tail)],
    from3d: { shape: 'sphere', r: R * 0.62, at: [0, R * 0.46, 0] },
    speed: [2.2 * shardScale, 5.0 * shardScale], drag: 2.7, gravity: 2.8,
    size: [0.045 * shardScale, 0.085 * shardScale], aspect: [2.4, 4.2], rot: 'velocity',
    sizeOver: fall(0.3), alphaOver: fall(0.3),
    color: ['core', 'primary', 'accent'], glow: 1,
  });

  // ---- Sound and camera feel. Each front whooshes in and thuds on the ward; the rupture booms.
  fx.sound('whoosh', { at: 0.02, volume: 0.5, pitch: 1.1 });
  for (let i = 0; i < hits.length - 1; i += 1) {
    fx.sound('hit', { at: hits[i] as number, volume: 0.42, pitch: 1.2 + 0.1 * i });
  }
  fx.sound('shield', { at: breakT, volume: 0.72, pitch: 0.95 });
  fx.sound('boom', { at: breakT, volume: 0.8, pitch: 0.9 });
  fx.sound('whoosh', { at: breakT, volume: 0.45, pitch: 0.85 });
  if (!calm) {
    for (const h of hits) fx.feel({ at: h, shake: 0.05 });
    fx.feel({ at: breakT, shake: 0.16, zoom: 0.02, hitstop: 18 });
  }
}

export default defineEffect({
  id: 'shield.sonic-ward-break',
  title: 'Sonic ward break',
  category: 'shield',
  use: 'Play at a shielded character or a magical ward when a burst of visible sound fronts strikes it and ruptures the barrier.',
  find: {
    en: ['sound waves break magical barrier', 'sonic shield break', 'sound wave hits barrier', 'sonic ward shatter', 'resonance breaks ward', 'acoustic pulse breaks shield', 'voice breaks magic barrier'],
    zh: ['声波打破魔法屏障', '音波击碎护盾', '声波击碎魔法屏障', '音浪震破护盾', '声波破盾'],
  },
  events: ['shield.break'],
  timing: 'once',
  duration: DURATION,
  extent: 2.65,
  extentMax: 3.8,
  center: [-0.55, 0.85],
  kind: 'rings',
  objects: ['ward'],
  params: {
    radius: { default: 1.1, min: 0.75, max: 1.6, about: 'Radius of the magic ward dome in units.' },
    waves: { default: 3, min: 1, max: 4, about: 'Number of sound wave fronts that strike the ward.' },
    speed: { default: 5, min: 3.4, max: 7, about: 'Travel speed of the sound fronts in units per second.' },
    crest: { default: 1, min: 0.5, max: 2, about: 'Thickness of the crest, echo arcs and ward markings.' },
    echoes: { default: 2, min: 0, max: 3, about: 'Echo arcs trailing each sound front; 0 for a single crest.' },
    shards: { default: 32, min: 12, max: 60, about: 'Ward shards the barrier breaks into.' },
    motes: { default: 150, min: 40, max: 340, about: 'Glowing ward motes scattered as it breaks.' },
    sparks: { default: 46, min: 16, max: 90, about: 'Sonic sparks thrown off at the rupture.' },
    shock: { default: 1, min: 0.5, max: 1.6, about: 'Reach of the ground shock ring bursting from the ward base.' },
  },
  variants: {
    mini: {
      about: 'A small quick ward broken by two sound fronts with few shards, for a lightweight shield pop.',
      params: { radius: 0.78, waves: 2, shards: 16, motes: 80, sparks: 26 }, scale: 0.85,
    },
    fortress: {
      about: 'A huge thick ward broken by four sonic fronts and a wide ground shock, for a boss barrier.',
      colors: ['#8fd3ff', '#3f6fe0', '#e7f6ff'],
      params: { radius: 1.5, waves: 4, shards: 55, motes: 300, sparks: 80, shock: 1.4 },
    },
    golden: {
      about: 'A radiant golden ward ringing with three echo arcs, for a holy or royal barrier.',
      colors: ['#ffd45e', '#c98a1e', '#fff6d2'],
      params: { waves: 3, echoes: 3, shock: 1.2, crest: 1.2 },
    },
    silent: {
      about: 'A quiet broad single-crest break with two sound waves and few shards, for a subtle barrier fall.',
      params: { echoes: 0, waves: 2, crest: 1.8, shards: 20, motes: 100 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
