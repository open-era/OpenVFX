import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { barkCamo, hatchLid, hatchPull } from '../../shapes/bark-camo-trapdoor-peel.ts';

type Controls = 'radius' | 'strips' | 'curl' | 'peelTime' | 'flakes' | 'flakeSize' | 'camouflage' | 'drift';

const DURATION = 2.7;
const PEEL_START = 0.22;

/**
 * Shared builder for full motion and reduced motion (`calm`).
 *
 * In ground coordinates x is right and y is away across the floor, with z as height above it in 3D.
 * A round wooden trapdoor lies on the floor at the origin, covered by a thick bark-and-leaf
 * camouflage mat. The peel front sweeps left to right across the hatch: the mat tears away with a
 * pale inner lip, thick bark strips curl up off it, bark flakes and leaf bits tumble off, dust
 * puffs out around the rim, and the hatch with its iron band and pull knob is revealed beneath.
 */
function make(fx: Fx<Controls>, calm: boolean): void {
  const { radius, strips, curl, peelTime, flakes, flakeSize, camouflage, drift } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const depth = 0.16 * R;
  const rng = fx.rand;
  const phase = rng.next() * Math.PI * 2;
  const sideFlip = rng.next() < 0.5 ? 1 : -1;
  const pullAngle = rng.next() * Math.PI * 2;
  const vanishEnd = DURATION - 0.06;
  const holdEnd = DURATION - 0.48;
  const soft = fx.look.edge > 0.2;

  // Whole hatch assembly: appears quickly, holds while the camouflage peels, then sinks away cleanly.
  const gs = (u: number): number => {
    const t = u * DURATION;
    const rise = ease.outCubic(clamp01(t / 0.18));
    const fall = 1 - ease.in(clamp01((t - holdEnd) / Math.max(0.05, vanishEnd - holdEnd)));
    return rise * fall;
  };
  // Linear sweep so the strips can detach at the exact moment the peel front passes their anchor.
  const revealAt = (u: number): number => clamp01((u * DURATION - PEEL_START) / peelTime);
  const frontX = (rev: number): number => (-1.22 + 2.46 * rev) * 1.1 * R;

  // --- The trapdoor lid: a solid lathe-turned hatch with a flanged rim lying on the floor. ---
  const lidProfile: readonly (readonly [number, number])[] = [
    [0, 0],
    [R * 1.05, 0],
    [R * 1.05, depth * 0.78],
    [R * 1.0, depth],
    [0, depth],
  ];
  fx.mesh({
    name: 'trapdoor',
    geometry: { kind: 'lathe', profile: lidProfile, segments: 20 },
    size: gs,
    pos: [0, 0, 0],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    rim: 0.6,
    emissive: 0.08,
    fallback: {
      shape: hatchLid,
      spec: {
        name: 'trapdoor', space: 'ground', dur: DURATION, size: u => R * 1.1 * gs(u),
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { phase },
      },
    },
  });

  // --- The plank face, iron band and rim seam drawn across the top of the lid in 3D as well. ---
  fx.shape(hatchLid, {
    name: 'trapdoor',
    space: 'ground',
    dur: DURATION,
    pos: u => [0, 0, (depth + 0.004) * gs(u)],
    size: u => R * 1.1 * gs(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0,
    p: { phase },
  });

  // --- The iron pull knob on the lid, which sits just right of centre and catches the light. ---
  const pullX = R * 0.36;
  const pullY = R * 0.04;
  const pullProfile: readonly (readonly [number, number])[] = [
    [0, 0],
    [R * 0.12, 0],
    [R * 0.155, R * 0.04],
    [R * 0.105, R * 0.115],
    [0, R * 0.135],
  ];
  fx.mesh({
    name: 'handle',
    geometry: { kind: 'lathe', profile: pullProfile, segments: 12 },
    size: gs,
    pos: u => [pullX * gs(u), pullY * gs(u), depth * gs(u) * 0.99],
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    rim: 0.5,
    emissive: 0.16,
    fallback: {
      shape: hatchPull,
      spec: {
        name: 'handle', space: 'ground', dur: DURATION, size: u => R * 0.62 * gs(u),
        pos: u => [pullX * gs(u), pullY * gs(u)],
        color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
        rot: pullAngle * 0.12,
      },
    },
  });

  // --- The bark-and-leaf camouflage mat lying over the hatch, torn back from the left edge. ---
  fx.shape(barkCamo, {
    name: 'camouflage',
    space: 'ground',
    dur: DURATION,
    pos: u => [0, 0, (depth + 0.01) * gs(u)],
    size: u => R * 1.1 * gs(u),
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0,
    p: { reveal: revealAt, coverage: camouflage, curl, phase },
  });

  // --- Thick bark strips that curl up off the peel front one after another and scatter away. ---
  const stripCount = Math.max(3, Math.round(strips * (calm ? 0.7 : 1) * Math.min(1.5, k)));
  const baseWidth = R * 0.3;
  for (let i = 0; i < stripCount; i++) {
    const r1 = rng.next();
    const r2 = rng.next();
    const r3 = rng.next();
    const r4 = rng.next();
    const frac = clamp01((i + 0.35 + 0.3 * r1) / stripCount);
    const x0 = (-0.94 + 1.88 * frac) * R;
    // The stick peels off just as the torn front reaches its anchor.
    const revAt = clamp01((x0 - frontX(0)) / (frontX(1) - frontX(0)));
    const at = PEEL_START + peelTime * revAt;
    const sd = Math.min(0.9 + 0.2 * r2, DURATION - at - 0.05);
    const chord = Math.sqrt(Math.max(0.12, 1 - (x0 / (R * 1.02)) ** 2));
    const y0 = sideFlip * (((i * 0.6180339887) % 1) * 2 - 1) * R * 0.68 * chord;
    const L = R * (0.6 + 0.32 * r3);
    const w = baseWidth * (0.72 + 0.5 * r4);
    const yaw = (r1 - 0.5) * 0.7;
    const outX = -0.86 + 0.3 * (r2 - 0.5);
    const outY = (r3 - 0.5) * 1.25;
    const outLen = Math.hypot(outX, outY) || 1;
    const dx = outX / outLen;
    const dy = outY / outLen;
    const maxBend = (0.75 + 2.6 * curl) * (0.85 + 0.3 * r4) * (calm ? 0.72 : 1);
    const liftH = (0.14 + 0.8 * curl) * R * (calm ? 0.5 : 1);
    const driftD = drift * R * 0.8 * (calm ? 0.45 : 1);
    const zBase = depth * 0.94 + 0.02;
    const cosYaw = Math.cos(yaw);
    const sinYaw = Math.sin(yaw);
    const path = (s: number, u: number): Vec3 => {
      const p = u;
      const dr = ease.smooth(clamp01((p - 0.08) / 0.92));
      const disp = driftD * dr ** 1.25;
      const lift = ease.outCubic(clamp01(p / 0.3)) * (1 - 0.6 * ease.smooth(clamp01((p - 0.52) / 0.48)));
      const rx = x0 + dx * disp;
      const ry = y0 + dy * disp;
      const rz = zBase + liftH * lift;
      const theta = maxBend * ease.outCubic(clamp01(p / 0.8));
      const phi = 0.08 + 0.44 * p;
      const along = theta > 1e-3
        ? (Math.sin(phi + theta * s) - Math.sin(phi)) * (L / theta)
        : Math.cos(phi) * L * s;
      const across = theta > 1e-3
        ? (Math.cos(phi) - Math.cos(phi + theta * s)) * (L / theta)
        : Math.sin(phi) * L * s;
      const wobY = 0.12 * R * Math.sin(Math.PI * s) * Math.sin(phase + 5 * p + i);
      return [rx + along * cosYaw - wobY * sinYaw, ry + along * sinYaw + wobY * cosYaw, rz + across];
    };
    fx.ribbon({
      name: 'peel',
      space: 'ground',
      at,
      dur: sd,
      path,
      width: u => w * keys([0, 0], [0.05, 1], [0.64, 1], [1, 0])(u),
      taper: s => Math.pow(Math.sin(Math.PI * Math.min(1, 0.03 + s * 0.94)), 0.42) * (0.72 + 0.28 * s),
      color: ['secondary', 'primary', 'accent', 'core'],
      glow: soft ? 0.14 : 0.06,
      segments: 12,
    });
  }

  // --- Bark flakes and leaf bits that tumble off the breaking cover and fall back to the floor. ---
  const flakeCount = Math.max(6, Math.round(flakes * fx.intensity));
  const flakeAt = PEEL_START + 0.04;
  const flakeDur = 1.0;
  const flakeScale = flakeSize * Math.max(0.8, Math.sqrt(R));
  fx.mesh({
    name: 'flakes',
    geometry: 'shards',
    count: flakeCount,
    variation: 0.35,
    at: flakeAt,
    dur: flakeDur,
    size: u => flakeScale * keys([0, 0], [0.06, 1], [0.5, 1], [0.95, 0])(u),
    pos: [0, 0, depth * 0.98],
    radius: R * 0.55,
    speed: (0.55 + 0.7 * drift) * R * (calm ? 0.65 : 1),
    lift: (1.9 + 0.8 * curl) * R * (calm ? 0.7 : 1),
    gravity: 4.2,
    drag: 1.0,
    spin: calm ? 4 : 7,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    rim: 0.45,
    emissive: 0.08,
    fallback: 'none',
  });

  // --- Dust and moss powder kicked out across the floor as the mat tears away. ---
  const dustCount = Math.max(5, Math.round(24 * fx.intensity * (calm ? 0.7 : 1)));
  fx.sprites({
    name: 'dust',
    space: 'ground',
    sprite: 'puff',
    at: PEEL_START + 0.04,
    count: dustCount,
    emit: peelTime * 0.85,
    life: [0.5, 0.95],
    from: { shape: 'ring', r: R * 0.72 },
    speed: [0.3 * R, 0.95 * R * (0.7 + 0.5 * drift)],
    drag: 1.6,
    size: [0.1 * R, 0.19 * R],
    sizeOver: keys([0, 0.4], [0.28, 1.1], [1, 0.85]),
    rot: [0, 6.28],
    spin: calm ? [-0.4, 0.4] : [-0.9, 0.9],
    color: ['core', 'primary', 'secondary'],
    alpha: 0.9,
    alphaOver: fade(0.1, 0.6),
    glow: 0.28,
    depthOffset: p => (0.04 + 0.38 * p.u) * R * (0.4 + 0.6 * p.r[3]),
  });

  fx.sound('whoosh', { at: PEEL_START, volume: 0.3, pitch: 0.72 });
  fx.sound('sweep', { at: PEEL_START + 0.42 * peelTime, volume: 0.26, pitch: 1.1 });
  fx.sound('click', { at: PEEL_START + peelTime + 0.04, volume: 0.2, pitch: 0.8 });
  fx.signal('open', PEEL_START + peelTime);
}

export default defineEffect({
  id: 'nature.bark-camo-trapdoor-peel',
  title: 'Bark camouflage peeling off a trapdoor',
  category: 'nature',
  use: 'Play over a hidden forest hatch as its bark-and-leaf camouflage splits into curling strips and peels away to expose the trapdoor beneath.',
  find: {
    en: ['bark camouflage peeling off trapdoor', 'bark camo trapdoor reveal', 'hidden hatch cover peeling away', 'camouflaged floor hatch uncovered', 'bark cover curling off a trapdoor', 'root cellar hatch peeling open'],
    zh: ['树皮伪装从活板门剥落', '树皮伪装掀开活板门', '伪装剥落露出暗门', '活板门伪装卷起', '树皮盖板揭开'],
  },
  events: ['chest.open', 'break.wood'],
  timing: 'once',
  duration: DURATION,
  extent: 1.6,
  extentMax: 2.45,
  kind: 'peel',
  objects: ['trapdoor', 'handle'],
  params: {
    radius: { default: 1, min: 0.78, max: 1.24, about: 'Half-size of the round trapdoor hatch in effect units.' },
    strips: { default: 7, min: 4, max: 11, about: 'How many thick bark strips curl up off the camouflage.' },
    curl: { default: 0.62, min: 0.34, max: 0.96, about: 'How tightly the peeling bark strips curl up and over.' },
    peelTime: { default: 1.25, min: 0.78, max: 1.72, about: 'Seconds the peel front takes to cross the hatch.' },
    flakes: { default: 22, min: 10, max: 36, about: 'How many bark flakes and leaf bits tumble off the cover.' },
    flakeSize: { default: 0.095, min: 0.05, max: 0.13, about: 'Size of each tumbling bark flake.' },
    camouflage: { default: 0.62, min: 0.18, max: 1, about: 'Density of the lichen patches and pressed leaves on the camouflage; 0.18 is mostly bare bark.' },
    drift: { default: 0.55, min: 0.22, max: 0.95, about: 'How far the peeled strips and flakes scatter outward as they come off.' },
  },
  variants: {
    oldOak: {
      about: 'Thick old-oak plates peel off slowly in fewer, broader, tightly curling strips.',
      colors: ['#8a5a34', '#4a2f1c', '#d9a55f', '#f6e3bd'],
      params: { strips: 5, curl: 0.9, peelTime: 1.55, camouflage: 0.35, flakeSize: 0.11, flakes: 16 },
    },
    mossBlanket: {
      about: 'A dense green moss-and-leaf mat peels quickly away in many narrow strips.',
      colors: ['#5f8f3a', '#2c4a22', '#cfe07a', '#f4ffd8'],
      params: { strips: 10, curl: 0.42, peelTime: 0.85, camouflage: 1, flakes: 34, flakeSize: 0.06, drift: 0.8 },
    },
    quickAmbush: {
      about: 'A small hatch cover flies off in one fast burst with many flaking chips.',
      colors: ['#b9772f', '#5a3a1e', '#f2c67a', '#fff1cf'],
      params: { radius: 0.82, strips: 4, curl: 0.96, peelTime: 0.82, flakes: 32, flakeSize: 0.12, drift: 0.95, camouflage: 0.5 },
    },
    slowReveal: {
      about: 'A big calm reveal where the whole mat lifts slowly in loosely curling strips.',
      colors: ['#7f8a52', '#3d4326', '#cfc47c', '#f7f4d6'],
      params: { radius: 1.18, strips: 6, curl: 0.45, peelTime: 1.7, flakes: 12, flakeSize: 0.07, drift: 0.3, camouflage: 0.78 },
    },
  },
  build: fx => make(fx, false),
  reduced: fx => make(fx, true),
});
