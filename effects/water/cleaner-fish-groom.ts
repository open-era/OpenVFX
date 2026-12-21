import { defineEffect, fade, TAU, type Fx, type Vec3 } from '../../core/index.ts';
import { cleanerFish, hostDorsal, hostFin, hostFlank, hostTail, seabedPool } from '../../shapes/cleaner-fish-groom.ts';

type Params = 'count' | 'hostSize' | 'cleanerSize' | 'orbit' | 'depth' | 'wag' | 'pecks' | 'nibbles' | 'bubbles';

// The host fish holds station above the seabed at x = BX, body centre y = BY.
const BX = -0.2;
const BY = 1.44;

// Endings: shapes shrink away within 72% of the release; particles shrink away within a third of it.
const closeFish = { size: (v: number) => Math.max(0, 1 - v / 0.58) ** 1.4 };
const closeMotes = { size: (v: number) => Math.max(0, 1 - v * 3.2) };

/** Builds both the full loop and its calm reduced-motion version. Every motion is periodic in 1. */
function groom(fx: Fx<Params>, calm: boolean): void {
  const { count, hostSize, cleanerSize, orbit, depth, wag, pecks, nibbles, bubbles } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const dur = fx.duration;
  const s = hostSize;
  const unit = 0.55 + 0.45 * s;
  const beatPhase = fx.rand.range(0, TAU);
  const sheenPhase = fx.rand.range(0, TAU);
  const seabedPhase = fx.rand.next();
  const wagK = (calm ? 0.4 : 1) * wag;

  // 1. The host fish: forked tail and spiny dorsal fin behind the body, the body at mid depth, near pectoral fin in front.
  fx.shape(hostTail, {
    name: 'hostFish', dur, close: closeFish,
    pos: [BX - 1.561 * s, BY - 0.01 * s, -0.14 * s], size: [0.55 * s, 0.7 * s],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.06,
    p: { sway: (u) => 0.22 * wagK * Math.sin(TAU * 3 * u + beatPhase) },
  });
  fx.shape(hostDorsal, {
    name: 'hostFish', dur, close: closeFish,
    pos: [BX - 0.04 * s, BY + 0.55 * s, -0.15 * s], size: [0.6 * s, 0.26 * s], facing: [0, 0.42, 0.91],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.06,
    p: { sway: (u) => 0.5 * wagK * Math.sin(TAU * 3 * u + beatPhase + 0.7) },
  });
  fx.shape(hostFlank, {
    name: 'hostFish', dur, close: closeFish,
    pos: [BX, BY, 0], rot: (u) => 0.025 * Math.sin(TAU * u + beatPhase),
    size: [1.16 * s, 0.62 * s], color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.06,
    p: {
      sheen: (u) => 0.86 * Math.sin(TAU * u + sheenPhase),
      breath: (u) => Math.sin(TAU * 2 * u + beatPhase),
    },
  });
  fx.shape(hostFin, {
    name: 'hostFish', dur, close: closeFish,
    pos: [BX + 0.16 * s, BY - 0.1 * s, 0.22 * s], size: [0.46 * s, 0.32 * s], facing: [0, 0.3, 0.95],
    rot: (u) => 0.2 * wagK * Math.sin(TAU * 4 * u + beatPhase * 0.5),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.06,
    p: { fan: (u) => 0.45 + 0.45 * Math.sin(TAU * 4 * u + beatPhase) },
  });

  // 2. The cleaner fish: each circles the host at its own lane, depth swing, pace and nibble rhythm.
  const n = Math.max(2, Math.round(count));
  const peckN = Math.max(1, Math.round(pecks));
  const turnsList = [1, 2, 1, 1, 2, 1, 2, 1];
  for (let i = 0; i < n; i += 1) {
    const dir = fx.rand.sign();
    const phase = fx.rand.range(0, TAU);
    const zeta = fx.rand.range(0, TAU);
    const pPhase = fx.rand.range(0, TAU);
    const turns = turnsList[i % turnsList.length] ?? 1;
    const rx = (1.15 + fx.rand.range(-0.06, 0.12)) * s * orbit;
    const ry = (0.7 + fx.rand.range(-0.08, 0.1)) * s * orbit * (calm ? 0.6 : 1);
    const yc = BY + fx.rand.range(-0.1, 0.1) * s;
    const z0 = (0.3 + fx.rand.range(-0.04, 0.08)) * s;
    const depthK = depth * (calm ? 0.45 : 1);
    const zAmp = depthK * fx.rand.range(0.8, 1.1) * s;
    const fishK = cleanerSize * k;
    const swing = (u: number): number => Math.sin(phase + dir * TAU * turns * u + zeta);
    const point = (u: number): Vec3 => {
      const a = phase + dir * TAU * turns * u;
      const peck = 0.5 + 0.5 * Math.cos(peckN * a + pPhase);
      const near = Math.sin(a + zeta);
      const pull = (1 - 0.16 * peck) * (1 + 0.14 * depthK * near);
      return [
        BX + 0.06 * s + rx * pull * Math.cos(a),
        yc + ry * pull * Math.sin(a) + 0.035 * s * Math.sin(2 * a + zeta),
        z0 + zAmp * near,
      ];
    };
    const heading = (u: number): number => {
      const e = 0.004;
      const [ax, ay] = point(u - e);
      const [bx, by] = point(u + e);
      return Math.atan2(by - ay, bx - ax);
    };
    // Fish that come toward the viewer draw a little larger, as perspective would.
    const swim = (u: number): number => 1 + 0.3 * depthK * swing(u);
    fx.shape(cleanerFish, {
      name: 'cleaners', dur, close: closeFish,
      pos: point, rot: heading,
      size: [u => 0.44 * fishK * swim(u), u => 0.34 * fishK * swim(u)],
      color: 'accent', color2: 'primary', color3: 'core', glow: 0.12,
      p: {
        bend: dir * (0.18 + 0.04 * Math.sin(phase)),
        beat: (u) => (calm ? 0.2 : 0.55) * Math.sin(TAU * 8 * u + pPhase),
        fin: (u) => 0.35 + 0.35 * Math.sin(TAU * 8 * u + pPhase + 1.2),
      },
    });
  }

  // 3. Parasites and skin specks flicked off the flank, drifting in three dimensions.
  const nNib = Math.round(nibbles * k);
  if (nNib > 0) {
    fx.field({
      name: 'nibbles', sprite: 'spark', dur, close: closeMotes,
      count: nNib, emit: dur, life: [0.75, 1.5],
      from: { shape: 'box', w: 1.9 * s, h: 0.82 * s, at: [BX, BY] },
      from3d: { shape: 'box', w: 1.9 * s, h: 0.82 * s, d: 0.62 * s, at: [BX, BY, 0.1 * s] },
      speed: [0.12, 0.5], gravity: -0.35, drag: 0.9,
      flow: { strength: 0.22, scale: 0.55, scroll: 0.8, z: 0.06 },
      size: [0.032 * k, 0.062 * k], sizeOver: (u) => 0.7 + 0.3 * Math.sin(Math.PI * u),
      aspect: [1.2, 2], spin: [-1.6, 1.6],
      color: ['core', 'accent', 'primary'], alphaOver: fade(0.12, 0.45), glow: 0.8,
    });
  }

  // 4. Bubbles released by the cleaning, rising and swaying in depth.
  const nBub = Math.round(bubbles * k);
  if (nBub > 0) {
    fx.field({
      name: 'bubbles', sprite: 'mote', dur, close: closeMotes,
      count: nBub, emit: dur, life: [0.6, 1],
      from: { shape: 'box', w: 1.5 * s, h: 0.72 * s, at: [BX + 0.05, BY] },
      from3d: { shape: 'box', w: 1.5 * s, h: 0.72 * s, d: 0.5 * s, at: [BX + 0.05, BY, 0.16 * s] },
      speed: [0.1, 0.34], gravity: -2.6, drag: 3,
      flow: { strength: 0.18, scale: 0.5, scroll: 0.7, z: 0.06 },
      size: [0.038 * k, 0.075 * k], sizeOver: (u) => 0.7 + 0.3 * Math.sin(Math.PI * u),
      aspect: [1, 1.15],
      color: ['core', 'primary', 'accent'], alphaOver: fade(0.1, 0.4), glow: 0.6,
    });
  }

  // 5. The shadow pool and breathing ripple rings on the seabed under the hovering pair.
  fx.shape(seabedPool, {
    name: 'seabed', space: 'ground', dur, close: closeFish,
    pos: [BX - 0.05, 0], size: [1.95 * unit, 1.05 * unit],
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0.08,
    p: { scale: Math.sqrt(unit), shadow: 1, ripple: 0.72, phase: seabedPhase },
  });

  fx.sound('water', { loop: true, volume: 0.24, pitch: 1.02 });
  fx.sound('bubble', { at: 0.5, volume: 0.16, pitch: 1.12 });
  fx.sound('bubble', { at: 2, volume: 0.12, pitch: 1.28 });
}

