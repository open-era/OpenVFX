import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { millDawn, millMist, millPool, millSails, millShadow } from '../../shapes/ambient-mill-through-thinning-mist.ts';

type Params =
  | 'millSize'
  | 'sailSpan'
  | 'sailSpeed'
  | 'sailWidth'
  | 'mistHeight'
  | 'mistDensity'
  | 'reveal'
  | 'drift'
  | 'wisps'
  | 'backlight';

const DURATION = 3.6;
/** Fraction of the play when the mist starts closing back over the sinking mill. */
const CLOSE_AT = 0.8;
/** Share of the play over which the mill sinks back into the closing mist. */
const SINK = 0.17;

/** Tower profile (radius, height): flared plinth, tapered stone barrel, gallery ledge and under-eave. */
const TOWER: readonly (readonly [number, number])[] = [
  [0.54, 0.0], [0.54, 0.07], [0.45, 0.12], [0.42, 0.44], [0.39, 0.78],
  [0.36, 1.08], [0.38, 1.14], [0.46, 1.16], [0.46, 1.19], [0.38, 1.23], [0.36, 1.28],
];

/** Cap profile (radius, height above the tower top): flared eave, conical thatch and finial. */
const CAP: readonly (readonly [number, number])[] = [
  [0.42, 0.0], [0.42, 0.05], [0.35, 0.12], [0.25, 0.26], [0.13, 0.42],
  [0.05, 0.52], [0.03, 0.58], [0.055, 0.61], [0.02, 0.64], [0.0, 0.70],
];

/** Arched door outline in [right, up]. */
const DOOR: readonly (readonly [number, number])[] = [
  [-0.11, 0.0], [0.11, 0.0], [0.11, 0.22], [0.09, 0.30], [0.04, 0.36], [0.0, 0.375],
  [-0.04, 0.36], [-0.09, 0.30], [-0.11, 0.22],
];

/** Hub drum outline in [right, up], extruded along the away axis toward the viewer. */
const HUB: readonly (readonly [number, number])[] = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * TAU;
  return [Math.cos(a) * 0.1, Math.sin(a) * 0.1] as const;
});

