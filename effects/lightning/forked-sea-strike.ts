import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { splash } from '../../shapes/matter.ts';

type Param = 'height' | 'thickness' | 'forks' | 'jag' | 'plume' | 'spray' | 'reach' | 'foam';

const DURATION = 1.7;
const HIT = 0.11;

export default defineEffect({
  id: 'lightning.forked-sea-strike',
  title: 'Forked sea strike',
  category: 'lightning',
  use: 'Place on the sea surface where a branching lightning bolt comes down to raise a water plume, thrown droplets and spreading foam rings.',
  find: {
    en: ['branching lightning splash at sea', 'forked lightning strikes the sea', 'bolt hitting ocean water', 'sea strike plume and foam rings', 'lightning splash on water'],
    zh: ['海上分叉闪电', '闪电击中海面', '分叉雷电入海', '海水溅起闪电', '海面雷击水花'],
  },
  events: ['strike.lightning'],
  timing: 'once',
  duration: DURATION,
  center: [0, 2],
  extent: 3,
  extentMax: 3.6,
  kind: 'branch',
  objects: [],
  elemental: true,
  params: {
    height: { default: 4, min: 2.8, max: 5, about: 'Height of the descending bolt above the sea surface.' },
    thickness: { default: 0.15, min: 0.09, max: 0.24, about: 'Thickness of the main lightning channel and its forks.' },
    forks: { default: 3, min: 1, max: 4, about: 'Number of branches that split off the main channel.' },
    jag: { default: 0.3, min: 0.14, max: 0.46, about: 'Sideways and depth kink of each bend in the bolt.' },
    plume: { default: 1.9, min: 1.2, max: 2.8, about: 'Height of the water plume and the throw of its droplets.' },
    spray: { default: 48, min: 22, max: 90, about: 'Number of droplets and puffs thrown up from the contact point.' },
    reach: { default: 2.2, min: 1.4, max: 3, about: 'Outer radius of the foam rings spreading over the sea.' },
    foam: { default: 0.16, min: 0.09, max: 0.25, about: 'Thickness of the foam ring rims as a share of their radius.' },
  },
  variants: {
    nightSquall: {
      about: 'A cold blue-white strike with more forks and broad slow foam for a dark storm sea.',
      colors: ['#7fa8ff', '#2b46c8', '#cfe6ff', '#ffffff'],
      params: { height: 4.5, thickness: 0.1, forks: 4, jag: 0.36, reach: 2.8, foam: 0.13, plume: 2.1, spray: 56 },
    },
    closeSnap: {
      about: 'A low thick bolt snapping close to the water with a small tight splash.',
      colors: ['#ffcf6b', '#d96b2b', '#fff1c9', '#ffffff'],
      params: { height: 2.9, thickness: 0.19, forks: 2, jag: 0.15, plume: 1.25, spray: 26, reach: 1.5, foam: 0.22 },
    },
    foamBloom: {
      about: 'A tall spout and a broad heavy foam bloom with a dense spray for an open-sea strike.',
      colors: ['#5ff0e0', '#1a6f9e', '#d8fff8', '#ffffff'],
      params: { height: 4.6, thickness: 0.14, forks: 3, jag: 0.32, plume: 2.75, spray: 86, reach: 3, foam: 0.25 },
    },
  },
  build(fx) {
    const { height, thickness, forks, jag, plume, spray, reach, foam } = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const h = height * k;
    const P = plume * k;
    const phase = fx.rand.angle();

    // ---- The branching bolt. Every channel is a ribbon in space: x across, y up, z depth toward the viewer.
    // The main channel kinks alternately across and in depth, so the 0 degree and 45 degree views show the
    // same jagged strike bending through space.
    const N = 10;
    const topX = fx.rand.range(-0.13, 0.13) * h;
    const topZ = fx.rand.range(-0.24, 0.24) * h;
    const points: [number, number, number][] = [];
    for (let i = 0; i <= N; i += 1) {
      const t = i / N;
      if (i === 0) {
        points.push([topX, h, topZ]);
      } else if (i === N) {
        points.push([0, 0, 0]);
      } else {
        const env = Math.sin(Math.PI * t);
        const flips = i % 2 === 0 ? 1 : -1;
        const kx = flips * fx.rand.range(0.55, 1.1) + fx.rand.range(-0.25, 0.25);
        const kz = -flips * fx.rand.range(0.45, 1) + fx.rand.range(-0.25, 0.25);
        points.push([
          topX * (1 - t) + jag * k * 1.5 * env * kx,
          h * (1 - t) + h * fx.rand.range(-0.02, 0.02),
          topZ * (1 - t) + jag * k * 1.6 * env * kz,
        ]);
      }
    }
    const sample = (list: [number, number, number][], s: number): [number, number, number] => {
      const f = Math.max(0, Math.min(1, s)) * (list.length - 1);
      const i = Math.min(list.length - 2, Math.floor(f));
      const a = list[i]!;
      const b = list[i + 1]!;
      const t = f - i;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    };

    const boltDur = 0.86;
    const charge = keys([0, 0.05], [0.14, 1], [0.28, 0.78], [0.4, 1], [0.52, 0.72], [0.64, 0.9], [0.78, 0.45], [0.9, 0.18], [1, 0]);
    const head = (u: number): number => Math.min(1, (u * boltDur) / HIT);
    const wire = (u: number): number => Math.max(0, thickness * k * charge(u) * (1 + 0.4 * fx.look.solid));
    const mainPath = (s: number): [number, number, number] => sample(points, s);

    if (soft) {
      fx.ribbon({
        name: 'bolt', dur: boltDur, segments: N, head, tail: 0, path: mainPath,
        width: u => wire(u) * 6.5, taper: s => 0.55 + 0.45 * s,
        color: ['secondary', 'primary'], alpha: u => 0.4 * charge(u), glow: 1,
      });
    }
    fx.ribbon({
      name: 'bolt', dur: boltDur, segments: N, head, tail: 0, path: mainPath,
      width: u => wire(u) * 2.5, taper: s => 0.62 + 0.38 * s,
      color: ['secondary', 'secondary', 'primary', 'accent'], glow: 0.65,
    });
    fx.ribbon({
      name: 'bolt', dur: boltDur, segments: N, head, tail: 0, path: mainPath,
      width: u => wire(u) * 0.7, taper: s => 0.7 + 0.3 * s,
      color: ['accent', 'core', 'core'], glow: 1,
    });

    // Branches split off real bends of the main channel and fork both sideways and in depth.
    const roots = [2, 4, 6, 7];
    const forkCount = Math.max(1, Math.min(4, Math.round(forks)));
    for (let i = 0; i < forkCount; i += 1) {
      const rootIdx = roots[i]!;
      const root = points[rootIdx]!;
      const sideX = i % 2 === 0 ? 1 : -1;
      const sideZ = i < 2 ? -1 : 1;
      const reachX = fx.rand.range(0.34, 0.52) * h * 0.82;
      const drop = Math.min(root[1] * 0.72, h * fx.rand.range(0.16, 0.32));
      const tipY = Math.max(0.08 * h, root[1] - drop);
      const fpts: [number, number, number][] = [[root[0], root[1], root[2]]];
      const fN = 5;
      for (let j = 1; j < fN; j += 1) {
        const t = j / fN;
        const bend = Math.sin(Math.PI * t);
        fpts.push([
          root[0] + sideX * reachX * t + jag * k * 0.55 * bend * fx.rand.range(-1, 1),
          root[1] + (tipY - root[1]) * t + jag * k * 0.32 * bend * fx.rand.range(-0.6, 0.6),
          root[2] + sideZ * reachX * 0.72 * t + jag * k * 0.55 * bend * fx.rand.range(-1, 1),
        ]);
      }
      fpts.push([root[0] + sideX * reachX, tipY, root[2] + sideZ * reachX * 0.72]);
      const fdelay = (rootIdx / N) * HIT;
      const fdur = Math.max(0.34, boltDur - fdelay);
      const fcharge = keys([0, 0.08], [0.2, 1], [0.42, 0.75], [0.56, 0.95], [0.72, 0.6], [0.88, 0.2], [1, 0]);
      fx.ribbon({
        name: 'forks', at: fdelay, dur: fdur, segments: fN, tail: 0,
        head: u => Math.min(1, (u * fdur) / 0.07),
        path: s => sample(fpts, s),
        width: u => Math.max(0, thickness * k * 1.15 * fcharge(u) * (1 + 0.4 * fx.look.solid)),
        taper: s => (1 - s) * (1 - 0.35 * s),
        color: ['core', 'accent', 'primary', 'secondary'], glow: 0.7,
      });
    }

    // ---- Contact flash: an impact star at the water surface, a hot pool on the sea and a short light.
    const flare = (0.8 + 0.2 * plume) * k;
    fx.shape(burst, {
      name: 'flash', at: HIT - 0.012, dur: 0.36, pos: [0, 0.12 * k],
      size: u => flare * fall(0.16)(u), rot: phase,
      color: 'accent', color2: 'core', glow: 0.85,
      p: { spikes: 9, sharp: 2.3, inner: 0.24, jitter: 0.46 },
    });
    fx.shape(glow, {
      name: 'flash', space: 'ground', at: HIT - 0.01, dur: 0.55, pos: [0, 0],
      size: [1.85 * k, 0.74 * k],
      color: 'secondary', color2: 'primary', glow: 0.85,
      alpha: keys([0, 0], [0.1, 1], [0.36, 0.52], [1, 0]),
    });
    fx.light({
      name: 'flash', at: HIT, dur: 0.42, color: 'primary',
      intensity: keys([0, 0], [0.1, 1.9], [0.45, 0.6], [1, 0]), radius: 4.4 * k,
    });

    // ---- Foam rings spread flat on the sea surface in ground space.
    const foamW = Math.max(0.03, foam);
    fx.shape(ring, {
      name: 'foam', space: 'ground', at: HIT, dur: 1.12,
      size: [reach * k * 1.04, reach * k * 0.44],
      color: 'primary', color2: 'secondary', glow: 0.45,
      alpha: fall(0.22),
      p: { radius: ramp(0.1, 0.94, ease.outCubic), width: ramp(foamW, 0.018, ease.out) },
    });
    fx.shape(ring, {
      name: 'foam', space: 'ground', at: HIT + 0.14, dur: 0.98,
      size: [reach * k * 0.72, reach * k * 0.31],
      color: 'accent', color2: 'core', glow: 0.5,
      alpha: fall(0.2),
      p: { radius: ramp(0.08, 0.92, ease.outCubic), width: ramp(foamW * 1.2, 0.022, ease.out) },
    });

    // ---- The water plume: a risen teardrop jet and a ring of crown jets in space, with an upright splash shape
    // as the flat hosts' projection of the same crown.
    const crownR = 0.66 * P + 0.42;
    const colRise = keys([0, 0], [0.1, 1], [0.3, 0.92], [0.56, 0.56], [0.8, 0.24], [1, 0]);
    const colErode = keys([0, 0], [0.3, 0], [0.55, 0.3], [0.78, 0.7], [1, 1]);
    const jet = {
      kind: 'lathe' as const,
      profile: [[0.06, 0], [0.3, 0.14], [0.34, 0.36], [0.2, 0.66], [0, 1]] as [number, number][],
      segments: 12,
    };
    fx.mesh({
      name: 'plume', geometry: jet, at: HIT, dur: 0.95,
      size: u => P * 0.95 * colRise(u), count: 1, variation: 0.08, pos: [0, 0, 0],
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.9, emissive: 0.22, erode: colErode,
      fallback: {
        shape: splash,
        spec: {
          name: 'plume', at: HIT, dur: 0.82, pos: [0, crownR * 0.63], size: crownR,
          color: 'core', color2: 'secondary', color3: 'primary',
          glow: soft ? 0.16 : 0.08, alpha: fall(0.72),
          p: { age: ramp(0, 1), lift: 1, spread: 1 },
        },
      },
    });
    const fingerRise = keys([0, 0], [0.12, 1], [0.34, 0.9], [0.6, 0.55], [0.84, 0.2], [1, 0]);
    const fingerErode = keys([0, 0], [0.32, 0], [0.58, 0.28], [0.82, 0.72], [1, 1]);
    fx.mesh({
      name: 'plume', geometry: jet, at: HIT + 0.01, dur: 0.86,
      count: 7, variation: 0.3, pos: [0, 0, 0],
      radius: u => (0.16 + 0.34 * ease.outCubic(u)) * P * 0.62,
      size: u => P * 0.62 * fingerRise(u),
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.9, emissive: 0.2, erode: fingerErode,
      fallback: 'none',
    });

    // ---- Droplets are thrown in a 3D cone from the contact point, fall back under the game's gravity and fade.
    const g = 8.5;
    fx.field({
      name: 'spray', sprite: 'drop', at: HIT + 0.01, emit: 0.12,
      count: Math.max(6, Math.round(spray * fx.intensity)),
      life: [0.4, 0.68],
      from3d: { shape: 'sphere', at: [0, 0.25 * P, 0], r: 0.22 * P },
      from: { shape: 'disc', at: [0, 0.25 * P], r: 0.3 * P },
      dir: Math.PI / 2, spread: 1.2, tilt: 0.35,
      speed: [Math.sqrt(2 * g * P * 0.72), Math.sqrt(2 * g * P * 1.28)],
      gravity: g, gravityZ: 0, drag: 0.8, dragZ: 0.8,
      size: [0.06 * k, 0.12 * k], aspect: [1.7, 3], rot: 'velocity',
      sizeOver: keys([0, 0.3], [0.14, 1], [0.7, 0.75], [1, 0]),
      alphaOver: keys([0, 0.2], [0.08, 1], [0.68, 0.9], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 0.28,
    });
    fx.field({
      name: 'spray', sprite: 'puff', at: HIT + 0.05, emit: 0.3,
      count: Math.max(3, Math.round(spray * 0.32 * fx.intensity)),
      life: [0.42, 0.72],
      from3d: { shape: 'sphere', at: [0, 0.52 * P, 0], r: 0.36 * P },
      from: { shape: 'disc', at: [0, 0.55 * P], r: 0.4 * P },
      dir: Math.PI / 2, spread: 1.5, tilt: 0.5,
      speed: [0.18 * k, 0.62 * k], gravity: -0.55, gravityZ: 0, drag: 1.3, dragZ: 1.3,
      size: [0.11 * P, 0.24 * P],
      sizeOver: keys([0, 0], [0.22, 1], [0.62, 0.95], [1, 0]),
      alphaOver: keys([0, 0.2], [0.16, 0.8], [0.6, 0.45], [1, 0]),
      color: ['core', 'primary', 'secondary'],
      glow: soft ? 0.12 : 0.05,
    });

    fx.feel({ at: HIT, shake: 0.26 });
    fx.sound('zap', { at: 0, pitch: 0.9, volume: 0.78 });
    fx.sound('thunder', { at: HIT, pitch: 0.82, volume: 0.95 });
    fx.sound('splash', { at: HIT + 0.03, pitch: 1.02, volume: 0.8 });
    fx.signal('contact', HIT);
  },
});
