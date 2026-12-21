import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { leafPeel, leafShadow, padBean } from '../../shapes/leaf-paw-peel.ts';

type Control =
  | 'leafSize' | 'breadth' | 'bend' | 'curl' | 'peelTime' | 'drift' | 'flutter' | 'motes' | 'padSize';

const DURATION = 2.0;
const SPAN = 0.9;
const PAW: readonly { at: Vec2; r: number; main: boolean }[] = [
  { at: [0.02, -0.12], r: 0.34, main: true },
  { at: [-0.46, 0.22], r: 0.17, main: false },
  { at: [-0.15, 0.40], r: 0.19, main: false },
  { at: [0.18, 0.38], r: 0.18, main: false },
  { at: [0.46, 0.21], r: 0.16, main: false },
];

function buildLeaf(fx: Fx<Control>, calm: boolean): void {
  const { leafSize, breadth, bend, curl, peelTime, drift, flutter, motes, padSize } =
    fx.p as Record<Control, number>;
  const k = Math.sqrt(fx.intensity);
  const padK = padSize * k;
  const leafBase = leafSize * k;
  const peelDur = DURATION * peelTime;
  const liftDur = DURATION - peelDur;
  const peelT = peelTime;

  // Seeded pose and motion: the lean of the leaf on the pad, its grain, and the flutter phase.
  const baseRot = 0.26 + fx.rand.range(-0.06, 0.06);
  const grain = fx.rand.range(0, 1);
  const phase = fx.rand.range(0, TAU);
  const flyDir = 0.56 + fx.rand.range(-0.05, 0.05);
  const dx = Math.cos(flyDir);
  const dy = Math.sin(flyDir);
  const px = -dy;
  const py = dx;
  const flut = flutter * (calm ? 0.25 : 1);
  const travelMax = drift * 1.30 * (calm ? 0.5 : 1);
  const [sx, sy]: Vec2 = [0.56 * padK, -0.42 * padK];

  // ---- The paw pad it peels from: five soft dome beans resting on the floor.
  const pawOut = (u: number): number => 1 - ease.smooth(clamp01((u - 0.84) / 0.13));
  for (let i = 0; i < PAW.length; i++) {
    const pad = PAW[i]!;
    const x = pad.at[0] * padK;
    const y = pad.at[1] * padK;
    const r = pad.r * padK;
    const color = pad.main ? 'secondary' : 'accent';
    const color2 = pad.main ? 'primary' : 'secondary';
    const color3 = pad.main ? 'accent' : 'primary';
    const size = (u: number): number => r * pawOut(u);
    fx.mesh({
      name: 'paw', geometry: 'dome', dur: DURATION, size, pos: [x, y, 0], count: 1, variation: 0, spin: 0,
      speed: 0, lift: 0, gravity: 0, drag: 0, color, color2, color3, rim: 0.55, emissive: 0.16 * k,
      fallback: {
        shape: padBean,
        spec: {
          name: 'paw', dur: DURATION, pos: [x, y], size: (u: number): number => r * 1.12 * pawOut(u),
          color, color2, color3, glow: 0.1, p: { lobe: pad.main ? 1 : 0, shine: 0.55, grain: 0.18 + 0.11 * i },
        },
      },
    });
  }

  // ---- Soft contact shadow on the paw and floor: hugs the leaf while it peels, then shrinks away as it lifts.
  const shadowSize = (u: number): number => {
    if (u <= peelT) return leafBase * (0.98 - 0.15 * ease.inOut(clamp01(u / peelT / 0.94)));
    const v = (u - peelT) / (1 - peelT);
    return leafBase * 0.83 * (1 - ease.smooth(clamp01((v - 0.10) / 0.72)));
  };
  const shadowPos = (u: number): Vec2 => {
    if (u <= peelT) return [sx - 0.05 * padK, sy - 0.07 * padK];
    const v = (u - peelT) / (1 - peelT);
    const lag = travelMax * 0.34 * ease.outCubic(v);
    return [sx - 0.05 * padK + dx * lag, sy - 0.07 * padK + dy * lag];
  };
  const shadowPeel = (u: number): number => {
    if (u <= peelT) return ease.inOut(clamp01(u / peelT / 0.94));
    const v = (u - peelT) / (1 - peelT);
    return 1 - 0.72 * ease.outCubic(clamp01((v - 0.03) / 0.66));
  };
  const shadowRot = (u: number): number => {
    if (u <= peelT) return baseRot;
    return baseRot + flut * 0.6 * ((u - peelT) / (1 - peelT));
  };
  const shadowP = { span: SPAN, breadth, bend, roll: curl, peel: shadowPeel };
  fx.shape(leafShadow, {
    name: 'shadow', space: 'ground', dur: DURATION, size: shadowSize, pos: shadowPos, rot: shadowRot,
    color: 'secondary', color2: 'primary', glow: 0, p: shadowP,
  });

  // ---- The intact leaf peeling off the pad, lying on the paw on the floor (ground space).
  const groundP = {
    span: SPAN, breadth, bend, roll: curl, grain,
    peel: (u: number): number => Math.pow(clamp01(u / 0.97), 1.35),
    back: 0, wave: 0, phase: 0,
  };
  fx.shape(leafPeel, {
    name: 'leaf', space: 'ground', dur: peelDur, size: leafBase, pos: [sx, sy], rot: baseRot,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.18, p: { ...groundP, layer: 0 },
  });
  fx.shape(leafPeel, {
    name: 'leaf', space: 'ground', dur: peelDur, size: leafBase, pos: [sx, sy], rot: baseRot,
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.18, p: { ...groundP, layer: 1 },
  });

  // ---- The freed leaf curling upright and fluttering away across the air (view space).
  const travel = (u: number): number => travelMax * ease.outCubic(clamp01(u / 0.94));
  const sway = (u: number): number => flut * 0.15 * Math.sin(u * TAU * 1.2 + phase) * Math.sin(Math.PI * clamp01(u));
  const liftPos = (u: number): Vec2 => [sx + dx * travel(u) + px * sway(u), sy + dy * travel(u) + py * sway(u)];
  const flipT = (u: number): number => (calm ? 0 : ease.inOut(clamp01((u - 0.30) / 0.26)));
  const shrink = (u: number): number => 1 - ease.smooth(clamp01((u - 0.68) / 0.24));
  const sizeY = (u: number): number => leafBase * (1 + 0.06 * Math.sin(Math.PI * clamp01(u))) * shrink(u);
  const sizeX = (u: number): number => sizeY(u) * (0.14 + 0.86 * Math.abs(Math.cos(Math.PI * flipT(u))));
  const liftRot = (u: number): number =>
    baseRot + flut * (0.95 * u + 0.22 * Math.sin(u * TAU * 1.3 + phase) * Math.sin(Math.PI * clamp01(u)));
  const liftPeel = (u: number): number => 1 - 0.72 * ease.outCubic(clamp01((u - 0.03) / 0.66));
  const liftWave = (u: number): number => flut * 0.085 * ease.inOut(clamp01(u / 0.28)) * shrink(u);
  const liftPhase = (u: number): number => phase + u * 6.5;
  const liftP = {
    span: SPAN, breadth, bend, roll: curl, grain,
    peel: liftPeel, back: flipT, wave: liftWave, phase: liftPhase,
  };
  fx.shape(leafPeel, {
    name: 'leaf', at: peelDur, dur: liftDur, size: [sizeX, sizeY], pos: liftPos, rot: liftRot,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.22, p: { ...liftP, layer: 0 },
  });
  fx.shape(leafPeel, {
    name: 'leaf', at: peelDur, dur: liftDur, size: [sizeX, sizeY], pos: liftPos, rot: liftRot,
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.22, p: { ...liftP, layer: 1 },
  });

  // ---- Pad dust and dew released where the leaf lifts off, in 3D above the pad.
  const jitterX = fx.rand.range(-0.05, 0.05);
  const jitterZ = fx.rand.range(-0.04, 0.04);
  const emit = Math.min(peelDur * 0.72, DURATION - 0.12 - 0.92 - 0.04);
  fx.field({
    name: 'motes', sprite: 'mote', count: Math.max(1, Math.round(motes * fx.intensity)),
    at: 0.10, emit, life: [0.48, 0.90],
    from3d: { shape: 'cone', r: 0.42 * padK, h: 0.44 * padK, at: [0.10 * padK + jitterX, 0.05 * padK, jitterZ] },
    speed: [0.45, 1.45], gravity: 2.6, drag: 1.5,
    flow: { strength: 0.22, scale: 0.38, scroll: 1.1, z: 0.18 },
    size: [0.042, 0.078], sizeOver: (u: number): number => 1 - 0.85 * u * u,
    alphaOver: (u: number): number => 1 - u * u, color: ['core', 'primary', 'accent'], glow: 0.5,
  });

  fx.sound('sweep', { at: 0.03, volume: 0.22, pitch: 1.15 });
  fx.sound('pop', { at: peelDur * 0.96, volume: 0.26, pitch: 1.3 });
}