/** Both the full and the reduced-motion build, so the two never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { millSize, sailSpan, sailSpeed, sailWidth, mistHeight, mistDensity, reveal, drift, wisps, backlight } =
    fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const travel = calm ? 0.28 : 1;
  const spinK = calm ? 0.32 : 1;
  const phFar = fx.rand.range(0.4, 6.2);
  const phNear = fx.rand.range(0.4, 6.2);
  const phPool = fx.rand.range(0.4, 6.2);
  const spin0 = fx.rand.range(0, TAU);

  const openAt = (u: number): number => ease.outCubic(clamp01((u - 0.06) / Math.max(0.05, reveal - 0.06)));
  const closeAt = (u: number): number => ease.in(clamp01((u - CLOSE_AT) / SINK));
  const emerge = (u: number): number => openAt(u) * (1 - closeAt(u));
  const sink = (u: number): number => 1 - ease.inCubic(clamp01((u - CLOSE_AT) / SINK));
  const millReveal = (u: number): number => 0.78 + 0.22 * ease.outCubic(clamp01((u - 0.05) / 0.48));
  const millIn = (u: number): number => millReveal(u) * sink(u);
  const unit = (u: number): number => millSize * k * millIn(u);
  const driftPhase = (u: number): number => travel * drift * (u - 0.35) * 1.15;
  const bankX = (u: number): number => travel * drift * 0.2 * (u - 0.45) * k;

  const veilIn = keys([0, 0], [0.03, 0], [0.1, 1], [0.85, 1], [0.97, 0]);
  const growIn = keys([0, 0.86], [0.04, 0.86], [0.11, 1], [0.88, 1], [0.97, 0]);
  const poolIn = keys([0, 0], [0.03, 0], [0.12, 1], [0.84, 1], [0.96, 0]);
  const dawnIn = keys([0, 0], [0.04, 0], [0.16, 1], [0.78, 0.86], [0.94, 0]);

  // 1. Dawn glow breaking behind the far mist: soft light that lifts the mist rim.
  fx.shape(millDawn, {
    name: 'backlight', dur: DURATION,
    pos: [0.12 * k, 1.34 * k, -1.2 * k],
    size: [u => 1.85 * k * growIn(u) * (0.82 + 0.18 * backlight), u => 1.5 * k * growIn(u) * (0.82 + 0.18 * backlight)],
    color: 'core', color2: 'accent',
    alpha: u => clamp01(dawnIn(u) * backlight),
    glow: soft ? 0.5 : 0.06,
    p: { radius: 0.78, power: 2 },
  });

  // 2. Far mist bank standing behind the mill: a ray-marched volume in 3D hosts with the bank shape as fallback.
  fx.volume({
    name: 'mist', material: 'steam', fallback: millMist, dur: DURATION,
    pos: u => [bankX(u) * 0.7, 0.96 * k, -0.9 * k],
    size: [u => 1.92 * k * growIn(u), u => 1.15 * mistHeight * k * growIn(u)],
    thickness: 0.5,
    density: u => mistDensity * (1.7 - 0.95 * emerge(u)),
    turbulence: 0.42,
    flow: calm ? 0.08 : 0.26,
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: veilIn,
    glow: soft ? 0.2 : 0.04,
    p: {
      level: u => 0.56 - 0.9 * emerge(u),
      billow: 1.02,
      density: u => mistDensity * (1.1 - 0.34 * emerge(u)),
      drift: u => driftPhase(u) * 0.9,
      gap: u => 0.55 * emerge(u),
      phase: phFar,
    },
  });

  // 3. Ground fog pooled on the floor around the foot of the tower.
  fx.shape(millPool, {
    name: 'mist', space: 'ground', material: 'steam', dur: DURATION,
    pos: u => [bankX(u) * 0.45, 0.06 * k, 0.008],
    size: [u => 2.1 * k * growIn(u), u => 0.48 * k * growIn(u)],
    color: 'accent', color2: 'primary', color3: 'secondary',
    alpha: poolIn,
    glow: soft ? 0.12 : 0.02,
    p: {
      density: u => mistDensity * (0.9 - 0.28 * emerge(u)),
      drift: u => driftPhase(u) * 0.55,
      phase: phPool,
      spread: 1,
    },
  });

  // 4. Contact shadow on the floor under the plinth, sinking away with the mill.
  fx.shape(millShadow, {
    name: 'tower', space: 'ground', dur: DURATION,
    pos: [0, 0.04 * k, 0.016],
    size: [
      u => 1.1 * millSize * k * millIn(u),
      u => 0.42 * millSize * k * millIn(u),
    ],
    color: 'secondary', color2: 'secondary',
    alpha: u => 0.46 * clamp01((millIn(u) - 0.12) / 0.4),
    glow: 0,
    p: { radius: 0.86 },
  });

  // 5. Stone tower: a turned solid standing on the floor at the effect origin.
  fx.mesh({
    name: 'tower', dur: DURATION,
    geometry: { kind: 'lathe', profile: TOWER, segments: 16 },
    size: u => unit(u),
    pos: [0, 0, 0],
    color: 'primary', color2: 'secondary', color3: 'core',
    rim: 0.36, emissive: 0.05, fallback: 'none',
  });

  // 6. The thatched cap and finial sitting on the tower top.
  fx.mesh({
    name: 'roof', dur: DURATION,
    geometry: { kind: 'lathe', profile: CAP, segments: 12 },
    size: u => unit(u),
    pos: u => [0, 0, 1.28 * unit(u)],
    color: 'secondary', color2: 'primary', color3: 'core',
    rim: 0.42, emissive: 0.06, fallback: 'none',
  });

  // 7. Arched door slab on the front of the tower, toward the viewer.
  fx.mesh({
    name: 'tower', dur: DURATION,
    geometry: { kind: 'extrude', outline: DOOR, depth: 0.07, bevel: 0.012 },
    size: u => unit(u),
    pos: u => [0, -0.46 * unit(u), 0.015 * unit(u)],
    color: 'secondary', color2: 'primary', color3: 'core',
    rim: 0.3, emissive: 0.02, fallback: 'none',
  });

  // 8. Hub drum: a short round boss projecting from the cap toward the viewer.
  fx.mesh({
    name: 'sails', dur: DURATION,
    geometry: { kind: 'extrude', outline: HUB, depth: 0.16, bevel: 0.02 },
    size: u => unit(u),
    pos: u => [0, -0.335 * unit(u), 1.32 * unit(u)],
    color: 'accent', color2: 'secondary', color3: 'core',
    rim: 0.4, emissive: 0.08, fallback: 'none',
  });

  // 9. The four lattice sails on the hub plane, spinning about the depth axis.
  fx.shape(millSails, {
    name: 'sails', dur: DURATION,
    pos: u => [0, 1.32 * unit(u), 0.425 * unit(u)],
    facing: 'upright',
    size: u => 1.28 * sailSpan * unit(u),
    color: 'core', color2: 'secondary', color3: 'accent',
    alpha: 1,
    glow: soft ? 0.18 : 0.02,
    p: {
      angle: u => spin0 + TAU * 1.35 * sailSpeed * spinK * u,
      span: 0.88,
      width: 0.2 * sailWidth,
      rib: 0.6,
      hub: 0.115,
    },
  });

  // 10. Near mist bank in front of the mill: starts high and dense, then drops, thins and parts around it.
  fx.volume({
    name: 'mist', material: 'steam', fallback: millMist, dur: DURATION,
    pos: u => [bankX(u), 0.98 * k, 0.9 * k],
    size: [u => 1.95 * k * growIn(u), u => 1.12 * mistHeight * k * growIn(u)],
    thickness: 0.72,
    density: u => mistDensity * (2.8 - 1.6 * emerge(u)),
    turbulence: 0.42,
    flow: calm ? 0.1 : 0.3,
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: veilIn,
    glow: soft ? 0.22 : 0.05,
    p: {
      level: u => 0.84 - 1.46 * emerge(u),
      billow: 1.04,
      density: u => mistDensity * (1.24 - 0.42 * emerge(u)),
      drift: u => driftPhase(u),
      gap: u => 0.92 * emerge(u),
      phase: phNear,
    },
  });

  // 11. Vapour puffs lifting off the thinning mist in a spatial box around the mill base.
  if (wisps > 0) {
    const count = Math.max(1, Math.round(wisps * fx.intensity * (calm ? 0.55 : 1)));
    fx.field({
      name: 'wisps', sprite: 'puff', dur: DURATION,
      count, at: 0.2, emit: 1.95,
      life: [0.95, 1.35],
      from3d: { shape: 'box', w: 3.7 * k, h: 0.5 * k, d: 1.4 * k, at: [0, 0.4 * k, 0.12 * k] },
      dir: Math.PI / 2, spread: calm ? 0.5 : 0.82, tilt: 0.22,
      speed: calm ? [0.18, 0.42] : [0.3, 0.72],
      gravity: -(calm ? 0.32 : 0.82), drag: calm ? 0.82 : 0.72, dragZ: calm ? 0.82 : 0.72,
      flow: { strength: calm ? 0.04 : 0.16, scale: 0.85, scroll: 0.45, z: 0.22 },
      size: [0.1 * k, 0.22 * k],
      sizeOver: keys([0, 0.2], [0.18, 1], [0.68, 0.88], [1, 0]),
      aspect: 1,
      alpha: soft ? 0.5 : 1,
      alphaOver: keys([0, 0], [0.16, 1], [0.68, 0.76], [1, 0]),
      color: ['secondary', 'primary', 'accent'],
      glow: soft ? 0.5 : 0.12,
    });
  }

  // Audio
  fx.sound('wind', { at: 0, volume: 0.3, pitch: 0.72 });
  fx.sound('sweep', { at: 0.18 * DURATION, volume: 0.24, pitch: 0.66 });
  fx.sound('chime', { at: reveal * DURATION * 0.85, volume: 0.2, pitch: 1.02 });
}

export default defineEffect({
  id: 'ambient.mill-through-thinning-mist',
  title: 'Mill emerging through thinning mist',
  category: 'ambient',
  kind: 'fog',
  objects: ['tower', 'roof', 'sails'],
  use: 'Play at a landmark or horizon point when an old windmill rises out of thick morning mist as the fog thins and parts and its lattice sails begin to turn.',
  find: {
    en: [
      'mill emerging through thinning mist',
      'windmill in thinning fog',
      'windmill rising from morning mist',
      'old mill through parting mist',
      'mill sails turning in fog',
      'windmill reveal in fog',
    ],
    zh: ['磨坊从薄雾中浮现', '风车在散去的雾中升起', '薄雾中显现的风车', '晨雾散开露出风车'],
  },
  events: ['level.start', 'achievement'],
  timing: 'once',
  duration: DURATION,
  extent: 2.4,
  extentMax: 3.0,
  center: [0, 1.25],
  params: {
    millSize: { default: 1, min: 0.8, max: 1.25, about: 'Overall height and width of the mill tower, cap and sails.' },
    sailSpan: { default: 1, min: 0.68, max: 1.25, about: 'Length of the four lattice sails from the hub.' },
    sailSpeed: { default: 1.1, min: 0.25, max: 2.2, about: 'How fast the sails turn over the play; 0.25 is a slow creak, 2.2 a running wheel.' },
    sailWidth: { default: 1, min: 0.7, max: 1.3, about: 'Breadth of the lattice sails relative to their length.' },
    mistHeight: { default: 1, min: 0.72, max: 1.45, about: 'Height of the rolling mist banks around the tower.' },
    mistDensity: { default: 1, min: 0.5, max: 1.6, about: 'Thickness and opacity of the mist before it thins.' },
    reveal: { default: 0.46, min: 0.3, max: 0.66, about: 'Fraction of the play when the mist has fully parted and the mill stands clear.' },
    drift: { default: 0.8, min: -1.5, max: 1.5, about: 'Speed and direction the mist drifts; negative drifts left.' },
    wisps: { default: 14, min: 0, max: 30, about: 'Vapour puffs lifting off the thinning mist; 0 for none.' },
    backlight: { default: 0.85, min: 0, max: 1.2, about: 'Strength of the warm glow behind the mist; 0 for none.' },
  },
  variants: {
    dawn: {
      about: 'A warm sunrise blush gilds the thinning mist as the mill appears in soft amber light.',
      colors: { core: '#fff6e0', primary: '#f2a35e', secondary: '#8c4a5a', accent: '#ffdf8f' },
      params: { backlight: 1.15, mistDensity: 0.85, reveal: 0.42, sailSpeed: 0.85 },
      glow: 1.15, speed: 0.9,
    },
    gale: {
      about: 'A brisk sea wind drives the mist aside quickly and spins the sails fast.',
      colors: { core: '#f2fffb', primary: '#5fc7b8', secondary: '#2c5f78', accent: '#ffe27a' },
      params: { drift: 1.45, mistDensity: 0.72, mistHeight: 0.8, reveal: 0.3, sailSpeed: 1.85, sailWidth: 0.85 },
      speed: 1.2,
    },
    heavyFog: {
      about: 'Thick high fog hides the walls and lets only the cap and sails surface as it lifts.',
      colors: { core: '#f4f8ff', primary: '#a6b6cc', secondary: '#5f708a', accent: '#9ec9f2' },
      params: { mistHeight: 1.45, mistDensity: 1.6, reveal: 0.62, sailSpeed: 0.7, wisps: 20 },
      speed: 0.85,
    },
    moonlit: {
      about: 'Pale blue night mist parts under a cool glow while the lattice sails turn quickly.',
      colors: { core: '#e8f1ff', primary: '#7f9de0', secondary: '#2a3160', accent: '#d6e8ff' },
      params: { mistHeight: 1.1, mistDensity: 1.1, sailSpeed: 1.4, sailSpan: 1.1, wisps: 8, backlight: 1.05 },
    },
    mini: {
      about: 'A small wayside mill on a low patch of mist, quick to appear and compact.',
      scale: 0.72,
      params: { millSize: 0.84, sailSpan: 0.8, mistHeight: 0.78, mistDensity: 0.9, wisps: 8, sailSpeed: 1.2 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