export default defineEffect({
  id: 'water.cleaner-fish-groom',
  title: 'Cleaner fish grooming',
  category: 'water',
  use: 'Place over a reef cleaning station or on a regenerating character when small blue cleaner fish circle a larger host fish, picking off parasites and releasing bubbles.',
  find: {
    en: ['blue fish cleaning larger fish', 'cleaner fish grooming a big fish', 'symbiotic reef cleaning station', 'small wrasse picking parasites off fish', 'cleaner fish circling host'],
    zh: ['蓝色清洁鱼为大鱼清洁', '清洁鱼清理大鱼身上的寄生虫', '礁石清洁站', '小鱼给大鱼清理', '共生清洁鱼群'],
  },
  events: ['buff.regen'],
  timing: 'loop',
  duration: 3,
  release: 0.7,
  extent: 2.05,
  extentMax: 2.65,
  center: [-0.25, 1.2],
  kind: 'flock',
  objects: ['hostFish'],
  elemental: true,
  params: {
    count: { default: 4, min: 2, max: 6, about: 'Number of blue cleaner fish circling the host.' },
    hostSize: { default: 1, min: 0.82, max: 1.16, about: 'Scale of the larger host fish.' },
    cleanerSize: { default: 1, min: 0.72, max: 1.3, about: 'Size of each cleaner fish.' },
    orbit: { default: 1, min: 0.72, max: 1.26, about: 'How far the cleaners circle out from the host fish.' },
    depth: { default: 0.38, min: 0.12, max: 0.55, about: 'How far the cleaners swing toward and away from the viewer.' },
    wag: { default: 1, min: 0.4, max: 1.5, about: 'Beat of the host tail and flutter of its fins.' },
    pecks: { default: 2, min: 1, max: 3, about: 'Darting nibble passes each cleaner makes per orbit.' },
    nibbles: { default: 72, min: 30, max: 150, about: 'Parasites and skin specks flicked off the flank per cycle.' },
    bubbles: { default: 54, min: 18, max: 96, about: 'Bubbles rising from the cleaning per cycle.' },
  },
  variants: {
    reefSchool: {
      about: 'A busy sunlit reef station with a full school of brighter cleaner fish circling closely.',
      colors: ['#38e8ff', '#0f6fd8', '#c8fff4', '#ffffff'],
      params: { count: 6, orbit: 1.18, cleanerSize: 1.1, pecks: 3, nibbles: 140, bubbles: 84, depth: 0.5 },
    },
    deepWater: {
      about: 'A slow, dim deep-water session with two big cleaner fish and drifting bubbles over dark water.',
      colors: ['#5d7cff', '#162a6e', '#9fe6ff', '#f2f9ff'],
      speed: 0.7,
      params: { count: 2, cleanerSize: 1.28, orbit: 0.82, depth: 0.22, wag: 0.5, pecks: 1, nibbles: 34, bubbles: 64 },
      parts: { seabed: { off: true } },
    },
    feedingFrenzy: {
      about: 'A quick feeding frenzy of many small golden cleaner fish darting tightly around their host.',
      colors: ['#ffc04d', '#d86a1e', '#fff0b8', '#fffdf4'],
      speed: 1.5,
      params: { count: 6, cleanerSize: 0.76, orbit: 0.8, depth: 0.5, pecks: 3, nibbles: 150, bubbles: 24, wag: 1.4 },
    },
  },
  build(fx) { groom(fx, false); },
  reduced(fx) { groom(fx, true); },
});
