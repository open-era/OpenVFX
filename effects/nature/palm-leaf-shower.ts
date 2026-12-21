import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, MarkShape, Particle } from '../../core/index.ts';

type Params = 'count' | 'leafSize' | 'fallSpeed' | 'drift' | 'flutter' | 'canopy' | 'area' | 'settle';

// Four seconds: a whole number of drawings in every stepped theme (60 at 15 fps, 48 at 12 fps), so loops never stutter.
const PERIOD = 4;
// Seconds the shower takes to clear after stop().
const RELEASE = 1.2;
const ATTACK = 0.22;
// Air drag on the falling leaflets: they reach a gentle terminal speed, and stay still if a game sets gravity 0.
const DRAG = 1.6;
// Downward pull per unit of crown height, so a taller palm still clears in about the same time.
const PULL = 1.274;

/** Shared builder for both the full and the reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { count, leafSize, fallSpeed, drift, flutter, canopy, area, settle } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const W = area;
  const H = canopy;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const flutterAmt = (calm ? 0.25 : 1) * flutter;
  // Seeded phase and crown offset, so every play draws a different shower without breaking the loop.
  const seedPhase = fx.rand.range(0, TAU);
  const seedJitter = fx.rand.range(-0.35, 0.35);
  // Pointed palm leaflets: crisp petals in the flat themes, long stretched diamonds in the soft themes.
  const shape: MarkShape = soft ? 'diamond' : 'petal';
  const markScale = leafSize * (soft ? 0.72 : 1) * (1 + 0.35 * fx.look.edge);
  const aspect: readonly [number, number] = soft ? [3.4, 4.6] : [1.8, 2.4];
  // Fall speed moves the pull mildly, keeping the far volume's longest fall just above the floor at its highest.
  const pace = fallSpeed <= 1 ? 0.85 + 0.375 * (fallSpeed - 0.6) : 1 + 0.06 * Math.min(1, (fallSpeed - 1) / 0.55);
  const G = PULL * Math.max(0.4, H - 0.1) * pace;
  const crownR = W * 0.3;
  const nearR = W * 0.26;
  const farLife: readonly [number, number] = [1.65, 1.85];
  const mainLife: readonly [number, number] = [1.8, 2.2];
  const nearLife: readonly [number, number] = [1.9, 2.3];
  const settleLife: readonly [number, number] = [0.9 * settle, 1.3 * settle];
  // Spawn upwind by half the breeze's travel so the shower stays centred on the effect.
  const shift = (life: number): number => seedJitter - drift * life * 0.5;
  // Where the wind carries the leaflets down to the floor: the landed leaves gather there.
  const landX = seedJitter + drift * 1.1;
  const driftX = drift * DRAG;

  // Foreshortening twist, flutter bank, and a clean fade/shrink at the floor line.
  const clipLeaf = (p: Particle, twist: number): void => {
    const face = 1 - 0.62 * flutterAmt * (0.5 + 0.5 * Math.cos(p.age * twist + (p.r[0] + seedPhase) * TAU));
    if (face < 0.98) { p.size *= face; p.aspect /= face; }
    if (flutterAmt > 0) p.rot += 0.16 * flutterAmt * Math.sin(p.age * 1.3 + (p.r[1] + seedPhase) * TAU);
    const he = ease.smooth(clamp01(p.y / 0.45));
    if (flat) { p.size *= he; if (he < 0.06) p.alpha = 0; }
    else p.alpha *= he;
  };

  const leafSizeOver = keys([0, 0], [0.12, 1], [0.8, 0.94], [1, 0]);
  const leafAlphaOver = soft ? keys([0, 0], [0.12, 1], [0.8, 0.92], [1, 0]) : 1;
  const leafClose = flat
    ? { size: keys([0, 1], [0.34, 0]) }
    : { size: keys([0, 1], [0.7, 0.4], [1, 0]), alpha: keys([0, 1], [0.6, 0.7], [1, 0]) };

  // ---- 1. The distant mass of the shower: a dense 3D volume of small leaflets pouring from the crown.
  fx.field({
    name: 'farLeaves', sprite: shape, rate: 122 * k * count, life: farLife,
    from: { shape: 'box', w: W * 1.06, h: 1.2, at: [shift(1.75), H + 0.65] },
    from3d: { shape: 'box', w: W * 1.06, h: 1.2, d: W * 0.85, at: [shift(1.75), H + 0.65, 0] },
    dir: -Math.PI / 2, spread: 0.55, tilt: 0.13, speed: [0.15, 0.75],
    gravity: [driftX, -G], drag: DRAG, dragZ: DRAG,
    flow: { strength: 0.32 * flutterAmt, scale: 1.25, scroll: 0.5 * flutterAmt, z: 0.35 * flutterAmt },
    size: [0.08 * markScale, 0.125 * markScale], aspect,
    rot: [seedPhase, seedPhase + TAU], spin: [-(1.2 + 0.9 * flutterAmt + 0.25 * seedPhase), 1.2 + 0.9 * flutterAmt + 0.25 * seedPhase],
    sizeOver: leafSizeOver, alphaOver: leafAlphaOver,
    color: ['secondary', 'primary'], alpha: flat ? 1 : 0.8, glow: soft ? 0.55 : 0.1,
    close: leafClose,
  });

  // ---- 2. The main leaflets: long pointed blades tumbling down from the whole crown volume.
  fx.sprites({
    name: 'leaves', sprite: shape, rate: 68 * k * count, life: mainLife,
    from: { shape: 'disc', r: crownR, at: [shift(2.3), H] },
    flight: { from3d: { shape: 'sphere', at: [shift(2.3), H, 0.15], r: crownR }, tilt: 0.16, dragZ: DRAG, flowZ: 0.4 * flutterAmt },
    dir: -Math.PI / 2, spread: 0.68, speed: [0.15, 0.85],
    gravity: [driftX, -G], drag: DRAG,
    size: [0.11 * markScale, 0.175 * markScale], aspect,
    rot: [seedPhase, seedPhase + TAU], spin: [-(0.6 + 2.2 * flutterAmt + 0.3 * seedPhase), 0.6 + 2.2 * flutterAmt + 0.3 * seedPhase],
    wobble: flutterAmt > 0 ? { amp: 0.2 * flutterAmt, freq: 1.15 } : undefined,
    sizeOver: leafSizeOver, alphaOver: leafAlphaOver,
    color: ['accent', 'primary', 'secondary'], alpha: flat ? 1 : 0.96, glow: soft ? 0.85 : 0.12,
    each(p) { clipLeaf(p, 1.7 + 1.3 * flutterAmt); },
    close: leafClose,
  });

  // ---- 3. Near foreground blades: a few big, bright leaflets closer to the viewer, for parallax in the scene.
  fx.sprites({
    name: 'nearLeaves', sprite: shape, rate: 8 * k * count, life: nearLife,
    from: { shape: 'disc', r: nearR, at: [shift(2.5), H * 0.9] },
    flight: { from3d: { shape: 'sphere', at: [shift(2.5), H * 0.88, 1.0], r: nearR }, tilt: 0.24, dragZ: DRAG, flowZ: 0.5 * flutterAmt },
    dir: -Math.PI / 2, spread: 0.65, speed: [0.1, 0.7],
    gravity: [driftX, -G * 0.92], drag: DRAG,
    size: [0.18 * markScale, 0.26 * markScale], aspect,
    rot: [seedPhase, seedPhase + TAU], spin: [-(0.5 + 1.9 * flutterAmt + 0.3 * seedPhase), 0.5 + 1.9 * flutterAmt + 0.3 * seedPhase],
    wobble: flutterAmt > 0 ? { amp: 0.3 * flutterAmt, freq: 0.95 } : undefined,
    sizeOver: leafSizeOver, alphaOver: leafAlphaOver,
    color: ['core', 'accent', 'primary'], alpha: flat ? 1 : 0.95, glow: soft ? 0.95 : 0.15,
    each(p) { clipLeaf(p, 1.4 + 1.0 * flutterAmt); },
    close: leafClose,
  });

  // ---- 4. Leaves on the floor: the landed contact marks, lying flat where the breeze carried them.
  fx.sprites({
    name: 'fallen', space: 'ground', flat: true, sprite: shape, rate: 17 * k * count, life: settleLife,
    from: { shape: 'box', w: W * 0.84, h: W * 0.4, at: [landX, 0.15] },
    dir: 0, spread: TAU, speed: [0.02, 0.12], drag: 4, gravity: 0,
    size: [0.14 * markScale, 0.21 * markScale], aspect,
    rot: [seedPhase, seedPhase + TAU], spin: 0,
    sizeOver: leafSizeOver, alphaOver: leafAlphaOver,
    color: ['secondary', 'primary'], alpha: flat ? 1 : 0.92, glow: soft ? 0.55 : 0.08,
    close: leafClose,
  });

  // ---- 5. Sunlit pollen specks drifting through the volume between crown and floor.
  fx.field({
    name: 'pollen', sprite: 'mote', rate: 16 * k * count, life: [1.3, 1.9],
    from: { shape: 'box', w: W * 0.95, h: H * 0.8, at: [shift(1.6), H * 0.55] },
    from3d: { shape: 'box', w: W * 0.95, h: H * 0.8, d: W * 0.6, at: [shift(1.6), H * 0.55, 0] },
    dir: 0, spread: TAU, tilt: 0.55, speed: [0.05, 0.25],
    gravity: [driftX * 0.6, -0.2], drag: 0.7,
    flow: { strength: 0.35, scale: 0.9, scroll: 0.8, z: 0.25 },
    size: [0.024, 0.05], aspect: 1, rot: 0, spin: 0,
    sizeOver: keys([0, 0], [0.2, 1], [0.8, 0.9], [1, 0]),
    alphaOver: soft ? keys([0, 0], [0.2, 1], [0.72, 0.85], [1, 0]) : 1,
    color: ['core', 'accent', 'primary'], alpha: flat ? 1 : 0.9, glow: soft ? 0.95 : 0.12,
    close: flat ? { size: keys([0, 1], [0.3, 0]) } : leafClose,
  });

  // Soft breeze through the palm crown, stopping cleanly with the play.
  fx.sound('wind', { loop: true, pitch: 1.42, volume: Math.min(0.4, 0.14 + 0.08 * count) });
}

export default defineEffect({
  id: 'nature.palm-leaf-shower',
  category: 'nature',
  title: 'Palm leaf shower',
  use: 'Play it centred on a palm crown or a tropical clearing when a dense shower of long palm leaflets should fall from the canopy overhead and settle on the floor around the origin.',
  find: {
    en: ['shower of falling palm leaves', 'palm leaf shower', 'falling palm leaves', 'palm leaves', 'palm fronds falling', 'coconut palm leaves', 'tropical leaf fall'],
    zh: ['棕榈叶飘落', '棕榈叶雨', '椰叶飘落', '棕榈树叶落下', '热带落叶'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 4.4,
  extentMax: 8.6,
  center: [0, 2.1],
  kind: 'motes',
  objects: [],
  params: {
    count: { default: 1, min: 0.35, max: 2.4, about: 'How many palm leaflets are in the air at once: 0.35 a sparse drift, 1 the full shower, 2.4 a thick tropical downpour.' },
    leafSize: { default: 1, min: 0.55, max: 1.75, about: 'Size of each long pointed palm leaflet relative to the default.' },
    fallSpeed: { default: 1, min: 0.6, max: 1.55, about: 'How fast the shower drifts down to the floor.' },
    drift: { default: 0.3, min: -1.2, max: 1.2, about: 'Sideways breeze in units per second carrying the leaves; negative blows to the left.' },
    flutter: { default: 1, min: 0, max: 2.2, about: 'How strongly the leaflets rock, bank and twist as they fall; 0 holds them steady.' },
    canopy: { default: 4.2, min: 3, max: 7.2, about: 'Height of the palm crown above the floor, in units.' },
    area: { default: 6.4, min: 3.6, max: 10.5, about: 'Width of the palm crown the shower falls from, in units.' },
    settle: { default: 1, min: 0.45, max: 2.2, about: 'How long landed palm leaflets rest on the floor before they fade.' },
  },
  variants: {
    breeze: {
      about: 'A light, sparse drift: a few large sunlit leaflets rocking down in a gentle green breeze.',
      colors: ['#9ad46a', '#2f7d4f', '#e7f7a8'],
      speed: 0.9,
      params: { count: 0.5, leafSize: 1.25, drift: 0.5, flutter: 1.4, settle: 1.4 },
    },
    gale: {
      about: 'A tropical storm gust: a dense, fast, sideways-driven shower of dark teal green leaflets.',
      colors: ['#4fc3a1', '#155c4e', '#b6f5c9'],
      speed: 1.15,
      params: { count: 2, fallSpeed: 1.4, drift: 1.1, flutter: 2, settle: 0.6 },
    },
    golden: {
      about: 'Warm late-afternoon light: glowing amber and gold leaflets drifting slowly down.',
      colors: ['#f6c35a', '#c66a1e', '#fff1a8'],
      speed: 0.9,
      params: { fallSpeed: 0.8, flutter: 1.3, leafSize: 1.12, settle: 1.5 },
    },
    night: {
      about: 'A moonlit palm grove: cool blue-green leaflets falling in a dim, slow, drifting shower.',
      colors: ['#6b9be0', '#274b7a', '#bfe0ff'],
      params: { count: 1.3, fallSpeed: 0.85, drift: -0.35, settle: 0.8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
