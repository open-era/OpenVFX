import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { canyonFloor, canyonMist } from '../../shapes/canyon-mist.ts';

type Param =
  | 'canyonWidth' | 'wallHeight' | 'mistDensity' | 'fronts' | 'sweepSpeed'
  | 'rippleAmp' | 'flashPower' | 'thunderDelay' | 'mistPuffs' | 'motes' | 'drift';

/** Total play length in seconds: flash, pressure fronts and the lingering mist all clear before it ends. */
const DURATION = 3;
/** Seconds from the start to the lightning strike. */
const FLASH_AT = 0.07;
/** Length of the lightning pulse. */
const FLASH_DUR = 0.55;
/** Base travel time of one pressure front down the canyon. */
const FRONT_DUR = 1.35;
/** Seconds between successive pressure fronts. */
const FRONT_GAP = 0.24;
/** Length of the canyon walls along the view axis. */
const WALL_DEPTH = 2.8;

/** One lightning pulse: snaps on, decays smoothly, never a strobing flicker. */
const PULSE = keys([0, 0], [0.06, 1], [0.2, 0.68], [0.5, 0.3], [1, 0]);
/** Reduced-motion pulse: a calm single swell with no sharp attack. */
const CALM_PULSE = keys([0, 0], [0.24, 0.82], [0.62, 0.55], [1, 0]);

/**
 * Profile of one canyon wall in local units: x is the distance outward from its inner face toward the canyon rim,
 * y is height. `dir` mirrors it for the other wall and `seed` shifts the jagged ledges.
 */
function wallOutline(h: number, dir: 1 | -1, seed: number): [number, number][] {
  const inner: [number, number][] = [
    [-0.028, 0.0], [0.018, 0.14], [-0.026, 0.29], [0.03, 0.43], [-0.022, 0.56],
    [0.036, 0.7], [-0.018, 0.83], [0.05, 0.93], [0.0, 1.0],
  ];
  const outer: [number, number][] = [
    [0.16, 0.985], [0.245, 0.86], [0.215, 0.68], [0.27, 0.5], [0.235, 0.31], [0.27, 0.13], [0.22, 0.0],
  ];
  const wob = 0.85 + 0.3 * seed;
  return [...inner, ...outer].map(([x, y]) => [x * wob * h * dir, y * h] as [number, number]);
}

