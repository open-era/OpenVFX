import { clamp01, defineEffect, ease, fade } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';
import { billow } from '../../shapes/matter.ts';

type Param =
  | 'flashAt' | 'thickness' | 'forks' | 'radiance' | 'linger'
  | 'clouds' | 'sand' | 'grainSize' | 'gust' | 'wobble' | 'burial';

/** Play length in seconds: blowing sand builds, the strike flashes, then the lit outlines cool away. */
const DUR = 2.4;

/** Tomb outlines in local [right, up], standing on the ground at y = 0. */
const GATE_OUTLINE: readonly (readonly [number, number])[] = [
  [-0.52, 0], [-0.52, 1.42], [-0.44, 1.55], [-0.44, 1.72], [-0.26, 1.92], [0, 2.02],
  [0.26, 1.92], [0.44, 1.72], [0.44, 1.55], [0.52, 1.42], [0.52, 0],
];
const OBELISK_OUTLINE: readonly (readonly [number, number])[] = [
  [-0.2, 0], [-0.13, 1.72], [0, 2.18], [0.13, 1.72], [0.2, 0],
];
const STELA_OUTLINE: readonly (readonly [number, number])[] = [
  [-0.37, 0], [-0.37, 0.42], [-0.26, 0.68], [0, 0.86], [0.26, 0.68], [0.37, 0.42], [0.37, 0],
];

const GATE_SOLID = { kind: 'extrude' as const, outline: GATE_OUTLINE, depth: 0.46, bevel: 0.03 };
const OBELISK_SOLID = { kind: 'extrude' as const, outline: OBELISK_OUTLINE, depth: 0.3, bevel: 0.02 };
const STELA_SOLID = { kind: 'extrude' as const, outline: STELA_OUTLINE, depth: 0.42, bevel: 0.025 };

/** Sample a 3D polyline at s in 0..1, keeping all three spatial coordinates. */
function linePath(nodes: readonly Vec3[]): (s: number) => Vec3 {
  return (s) => {
    const f = clamp01(s) * (nodes.length - 1);
    const i = Math.min(nodes.length - 2, Math.floor(f));
    const a = nodes[i]!;
    const b = nodes[i + 1]!;
    const t = f - i;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  };
}

