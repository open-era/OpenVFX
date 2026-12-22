import { clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, disc, glow, ring } from '../../shapes/basic.ts';

type Params = 'height' | 'width' | 'erupt' | 'spray' | 'spread' | 'mist' | 'sharp' | 'chips';

const UP = Math.PI / 2;
const DURATION = 2.4;
/** Absolute second the frozen column starts to collapse. */
const COLLAPSE = 1.92;
/** Seconds for the water jet to freeze into the ice column. */
const FREEZE = 0.16;
/** Seconds for the frozen column to shrink away into chips. */
const FALL = 0.34;

type Pt = [number, number];

/** Pointed crystal silhouette standing on y = 0: jagged sides narrowing to an off-centre tip. */
function crystalOutline(height: number, width: number, sharpness: number, phase: number): Pt[] {
  const exponent = 0.55 + 0.8 * sharpness;
  const ts = [0, 0.13, 0.24, 0.37, 0.48, 0.6, 0.7, 0.81, 0.9];
  const side = (sign: number, ph: number): Pt[] => ts.map((t, i) => {
    const jag = i === 0 ? 1.04 : (i % 2 ? 0.84 : 1.04) * (1 + 0.07 * Math.sin(ph * 2.6 + i * 1.9));
    const x = Math.max(0.04 * width, width * Math.pow(1 - t, exponent) * jag);
    return [sign * x, t * height] as Pt;
  });
  const right = side(1, phase);
  const left = side(-1, phase + 1.7);
  const tip: Pt = [width * (0.08 + 0.1 * Math.sin(phase * 2.2)), height];
  const out: Pt[] = [left[0]!];
  for (const p of right) out.push(p);
  out.push(tip);
  for (let i = left.length - 1; i >= 1; i -= 1) out.push(left[i]!);
  return out;
}

/** Wavy water column with a bulging, flared crown standing on y = 0. */
function jetOutline(height: number, width: number, phase: number): Pt[] {
  const wob = (i: number, s: number): number => 1 + 0.08 * Math.sin(phase * 2.4 + i * 1.6 + s);
  const right: Pt[] = [
    [0.84 * width, 0], [1.02 * width * wob(1, 0), 0.13 * height], [0.85 * width * wob(2, 0), 0.27 * height],
    [1.12 * width * wob(3, 0), 0.42 * height], [0.9 * width * wob(4, 0), 0.56 * height],
    [1.18 * width * wob(5, 0), 0.72 * height], [1.04 * width, 0.86 * height], [0.64 * width, 0.96 * height],
  ];
  const left: Pt[] = [
    [-0.84 * width, 0], [-1.02 * width * wob(1, 1), 0.12 * height], [-0.84 * width * wob(2, 1), 0.26 * height],
    [-1.1 * width * wob(3, 1), 0.4 * height], [-0.88 * width * wob(4, 1), 0.55 * height],
    [-1.15 * width * wob(5, 1), 0.71 * height], [-1.02 * width, 0.85 * height], [-0.62 * width, 0.955 * height],
  ];
  const peak: Pt = [0.05 * width * Math.sin(phase * 3.1), 1.015 * height];
  const out: Pt[] = [left[0]!];
  for (const p of right) out.push(p);
  out.push(peak);
  for (let i = left.length - 1; i >= 1; i -= 1) out.push(left[i]!);
  return out;
}