/** Shared builder for the full and reduced-motion plays; in calm the flash swells softly and the fronts drift. */
function compose(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p as Record<Param, number>;
  const W = p.canyonWidth;
  const H = p.wallHeight;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);
  const flashPulse = calm ? CALM_PULSE : PULSE;
  const pulseAt = (t: number): number => {
    const v = (t - FLASH_AT) / FLASH_DUR;
    return v <= 0 || v >= 1 ? 0 : flashPulse(v);
  };
  const phase = fx.rand.next();
  const tThunder = p.thunderDelay;
  const frontDur = FRONT_DUR / p.sweepSpeed;
  const ripMax = 0.45 + 0.28 * p.fronts;
  const driftNow = p.drift * (calm ? 0.35 : 1);
  const ampNow = p.rippleAmp * (calm ? 0.55 : 1);
  const calmK = calm ? 0.45 : 1;
  const Hm = H * 0.62;
  const Wm = W;
  const litAt = (u: number): number => pulseAt(u * DURATION) * p.flashPower;
  const rippleAt = (u: number): number => {
    const v = clamp01((u * DURATION - tThunder) / Math.max(0.2, 0.94 * DURATION - tThunder));
    return v * ripMax;
  };

  // ---- 1. The canyon floor: rings of thunder pressure roll out across the ground under the strike.
  const groundFade = keys([0, 0.72], [0.06, 1], [0.76, 1], [0.92, 0]);
  const groundAlpha = soft ? groundFade : keys([0, 1], [0.905, 1], [0.923, 0]);
  fx.shape(canyonFloor, {
    name: 'ripples', space: 'ground', dur: DURATION, pos: [0, 0.3], size: [W * 0.985, 1.25],
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: groundAlpha, glow: soft ? 0.35 : 0,
    p: { ripple: rippleAt, amp: ampNow, lit: litAt, fade: groundFade, phase },
  });

  // ---- 2. The canyon walls: two solid rock slabs flanking the corridor, the scenery the thunder happens to.
  const wallSeedL = fx.rand.next();
  const wallSeedR = fx.rand.next();
  const wallFade = keys([0, 1], [0.85, 1], [0.95, 0]);
  fx.mesh({
    name: 'walls', geometry: { kind: 'extrude', outline: wallOutline(H, -1, wallSeedL), depth: WALL_DEPTH },
    size: 1, count: 1, variation: 0, pos: [-W, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.6, emissive: soft ? 0.11 : 0.05,
    alpha: wallFade, fallback: 'none',
  });
  fx.mesh({
    name: 'walls', geometry: { kind: 'extrude', outline: wallOutline(H, 1, wallSeedR), depth: WALL_DEPTH },
    size: 1, count: 1, variation: 0, pos: [W, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.6, emissive: soft ? 0.11 : 0.05,
    alpha: wallFade, fallback: 'none',
  });

  // ---- 3. The lightning strike high between the walls: a flash glow, a jagged forked channel and its light.
  const strikeX = fx.rand.range(-0.26, 0.26);
  const strikeY = H * 1.04;
  const flashBase = (0.82 + 0.22 * H) * k;
  const flashAlpha = (u: number): number => Math.min(1, flashPulse(u) * p.flashPower);
  if (soft) {
    fx.shape(glow, {
      name: 'flash', at: FLASH_AT, dur: FLASH_DUR,
      pos: [strikeX, strikeY, -0.85], size: (u) => flashBase * (0.8 + 0.5 * ease.out(u)),
      color: 'accent', color2: 'core', alpha: flashAlpha, glow: 0.85,
      p: { radius: 1, power: 1.8 },
    });
  } else {
    fx.shape(burst, {
      name: 'flash', at: FLASH_AT, dur: FLASH_DUR,
      pos: [strikeX, strikeY, -0.85], size: (u) => flashBase * (0.7 + 0.4 * ease.out(u)),
      color: 'accent', color2: 'core', alpha: flashAlpha,
      p: { radius: 0.95, spikes: 7, sharp: 1.7, inner: 0.2, jitter: 0.42 },
    });
  }
  fx.light({
    name: 'flash', at: FLASH_AT, dur: FLASH_DUR,
    pos: [strikeX, strikeY, -0.5], color: 'core',
    intensity: (u) => flashPulse(u) * p.flashPower * 3,
    radius: 2.6 + 0.5 * W,
  });
  const boltTop = H * 1.16;
  const boltBot = H * 0.36;
  const boltTopX = strikeX + fx.rand.range(-0.12, 0.12);
  const boltBotX = strikeX + fx.rand.range(-0.34, 0.34);
  const JAG = 7;
  const nodes: [number, number][] = [];
  for (let i = 0; i <= JAG; i++) {
    const f = i / JAG;
    const env = Math.sin(Math.PI * f);
    const jx = i === 0 || i === JAG ? 0 : fx.rand.range(-0.34, 0.34) * env;
    nodes.push([boltTopX + (boltBotX - boltTopX) * f + jx, boltTop + (boltBot - boltTop) * f]);
  }
  const boltPoint = (s: number): [number, number, number] => {
    const t = clamp01(s) * JAG;
    const i = Math.min(JAG - 1, Math.floor(t));
    const f = t - i;
    const a = nodes[i] as [number, number];
    const b = nodes[i + 1] as [number, number];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, -0.95 + 0.2 * s];
  };
  fx.ribbon({
    name: 'flash', at: FLASH_AT, dur: 0.36,
    path: (s) => boltPoint(s),
    head: keys([0, 0], [0.32, 1], [1, 1]),
    width: keys([0, 0.22 * k], [0.5, 0.18 * k], [0.86, 0]),
    taper: (s) => 0.5 + 0.5 * Math.sin(Math.PI * s),
    color: ['accent', 'core', 'accent'],
    glow: soft ? 0.9 : 0.3,
    alpha: keys([0, 1], [0.7, 1], [0.92, 0], [1, 0]),
    segments: 24,
  });
  // A short forked branch peeling off the channel to one side.
  const forkStart = nodes[3] as [number, number];
  const forkDir = fx.rand.sign();
  const forkNodes: [number, number][] = [[forkStart[0], forkStart[1]]];
  let fkx = forkStart[0];
  let fky = forkStart[1];
  for (let i = 1; i <= 4; i++) {
    fkx += forkDir * fx.rand.range(0.14, 0.32) + fx.rand.range(-0.08, 0.08);
    fky -= fx.rand.range(0.16, 0.26);
    forkNodes.push([fkx, fky]);
  }
  const forkPoint = (s: number): [number, number, number] => {
    const t = clamp01(s) * 4;
    const i = Math.min(3, Math.floor(t));
    const f = t - i;
    const a = forkNodes[i] as [number, number];
    const b = forkNodes[i + 1] as [number, number];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, -0.9 + 0.16 * s];
  };
  fx.ribbon({
    name: 'flash', at: FLASH_AT + 0.03, dur: 0.3,
    path: (s) => forkPoint(s),
    head: keys([0, 0], [0.34, 1], [1, 1]),
    width: keys([0, 0.12 * k], [0.5, 0.1 * k], [0.86, 0]),
    taper: (s) => 0.4 + 0.6 * Math.sin(Math.PI * s),
    color: ['accent', 'core', 'accent'],
    glow: soft ? 0.85 : 0.25,
    alpha: keys([0, 1], [0.7, 1], [0.92, 0], [1, 0]),
    segments: 16,
  });

  // ---- 4. The mist held between the walls: a ray-marched box of steam with the bank as its ordinary fallback,
  //         lit by the strike and rippled by the pressure front.
  const fogFade = keys([0, 0.92], [0.06, 1], [0.78, 1], [0.93, 0]);
  const fogAlpha = soft ? fogFade : keys([0, 1], [0.915, 1], [0.933, 0]);
  fx.volume({
    name: 'mist', material: 'steam', fallback: canyonMist,
    dur: DURATION, pos: [0, Hm], size: [Wm, Hm],
    thickness: 0.85,
    density: (u) => (1.5 + 0.8 * p.mistDensity) * (0.85 + 0.4 * litAt(u)),
    turbulence: 0.35 + 0.2 * p.mistDensity,
    flow: 0.35 + 0.16 * driftNow,
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: fogAlpha, glow: soft ? 0.22 : 0,
    p: {
      density: p.mistDensity, phase, drift: driftNow, fade: fogFade,
      lit: litAt, ripple: rippleAt, amp: ampNow, fronts: p.fronts,
    },
  });

  // ---- 5. Loose mist puffs drifting in the canyon, born across the mist volume and swirled by its current.
  fx.field({
    name: 'mist', sprite: 'puff', material: 'steam',
    count: Math.round(p.mistPuffs * fx.intensity), emit: 0.55, life: [1.7, 2.35],
    from3d: { shape: 'box', w: W * 1.85, h: H * 0.66, d: 1.9, at: [0, H * 0.52, 0] },
    dir: Math.PI / 2, spread: 2.7,
    speed: [0.09 * calmK, 0.34 * calmK],
    gravity: -0.035, drag: 0.62,
    size: soft ? [0.36 * k, 0.66 * k] : [0.15 * k, 0.29 * k],
    sizeOver: keys([0, 0.22], [0.36, 0.85], [0.74, 1], [1, 0.3]),
    alpha: soft ? 0.36 : 1,
    alphaOver: keys([0, 0], [0.16, 1], [0.68, 0.85], [1, 0]),
    flow: { strength: 0.12 * calmK, scale: 0.85, scroll: 0.55, z: 0.18 },
    color: ['secondary', 'primary'],
    glow: soft ? 0.22 : 0,
  });

  // ---- 6. Thunder pressure fronts: bowed bands sweeping from the strike down the canyon between the walls.
  const topY = H;
  const R0 = Math.min(W * 0.98, topY - 0.25);
  const frontReach = Math.max(R0 + 0.6, topY + 0.12);
  const count = Math.max(2, Math.round(p.fronts));
  for (let i = 0; i < count; i++) {
    const frontAt = tThunder + i * FRONT_GAP;
    const phaseF = fx.rand.range(0, Math.PI * 2);
    const w0 = 0.18 * (1 - 0.09 * i) * (0.85 + 0.22 * p.rippleAmp) * (soft ? 1 : 0.72);
    fx.ribbon({
      name: 'ripples', at: frontAt, dur: frontDur,
      path(s, u) {
        const travel = calm ? ease.out(u) : ease.outCubic(u);
        const R = R0 + travel * (frontReach - R0);
        const halfK = Math.min(W - 0.03, R * 0.985);
        const x = (2 * s - 1) * halfK;
        const rad = Math.max(0.05, R * R - x * x);
        let y = topY - Math.sqrt(rad);
        const wave = Math.sin(s * Math.PI * 3 + phaseF + u * 5);
        y += ampNow * 0.1 * wave * Math.sin(Math.PI * s);
        y = Math.max(0.12, y);
        const z = -1.15 + 2.4 * (calm ? ease.out(u) : ease.outCubic(u));
        return [x, y, z];
      },
      width: keys([0, 0], [0.07, w0 * 1.3], [0.42, w0], [0.8, w0 * 0.62], [0.94, 0], [1, 0]),
      taper: (s) => 0.34 + 0.66 * Math.pow(Math.sin(Math.PI * s), 0.55),
      color: ['secondary', 'accent', 'core', 'accent', 'secondary'],
      glow: soft ? 0.72 : 0.35,
      alpha: keys([0, 1], [0.78, 1], [0.94, 0], [1, 0]),
      segments: 28,
    });
  }

  // ---- 7. Lit mist motes catching the lightning and the passing pressure front inside the canyon.
  fx.field({
    name: 'motes', sprite: 'mote',
    count: Math.round(p.motes * fx.intensity), emit: 1.5, life: [0.75, 1.25],
    from3d: { shape: 'box', w: W * 1.8, h: H * 0.82, d: 1.9, at: [0, H * 0.5, 0] },
    dir: Math.PI / 2, spread: 1.6,
    speed: [0.04 * calmK, 0.2 * calmK],
    gravity: -0.06, drag: 0.5,
    size: [0.03, 0.062],
    sizeOver: keys([0, 0.2], [0.55, 1], [1, 0.25]),
    alpha: soft ? 0.9 : 1,
    alphaOver: keys([0, 0], [0.2, 1], [0.72, 0.85], [1, 0]),
    flow: { strength: 0.1 * calmK, scale: 0.65, scroll: 0.7, z: 0.12 },
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.85 : 0,
  });

  // ---- Sound and camera feel: a strike crack, then the thunder arriving with the pressure front.
  fx.sound('zap', { at: FLASH_AT, volume: 0.42, pitch: 1.02 });
  fx.sound('thunder', { at: tThunder + 0.04, volume: 0.62, pitch: 0.94 });
  fx.sound('whoosh', { at: tThunder + 0.18, volume: 0.36, pitch: 0.72 });
  if (!calm) {
    fx.feel({ at: tThunder + 0.02, shake: 0.12 * Math.min(1.3, p.flashPower) });
    fx.feel({ at: FLASH_AT + 0.01, shake: 0.03 * Math.min(1.3, p.flashPower) });
  }
}

