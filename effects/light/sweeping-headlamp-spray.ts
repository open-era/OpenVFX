import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { beamCone, beamPool, headlampBody, sprayMist } from '../../shapes/sweeping-headlamp-spray.ts';

type Param =
  | 'reach'
  | 'height'
  | 'sweep'
  | 'spread'
  | 'haze'
  | 'spray'
  | 'glints'
  | 'swirl'
  | 'cloud';

/** 3 s: a whole number of drawings at 15 and 12 frames a second, so the loop never stutters. */
const PERIOD = 3;

/** Shared builder for the full and the reduced-motion versions; `calm` keeps the beam's swing gentle. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { reach, height, sweep, spread, haze, spray, glints, swirl, cloud } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;

  const R = reach * k;
  const H = height * k;
  const lensR = 0.12 * k;
  const tanBeam = Math.tan(spread);
  const phase = fx.rand.range(0, TAU);
  const swing = sweep * (calm ? 0.42 : 1);
  const swirlK = swirl * (calm ? 0.3 : 1);

  const cloudX = R * 0.62;
  const cloudY = Math.max(H * 0.98, R * 0.35);
  const cloudW = R * 0.27;
  const cloudH = R * 0.26;
  const jetX = R * 0.54;

  /** Beam swing angle at absolute time t (seconds): a smooth periodic sweep. */
  const angleAt = (t: number): number => swing * Math.sin((TAU * t) / PERIOD + phase);

  const aimAngle = Math.atan2(cloudY - H, cloudX);
  /** How squarely the beam points at the spray cloud at layer time u: 1 on target, near 0 away. */
  const aimAt = (u: number): number => {
    const d = (angleAt(u * PERIOD) - aimAngle) / 0.55;
    return Math.exp(-d * d);
  };

  /** Beam length at an angle: the cone stops where it meets the ground. */
  const lenAt = (ang: number): number => {
    const s = Math.sin(ang);
    if (s < -0.03) return Math.min(R, -H / s);
    return R;
  };

  const beamPos = (u: number): [number, number] => {
    const a = angleAt(u * PERIOD);
    const L = lenAt(a);
    return [Math.cos(a) * L * 0.5, H + Math.sin(a) * L * 0.5];
  };
  const beamHalfL = (u: number): number => lenAt(angleAt(u * PERIOD)) * 0.5;
  const beamHalfH = (u: number): number => lensR + lenAt(angleAt(u * PERIOD)) * tanBeam;

  // ---- 1. Light pool on the wet floor under the spray, sliding as the beam swings down.
  const down = (u: number): number => {
    const a = angleAt(u * PERIOD);
    const s0 = Math.max(0.08, Math.sin(swing));
    return clamp01((-Math.sin(a) + s0) / (2 * s0));
  };
  const poolSize = (u: number): number => 0.6 + 0.75 * down(u);
  fx.shape(beamPool, {
    name: 'pool',
    space: 'ground',
    dur: PERIOD,
    pos: (u) => [jetX - 0.28 * R * Math.sin(angleAt(u * PERIOD)), 0.04],
    size: [(u) => R * 0.2 * poolSize(u), (u) => R * 0.095 * poolSize(u)],
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.5 : 0,
    p: { power: (u) => 0.55 + 0.45 * down(u), streak: 0.35 },
    close: { size: keys([0, 1], [0.72, 0]) },
  });

  // ---- 2. Spray mist: an upright procedural volume with a billowing cloud fallback, lit by the beam angle.
  fx.volume({
    name: 'mist',
    material: 'water',
    fallback: sprayMist,
    dur: PERIOD,
    pos: [cloudX, cloudY],
    size: [cloudW, cloudH],
    thickness: 0.8,
    density: (u) => 1 + (0.35 + 0.55 * haze) * (0.5 + 0.5 * aimAt(u)),
    turbulence: 0.35 + 0.75 * swirl,
    flow: 0.25 + 0.35 * swirlK,
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.2 : 0,
    p: {
      light: (u) => angleAt(u * PERIOD),
      billow: 0.25 + 0.5 * swirl,
      density: (u) => (0.25 + 0.75 * haze) * (0.5 + 0.5 * aimAt(u)),
    },
    close: { size: keys([0, 1], [0.72, 0]) },
  });

  // ---- 3. Fine hanging droplets filling the 3D cloud volume around the mist.
  fx.field({
    name: 'mist',
    sprite: 'mote',
    rate: Math.max(1, Math.round(cloud * fx.intensity)),
    life: [0.75, 1.5],
    from3d: { shape: 'box', w: R * 0.42, h: R * 0.42, d: R * 0.34, at: [cloudX, cloudY, 0] },
    speed: [0.03, 0.24],
    gravity: 0.32,
    drag: 1.05,
    dragZ: 1.05,
    flow: { strength: 0.22 * swirlK, scale: 0.7, scroll: 0.8, z: 0.14 * swirlK },
    size: [0.026 * k, 0.062 * k],
    sizeOver: keys([0, 0.14], [0.14, 1], [0.72, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 1], [0.74, 0.9], [1, 0]),
    color: ['accent', 'core', 'primary'],
    glow: soft ? 0.42 : 0,
    close: { size: keys([0, 1], [0.72, 0]) },
  });

  // ---- 4. The swiveling headlamp housing: the object a game may already own.
  fx.shape(headlampBody, {
    name: 'headlamp',
    dur: PERIOD,
    pos: [0, H],
    size: [0.513 * k, 0.405 * k],
    rot: (u) => angleAt(u * PERIOD),
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.55 : 0,
    p: { flare: 0.65 + 0.25 * haze },
    close: { size: keys([0, 1], [0.72, 0]) },
  });

  // ---- 5. Sweeping headlamp beam: widening cone from the lens, with a hot axis and dusty streaks.
  fx.shape(beamCone, {
    name: 'beam',
    dur: PERIOD,
    pos: beamPos,
    size: [beamHalfL, beamHalfH],
    rot: (u) => angleAt(u * PERIOD),
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.85 : 0,
    p: {
      lens: (u) => lensR / Math.max(0.01, beamHalfH(u)),
      core: 0.34,
      dust: 0.35 + 0.55 * haze,
      power: 1,
      tilt: (u) => angleAt(u * PERIOD),
      lift: H,
    },
    close: { size: keys([0, 1], [0.72, 0]) },
  });

  fx.light({
    name: 'beam',
    color: 'primary',
    pos: [cloudX, cloudY],
    intensity: (u) => (0.55 + 0.85 * aimAt(u)) * (calm ? 0.8 : 1),
    radius: R * 1.25,
  });

  // ---- 6. Rising spray jet thrown up from the source under the beam.
  fx.field({
    name: 'spray',
    sprite: 'mote',
    rate: Math.max(1, Math.round(spray * fx.intensity)),
    life: [0.6, 1.0],
    from3d: { shape: 'box', w: 0.42 * k, h: 0.08 * k, d: 0.42 * k, at: [jetX, 0.12 * k, 0] },
    dir: Math.PI / 2,
    spread: 0.34 + 0.55 * swirl,
    speed: [1.9 * k, 3.7 * k],
    gravity: 3.5,
    drag: 0.85,
    dragZ: 0.85,
    flow: { strength: 0.35 * swirlK, scale: 0.55, scroll: 1.1, z: 0.2 * swirlK },
    size: [0.026 * k, 0.06 * k],
    sizeOver: keys([0, 0.1], [0.1, 1], [0.72, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.68, 0.92], [1, 0]),
    color: ['core', 'primary', 'accent'],
    glow: soft ? 0.55 : 0,
    close: { size: keys([0, 1], [0.72, 0]) },
  });

  // ---- 7. Droplets that flare into glints whenever the sweeping beam crosses them.
  const steps = 6;
  const perBurst = Math.max(1, Math.round(glints * fx.intensity * 0.5));
  const depth = R * 0.3;
  for (let i = 0; i < steps; i += 1) {
    const at = (i * PERIOD) / steps;
    fx.sprites({
      name: 'glints',
      sprite: 'spark',
      count: perBurst,
      at,
      life: 1.0,
      from: { shape: 'box', w: R * 0.44, h: R * 0.42, at: [cloudX, cloudY] },
      depth,
      dir: -0.12,
      spread: 1.4,
      speed: [0.04, 0.34 * k],
      gravity: 0.5,
      drag: 1.15,
      wobble: calm ? undefined : { amp: 0.05 * (0.4 + swirl), freq: 1.3 },
      size: [0.034 * k, 0.075 * k],
      aspect: [1.25, 1.8],
      rot: 'velocity',
      sizeOver: keys([0, 0.12], [0.12, 1], [0.74, 0.9], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 1], [0.72, 0.95], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.9 : 0.05,
      close: { size: keys([0, 1], [0.3, 0]) },
      each(p) {
        const a = angleAt(at + p.age);
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const dx = p.x;
        const dy = p.y - H;
        const along = dx * ca + dy * sa;
        if (along < 0.05) {
          p.alpha *= 0.08;
          return;
        }
        const w = lensR + along * tanBeam;
        const perp = Math.abs(-dx * sa + dy * ca);
        const q = perp / (w + 0.04);
        const radial = clamp01(1 - q * q);
        const dz = p.z / (w * 0.9 + 0.28);
        const depthFade = Math.exp(-dz * dz * 1.6);
        const reachFade = clamp01((R * 1.04 - along) / (R * 0.35));
        const twinkle = 0.65 + 0.35 * Math.sin(p.age * 14 + p.r[0] * 37);
        const lit = radial * depthFade * reachFade * twinkle;
        p.alpha *= 0.08 + 0.92 * lit;
        p.size *= 0.72 + 1.1 * lit;
      },
    });
  }

  fx.sound('rain', { loop: true, volume: 0.12 + 0.14 * haze });
}