export default defineEffect({
  id: 'nature.leaf-paw-peel',
  title: 'Leaf peeling off a paw pad',
  category: 'nature',
  use: 'Play at a dog paw on the ground as one intact leaf curls up off the pad and flutters free.',
  find: {
    en: ['leaf peeling off dog paw', 'leaf stuck to paw pad', 'dog paw leaf peel', 'leaf curling off a paw', 'paw pad leaf lift'],
    zh: ['狗爪上的叶子脱落', '叶片从爪垫卷起', '狗爪粘着树叶', '叶子卷离爪垫', '脚掌上的落叶'],
  },
  events: ['footstep', 'pickup.item'],
  timing: 'once', duration: DURATION, extent: 2.9, extentMax: 4.2,
  kind: 'peel', objects: ['paw'],
  params: {
    leafSize: { default: 1.18, min: 0.85, max: 1.45, about: 'Half-size of the leaf in units.' },
    breadth: { default: 0.4, min: 0.28, max: 0.54, about: 'How broad the blade is against its length.' },
    bend: { default: 0.24, min: 0.08, max: 0.45, about: 'How far the leaf midrib bows to one side.' },
    curl: { default: 0.72, min: 0.35, max: 1, about: 'Thickness of the rolled scroll the peeled part curls into.' },
    peelTime: { default: 0.56, min: 0.4, max: 0.74, about: 'Share of the play the leaf takes to peel off the pad.' },
    drift: { default: 1.05, min: 0.55, max: 1.6, about: 'How far the freed leaf flutters away in units.' },
    flutter: { default: 1, min: 0.35, max: 1.6, about: 'How much the freed leaf turns and ripples.' },
    motes: { default: 32, min: 10, max: 50, about: 'Number of pad dust and dew specks released.' },
    padSize: { default: 1, min: 0.72, max: 1.32, about: 'Scale of the paw pad the leaf peels off.' },
  },
  variants: {
    autumn: {
      about: 'A dry amber leaf curls tightly and skitters far on the breeze.',
      colors: ['#e0863a', '#8a4420', '#ffd27a', '#fff3d0'],
      params: { curl: 0.92, peelTime: 0.48, drift: 1.36, breadth: 0.34, bend: 0.4 }, speed: 1.1,
    },
    gentle: {
      about: 'A small leaf peels slowly and barely lifts off the pad.',
      params: { peelTime: 0.72, drift: 0.6, flutter: 0.5, leafSize: 0.95, curl: 0.55 }, speed: 0.85,
    },
    breezy: {
      about: 'A fresh green leaf is caught by a gust and whirls a long way.',
      colors: ['#63b84a', '#1e5a3a', '#c6f06a'],
      params: { drift: 1.56, flutter: 1.55, peelTime: 0.42, leafSize: 1.34, motes: 42 }, speed: 1.15,
    },
    barePaw: {
      about: 'Just the leaf peeling and fluttering, for a game that draws its own dog.',
      parts: { paw: { off: true } },
      params: { curl: 0.82, drift: 1.24, flutter: 1.2 },
    },
  },
  build(fx) {
    buildLeaf(fx, false);
  },
  reduced(fx) {
    buildLeaf(fx, true);
  },
});
