import { clamp01, defineEffect, ease, fade, keys, lerp } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { cadencePlinth, cadenceRing, cadenceShards } from '../../shapes/arcane-cadence-bloom-resolve.ts';

type Params =
  | 'edgeSoftness'
  | 'shardCount'
  | 'roundSpeed'
  | 'bloomReach'
  | 'ringEcho'
  | 'plinthSize'
  | 'arcs'
  | 'chimes';

const DUR = 1.9;

// Solid plinth profiles [radius, height], normalized so the stone stands 1 unit tall on the floor.
const PLINTH_PROFILE: readonly (readonly [number, number])[] = [
  [0, 0], [1.6, 0], [1.79, 0.05], [1.7, 0.14], [1.42, 0.34], [1.34, 0.5],
  [1.36, 0.64], [1.58, 0.74], [1.72, 0.82], [1.66, 0.94], [1.46, 1], [0, 1],
];
const PLINTH_BAND: readonly (readonly [number, number])[] = [
  [1.36, 0.42], [1.43, 0.44], [1.43, 0.56], [1.36, 0.58],
];
const PLINTH_DISH: readonly (readonly [number, number])[] = [
  [0, 0.99], [0.9, 0.99], [1.02, 1.02], [0.98, 1.06], [0.7, 1.09], [0.36, 1.11], [0, 1.12],
];
// Solid tone shard (jagged crystal wedge) and its settled smooth rounded bead, in local units around the origin.
const SHARD_SOLID = {
  kind: 'custom',
  positions: [0.03, -0.03, 0.74, -0.03, 0.04, -0.52, 0.51, 0.103, 0.04, 0.06, 0.395, 0.13,
    -0.416, 0.239, -0.03, -0.312, -0.296, 0.09, 0.18, -0.467, 0],
  indices: [0, 2, 3, 1, 3, 2, 0, 3, 4, 1, 4, 3, 0, 4, 5, 1, 5, 4, 0, 5, 6, 1, 6, 5, 0, 6, 2, 1, 2, 6],
} as const;
const BEAD_SOLID = {
  kind: 'custom',
  positions: [0, 0, -0.5, 0, 0, 0.5, 0.347, 0, -0.36, 0.3, 0.173, -0.36, 0.173, 0.3, -0.36, 0, 0.347, -0.36,
    -0.173, 0.3, -0.36, -0.3, 0.173, -0.36, -0.347, 0, -0.36, -0.3, -0.173, -0.36, -0.173, -0.3, -0.36,
    0, -0.347, -0.36, 0.173, -0.3, -0.36, 0.3, -0.173, -0.36, 0.5, 0, 0, 0.433, 0.25, 0, 0.25, 0.433, 0,
    0, 0.5, 0, -0.25, 0.433, 0, -0.433, 0.25, 0, -0.5, 0, 0, -0.433, -0.25, 0, -0.25, -0.433, 0, 0, -0.5,
    0, 0.25, -0.433, 0, 0.433, -0.25, 0, 0.347, 0, 0.36, 0.3, 0.173, 0.36, 0.173, 0.3, 0.36, 0, 0.347,
    0.36, -0.173, 0.3, 0.36, -0.3, 0.173, 0.36, -0.347, 0, 0.36, -0.3, -0.173, 0.36, -0.173, -0.3, 0.36,
    0, -0.347, 0.36, 0.173, -0.3, 0.36, 0.3, -0.173, 0.36],
  indices: [0, 3, 2, 2, 3, 14, 3, 15, 14, 14, 15, 26, 15, 27, 26, 1, 26, 27, 0, 4, 3, 3, 4, 15, 4, 16, 15, 15,
    16, 27, 16, 28, 27, 1, 27, 28, 0, 5, 4, 4, 5, 16, 5, 17, 16, 16, 17, 28, 17, 29, 28, 1, 28, 29, 0, 6,
    5, 5, 6, 17, 6, 18, 17, 17, 18, 29, 18, 30, 29, 1, 29, 30, 0, 7, 6, 6, 7, 18, 7, 19, 18, 18, 19, 30,
    19, 31, 30, 1, 30, 31, 0, 8, 7, 7, 8, 19, 8, 20, 19, 19, 20, 31, 20, 32, 31, 1, 31, 32, 0, 9, 8, 8,
    9, 20, 9, 21, 20, 20, 21, 32, 21, 33, 32, 1, 32, 33, 0, 10, 9, 9, 10, 21, 10, 22, 21, 21, 22, 33, 22,
    34, 33, 1, 33, 34, 0, 11, 10, 10, 11, 22, 11, 23, 22, 22, 23, 34, 23, 35, 34, 1, 34, 35, 0, 12, 11,
    11, 12, 23, 12, 24, 23, 23, 24, 35, 24, 36, 35, 1, 35, 36, 0, 13, 12, 12, 13, 24, 13, 25, 24, 24, 25,
    36, 25, 37, 36, 1, 36, 37, 0, 2, 13, 13, 2, 25, 2, 14, 25, 25, 14, 37, 14, 26, 37, 1, 37, 26],
} as const;

