import { bump, clamp01, defineEffect, ease, fade, fall, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { burnerRing, jetNozzle, shockPlume } from '../../shapes/fire-afterburner-flame-ring.ts';

type Param =
  | 'ringDiameter'
  | 'flameLength'
  | 'coreBrightness'
  | 'shockCount'
  | 'holdTime'
  | 'threadCount'
  | 'fallDrift'
  | 'nozzleSize';

const DURATION = 1.48;
const CLEAN_END = 1.38;

/**
 * Afterburner Flame Ring: a display jet's afterburner lights off with Mach shock diamonds and opens
 * a blue-white flame ring behind the tail that holds, then fractures into orange threads drifting down.
 */
function afterburnerRing(fx: Fx<Param>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const n = fx.intensity;
  const k = Math.sqrt(n);

  const {
    ringDiameter: ringD,
    flameLength: flameL,
    coreBrightness: coreB,
    shockCount,
    holdTime: hold,
    threadCount: threads,
    fallDrift: drift,
    nozzleSize: nozK,
  } = fx.p as Record<Param, number>;
  const shocks = Math.round(shockCount);
  const depthSpread = fx.rand.range(0.85, 1.2);

  // Key timeline anchors driven cleanly by holdTime.
  const breakAt = clamp01(0.46 * hold) * 0.90 + 0.16;
  const nozzleX = -0.92 - 0.14 * flameL;
  const nozzleY = 0.20;
  const plumeStart = nozzleX + 0.24 * nozK;
  const plumeHalfW = 0.88 * flameL * k;
  const plumeHalfH = 0.54 * (0.7 + 0.3 * ringD) * k;
  const ringX = plumeStart + 0.96 * flameL * k;
  const ringHalf = 0.90 * ringD * k;

  // Clean envelopes: flat themes shrink/snap to zero before CLEAN_END; soft themes dissolve smoothly.
  const nozDur = Math.min(CLEAN_END, breakAt + 0.48);
  const nozOpen = flat
    ? keys([0, 0.72], [0.06, 1], [0.78, 1], [0.90, 0.30], [0.91, 0])
    : keys([0, 0.75], [0.07, 1], [1, 1]);

  // 1. Convergent-divergent jet exhaust nozzle on the left pointing along +x.
  // Crossed vertical/horizontal body planes plus rear/lip YZ rings form a true 3D tubular nozzle.
  const nozAlpha = flat ? 1 : keys([0, 0.78], [0.06, 0.98], [0.76, 0.94], [1, 0]);
  const nozHeat = keys([0, 0.4], [0.12, clamp01(0.65 + 0.45 * coreB)], [0.72, 0.9], [1, 0.2]);
  for (const facing of ['upright', [0, 1, 0] as Vec3] as const) {
    fx.shape(jetNozzle, {
      name: 'jetNozzle',
      facing,
      at: 0,
      dur: nozDur,
      pos: [nozzleX, nozzleY, 0] as Vec3,
      size: [0.48 * nozK, 0.46 * nozK],
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      alpha: nozAlpha,
      glow: flat ? 0 : facing === 'upright' ? 0.24 : 0.14,
      p: {
        open: nozOpen,
        heat: nozHeat,
      },
    });
  }
  const addNozzleRing = (xOff: number, rBase: number, colors: ['secondary', 'primary', 'secondary'] | ['primary', 'accent', 'core'], width: number): void => {
    fx.ribbon({
      name: 'jetNozzle',
      at: 0,
      dur: nozDur,
      segments: 20,
      path: (s, u): Vec3 => {
        const a = s * TAU;
        const r = rBase * nozK * Math.max(0.01, nozOpen(u));
        return [nozzleX + xOff * nozK * nozOpen(u), nozzleY + Math.sin(a) * r, Math.cos(a) * r];
      },
      head: 1,
      tail: 0,
      width: (u) => width * nozK * Math.max(0.01, nozOpen(u)),
      taper: () => 1,
      color: colors,
      alpha: nozAlpha,
      glow: flat ? 0 : 0.35,
    });
  };
  addNozzleRing(-0.36, 0.312, ['secondary', 'primary', 'secondary'], 0.045);
  addNozzleRing(0.285, 0.202, ['primary', 'accent', 'core'], 0.052);

  // 2. Quick afterburner light-off shock collar snapping open at the nozzle mouth.
  const popDur = calm ? 0.32 : 0.24;
  if (flat) {
    fx.shape(solidRing, {
      name: 'lightoffRing',
      facing: [0.78, 0, 0.62] as Vec3,
      at: 0.01,
      dur: popDur,
      pos: [plumeStart + 0.06, nozzleY, 0] as Vec3,
      size: [0.44 * ringD * k, 0.76 * ringD * k],
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: {
        radius: ramp(0.24, 0.90, ease.outCubic),
        width: ramp(0.20, 0, ease.out),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'lightoffRing',
      facing: [0.78, 0, 0.62] as Vec3,
      at: 0.01,
      dur: popDur,
      pos: [plumeStart + 0.06, nozzleY, 0] as Vec3,
      size: [0.48 * ringD * k, 0.82 * ringD * k],
      color: 'accent',
      color2: 'core',
      alpha: keys([0, 0.92], [0.25, 0.80], [1, 0]),
      glow: 0.88,
      p: {
        radius: ramp(0.20, 0.94, ease.outCubic),
        width: ramp(0.16, 0.02, ease.out),
        bloom: 0.9,
      },
    });
  }

  fx.light({
    name: 'lightoffRing',
    at: 0.01,
    dur: Math.min(CLEAN_END, breakAt + 0.38),
    pos: [lerp(plumeStart, ringX, 0.55), nozzleY],
    color: 'primary',
    radius: 3.4 * (0.7 + 0.3 * flameL),
    intensity: keys([0, 0.6 * coreB], [0.14, (calm ? 1.0 : 1.85) * coreB], [0.68, (calm ? 0.7 : 1.25) * coreB], [1, 0]),
  });

  // 3. Supersonic exhaust plume with pulsing Mach shock diamonds shooting out from the nozzle along +x.
  // Orthogonal vertical and horizontal planes give the supersonic plume real volume from side views.
  const plumeDur = Math.min(CLEAN_END - 0.14, breakAt + 0.28);
  const plumeOpen = flat
    ? keys([0, 0.28], [0.14, 1], [0.72, 1], [0.88, 0.28], [0.89, 0])
    : keys([0, 0.22], [0.14, 1], [0.76, 1.04], [1, 0.35]);
  for (const facing of ['upright', [0, 1, 0] as Vec3] as const) {
    fx.shape(shockPlume, {
      name: 'shockPlume',
      facing,
      at: 0.01,
      dur: plumeDur,
      pos: (u): Vec3 => [plumeStart + plumeHalfW * lerp(0.24, 0.84, ease.outCubic(clamp01(u / 0.14))), nozzleY, 0],
      size: [plumeHalfW, plumeHalfH],
      color: 'core',
      color2: 'accent',
      color3: 'primary',
      alpha: flat ? 1 : keys([0, 0.55], [0.10, facing === 'upright' ? 0.95 : 0.72], [0.72, facing === 'upright' ? 0.88 : 0.66], [1, 0]),
      glow: flat ? 0 : facing === 'upright' ? 0.72 : 0.52,
      p: {
        open: plumeOpen,
        shocks,
        core: coreB,
        flicker: calm ? 0 : ramp(0, 2.5),
      },
    });
  }

  // 4. Hero blue-white afterburner flame ring: snaps open behind the tail, holds, then fractures into threads.
  const ringAt = 0.05;
  const ringDur = Math.max(0.45, CLEAN_END - ringAt - 0.06);
  const breakU = clamp01((breakAt - ringAt) / ringDur);
  const ringOpen = flat
    ? keys([0, 0.26], [0.14, 1], [breakU + 0.14, 1.05], [0.88, 0.30], [0.89, 0])
    : keys([0, 0.22], [0.14, 1], [breakU + 0.16, 1.08], [1, 1.12]);
  const ringFracture = (u: number): number => ease.inOut(clamp01((u - breakU) / Math.max(0.18, 0.92 - breakU)));

  fx.shape(burnerRing, {
    name: 'flameRing',
    facing: [0.62, 0, 0.78] as Vec3,
    at: ringAt,
    dur: ringDur,
    pos: (u): Vec3 => {
      const driftDown = ease.in(clamp01((u - breakU) / Math.max(0.2, 1 - breakU))) * 0.22 * drift;
      const pushOut = ease.outCubic(clamp01(u / 0.24)) * 0.16 * flameL;
      return [ringX + pushOut, nozzleY - driftDown, 0];
    },
    size: ringHalf,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    alpha: flat ? 1 : keys([0, 0], [0.10, 0.98], [breakU, 0.95], [0.95, 0], [1, 0]),
    glow: flat ? 0 : 0.82,
    p: {
      radius: ramp(0.42, 0.78, ease.outCubic),
      width: flat
        ? keys([0, 0.28], [breakU, 0.23], [0.86, 0.08], [0.87, 0])
        : keys([0, 0.26], [breakU, 0.21], [1, 0.05]),
      core: coreB,
      fracture: ringFracture,
      open: ringOpen,
    },
  });

  // 5. Four curling orange flame threads peeling off the fracturing ring and drifting slowly downward toward the runway.
  const threadAt = Math.min(0.84, breakAt - 0.04);
  const threadDur = Math.max(0.34, CLEAN_END - threadAt);
  const addFlameThread = (angOff: number, xShift: number, dropMult: number): void => {
    const startX = ringX + 0.14 * flameL + Math.cos(angOff) * ringHalf * 0.44 + xShift;
    const startY = nozzleY + Math.sin(angOff) * ringHalf * 0.72;
    const startZ = Math.cos(angOff * 1.15) * ringHalf * 0.56 * depthSpread;
    const path = (s: number, u: number): Vec3 => {
      const fallY = ease.inOut(u) * (0.76 * drift * dropMult) * (0.30 + 0.70 * s);
      const swayX = Math.sin(s * 4.8 + u * 4.0 + angOff) * (calm ? 0.03 : 0.11) * s;
      const swayZ = Math.cos(s * 4.2 + u * 3.4 + angOff) * (calm ? 0.04 : 0.16) * s * depthSpread;
      const x = startX + s * (0.58 + 0.20 * flameL) + swayX;
      const y = startY - fallY - s * 0.34 * drift;
      const z = startZ + swayZ;
      return [x, y, z];
    };
    const wBase = (flat ? 0.12 : 0.105) * (0.75 + 0.25 * ringD) * (pixel ? 1.15 : 1);
    fx.ribbon({
      name: 'flameThreads',
      at: threadAt,
      dur: threadDur,
      path,
      head: (u) => ease.outCubic(clamp01(u / 0.55)),
      tail: (u) => ease.in(clamp01((u - 0.34) / 0.58)),
      width: flat
        ? (u) => wBase * keys([0, 0.45], [0.22, 1], [0.76, 0.85], [0.88, 0.26], [0.89, 0])(u)
        : (u) => wBase * keys([0, 0.40], [0.24, 1], [0.76, 0.82], [1, 0])(u),
      taper: (s) => Math.sin(s * Math.PI) ** 0.7,
      color: ['secondary', 'primary', 'core'],
      alpha: flat ? keys([0, 1], [0.88, 1], [0.90, 0]) : keys([0, 0], [0.16, 0.94], [0.72, 0.82], [1, 0]),
      glow: flat ? 0 : 0.74,
      segments: 16,
    });
  };
  addFlameThread(0.75, 0.0, 0.95);
  addFlameThread(0.15, 0.08, 1.15);
  addFlameThread(-0.62, 0.04, 1.2);
  addFlameThread(2.45, -0.06, 0.88);

  // 6. Glowing orange ember threads & sparks breaking off the ring and drifting slowly down toward the runway under real gravity.
  if (threads >= 1) {
    const eAt = Math.min(0.84, breakAt - 0.02);
    const eEmit = Math.min(0.24, (CLEAN_END - eAt) * 0.35);
    const maxLife = Math.max(0.26, CLEAN_END - eAt - eEmit - 0.02);
    const minLife = Math.max(0.18, maxLife * 0.62);
    const spSz = pixel ? 0.062 : 0.068;
    const spSizeOver = flat
      ? keys([0, 0.35], [0.2, 1], [0.72, 0.78], [0.86, 0.45], [0.861, 0])
      : fall(0.38);

    fx.sprites({
      name: 'emberThreads',
      sprite: 'spark',
      at: eAt,
      count: threads * 0.68 * n,
      depthOffset: (p) => (p.r[3] - 0.5) * ringHalf * 1.3 * depthSpread * (0.35 + p.u),
      emit: eEmit,
      life: [minLife, maxLife],
      from: { shape: 'ring', r: ringHalf * 0.74, at: [ringX + 0.14 * flameL, nozzleY] },
      dir: -0.25,
      spread: 1.5,
      speed: calm ? [0.45, 0.95] : [0.85, 1.85],
      drag: 2.8,
      gravity: 2.35 * drift,
      size: [spSz * 0.78, spSz * 1.28],
      aspect: pixel ? [1.4, 2.2] : [2.8, 4.8],
      sizeOver: spSizeOver,
      alphaOver: flat ? fade(0, 0) : keys([0, 0.2], [0.16, 0.95], [0.68, 0.85], [1, 0]),
      wobble: { amp: calm ? 0.03 : 0.08, freq: 2.1 },
      color: ['core', 'primary', 'secondary'],
      glow: flat ? 0 : 0.92,
    });

    // Dying orange ember motes floating slowly down below the broken flame ring.
    fx.sprites({
      name: 'emberThreads',
      sprite: 'mote',
      at: eAt + 0.04,
      count: Math.max(2, threads * 0.32 * n),
      depthOffset: (p) => (p.r[3] - 0.5) * ringHalf * 1.2 * depthSpread * (0.3 + p.u),
      emit: eEmit,
      life: [minLife * 0.85, maxLife * 0.96],
      from: { shape: 'disc', r: ringHalf * 0.68, at: [ringX + 0.16 * flameL, nozzleY] },
      dir: -Math.PI / 2,
      spread: 1.8,
      speed: [0.25, 0.75],
      drag: 2.6,
      gravity: 1.65 * drift,
      size: [pixel ? 0.06 : 0.068, pixel ? 0.095 : 0.115],
      sizeOver: flat ? keys([0, 0.4], [0.2, 1], [0.76, 0.5], [0.761, 0]) : bump(0.28),
      alphaOver: flat ? fade(0, 0) : fade(0.12, 0.4),
      wobble: { amp: calm ? 0.03 : 0.1, freq: 1.9 },
      color: ['primary', 'secondary', 'accent'],
      glow: flat ? 0 : 0.88,
    });
  }

  // Jet afterburner light-off audio & tactile punch.
  fx.sound('explosion', { at: 0.02, pitch: 1.18, volume: 0.56 });
  fx.sound('whoosh', { at: 0.05, pitch: 0.72, volume: 0.64 });
  if (threads >= 1) {
    fx.sound('sparkle', { at: breakAt, pitch: 0.92, volume: 0.34 });
  }
  if (!calm) {
    fx.feel({ at: 0.02, shake: 0.2, hitstop: 30, zoom: 0.028 });
  }
}

export default defineEffect({
  id: 'fire.afterburner-flame-ring',
  title: 'Afterburner Flame Ring',
  kind: 'rings',
  category: 'fire',
  objects: ['jetNozzle'],
  source: 'afterburner-flame-ring/saltmere-crest-ring-pass',
  use: 'A jet afterburner lights off with Mach shock diamonds and opens a luminous flame ring behind the tail that holds, then fractures into glowing orange threads drifting downward. Point it along the exhaust direction (+x).',
  find: {
    en: ['afterburner flame ring', 'jet exhaust', 'mach diamonds', 'thruster ignition', 'flame hoop', 'supersonic plume', 'airshow pass'],
    zh: ['加力燃烧火环', '喷气尾焰', '马赫环', '战斗机尾喷', '火焰环', '余烬飘落'],
  },
  events: ['dash', 'charge.release'],
  timing: 'once',
  duration: DURATION,
  extent: 1.9,
  // At flameLength 1.75, ringDiameter 1.65 and fallDrift 1.8, the nozzle, ring and drifting threads reach about 3.45 units.
  extentMax: 3.45,
  center: [0.24, -0.04],
  elemental: true,
  params: {
    ringDiameter: {
      default: 1,
      min: 0.55,
      max: 1.65,
      about: 'Diameter of the luminous afterburner flame ring opening behind the jet tail.',
    },
    flameLength: {
      default: 1.1,
      min: 0.6,
      max: 1.75,
      about: 'Length of the supersonic exhaust plume and its row of pulsing Mach shock diamonds.',
    },
    coreBrightness: {
      default: 1,
      min: 0.35,
      max: 1.85,
      about: 'Intensity and width of the incandescent inner core along the shock diamonds and flame ring.',
    },
    shockCount: {
      default: 4,
      min: 2,
      max: 7,
      about: 'How many supersonic Mach shock diamonds line up inside the roaring exhaust plume.',
    },
    holdTime: {
      default: 1,
      min: 0.55,
      max: 1.5,
      about: 'How long the luminous afterburner flame ring holds intact before fracturing into drifting threads.',
    },
    threadCount: {
      default: 24,
      min: 0,
      max: 48,
      about: 'How many glowing ember threads peel off the breaking flame ring and drift slowly downward; 0 for none.',
    },
    fallDrift: {
      default: 1,
      min: 0.45,
      max: 1.8,
      about: 'How strongly the broken orange flame threads and embers drift downward toward the runway.',
    },
    nozzleSize: {
      default: 1,
      min: 0.65,
      max: 1.45,
      about: 'Size of the convergent-divergent jet tail nozzle on the left.',
    },
  },
  variants: {
    saltmerePass: {
      about: 'Iconic blue-white airshow afterburner ring with crisp Mach diamonds breaking into drifting amber-orange threads.',
      colors: ['#ff7b24', '#6e2818', '#5cd6ff', '#fff9eb'],
      params: { ringDiameter: 1.15, flameLength: 1.25, coreBrightness: 1.35, threadCount: 30 },
    },
    nightReheat: {
      about: 'Blazing midnight cobalt-blue afterburner with long pulsing shock diamonds and fierce core brightness.',
      colors: ['#ff5e3a', '#4a1b5c', '#4ca6ff', '#f5fbff'],
      params: { flameLength: 1.6, shockCount: 6, coreBrightness: 1.75, ringDiameter: 1.2 },
      shake: 1.5,
    },
    shortPop: {
      about: 'A brisk, compact stage-one light-off that snaps open and fractures quickly with sparse threads.',
      scale: 0.8,
      speed: 1.35,
      params: { flameLength: 0.72, ringDiameter: 0.75, holdTime: 0.65, threadCount: 10 },
      volume: 0.7,
    },
    emeraldPlasma: {
      about: 'Experimental green-gold plasma thruster opening a wide luminous hoop and cascading lime-amber sparks.',
      colors: ['#ffae2b', '#2b593c', '#5cff9d', '#f5ffea'],
      params: { ringDiameter: 1.45, shockCount: 5, threadCount: 34, fallDrift: 1.3 },
    },
    cleanBurn: {
      about: 'A pure supersonic shock-diamond test burn with no breaking ember threads or ignition collar.',
      params: { threadCount: 0, coreBrightness: 1.45, flameLength: 1.4, holdTime: 1.35 },
      parts: { lightoffRing: { off: true }, flameThreads: { off: true } },
    },
    nozzleRim: {
      about: 'A blue ignition flash lights the fixed rim of a jet exhaust nozzle.',
      colors: ['#3063a1', '#1f2c41', '#78edff', '#f2fcff'],
      params: { nozzleSize: 1.45, flameLength: 0.6, ringDiameter: 0.65, holdTime: 1.5, threadCount: 0 },
      parts: {
        jetNozzle: { size: 1.13 },
        lightoffRing: { size: 0.49 },
        shockPlume: { off: true },
        flameRing: { off: true },
        flameThreads: { off: true },
      },
      shake: 0,
      volume: 0.35,
    },
  },
  build(fx) {
    afterburnerRing(fx, false);
  },
  reduced(fx) {
    afterburnerRing(fx, true);
  },
});