/** Both full-motion and reduced-motion versions share one builder. */
function make(fx: Fx<Params>, calm: boolean): void {
  const height = fx.p.height;
  const width = fx.p.width;
  const erupt = fx.p.erupt;
  const sprayCount = fx.p.spray;
  const spread = fx.p.spread;
  const mistCount = fx.p.mist;
  const sharp = fx.p.sharp;
  const chipCount = fx.p.chips;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const phase = fx.rand.next();
  const baseRot = 0.22 + fx.rand.next() * 0.42;
  const speedK = k * (calm ? 0.72 : 1);

  const tF = erupt;
  const tC = COLLAPSE;
  const spikeEnd = tC + FALL;
  const spikeDur = spikeEnd - tF;
  const groundR = 0.5 + 0.2 * height;
  const patchR = groundR * 0.58;

  // ---- Solid geometry built from the declared shape parameters -------------------------
  const jetMain = {
    kind: 'extrude' as const, outline: jetOutline(height, width, phase + 2.1), depth: width * 1.15,
  };
  const jetCross = {
    kind: 'extrude' as const, outline: jetOutline(height, width * 0.72, phase + 3.4), depth: width * 0.85,
  };
  const spikeMain = {
    kind: 'extrude' as const, outline: crystalOutline(height, width, sharp, phase), depth: width * 1.05,
  };
  const spikeCross = {
    kind: 'extrude' as const, outline: crystalOutline(height, width * 0.72, sharp, phase + 0.9), depth: width * 0.8,
  };

  // ---- 1. Ground contact: pressure ripple at eruption and frost burst at the freeze -------
  const ringDur = Math.max(0.34, tF + 0.14);
  fx.shape(ring, {
    name: 'pool', space: 'ground', at: 0, dur: ringDur, pos: [0, 0],
    size: (u: number) => groundR
      * (0.34 + 0.66 * ease.outCubic(clamp01(u / 0.3))) * (1 - ease.in(clamp01((u - 0.66) / 0.34))),
    color: 'accent', color2: 'core', color3: 'primary',
    glow: soft ? 0.45 : 0,
    alpha: flat ? 1 : keys([0, 0.9], [0.5, 0.75], [1, 0]),
    p: {
      radius: ramp(0.28, 0.86, ease.outCubic),
      width: keys([0, 0.16], [0.14, 0.14], [0.78, 0.07], [1, 0]),
      bloom: soft ? 1 : 0,
    },
  });
  fx.shape(ring, {
    name: 'pool', space: 'ground', at: tF, dur: 0.56, pos: [0, 0],
    size: (u: number) => groundR
      * (0.22 + 0.78 * ease.outCubic(clamp01(u / 0.28))) * (1 - ease.in(clamp01((u - 0.6) / 0.4))),
    color: 'core', color2: 'accent', color3: 'primary',
    glow: soft ? 0.55 : 0,
    alpha: flat ? 1 : keys([0, 0.95], [0.4, 0.8], [1, 0]),
    p: {
      radius: ramp(0.24, 0.88, ease.outCubic),
      width: keys([0, 0.24], [0.2, 0.18], [0.75, 0.08], [1, 0]),
      bloom: soft ? 1 : 0,
    },
  });
  const patchDur = DURATION - 0.1 - tF;
  fx.shape(disc, {
    name: 'pool', space: 'ground', at: tF, dur: patchDur, pos: [0, 0],
    size: (u: number) => {
      const t = u * patchDur;
      const grow = ease.outCubic(clamp01(t / 0.2));
      const shrink = 1 - ease.in(clamp01((t - (patchDur - 0.36)) / 0.36));
      return patchR * grow * shrink;
    },
    color: 'secondary', color2: 'primary', color3: 'core',
    glow: soft ? 0.25 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.06, 0.85], [0.55, 0.65], [1, 0]),
    p: { radius: 0.86, hole: -0.1, bloom: soft ? 1 : 0 },
  });

  // ---- 2. Upward water jet: two crossed real solids shooting up from the vent -------------
  const jetDur = tF + 0.14;
  const jetSize = (u: number): number => {
    const t = u * jetDur;
    const rise = 0.05 + 0.95 * ease.outCubic(clamp01(t / Math.max(0.12, tF * 0.86)));
    return rise * (1 - ease.in(clamp01((t - tF) / 0.14)));
  };
  fx.mesh({
    name: 'jet', at: 0, dur: jetDur, geometry: jetMain, size: jetSize, count: 1, variation: 0,
    color: 'core', color2: 'primary', color3: 'accent', rim: 0.5, emissive: soft ? 0.34 : 0.14,
    rot: baseRot, fallback: 'none',
  });
  fx.mesh({
    name: 'jet', at: 0, dur: jetDur, geometry: jetCross, size: jetSize, count: 1, variation: 0,
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.5, emissive: soft ? 0.26 : 0.1,
    rot: baseRot + Math.PI / 2 + 0.18, fallback: 'none',
  });

  // ---- 3. Frozen ice column: the jet flash-freezes into one pointed crystal ---------------
  const spikeSize = (u: number): number => {
    const t = u * spikeDur;
    const grow = ease.outCubic(clamp01(t / FREEZE));
    const collapse = 1 - ease.in(clamp01((t - (tC - tF)) / FALL));
    return grow * collapse;
  };
  fx.mesh({
    name: 'spike', at: tF, dur: spikeDur, geometry: spikeMain, size: spikeSize, count: 1, variation: 0,
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.68, emissive: soft ? 0.16 : 0.05,
    rot: baseRot, fallback: 'none',
  });
  fx.mesh({
    name: 'spike', at: tF, dur: spikeDur, geometry: spikeCross, size: spikeSize, count: 1, variation: 0,
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.62, emissive: soft ? 0.14 : 0.05,
    rot: baseRot + Math.PI / 2 + 0.16, fallback: 'none',
  });

  // ---- 4. Water spray flung upward and out from the whole jet (3D cone, 2D fan) ----------
  fx.sprites({
    name: 'spray', sprite: 'drop', at: 0, dur: tF + 0.8,
    count: Math.max(8, Math.round(sprayCount * n)), emit: tF,
    life: [0.38, 0.72],
    from: { shape: 'box', w: width * 1.5, h: height * 0.58, at: [0, height * 0.4] },
    flight: {
      from3d: { shape: 'sphere', at: [0, height * 0.42, 0], r: Math.max(width * 1.2, height * 0.24) },
      tilt: 0.35, dragZ: 0.7, flowZ: 0.2,
    },
    dir: UP, spread,
    speed: [1.6 * speedK, 3.6 * speedK],
    gravity: 4.6,
    drag: 0.55,
    size: [0.065 * k, 0.12 * k],
    sizeOver: keys([0, 0.55], [0.14, 1], [0.7, 0.82], [1, 0]),
    alphaOver: keys([0, 0.4], [0.1, 1], [0.7, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.6 : 0,
  });

  // ---- 5. Ice chips knocked off when the jet freezes -------------------------------------
  fx.sprites({
    name: 'chips', sprite: 'shard', at: tF, dur: 0.86,
    count: Math.max(4, Math.round(chipCount * n)), emit: 0.12,
    life: [0.34, 0.66],
    from: { shape: 'box', w: width * 1.5, h: height * 0.6, at: [0, height * 0.46] },
    flight: {
      from3d: { shape: 'sphere', at: [0, height * 0.46, 0], r: Math.max(width * 1.4, height * 0.3) },
      tilt: 0.3, dragZ: 1.0, flowZ: 0.18,
    },
    speed: [0.7 * speedK, 2.0 * speedK],
    gravity: 5.5,
    drag: 1.3,
    spin: calm ? [-3, 3] : [-7, 7],
    size: [0.048 * k, 0.095 * k],
    aspect: [1.3, 2.3],
    sizeOver: keys([0, 0.55], [0.14, 1], [0.7, 0.82], [1, 0]),
    alphaOver: keys([0, 0.5], [0.08, 1], [0.7, 0.85], [1, 0]),
    color: ['core', 'accent', 'secondary'],
    glow: soft ? 0.35 : 0,
  });

  // ---- 6. Ice chips and frost thrown out as the frozen column collapses -------------------
  fx.sprites({
    name: 'chips', sprite: 'shard', at: tC, dur: 0.46,
    count: Math.max(4, Math.round(chipCount * 0.8 * n)), emit: 0.05,
    life: [0.2, 0.38],
    from: { shape: 'box', w: width * 1.5, h: height * 0.42, at: [0, height * 0.24] },
    flight: {
      from3d: { shape: 'sphere', at: [0, height * 0.26, 0], r: width * 1.8 },
      tilt: 0.25, dragZ: 1.1, flowZ: 0.16,
    },
    speed: [0.6 * speedK, 1.9 * speedK],
    gravity: 6,
    drag: 1.4,
    spin: calm ? [-3, 3] : [-8, 8],
    size: [0.045 * k, 0.085 * k],
    aspect: [1.25, 2.2],
    sizeOver: keys([0, 0.6], [0.2, 1], [1, 0]),
    alphaOver: keys([0, 0.6], [0.12, 1], [1, 0]),
    color: ['core', 'secondary', 'accent'],
    glow: soft ? 0.32 : 0,
  });

  // ---- 7. Cold vapour puffs rising and spreading around the vent and column --------------
  const mistAt = 0.05;
  const mistDur = tF + 1.08;
  fx.sprites({
    name: 'mist', sprite: 'puff', at: mistAt, dur: mistDur,
    count: Math.max(3, Math.round(mistCount * n)), emit: tF + 0.06,
    life: [0.5, 1.0],
    from: { shape: 'box', w: width * 2.2, h: 0.3, at: [0, 0.22] },
    flight: {
      from3d: { shape: 'sphere', at: [0, 0.26, 0], r: width * 1.3 },
      tilt: 0.4, dragZ: 1.0, flowZ: 0.22,
    },
    dir: UP, spread: 1.15,
    speed: [0.45 * speedK, 1.6 * speedK],
    gravity: -0.55,
    drag: 1.35,
    size: [0.1 * k, 0.22 * k],
    sizeOver: keys([0, 0.35], [0.18, 1], [0.62, 1.22], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 0.85], [0.55, 0.6], [1, 0]),
    color: ['secondary', 'primary', 'core'],
    glow: soft ? 0.24 : 0,
  });

  // ---- 8. Freeze glint: a bright burst and soft light as the column locks solid -----------
  const glintR = 0.5 + 0.24 * height;
  if (soft) {
    fx.shape(glow, {
      name: 'glint', at: tF, dur: 0.5, pos: [0, height * 0.62, 0],
      size: (u: number) => glintR
        * (0.45 + 0.55 * ease.outCubic(clamp01(u / 0.22))) * (1 - ease.in(clamp01((u - 0.45) / 0.55))),
      color: 'accent', color2: 'core', color3: 'primary',
      glow: 1, alpha: keys([0, 0.85], [0.2, 0.7], [0.6, 0.42], [1, 0]),
      p: { radius: 0.95, power: 2 },
    });
  }
  fx.shape(burst, {
    name: 'glint', at: tF, dur: 0.46, pos: [0, height * 0.62, 0], rot: baseRot * 0.5,
    size: (u: number) => glintR
      * ease.outExpo(clamp01(u / 0.3)) * (1 - ease.in(clamp01((u - 0.5) / 0.5))),
    color: 'core', color2: 'accent', color3: 'primary',
    glow: soft ? 0.75 : 0,
    alpha: flat ? 1 : keys([0, 1], [0.3, 1], [0.7, 0.8], [1, 0]),
    p: { radius: 0.9, spikes: 8, sharp: 2.1, inner: 0.15, jitter: 0.42 },
  });
  fx.light({
    name: 'glint', at: tF, dur: 0.6, pos: [0, height * 0.62, 0],
    color: 'accent',
    intensity: keys([0, 0.1], [0.08, 1], [0.5, 0.5], [1, 0]),
    radius: 2.2 + 0.5 * height,
  });

  // ---- Sound, feel and the moment the spike locks frozen ----------------------------------
  fx.sound('water', { volume: 0.42, pitch: 0.86 });
  fx.sound('hiss', { at: tF, volume: 0.62, pitch: 1.22 });
  fx.sound('chime', { at: tF + 0.04, volume: 0.3, pitch: 1.52 });
  fx.sound('pop', { at: tC, volume: 0.34, pitch: 0.9 });
  fx.feel({ at: 0, shake: 0.05 });
  fx.feel({ at: tF, shake: 0.16 });
  fx.signal('frozen', tF);
}