export default defineEffect({
  id: 'weather.tombs-through-sand',
  title: 'Tombs lit through a sandstorm',
  category: 'weather',
  use: 'Place at the buried tombs’ ground when a lightning flash briefly reveals their silhouettes through windblown sand.',
  find: {
    en: [
      'lightning silhouettes tombs through sandstorm',
      'tombs revealed in blowing sand',
      'tomb outlines lit by lightning',
      'storm flash over desert tombs',
      'buried tombs sandstorm',
    ],
    zh: ['闪电照亮风沙中的古墓', '沙暴中的古墓剪影', '闪电勾勒墓冢轮廓', '风沙里的陵墓闪光'],
  },
  events: ['weather.thunder', 'strike.lightning'],
  timing: 'once',
  duration: DUR,
  extent: 2.95,
  extentMax: 4.1,
  center: [0, 1.95],
  kind: 'rim',
  objects: ['tombs'],
  params: {
    flashAt: { default: 0.64, min: 0.12, max: 0.9, about: 'Seconds of blowing sand before the lightning strikes.' },
    thickness: { default: 0.052, min: 0.028, max: 0.092, about: 'Half-width of the hot lightning channel.' },
    forks: { default: 2, min: 1, max: 3, about: 'Number of side branches peeling off the bolt.' },
    radiance: { default: 1, min: 0.45, max: 1.5, about: 'Strength of the flash that lights the sand and outlines the tombs.' },
    linger: { default: 0.55, min: 0.2, max: 1, about: 'Seconds the tomb rims and clouds keep cooling after the strike.' },
    clouds: { default: 1, min: 0.55, max: 1.45, about: 'Coverage and thickness of the storm cloud bank.' },
    sand: { default: 1, min: 0.45, max: 1.7, about: 'Density of the windblown sand stream.' },
    grainSize: { default: 0.075, min: 0.05, max: 0.12, about: 'Half-width of the closest sand streaks.' },
    gust: { default: 4.5, min: 1.5, max: 8, about: 'Speed of the sandstorm wind in units per second.' },
    wobble: { default: 0.6, min: 0.15, max: 1.3, about: 'Turbulence of the sand eddies in depth.' },
    burial: { default: 0.12, min: 0, max: 0.38, about: 'How far the tombs sink into the drifting sand; 0 for fully exposed.' },
  },
  variants: {
    closeStrike: {
      about: 'A heavy three-forked bolt bursts from a low cloud bank and floods the great tomb in white light.',
      params: { flashAt: 0.2, thickness: 0.082, forks: 3, radiance: 1.35, linger: 0.85, clouds: 1.2, burial: 0.2, gust: 5.6 },
    },
    distantVeil: {
      about: 'A thick slow sand veil hides the tombs until a thin distant fork briefly traces the far stelae.',
      speed: 0.85,
      params: { flashAt: 0.7, thickness: 0.03, forks: 1, radiance: 0.6, linger: 0.8, clouds: 1.4, sand: 1.55, grainSize: 0.095, gust: 1.8, burial: 0.34 },
    },
    amberGale: {
      about: 'Warm amber sand races across the necropolis as a broad fork snaps down behind the obelisks.',
      colors: ['#ffcf7a', '#9c5a2b', '#fff0c2', '#fffbe8'],
      speed: 1.15,
      params: { flashAt: 0.28, thickness: 0.062, forks: 2, radiance: 1.1, linger: 0.55, clouds: 0.85, sand: 1.6, grainSize: 0.098, gust: 7.2, wobble: 1.15, burial: 0.24 },
    },
  },
  build(fx) {
    const { flashAt, thickness, forks, radiance, linger, clouds, sand, grainSize, gust, wobble, burial } = fx.p as Record<Param, number>;
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const rise = calm ? 0.14 : 0.042;
    const tau = 0.15 + 0.17 * linger;

    /** How strongly the lightning is burning `t` seconds into the play, peaks at 1. */
    const pulseAt = (t: number): number => {
      const d = t - flashAt;
      if (d <= 0) return 0;
      const up = ease.outCubic(clamp01(d / rise));
      return up * Math.exp(-Math.max(0, d - rise * 0.7) / tau);
    };
    /** The bolt and its rims are gone before the final fade. */
    const tail = (t: number): number => ease.smooth(clamp01(1 - (t - flashAt) / (1.02 + 0.32 * linger)));
    /** Everything settles to nothing over the last half second. */
    const settle = (t: number): number => 1 - ease.smooth(clamp01((t - (DUR - 0.58)) / 0.58));
    const cur = (fn: (t: number) => number) => (u: number): number => fn(u * DUR);
    const burn = (t: number): number => Math.min(1, 1.3 * pulseAt(t));

    // ---- Lightning spine in space: from the cloud base down to the ground behind the tombs.
    const strike = fx.rand.range(-1.55, 1.55);
    const cloudX = strike * 0.62 + fx.rand.range(-0.25, 0.25);
    const zBase = -1.5;
    const zDrift = fx.rand.range(-0.22, 0.1);
    const knot = fx.rand.angle();
    const amp = fx.rand.range(0.75, 1.2);
    const nSpine = 16;
    const spine: Vec3[] = [];
    for (let i = 0; i <= nSpine; i++) {
      const t = i / nSpine;
      const env = Math.sin(Math.PI * t) ** 0.65;
      const kx = (Math.sin(t * 12.4 + knot) * 0.58 + Math.sin(t * 25.1 + knot * 1.9) * 0.3 + fx.rand.range(-0.32, 0.32)) * env * 0.4 * amp;
      const kz = (Math.sin(t * 9.1 + knot * 1.3) * 0.5 + fx.rand.range(-0.35, 0.35)) * env * 0.16;
      spine.push([cloudX + (strike - cloudX) * t + kx, 3.15 - 3.11 * t ** 1.04, zBase + zDrift * t + kz]);
    }
    spine[0] = [cloudX, 3.2, zBase];
    spine[nSpine] = [strike, 0.04, zBase + zDrift];
    const trunkPath = linePath(spine);

    // Side branches leave real points on the spine and peel into depth.
    const branchPaths: ((s: number) => Vec3)[] = [];
    const branchCount = Math.max(1, Math.round(forks));
    for (let i = 0; i < branchCount; i++) {
      const t0 = 0.28 + 0.135 * i + fx.rand.range(-0.03, 0.03);
      const root = trunkPath(t0);
      const side = i % 2 === 0 ? 1 : -1;
      const span = (0.62 + 0.55 * fx.rand.next()) * (1 - 0.1 * i);
      const ex = Math.max(-2.5, Math.min(2.5, root[0] + side * span));
      const ey = Math.max(0.5, root[1] - span * fx.rand.range(0.55, 1));
      const ez = root[2] + fx.rand.range(-0.7, 0.25);
      const mid1: Vec3 = [
        root[0] + (ex - root[0]) * 0.34 + fx.rand.range(-0.13, 0.13),
        root[1] + (ey - root[1]) * 0.3 + fx.rand.range(-0.06, 0.06),
        root[2] + (ez - root[2]) * 0.34 + fx.rand.range(-0.12, 0.12),
      ];
      const mid2: Vec3 = [
        root[0] + (ex - root[0]) * 0.68 + fx.rand.range(-0.13, 0.13),
        root[1] + (ey - root[1]) * 0.68 + fx.rand.range(-0.06, 0.06),
        root[2] + (ez - root[2]) * 0.68 + fx.rand.range(-0.12, 0.12),
      ];
      branchPaths.push(linePath([root, mid1, mid2, [ex, ey, ez]]));
    }

    // ---- Windblown sand: births fixed in a volume, gust scales speed while life shrinks so travel stays inside the frame.
    const gk = Math.max(0.75, gust / 4.5);
    const nearEmit = DUR - 0.08 - 0.44 / gk;
    const farEmit = DUR - 0.08 - 0.67 / gk;

    // ---- 1. Storm cloud bank, far layer behind the lightning and the tombs.
    fx.volume({
      name: 'clouds', material: 'earth', fallback: billow,
      pos: [0, 2.62, -1.85],
      size: [2.72 * clouds, 1.12 * clouds],
      thickness: 0.55,
      density: cur((t) => (0.95 + 0.6 * burn(t)) * clouds),
      turbulence: cur((t) => 0.55 + 1.1 * burn(t)),
      flow: (u) => 0.45 + 0.3 * u,
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0.55,
      alpha: cur((t) => (0.62 + 0.38 * burn(t)) * settle(t)),
      p: { age: cur((t) => 0.05 + 0.16 * (t / DUR)), light: 2.35, relief: 1 },
    });

    // ---- 2. Flash glare behind the bolt: the tombs stand dark in front of it as silhouettes.
    fx.shape(flat ? burst : glow, {
      name: 'lightning', pos: [cloudX * 0.2, 1.95, -1.72], size: [2.7, 2.05],
      color: 'accent', color2: 'core', glow: 0.85,
      alpha: cur((t) => Math.min(1, radiance * pulseAt(t)) * settle(t)),
      p: flat ? { radius: 0.92, spikes: 10, sharp: 1.8, inner: 0.3, jitter: 0.4 } : { radius: 1, power: 1.35 },
    });

    // ---- 3. Lightning ribbons: layered outer sheath and hot core, plus the side branches.
    const headTrunk = (u: number): number => ease.outCubic(clamp01((u * DUR - flashAt) / (calm ? 0.12 : 0.05)));
    const headBranch = (u: number): number => ease.outCubic(clamp01((u * DUR - flashAt - 0.025) / (calm ? 0.14 : 0.055)));
    const sheathW = cur((t) => thickness * 5.6 * pulseAt(t) * (0.55 + 0.35 * pulseAt(t)) * tail(t) * settle(t));
    const coreW = cur((t) => thickness * 2.9 * pulseAt(t) * (0.55 + 0.45 * pulseAt(t)) * tail(t) * settle(t));
    const forkW = cur((t) => thickness * 2.4 * pulseAt(t) * (0.45 + 0.5 * pulseAt(t)) * tail(t) * settle(t));
    const boltAlpha = cur((t) => Math.min(1, 2.4 * pulseAt(t) * tail(t) * settle(t)));
    fx.ribbon({
      name: 'lightning', path: trunkPath, segments: 36, head: headTrunk, width: sheathW,
      alpha: boltAlpha, color: ['primary', 'accent'], glow: 0.82,
    });
    fx.ribbon({
      name: 'lightning', path: trunkPath, segments: 36, head: headTrunk, width: coreW,
      alpha: boltAlpha, color: 'core', glow: 0.95,
    });
    for (const path of branchPaths) {
      fx.ribbon({
        name: 'lightning', path, segments: 12, head: headBranch, width: forkW,
        alpha: boltAlpha, color: 'accent', glow: 0.75,
      });
    }

    // ---- 4. Near torn cloud scud crossing the lightning's upper reaches.
    fx.volume({
      name: 'clouds', material: 'earth', fallback: billow,
      pos: [0.55, 3.16, 0.85],
      size: [2.05 * clouds, 0.54 * clouds],
      thickness: 0.85,
      density: cur((t) => (0.68 + 0.55 * burn(t)) * clouds),
      turbulence: cur((t) => 0.7 + 1.2 * burn(t)),
      flow: (u) => 0.6 + 0.35 * u,
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0.5,
      alpha: cur((t) => (0.34 + 0.55 * burn(t)) * settle(t)),
      p: { age: cur((t) => 0.06 + 0.18 * (t / DUR)), light: 2.3, relief: 1.05 },
    });

    // ---- 5. Pool of flash light on the sand at the tombs' feet.
    fx.shape(flat ? disc : glow, {
      name: 'groundGlow', space: 'ground', pos: [0, 0.42, 0.02], size: [2.85, 1.05],
      color: 'accent', color2: 'core', glow: 0.8,
      alpha: cur((t) => Math.min(1, radiance * pulseAt(t)) * settle(t)),
      p: flat ? { radius: 0.94, hole: -0.1, bloom: 1 } : { radius: 1, power: 1.45 },
    });

    // ---- 6. The tombs: three solid batches standing on the ground at different depths.
    const tombFade = cur((t) => settle(t));
    fx.mesh({
      name: 'tombs', geometry: GATE_SOLID, size: 1, pos: [0, 0.36, -burial], variation: 0,
      color: 'secondary', color2: 'primary', color3: 'core', rim: 0.62, emissive: 0.12,
      alpha: tombFade, fallback: 'none',
    });
    fx.mesh({
      name: 'tombs', geometry: OBELISK_SOLID, size: 1, count: 2, radius: 1.5, rot: 0, variation: 0,
      pos: [0, 0.06, -burial],
      color: 'secondary', color2: 'primary', color3: 'core', rim: 0.62, emissive: 0.14,
      alpha: tombFade, fallback: 'none',
    });
    fx.mesh({
      name: 'tombs', geometry: STELA_SOLID, size: 1.1, count: 2, radius: 2.35, rot: 0, variation: 0,
      pos: [0, 0.95, -burial],
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.55, emissive: 0.1,
      alpha: tombFade, fallback: 'none',
    });

    // ---- 7. Windblown sand: near streaks and far dust streaming through depth across the tombs.
    fx.field({
      name: 'sand', sprite: 'spark',
      count: Math.round(1000 * sand * fx.intensity), emit: nearEmit, life: [0.3 / gk, 0.44 / gk],
      from: { shape: 'box', at: [-1.144, 1.01], w: 3.212, h: 1.72 },
      from3d: { shape: 'box', at: [-1.144, 1.01, 0.05], w: 3.212, h: 1.72, d: 3.0 },
      dir: 0, spread: 0.2, speed: [2.4 * gk, 5.2 * gk], gravity: 0.8, drag: 0.15,
      tilt: 0.04, flow: { strength: 0.4 + 0.55 * wobble, scale: 0.8, scroll: 1.6, z: 0.25 + 0.55 * wobble },
      size: [0.55 * grainSize, 1.0 * grainSize], aspect: [2.4, 5.0], rot: 'velocity',
      sizeOver: fade(0.1, 0.3), alphaOver: fade(0.08, 0.3),
      color: ['core', 'primary', 'secondary'], glow: 0.5,
      alpha: 0.88,
    });
    fx.field({
      name: 'sand', sprite: 'mote',
      count: Math.round(1300 * sand * fx.intensity), emit: farEmit, life: [0.42 / gk, 0.67 / gk],
      from: { shape: 'box', at: [-1.273, 1.32], w: 2.954, h: 2.45 },
      from3d: { shape: 'box', at: [-1.273, 1.32, -0.1], w: 2.954, h: 2.45, d: 3.9 },
      dir: 0, spread: 0.3, speed: [1.6 * gk, 3.8 * gk], gravity: 0.5, drag: 0.1,
      tilt: -0.02, flow: { strength: 0.3 + 0.45 * wobble, scale: 1.25, scroll: 1.1, z: 0.2 + 0.4 * wobble },
      size: [0.3 * grainSize, 0.58 * grainSize], aspect: [1.6, 3.0], rot: 'velocity',
      sizeOver: fade(0.15, 0.35), alphaOver: fade(0.12, 0.35),
      color: ['primary', 'secondary'], glow: 0.35,
      alpha: 0.72,
    });

    // ---- 8. The strike's point light: lights the stone faces and clouds on lit hosts.
    fx.light({
      name: 'lightning', color: 'core', radius: 5,
      pos: [strike * 0.55, 1.75, -0.95],
      intensity: cur((t) => 2.6 * radiance * pulseAt(t) * (0.35 + 0.65 * tail(t))),
    });

    if (!calm) fx.feel({ shake: 0.22 });
    fx.sound('wind', { at: 0, volume: 0.2, pitch: 0.72 });
    fx.sound('thunder', { at: flashAt + 0.04, volume: 0.42, pitch: 0.78 });
  },
});