/** Shared builder for normal and reduced-motion plays. `calm` removes orbital spin, wobble and camera feel. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.bloomReach;
  const softness = fx.p.edgeSoftness;
  const count = Math.round(fx.p.shardCount);
  const roundSpeed = fx.p.roundSpeed;
  const ringGain = fx.p.ringEcho;
  const plinthScale = fx.p.plinthSize;
  const arcGain = fx.p.arcs;
  const chimeCount = fx.p.chimes;
  const k = Math.sqrt(fx.intensity);
  const seed = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const clusterPos: Vec2 = [0, 0.62 * R];
  const plinthPos: Vec2 = [0, -0.52 * R];
  // 3D layout: the solid plinth rests on the floor, the solid shard constellation hovers above it.
  const stoneH = 0.34 * R * plinthScale;
  const clusterHover = clusterPos[1] / Math.sqrt(0.75);
  const spd = Math.max(0.35, Math.min(2.2, roundSpeed));
  const softMax = Math.max(0.12, Math.min(1, softness));
  const extraPlump = Math.max(0, softness - 1);
  const roundAt = (u: number): number =>
    ease.smooth(clamp01((u - 0.06) / (Math.min(0.84, Math.max(0.22, 0.66 / Math.sqrt(spd))) - 0.06))) * softMax;
  const lifeAt = (u: number): number => {
    const v = ease.smooth(clamp01(u / 0.14)) * (1 - ease.smooth(clamp01((u - 0.74) / 0.19)));
    return flat && v < 0.05 ? 0 : v;
  };
  const swellAt = (u: number): number => lerp(0.84, 1.18 + 0.22 * extraPlump, roundAt(u));
  const crystalW = (u: number): number => 1 - ease.smooth(clamp01((roundAt(u) - 0.35) / 0.5));
  const beadW = (u: number): number => ease.smooth(clamp01((roundAt(u) - 0.15) / 0.5));
  // Flat themes swap solid models cleanly without semi-transparent ghosts.
  const solidAlpha = (w: number): number => (flat ? (w > 0.02 ? 1 : 0) : w);
  const countFrac = clamp01((count - 3) / 5);
  const shardR = (0.18 - 0.048 * countFrac) * 1.12 * R;
  const orbit = (u: number): number => 0.46 * R * (0.9 + 0.24 * roundAt(u));
  const orbitTurn = (u: number): number => (calm ? 0.12 : 0.5) * u;

  // Clean open-hold-collapse scale curve so flat themes shrink to zero cleanly before DUR with no ghosts.
  const bodyScale = (u: number): number => {
    if (u >= 0.94) return 0;
    const open = u < 0.14 ? 0.35 + 0.65 * ease.outBack(clamp01(u / 0.14)) : 1;
    const shut = u > 0.78 ? 1 - ease.in(clamp01((u - 0.78) / 0.16)) : 1;
    const v = open * shut;
    return flat && v < 0.18 ? 0 : v;
  };

  // ---- 1. Etched resonant stone plinth anchoring the struck chord beneath the floating cluster.
  if (plinthScale > 0) {
    const pw = 0.86 * R * plinthScale;
    const ph = 0.56 * R * plinthScale;
    const plinthAlpha = flat ? 1 : fade(0.08, 0.24);
    const plinthSize = (u: number): number => stoneH * bodyScale(u);
    // Solid turned pedestal: carved stone body, glowing rune band and top harmonic dish, standing on the floor.
    fx.mesh({
      name: 'plinth', at: 0, dur: 1.76,
      geometry: { kind: 'lathe', profile: PLINTH_PROFILE, segments: 8 },
      pos: [0, 0, 0], size: plinthSize,
      color: 'secondary', color2: 'accent', color3: 'core',
      rim: 0.38, emissive: soft ? 0.14 : 0.04, variation: 0, alpha: plinthAlpha,
      fallback: {
        shape: cadencePlinth,
        spec: {
          name: 'plinth', at: 0, dur: 1.76,
          pos: plinthPos,
          size: [(u: number): number => pw * bodyScale(u), (u: number): number => ph * bodyScale(u)],
          color: 'secondary', color2: 'accent', color3: 'core',
          glow: soft ? 0.42 : 0.05,
          alpha: flat ? 1 : fade(0.08, 0.24),
          p: { round: softness, speed: roundSpeed, solid: flat ? 1 : 0 },
        },
      },
    });
    fx.mesh({
      name: 'plinth', at: 0, dur: 1.76,
      geometry: { kind: 'lathe', profile: PLINTH_BAND, segments: 8 },
      pos: [0, 0, 0], size: plinthSize,
      color: 'accent', color2: 'core', color3: 'secondary',
      rim: 0.5, emissive: soft ? 0.32 : 0.1, variation: 0, alpha: plinthAlpha,
      fallback: 'none',
    });
    fx.mesh({
      name: 'plinth', at: 0, dur: 1.76,
      geometry: { kind: 'lathe', profile: PLINTH_DISH, segments: 10 },
      pos: [0, 0, 0], size: plinthSize,
      color: 'core', color2: 'accent', color3: 'secondary',
      rim: 0.45, emissive: soft ? 0.24 : 0.07, variation: 0, alpha: plinthAlpha,
      fallback: 'none',
    });
  }

  // ---- 2. Expanding faceted-to-smooth harmonic chord ring blooming outward from the struck cluster.
  if (ringGain > 0) {
    const ringSize = R * (0.86 + 0.28 * ringGain);
    fx.shape(cadenceRing, {
      name: 'chordRing',
      at: 0.02,
      dur: 1.56,
      pos: clusterPos,
      size: [ringSize, ringSize * 0.94],
      color: 'secondary',
      color2: 'accent',
      color3: 'core',
      glow: soft ? 0.65 : 0.06,
      alpha: flat ? 1 : fade(0.06, 0.28),
      p: { softness, speed: roundSpeed, solid: flat ? 1 : 0 },
    });
  }

  // ---- 3. Constellation of jagged sound-shards softening and swelling outward into smooth rounded beads.
  const clusterW = 1.08 * R;
  const clusterH = 0.98 * R;
  // Solid crystal shards tumbling in a crown over the plinth, rounding off into smooth placed beads.
  fx.mesh({
    name: 'shards', at: 0, dur: 1.82,
    geometry: SHARD_SOLID, count,
    pos: [0, 0, clusterHover], radius: orbit, rot: orbitTurn, tilt: 0.34,
    spin: calm ? 1.0 : 4.1, variation: 0.12,
    size: (u: number): number => (shardR / 0.52) * lifeAt(u) * swellAt(u) * (0.72 + 0.28 * crystalW(u)),
    color: 'accent', color2: 'primary', color3: 'core',
    rim: 0.62, emissive: soft ? 0.58 : 0.06,
    alpha: (u: number): number => solidAlpha(crystalW(u)),
    fallback: 'none',
  });
  fx.mesh({
    name: 'shards', at: 0, dur: 1.82,
    geometry: BEAD_SOLID, count,
    pos: [0, 0, clusterHover], radius: orbit, rot: orbitTurn,
    spin: calm ? 0.3 : 1.1, variation: 0.12,
    size: (u: number): number => (shardR / 0.5) * lifeAt(u) * swellAt(u) * (0.5 + 0.5 * beadW(u)),
    color: 'primary', color2: 'accent', color3: 'core',
    rim: 0.52, emissive: soft ? 0.5 : 0.05,
    alpha: (u: number): number => solidAlpha(beadW(u)),
    fallback: {
      shape: cadenceShards,
      spec: {
        name: 'shards', at: 0, dur: 1.82,
        pos: clusterPos,
        size: [clusterW, clusterH],
        color: 'primary', color2: 'accent', color3: 'core',
        glow: soft ? 0.62 : 0.06,
        alpha: flat ? 1 : fade(0.06, 0.2),
        p: { count, softness, speed: roundSpeed, seed, calm: calm ? 1 : 0, solid: flat ? 1 : 0 },
      },
    },
  });

  fx.light({
    name: 'shards',
    at: 0.02,
    dur: 1.72,
    pos: clusterPos,
    color: 'primary',
    intensity: (u) => (0.95 * Math.sin(clamp01(u) * Math.PI) ** 0.7) * k,
    radius: R * 2.5,
  });

  // ---- 4. Orbiting harmonic cadence arcs: jagged chord sweeps early that ease into smooth circular loops.
  if (arcGain > 0) {
    const arcBaseW = (0.044 + 0.028 * arcGain) * Math.sqrt(R) * (flat ? Math.sqrt(chunk) * 0.85 : 1);
    const softAmt = clamp01(softness / 1.35);
    for (let i = 0; i < 2; i += 1) {
      const dir = i === 0 ? 1 : -1;
      const startAng = seed * Math.PI * 2 + i * Math.PI + 0.35;
      const rad = R * (0.64 + 0.14 * i);
      const path = (s: number, u: number): Vec3 => {
        const roundT = ease.inOut(clamp01((u * Math.sqrt(roundSpeed)) / 0.72)) * softAmt;
        const sweep = startAng + dir * (s * Math.PI * 1.65 + (calm ? 0.15 : 0.85 * u));
        // Early sharp zigzag chord oscillation eases cleanly into a smooth oval arc.
        const jag = (1 - roundT) * 0.14 * R * Math.sin(s * 18 + i * 2.1);
        const rHere = rad * lerp(0.86, 1.08, roundT) + jag;
        // The arc loops in a plane tilted into depth: its 2D projection stays the same oval sweep.
        return [
          clusterPos[0] + Math.cos(sweep) * rHere * 1.06,
          clusterPos[1] + Math.sin(sweep) * rHere * 0.82,
          Math.cos(sweep) * rHere * 0.52,
        ];
      };
      fx.ribbon({
        name: 'arcs',
        at: 0.04 + 0.06 * i,
        dur: 1.5,
        path,
        head: (u) => ease.outCubic(clamp01(u / 0.48)),
        tail: (u) => ease.in(clamp01((u - 0.36) / 0.56)),
        width: (u) => {
          if (u >= 0.92) return 0;
          const env = Math.sin(clamp01(u / 0.92) * Math.PI);
          return flat && env < 0.22 ? 0 : arcBaseW * env;
        },
        taper: (s) => Math.sin(Math.min(1, s) * Math.PI) ** 0.7,
        color: i === 0 ? ['secondary', 'core', 'accent'] : ['primary', 'core', 'secondary'],
        alpha: (u) => (u >= 0.94 ? 0 : (flat ? 1 : 0.82) * (1 - ease.in(clamp01((u - 0.72) / 0.22)))),
        glow: soft ? 0.9 : 0.08,
        segments: 24,
      });
    }
  }

  // ---- 5. Buoyant rising chime motes and settling acoustic crystal dust under real gravity.
  if (chimeCount > 0) {
    const pScale = Math.sqrt(R / 1.4) * (pix ? 0.8 : 1);
    const riseN = Math.max(2, Math.round(chimeCount * 0.6 * k));
    const dustN = Math.max(2, Math.round(chimeCount * 0.4 * k));
    const sizeCurve = pix ? keys([0, 0.45], [0.2, 1], [0.76, 0.75], [1, 0]) : keys([0, 0.2], [0.22, 1], [0.78, 0.75], [1, 0]);
    const alphaCurve = pix ? undefined : fade(0.12, 0.34);

    fx.sprites({
      name: 'chimes',
      at: 0.08,
      sprite: 'mote',
      count: riseN,
      emit: 0.65,
      life: [0.65, 1.05],
      from: { shape: 'ring', r: 0.62 * R, at: clusterPos },
      flight: { from3d: { shape: 'sphere', at: [0, clusterHover, 0], r: 0.52 * R }, tilt: 0.72, dragZ: 1.4, flowZ: 0.07 },
      dir: Math.PI * 0.5,
      spread: 1.5,
      speed: [0.25 * R, 0.65 * R],
      gravity: -1.6,
      drag: 1.4,
      wobble: calm ? undefined : { amp: 0.07, freq: 2.1 },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.28 * R * p.u,
      size: [0.08 * pScale, 0.145 * pScale],
      sizeOver: sizeCurve,
      alphaOver: alphaCurve,
      color: ['core', 'primary', 'secondary'],
      glow: 0.95,
    });

    fx.sprites({
      name: 'chimes',
      at: 0.02,
      sprite: 'spark',
      count: dustN,
      emit: 0.38,
      life: [0.5, 0.95],
      from: { shape: 'disc', r: 0.52 * R, at: clusterPos },
      flight: { from3d: { shape: 'sphere', at: [0, clusterHover, 0], r: 0.42 * R }, tilt: 0.78, dragZ: 1.6 },
      dir: Math.PI * 0.5,
      spread: Math.PI * 2,
      speed: [0.45 * R, 1.05 * R],
      gravity: 2.6,
      drag: 1.6,
      rot: 'velocity',
      depthOffset: (p) => (p.r[3] - 0.5) * 0.34 * R * p.u,
      size: [0.055 * pScale, 0.095 * pScale],
      aspect: [1.8, 3.2],
      sizeOver: sizeCurve,
      alphaOver: alphaCurve,
      color: ['accent', 'core', 'secondary'],
      glow: 0.9,
    });
  }

  // ---- Audio & subtle struck-chord feel
  fx.sound('sparkle', { at: 0.01, pitch: 1.12, volume: 0.65 });
  fx.sound('heal', { at: 0.32, pitch: 1.04, volume: 0.5 });
  if (!calm) {
    fx.feel({ at: 0.02, shake: 0.045, zoom: 0.02 });
  }
}

export default defineEffect({
  id: 'arcane.cadence-bloom-resolve',
  title: 'Cadence Bloom Resolve',
  category: 'arcane',
  kind: 'rings',
  objects: ['plinth'],
  source: 'cadence-bloom-resolve/ilvarre-shard-rounding',
  use: 'Jagged sound-magic shards hang above an etched stone plinth after a struck chord, softening and swelling into smooth rounded beads as a harmonic bloom resolves.',
  find: {
    en: ['cadence bloom', 'shard rounding', 'sound magic', 'harmonic resolve', 'crystal beads', 'chime spell', 'cleanse bloom', 'tone shards'],
    zh: ['乐句绽放', '音片圆融', '音波魔法', '和声消解', '水晶圆珠', '钟鸣法术', '净化光绽'],
  },
  events: ['debuff.clear', 'charge.release'],
  timing: 'once',
  duration: DUR,
  attack: 0.14,
  extent: 2.3,
  // Stone plinth anchors below while the morphing shard cluster and rising chime motes bloom upward.
  center: [0, 0.42],
  // At bloomReach 2.1, ringEcho 1.8, chimes 42: outer ring and rising chime motes reach ~3.5 from center.
  extentMax: 3.8,
  elemental: true,
  params: {
    edgeSoftness: { default: 1, min: 0.2, max: 1.6, about: 'How completely the sharp shard corners soften and swell into smooth rounded pearls.' },
    shardCount: { default: 6, min: 3, max: 8, about: 'Number of floating harmonic shards in the cluster above the plinth; rounded to a whole number.' },
    roundSpeed: { default: 1, min: 0.4, max: 2, about: 'How swiftly the jagged chord shards smooth into rounded beads during the resolve.' },
    bloomReach: { default: 1.4, min: 0.85, max: 2.1, about: 'Overall spatial spread of the plinth, shard constellation, and resolving bloom, in units.' },
    ringEcho: { default: 1, min: 0, max: 1.8, about: 'Reach and presence of the expanding faceted-to-smooth harmonic chord ring; 0 for none.' },
    plinthSize: { default: 1, min: 0, max: 1.6, about: 'Scale of the etched resonant stone plinth beneath the floating shards; 0 for none.' },
    arcs: { default: 1, min: 0, max: 1.8, about: 'Thickness of the orbiting harmonic cadence ribbons curling around the cluster; 0 for none.' },
    chimes: { default: 18, min: 0, max: 42, about: 'Rising chime motes and falling acoustic crystal flecks released as the chord settles; 0 for none.' },
  },
  variants: {
    ilvarreBlue: {
      about: 'Deep sapphire sound shards above a slate plinth rounding into luminous silver-cyan beads in a classic resolve.',
      colors: ['#3b82f6', '#64748b', '#38bdf8', '#f0f9ff'],
      params: { shardCount: 8, edgeSoftness: 1.35, roundSpeed: 1.15, chimes: 24 },
    },
    chapelGold: {
      about: 'A ceremonial warm gold-and-amber chapel cadence swelling swiftly into a wide luminous halo of rounded pearls.',
      colors: ['#f59e0b', '#92400e', '#fde047', '#fffbeb'],
      params: { bloomReach: 1.75, ringEcho: 1.55, roundSpeed: 1.45, arcs: 1.45, chimes: 30 },
    },
    jaggedStrike: {
      about: 'Raw crimson-and-violet dissonant splinters held razor-sharp with minimal rounding, brisk pace, and intense echo rings.',
      colors: ['#e11d48', '#7c3aed', '#fb7185', '#fff1f2'],
      speed: 1.35,
      params: { edgeSoftness: 0.25, roundSpeed: 0.45, shardCount: 8, ringEcho: 1.65 },
    },
    velvetLull: {
      about: 'Slow, floating lavender-and-teal pearls rounding swiftly with sweeping cadence arcs and no stone plinth.',
      colors: ['#a855f7', '#14b8a6', '#e879f9', '#f5f3ff'],
      speed: 0.72,
      params: { edgeSoftness: 1.55, roundSpeed: 1.85, plinthSize: 0, arcs: 1.6, chimes: 28 },
    },
    pocketChime: {
      about: 'A compact emerald harmonic charm with four tight beads, crisp settling ring, and quiet audio.',
      colors: ['#10b981', '#0f766e', '#6ee7b7', '#ecfdf5'],
      params: { bloomReach: 0.95, shardCount: 4, ringEcho: 0.6, arcs: 0.55, chimes: 8 },
      volume: 0.45,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
