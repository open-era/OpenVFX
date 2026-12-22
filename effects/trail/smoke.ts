import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';

type Params = 'rate' | 'puffSize' | 'drift' | 'length' | 'spread' | 'growth' | 'heat' | 'embers';

// Two seconds: matches the 2 s smoke fade and is a whole number of drawings in stepped themes (30 at 15 fps, 24 at 12 fps).
const PERIOD = 2;
const RELEASE = 0.9;
const BACK = Math.PI;
const DRAG = 0.68;

/** Build both the full and reduced-motion versions from one place so they cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { rate, puffSize, drift, length, spread, growth, heat, embers } = fx.p;
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  // Puffs are already sizeable; keep only part of the flat-theme chunk boost so silhouettes stay crisp instead of bloated.
  const P = (puffSize / Math.sqrt(fx.look.chunk)) * (calm ? 1.15 : 1);
  // Reduced motion keeps a cohesive, readable trail while calming turbulence, spin and particle density.
  const rateScale = calm ? 0.62 : 1;
  const driftScale = calm ? 0.6 : 1;
  const L = length * (calm ? 0.82 : 1);
  const D = drift * driftScale;

  // Live reactive controls a game may drive with handle.set('throttle', n) and handle.set('heat', n).
  const liveThrottle = (): number => Math.max(0.2, Math.min(2, fx.input('throttle', 1)));
  const liveHeat = (): number => Math.max(0, Math.min(2.5, fx.input('heat', 1)));

  // Hot puffs start with warm added light near the source and cool into opaque smoke as they age.
  // When the game sets an explicit blend (Styling.blend), leave glow to that blend.
  const cool = (p: Particle): void => {
    const th = liveThrottle();
    if (th !== 1) p.size *= 0.6 + 0.4 * th;
    if (fx.look.blend === undefined) p.glow *= (1 - p.u) * (1 - p.u);
  };
  const coolHot = (p: Particle): void => {
    const h = liveHeat();
    if (h !== 1) {
      p.size *= 0.5 + 0.5 * Math.min(2, h);
      p.alpha *= clamp01(h);
    }
    if (fx.look.blend === undefined) p.glow *= (1 - p.u) * (1 - p.u);
  };

  // Start tight and small near the source, then swell into broad billows as the smoke slows and cools.
  // Flat themes keep full alpha until the very end and shrink away cleanly (no grey ghosts or pixel checkerboards).
  const puffSizeCurve = flat
    ? keys([0, 0.28], [0.14, 0.72], [0.58, growth * 0.92], [0.84, growth * 0.62], [1, 0])
    : (u: number): number => 0.28 + (growth - 0.28) * ease.outCubic(u);
  const puffAlphaCurve = flat
    ? keys([0, 1], [0.86, 1], [1, 0])
    : keys([0, 0], [0.05, 0.95], [0.5, 0.86], [0.82, 0.42], [1, 0]);

  const wispSizeCurve = flat
    ? keys([0, 0.26], [0.18, 0.72], [0.58, growth * 0.82], [0.84, growth * 0.48], [1, 0])
    : (u: number): number => 0.26 + (growth * 0.9 - 0.26) * ease.outCubic(u);
  const wispAlphaCurve = flat
    ? keys([0, 1], [0.84, 1], [1, 0])
    : keys([0, 0], [0.06, 0.84], [0.5, 0.72], [0.82, 0.32], [1, 0]);

  const coreSizeCurve = flat
    ? keys([0, 0.42], [0.22, 1], [0.7, 0.9], [0.9, 0.42], [1, 0])
    : ramp(0.38, 1.05, ease.outCubic);
  const coreAlphaCurve = flat
    ? keys([0, 1], [0.84, 1], [1, 0])
    : keys([0, 0], [0.07, 1], [0.45, 0.78], [1, 0]);

  // Clean endings after stop(): flat themes shrink briskly from readable puffs to zero (no lingering specks);
  // soft themes let the smoke expand and dissipate well before the release ends.
  const smokeClose = flat
    ? { size: keys([0, 1], [0.28, 0.72], [0.52, 0]) }
    : { alpha: keys([0, 1], [0.45, 0.35], [0.84, 0]), size: ramp(1, 1.15) };
  const hotClose = flat
    ? { size: keys([0, 1], [0.22, 0.6], [0.38, 0]) }
    : { alpha: keys([0, 1], [0.42, 0]), size: ramp(1, 0.6) };

  // Real buoyancy and gentle leeward drift via gravity (scaled by Styling.gravity; Styling.wind adds to x).
  const smokeGravity: readonly [number, number] = [-0.28 * D, 0.38 * D];
  const wispGravity: readonly [number, number] = [-0.36 * D, 0.52 * D];
  const emberGravity: readonly [number, number] = [-0.24 * D, 0.28 * D];
  const smokeWobble = calm ? undefined : { amp: 0.14 * D, freq: 1.35 };
  const wispWobble = calm ? undefined : { amp: 0.2 * D, freq: 1.7 };
  const spin = calm ? 0 : ([-0.9, 0.9] as const);

  // ---- Outer curling wisps: looser billows fanning behind the main plume, tinted with the accent role for edge depth.
  fx.sprites({
    name: 'wisps', sprite: 'puff', rate: rate * 0.62 * rateScale * n, life: [1.35, PERIOD], world: true,
    from: { shape: 'ring', r: 0.14 * P }, dir: BACK, spread: Math.min(2.0, spread * 1.45 + 0.16),
    flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.14 * P }, dragZ: 2.0, flowZ: 0.22 * D },
    depthOffset: (p: Particle): number => (p.r[0] - 0.5) * 1.9 * D * p.u
      + 0.24 * D * Math.sin(p.age * 1.6 + p.r[1] * TAU) * p.u,
    speed: [0.72 * L, 1.12 * L], drag: DRAG * 0.92, gravity: wispGravity, wobble: wispWobble,
    size: [0.66 * P, 0.98 * P], sizeOver: wispSizeCurve, rot: [0, TAU], spin: calm ? 0 : [-1.25, 1.25],
    color: ['accent', 'accent', 'secondary', fx.recoloured('wisps') ? 'primary' : 'dark'],
    alpha: flat ? 1 : 0.88, alphaOver: wispAlphaCurve, glow: soft ? 0.48 : 0, each: cool, close: smokeClose,
  });

  // ---- Main billowy smoke plume: small and dense near the source, growing, slowing, drifting and cooling to dark.
  fx.sprites({
    name: 'smoke', sprite: 'puff', rate: rate * rateScale * n, life: [1.5, PERIOD], world: true,
    from: { shape: 'disc', r: 0.08 * P }, dir: BACK, spread, speed: [0.82 * L, 1.18 * L], drag: DRAG,
    flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.08 * P }, dragZ: 1.8, flowZ: 0.18 * D },
    depthOffset: (p: Particle): number => (p.r[0] - 0.5) * 1.75 * D * p.u
      + 0.2 * D * Math.sin(p.age * 1.4 + p.r[1] * TAU) * p.u,
    gravity: smokeGravity, wobble: smokeWobble,
    size: [0.82 * P, 1.18 * P], sizeOver: puffSizeCurve, rot: [0, TAU], spin,
    color: fx.recoloured('smoke') ? ['primary', 'secondary', 'accent'] : ['primary', 'secondary', 'dark', 'dark'],
    alpha: flat ? 1 : 0.92, alphaOver: puffAlphaCurve, glow: soft ? 0.42 : 0, each: cool, close: smokeClose,
  });

  // ---- Hot dense core right at the source: tight, bright puffs that cool quickly into the main plume.
  if (heat > 0) {
    const hScale = 0.65 + 0.35 * heat;
    // Soft heat bloom right at the vent on soft-light themes.
    if (soft) {
      fx.shape(glow, {
        name: 'hotCore', pos: [-0.08 * P, 0],
        size: (u) => (0.65 + 0.07 * Math.sin(u * TAU * 3)) * P * (0.7 + 0.4 * heat) * Math.min(1.6, 0.6 + 0.4 * liveHeat()),
        color: 'primary', color2: 'core', glow: 1,
        alpha: (u) => clamp01((0.38 + 0.08 * Math.cos(u * TAU * 4)) * Math.min(1.5, heat) * liveHeat()),
        p: { power: 1.7 }, close: { alpha: keys([0, 1], [0.35, 0]), size: ramp(1, 0.45) },
      });
    }
    // Brief ignition burst on start so the first frame already shows smoke venting cleanly.
    fx.sprites({
      name: 'hotCore', loop: false, sprite: 'puff', count: 7 * Math.min(1.5, heat) * rateScale * n, emit: 0.12,
      life: [0.35, 0.65], world: true, from: { shape: 'disc', r: 0.08 * P }, dir: BACK, spread: spread * 0.65,
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.08 * P }, dragZ: 3.2, flowZ: 0.12 * D },
      depthOffset: (p: Particle): number => (p.r[0] - 0.5) * 1.1 * D * p.u,
      speed: [0.9 * L, 1.35 * L], drag: DRAG * 1.4, gravity: smokeGravity,
      size: [0.46 * P * hScale, 0.72 * P * hScale], sizeOver: coreSizeCurve, rot: [0, TAU], spin,
      color: ['core', 'primary', 'secondary'], alpha: flat ? 1 : 0.94, alphaOver: coreAlphaCurve,
      glow: soft ? 0.85 : 0, each: coolHot,
    });
    // Continuous dense hot neck right behind the origin.
    fx.sprites({
      name: 'hotCore', sprite: 'puff', rate: Math.max(5, rate * 0.55) * Math.min(1.8, 0.45 + 0.55 * heat) * rateScale * n,
      life: [0.38, PERIOD / 2], world: true, from: { shape: 'disc', r: 0.07 * P }, dir: BACK, spread: spread * 0.48,
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.07 * P }, dragZ: 3.4, flowZ: 0.13 * D },
      depthOffset: (p: Particle): number => (p.r[0] - 0.5) * 1.0 * D * p.u,
      speed: [0.85 * L, 1.25 * L], drag: DRAG * 1.6, gravity: [smokeGravity[0] * 0.5, smokeGravity[1] * 0.5],
      wobble: calm ? undefined : { amp: 0.05 * D, freq: 2.2 },
      size: [0.4 * P * hScale, 0.64 * P * hScale], sizeOver: coreSizeCurve, rot: [0, TAU], spin,
      color: ['core', 'primary', 'secondary'], alpha: flat ? 1 : 0.94, alphaOver: coreAlphaCurve,
      glow: soft ? 0.85 : 0, each: coolHot, close: hotClose,
    });

    // Flickering point light at the hot source for lit hosts.
    fx.light({
      name: 'light', color: 'primary',
      intensity: (u) => (0.55 + 0.14 * Math.sin(u * TAU * 3) + 0.07 * Math.cos(u * TAU * 5)) * heat * liveHeat(),
      radius: 2.4 + 1.2 * puffSize,
      close: { alpha: keys([0, 1], [0.4, 0]) },
    });
  }

  // ---- Trailing embers: hot cinders swept back through the smoke wake.
  if (embers > 0) {
    fx.sprites({
      name: 'embers', sprite: 'mote', rate: embers * (calm ? 0.45 : 1) * n, life: [0.55, PERIOD / 2], world: true,
      from: { shape: 'disc', r: 0.1 * P }, dir: BACK, spread: Math.min(1.5, spread * 1.1 + 0.14),
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.1 * P }, dragZ: 1.8, flowZ: 0.2 * D },
      depthOffset: (p: Particle): number => (p.r[0] - 0.5) * 1.5 * D * p.u,
      speed: [0.95 * L, 1.5 * L], drag: DRAG * 0.8, gravity: emberGravity,
      wobble: calm ? undefined : { amp: 0.1 * D, freq: 2.3 },
      size: [0.06, 0.1],
      sizeOver: flat ? keys([0, 0.5], [0.15, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.4], [0.12, 1], [0.7, 0.75], [1, 0.15]),
      alpha: 1, alphaOver: flat ? keys([0, 1], [0.84, 1], [1, 0]) : fade(0.08, 0.35),
      color: ['core', 'accent', 'accent', 'primary'], glow: 1, close: hotClose,
    });
  }

  // Low rushing wind/smoke sound while active, tapering out on stop.
  fx.sound('whoosh', { loop: true, volume: 0.35, pitch: 0.72 });
  fx.sound('whoosh', { when: 'stop', volume: 0.25, pitch: 0.55 });
}

export default defineEffect({
  id: 'trail.smoke',
  title: 'Smoke trail',
  category: 'trail',
  use: 'A line of smoke trailing behind something moving, such as a falling plane, a burning meteor or a damaged ship. Attach it to the moving object and stop it when the smoke ceases.',
  find: {
    en: ['smoke trail', 'smoke', 'plume', 'contrail', 'burning trail', 'meteor trail', 'damaged ship', 'falling plane', 'smoke wake'],
    zh: ['烟雾拖尾', '尾烟', '浓烟', '黑烟', '拖尾烟', '坠机烟雾', '陨石烟'],
  },
  events: [],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.12,
  extent: 3.1,
  extentMax: 5.8,
  center: [-1.85, 0.25],
  elemental: true,
  params: {
    rate: { default: 24, min: 10, max: 52, about: 'Smoke puffs released per second behind the source: 10 is light, 52 is a thick billowing column.' },
    puffSize: { default: 0.36, min: 0.22, max: 0.65, about: 'Base radius of each smoke puff in units before it expands along the trail.' },
    drift: { default: 1, min: 0.1, max: 2.2, about: 'How strongly the smoke drifts backward, curls and rises in the air as it trails behind.' },
    length: { default: 3.1, min: 1.4, max: 5.2, about: 'Backward stream speed of the smoke in units per second, setting how far the trail stretches behind a slow or hovering source.' },
    spread: { default: 0.34, min: 0.08, max: 1.1, about: 'Cone width of the smoke wake in radians: 0.08 is a tight pencil stream, 1.1 a broad tattered plume.' },
    growth: { default: 2.0, min: 1.2, max: 3.0, about: 'How much each puff swells over its 2 s life as the smoke expands and thins.' },
    heat: { default: 1, min: 0, max: 2, about: 'Strength of the hot dense inner core and source light; 0 for none (cold smoke only). Can also be driven live with handle.set("heat", n).' },
    embers: { default: 12, min: 0, max: 32, about: 'Glowing embers shed per second into the smoke wake; 0 for none.' },
  },
  variants: {
    burning: {
      about: 'A blazing trail from a burning plane or meteor: thick orange-tinted smoke packed with bright embers and a fierce hot core.',
      colors: ['#ff8822', '#8f2e14', '#ffd84d'],
      params: { rate: 34, heat: 1.9, embers: 28, drift: 1.3 },
    },
    steam: {
      about: 'Clean white-blue steam venting from a boiler or thruster: airy, fast-rising puffs with no hot core, embers or light.',
      colors: ['#dff4ff', '#8fb8d6', '#ffffff'],
      params: { heat: 0, embers: 0, drift: 1.7, growth: 2.4, puffSize: 0.42 },
    },
    toxic: {
      about: 'A noxious green chemical wake: heavy, wide-spreading acid clouds that sag downward and linger.',
      colors: ['#8cff3b', '#2c7a24', '#e3ff7a'],
      params: { spread: 0.9, puffSize: 0.46, growth: 2.3, embers: 14, drift: 0.6 },
      gravity: -0.4,
    },
    diesel: {
      about: 'Heavy dark soot from a damaged engine: a dense, narrow, slow-drifting charcoal plume with few embers.',
      colors: { primary: '#7d7485', secondary: '#4d4654', accent: '#ff8a3d', core: '#ffae52', dark: '#1c1820' },
      params: { rate: 40, spread: 0.18, drift: 0.45, length: 4.0, embers: 4, heat: 0.6 },
      speed: 0.85,
    },
    wisp: {
      about: 'A faint, thin ribbon of smoke from a smouldering arrow or spent shell: light small puffs with no wisps or embers.',
      params: { rate: 16, puffSize: 0.31, length: 2.8, spread: 0.14, growth: 1.65, heat: 0.35, embers: 0 },
      parts: { wisps: { off: true }, light: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