export default defineEffect({
  id: 'weather.thunder-canyon-mist',
  title: 'Thunder through canyon mist',
  category: 'weather',
  use: 'Place in a rock canyon filled with mist when a lightning strike should light the fog and its thunderclap send pressure ripples sweeping between the walls.',
  find: {
    en: [
      'thunder ripples through canyon mist',
      'thunder pressure front in canyon fog',
      'lightning lights canyon mist',
      'shock wave ripples across fog between cliffs',
      'canyon thunder mist',
    ],
    zh: ['雷声穿过峡谷薄雾', '峡谷雷波雾浪', '雷霆震散峡谷雾', '雷声波纹穿雾', '峡谷雾中雷震'],
  },
  events: ['weather.thunder'],
  timing: 'once',
  duration: DURATION,
  extent: 2.5,
  extentMax: 3.0,
  center: [0, 1.0],
  kind: 'fog',
  objects: ['walls'],
  params: {
    canyonWidth: { default: 1.7, min: 1.4, max: 2.05, about: 'Half-width of the canyon between the two rock walls.' },
    wallHeight: { default: 2.25, min: 1.8, max: 2.75, about: 'Height of the canyon walls.' },
    mistDensity: { default: 1, min: 0.55, max: 1.5, about: 'Thickness of the mist held between the walls.' },
    fronts: { default: 3, min: 2, max: 5, about: 'Number of thunder pressure fronts sweeping through the mist.' },
    sweepSpeed: { default: 1, min: 0.85, max: 1.25, about: 'Speed of the pressure fronts travelling down the canyon.' },
    rippleAmp: { default: 1, min: 0.5, max: 1.5, about: 'How strongly the pressure fronts ripple and bow across the mist.' },
    flashPower: { default: 1, min: 0.55, max: 1.5, about: 'Brightness of the lightning bolt and the light it throws into the mist.' },
    thunderDelay: { default: 0.32, min: 0.14, max: 0.45, about: 'Seconds between the lightning flash and the first thunder front.' },
    mistPuffs: { default: 24, min: 8, max: 34, about: 'Number of loose mist puffs drifting in the canyon.' },
    motes: { default: 24, min: 8, max: 44, about: 'Number of lit mist motes hanging in the air.' },
    drift: { default: 0.7, min: 0, max: 1.6, about: 'Speed the mist drifts across the canyon.' },
  },
  variants: {
    distant: {
      about: 'A far-off storm: two faint fronts roll slowly across thin mist below lower, wider walls.',
      params: { flashPower: 0.62, mistDensity: 0.72, fronts: 2, sweepSpeed: 0.88, wallHeight: 2.0, canyonWidth: 1.9, thunderDelay: 0.44, rippleAmp: 0.78, mistPuffs: 14 },
    },
    close: {
      about: 'A violent close strike: a bright flash and five fast fronts ripple dense mist between tall narrow walls.',
      params: { flashPower: 1.45, fronts: 5, sweepSpeed: 1.24, rippleAmp: 1.45, thunderDelay: 0.14, mistDensity: 1.38, canyonWidth: 1.48, wallHeight: 2.55 },
    },
    cold: {
      about: 'Cold pale mist: few slow fronts drift through a thin blue-white bank under a dim, sheet-lightning flash.',
      colors: ['#a9d4f0', '#3a5a7a', '#dff3ff', '#ffffff'],
      params: { fronts: 2, sweepSpeed: 0.9, mistDensity: 1.22, flashPower: 0.82, mistPuffs: 12, motes: 14, drift: 1.2 },
    },
    dry: {
      about: 'A dry amber canyon: sparse mist puffs and motes over quick thunder rings in sun-baked orange light.',
      colors: ['#ffd28a', '#9a5a2c', '#fff0c0', '#fffdf2'],
      params: { mistDensity: 0.62, mistPuffs: 10, motes: 10, fronts: 4, rippleAmp: 0.85, sweepSpeed: 1.16, thunderDelay: 0.34 },
    },
  },
  build(fx) { compose(fx, false); },
  reduced(fx) { compose(fx, true); },
});