export default defineEffect({
  id: 'light.sweeping-headlamp-spray',
  title: 'Sweeping headlamp on spray',
  category: 'light',
  use: 'Place at a parked vehicle or roadside lamp at night to sweep its headlamp beam back and forth across a hanging cloud of water spray.',
  find: {
    en: ['sweeping headlamp beam on spray', 'headlights through water mist', 'beacon beam sweeping hanging spray', 'searchlight on droplets at night', 'lamp sweeping wet fog'],
    zh: ['车灯扫过水雾', '大灯灯光穿过喷雾', '夜灯扫过水花', '车灯照亮水雾'],
  },
  events: ['weather.rain', 'weather.fog'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.6,
  extent: 2.2,
  extentMax: 3.0,
  center: [1.75, 1.9],
  kind: 'lightcast',
  objects: ['headlamp'],
  params: {
    reach: { default: 3.9, min: 2.8, max: 4.3, about: 'Reach of the beam from the lamp, in units.' },
    height: { default: 1.15, min: 0.8, max: 1.5, about: 'Height of the lamp above the ground.' },
    sweep: { default: 0.5, min: 0.24, max: 0.62, about: 'Half-angle the beam swings through, in radians.' },
    spread: { default: 0.13, min: 0.08, max: 0.17, about: 'Half-angle of the headlamp beam cone, in radians.' },
    haze: { default: 0.62, min: 0.15, max: 1, about: 'Density and glow of the lit spray mist.' },
    spray: { default: 200, min: 60, max: 420, about: 'Droplets per second thrown up by the spray jet.' },
    glints: { default: 220, min: 60, max: 400, about: 'Sparkling droplets lit as the beam crosses them.' },
    swirl: { default: 0.45, min: 0, max: 1, about: 'Turbulence and fan of the spray; 0 for a straight rising jet.' },
    cloud: { default: 130, min: 30, max: 300, about: 'Hanging droplets per second in the spray cloud.' },
  },
  variants: {
    heavyFog: {
      about: 'A narrow amber beam crawls through thick warm fog.',
      colors: ['#ffd9a0', '#b96a2e', '#fff3d6'],
      params: { haze: 0.98, spread: 0.09, sweep: 0.32, reach: 3.3, glints: 120 },
      speed: 0.7,
    },
    iceMist: {
      about: 'A wide ice-blue beam races across dense cold spray.',
      colors: ['#8fe6ff', '#2d5fbd', '#e9fdff'],
      params: { spread: 0.16, sweep: 0.6, spray: 340, haze: 0.85, cloud: 240 },
      speed: 1.35,
    },
    drySparkle: {
      about: 'A thin quick pink beam glints off a sparse sky of dry droplets.',
      colors: ['#ff9edb', '#8a2f78', '#ffe6f6'],
      params: { haze: 0.18, cloud: 40, glints: 360, spread: 0.1, sweep: 0.44 },
      speed: 1.15,
    },
    noFixture: {
      about: 'Beam and spray alone with the lamp housing hidden, for vehicles that bring their own lamp.',
      colors: ['#c9f5ff', '#3c7fb5', '#ffffff'],
      parts: { headlamp: { off: true } },
      params: { sweep: 0.38, spread: 0.15 },
      speed: 0.85,
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