export default defineEffect({
  id: 'ice.frozen-geyser',
  title: 'Frozen geyser',
  category: 'ice',
  use: 'Play on the ground where a vent jets water upward and flash-freezes into a single pointed ice column.',
  find: {
    en: ['geyser freezes into ice spike', 'frozen geyser', 'water jet freezes into ice column',
      'erupting water turned to ice', 'geyser ice spike', 'ice column eruption'],
    zh: ['间歇泉冻成冰锥', '喷泉冻结成冰柱', '水柱冻成冰尖', '冰封间歇泉', '喷涌结冰'],
  },
  events: ['spell.cast', 'water.splash'],
  timing: 'once', duration: DURATION,
  extent: 2.4, extentMax: 2.75, center: [0, 1.05],
  kind: 'spray', objects: [], elemental: true, needs: ['light'],
  params: {
    height: { default: 2.3, min: 1.7, max: 2.95, about: 'Height of the water jet and the frozen ice column above the vent.' },
    width: { default: 0.29, min: 0.2, max: 0.4, about: 'Half width of the column at its base.' },
    erupt: { default: 0.55, min: 0.35, max: 0.75, about: 'Seconds the water jet bursts upward before it flash-freezes.' },
    spray: { default: 80, min: 30, max: 130, about: 'Number of water droplets flung off the jet while it erupts.' },
    spread: { default: 0.65, min: 0.4, max: 1, about: 'Angle of the upward spray fan around the jet.' },
    mist: { default: 18, min: 6, max: 28, about: 'Number of cold vapour puffs rising around the vent.' },
    sharp: { default: 0.7, min: 0.45, max: 0.9, about: 'How slender the frozen column narrows toward its point.' },
    chips: { default: 22, min: 8, max: 38, about: 'Number of ice chips knocked off when the column freezes and collapses.' },
  },
  variants: {
    glacier: {
      about: 'A tall wide column with a long eruption and heavy freezing vapour for a big cold spell.',
      params: { height: 2.85, width: 0.39, erupt: 0.72, spray: 112, spread: 0.9, mist: 26, sharp: 0.78, chips: 30 },
      colors: ['#9fe7ff', '#357fd6', '#f4ffff'],
      speed: 0.86,
      parts: { mist: { density: 1.35, size: 1.2 } },
    },
    snap: {
      about: 'A narrow needle of ice that freezes almost at once and bursts into many chips.',
      params: { height: 2.4, width: 0.22, erupt: 0.36, spray: 60, spread: 0.46, mist: 8, sharp: 0.88, chips: 36 },
      colors: ['#d9fbff', '#65c9f2', '#ffffff'],
      speed: 1.16,
      parts: { spray: { density: 0.7 }, mist: { opacity: 0.7 } },
    },
    mini: {
      about: 'A small quick icy spout for tight spaces and small hits.',
      params: { height: 1.7, width: 0.22, erupt: 0.41, spray: 34, spread: 0.47, mist: 7, sharp: 0.64, chips: 12 },
      speed: 1.1,
      parts: { mist: { opacity: 0.75 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
