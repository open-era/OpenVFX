import { clamp01, defineEffect, ease, fade, fall, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, disc, glow, ring } from '../../shapes/basic.ts';
import { handoffBeam, handoffStreak } from '../../shapes/blue-handoff-flash.ts';

type Params =
  | 'gap' | 'reach' | 'beamWidth' | 'focus' | 'flash' | 'rays'
  | 'linger' | 'sparks' | 'dust' | 'slant' | 'torch' | 'floorGlow';

// Two seconds: a whole number of drawings at 15 and 12 fps, and both mote lives divide the period.
const PERIOD = 2;
const RELEASE = 0.45;
// Height of the beam axis above the floor.
const H = 1.15;
// Handoff moments in loop units: the right torch takes over at 0.25 s, the left torch at 0.95 s.
const SWITCH_B = 0.125;
const SWITCH_A = 0.475;
// How long each torch stays lit before the other ignites, in loop units.
const SPAN_A = 0.65;
const SPAN_B = 0.35;
const IGNITE = 0.075;
const DECAY = 0.11;
const ATTACK_U = 0.016;

function build(fx: Fx<Params>): void {
  const { gap, reach, beamWidth, focus, flash, rays, linger, sparks, dust, slant, torch, floorGlow } = fx.p;
  const calm = fx.reduced === true;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.angle();
  const turn = fx.rand.angle();
  const lean = fx.rand.sign() * slant;
  const cosL = Math.cos(lean);
  const sinL = Math.sin(lean);

  const riseU = calm ? 0.24 : IGNITE;
  const dropU = calm ? 0.24 : DECAY;
  const steady = (u: number, off: number): number =>
    calm ? 1 : 0.94 + 0.06 * Math.sin(TAU * 3 * u + phase + off);

  const since = (u: number, s: number): number => ((u - s) % 1 + 1) % 1;
  // One torch's light over the loop. Normal play snaps off and ignites with a stutter; reduced motion only breathes.
  const litAt = (u: number, startU: number, spanU: number): number => {
    const uu = since(u, startU);
    if (uu < spanU) {
      const x = uu / riseU;
      if (x >= 1) return steady(u, 0);
      return ease.outCubic(clamp01(x)) * (0.84 + 0.16 * Math.cos(x * 18.85));
    }
    const x = (uu - spanU) / dropU;
    return x >= 1 ? 0 : (1 - x) * (1 - x);
  };
  const calmA = (u: number): number => 0.88 + 0.1 * Math.sin(TAU * u + phase);
  const litA = (u: number): number => (calm ? calmA(u) : litAt(u, SWITCH_A, SPAN_A) * steady(u, 0.7));
  const litB = (u: number): number => (calm ? 1.76 - calmA(u) : litAt(u, SWITCH_B, SPAN_B) * steady(u, 2.3));
  const beamLit = (u: number): number => Math.max(litA(u), litB(u));

  // Blue flare in the gap at each handoff.
  const lingerU = Math.min(0.45, linger / PERIOD);
  const flashAge = (u: number): number => Math.min(since(u, SWITCH_B), since(u, SWITCH_A));
  const env = (u: number): number => {
    if (calm) return 0.42;
    const a = flashAge(u);
    if (a >= lingerU) return 0;
    if (a < ATTACK_U) return ease.outCubic(a / ATTACK_U);
    const x = (a - ATTACK_U) / (lingerU - ATTACK_U);
    return Math.pow(1 - x, 1.35);
  };
  const grow = (u: number): number => {
    if (calm) return 0.72;
    return ease.outCubic(clamp01((flashAge(u) - ATTACK_U) / Math.max(0.04, lingerU * 0.62)));
  };

  const Lm = 0.74 * torch;
  const lensDome = 0.30 * torch;
  const barrelR = gap + 0.5 * lensDome + Lm;
  const domeR = gap + 0.5 * lensDome;
  const lx = gap * cosL;
  const dz = gap * sinL;
  const flashR = flash * k;
  const spillR = (gap + 0.35) * floorGlow * (calm ? 0.85 : 1) * 0.78;
  const shut = (e: number): number => 1 - ease.smooth(clamp01(e / 0.72));
  const shutBeam = (e: number): number => 1 - ease.smooth(clamp01(e / 0.68));
  const shutSpill = (e: number): number => 1 - ease.smooth(clamp01(e / 0.6));

  // ---- 1. The two flashlight bodies on the floor-facing pair, standing at torch height and aimed inwards.
  fx.mesh({
    name: 'torches', geometry: 'column', count: 2, pos: [0, 0, H], radius: barrelR, size: Lm,
    rot: lean, tilt: -Math.PI / 2, variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.32, emissive: 0.08,
    fallback: 'none', close: { size: shut },
  });
  fx.mesh({
    name: 'torches', geometry: 'dome', count: 2, pos: [0, 0, H], radius: domeR, size: lensDome,
    rot: lean, tilt: -Math.PI / 2, variation: 0,
    color: 'primary', color2: 'core', color3: 'accent', rim: 0.5, emissive: 0.18,
    fallback: 'none', close: { size: shut },
  });

  // ---- 2. The two beams: each cone starts at its lens and crosses the gap.
  for (const side of [-1, 1] as const) {
    const dir = side < 0 ? 1 : -1;
    const lit = side < 0 ? litA : litB;
    fx.shape(handoffBeam, {
      name: 'beams',
      pos: [side * lx + dir * reach / 2, H],
      rot: side < 0 ? 0 : Math.PI,
      size: [reach / 2, (beamWidth / 0.86) * k],
      color: 'primary', color2: 'secondary', color3: 'core',
      glow: soft ? 0.5 : 0.08,
      p: {
        charge: (u) => 0.35 + 0.65 * lit(u),
        phase: phase + (side < 0 ? 0.4 : 3.1),
        aperture: (u) => lit(u),
        focus,
      },
      alpha: soft ? (u) => lit(u) : 1,
      close: { alpha: shutBeam },
    });
  }

  // Each lens glints with its torch while lit.
  for (const side of [-1, 1] as const) {
    const lit = side < 0 ? litA : litB;
    fx.shape(disc, {
      name: 'beams', pos: [side * lx, H],
      size: [0.21 * torch * k, 0.21 * torch * k],
      color: 'core', color2: 'primary',
      glow: 0.95,
      p: { radius: 0.72, hole: -0.1, bloom: 1 },
      alpha: (u) => lit(u),
      close: { alpha: shutBeam },
    });
  }

  // ---- 3. Dust suspended in each beam: a cone of motes drifting away from the lens in space.
  const dustRate = dust * fx.intensity * (calm ? 0.45 : 1);
  for (const side of [-1, 1] as const) {
    fx.field({
      name: 'dust',
      sprite: 'mote',
      rate: dustRate,
      life: [0.55, 1],
      from3d: { shape: 'cone', r: beamWidth * 0.92, h: reach, at: [side * lx, H, side < 0 ? dz : -dz] },
      dir: side < 0 ? 0 : Math.PI,
      tilt: side < 0 ? -lean : lean,
      spread: 0,
      speed: [0.12, 0.5],
      drag: 0.22,
      gravity: 0,
      size: [0.05 * k, 0.1 * k],
      sizeOver: (u) => 0.7 + 0.3 * Math.sin(Math.PI * u),
      color: ['core', 'primary', 'accent'],
      alphaOver: fade(0.22, 0.32),
      glow: 0.8,
      close: { size: shut },
    });
  }

  // ---- 4. Blue flare between the torches at each handoff.
  if (soft) {
    fx.shape(glow, {
      name: 'flash', pos: [0, H],
      size: (u) => flashR * (calm ? 0.92 : 0.9 + 1.05 * env(u)),
      color: 'secondary', color2: 'primary',
      glow: 0.85,
      alpha: (u) => (calm ? 0.42 : 0.86 * Math.pow(env(u), 0.9)),
      p: { radius: 1, power: 2.2 },
      close: { alpha: shut },
    });
  }
  fx.shape(burst, {
    name: 'flash', pos: [0, H],
    size: (u) => flashR * (calm ? 0.56 : 0.62 + 0.72 * grow(u)),
    rot: (u) => turn + 0.2 * u,
    color: 'primary', color2: 'core',
    glow: 0.88,
    p: { radius: 0.92, spikes: Math.round(rays), sharp: 1.62, inner: 0.22, jitter: 0.42 },
    alpha: (u) => (calm ? 0.32 : Math.pow(env(u), 1.15)),
    close: { alpha: shut },
  });
  fx.shape(handoffStreak, {
    name: 'flash', pos: [0, H],
    size: [(u) => flashR * 1.4 * (calm ? 0.72 : 0.52 + 0.63 * grow(u)), (u) => flashR * 0.9 * (calm ? 0.68 : 0.55 + 0.6 * grow(u))],
    color: 'primary', color2: 'secondary', color3: 'core',
    glow: 0.92,
    p: { wing: 1, core: 0.3 },
    alpha: (u) => (calm ? 0.36 : env(u)),
    close: { alpha: shut },
  });
  fx.shape(ring, {
    name: 'flash', pos: [0, H],
    size: (u) => flashR * (calm ? 0.66 : 0.55 + 1.05 * grow(u)),
    color: 'accent',
    glow: 0.72,
    p: { radius: 0.62, width: (u) => 0.17 * (calm ? 0.5 : 0.35 + 0.65 * env(u)), bloom: 0.45 },
    alpha: (u) => (calm ? 0.26 : env(u)),
    close: { alpha: shut },
  });
  fx.shape(disc, {
    name: 'flash', pos: [0, H],
    size: (u) => flashR * 0.55 * (calm ? 0.7 : 0.6 + 0.55 * grow(u)),
    color: 'accent', color2: 'core',
    glow: 0.95,
    p: { radius: 0.78, hole: -0.1, bloom: 1 },
    alpha: (u) => (calm ? 0.44 : env(u)),
    close: { alpha: shut },
  });

  // ---- 5. Blue light pooled on the floor under the gap (ground contact).
  const spillEnv = (u: number): number => Math.min(1, 0.12 * beamLit(u) + 0.9 * env(u));
  const spillSize = (u: number): number => spillR * k * (0.6 + 0.52 * spillEnv(u)) * (calm ? 0.85 : 1);
  fx.shape(disc, {
    name: 'spill', space: 'ground', pos: [0, 0],
    size: [spillSize, (u) => spillSize(u) * 0.9],
    color: 'accent', color2: 'primary',
    glow: soft ? 0.42 : 0.1,
    alpha: (u) => (calm ? 0.46 : clamp01(0.14 + 0.82 * spillEnv(u))),
    p: { radius: 0.8, hole: -0.1, bloom: 1 },
    close: { alpha: shutSpill },
  });

  // ---- 6. Spark shower thrown out of the flare at each switch.
  const sparkCount = Math.max(1, Math.round(sparks * fx.intensity * (calm ? 0.22 : 1)));
  for (const side of [-1, 1] as const) {
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      at: (side < 0 ? SWITCH_B : SWITCH_A) * PERIOD,
      dur: PERIOD,
      count: sparkCount,
      emit: 0.045,
      life: [0.22, 0.5],
      from: { shape: 'point', at: [0, H] },
      flight: { from3d: { shape: 'sphere', at: [0, H, 0], r: 0.06 }, tilt: calm ? 0 : 0.45, dragZ: 2.5 },
      speed: [1.3 * k, 4 * k],
      drag: 3.2,
      gravity: 1.2,
      size: [0.04, 0.078],
      aspect: [1.5, 3.1],
      rot: 'velocity',
      sizeOver: fall(0.15, ease.in),
      color: ['core', 'primary', 'accent'],
      alphaOver: fade(0.06, 0.34),
      glow: 0.9,
      depth: 0.35,
      close: { size: shut },
    });
  }

  // ---- 7. Lights that follow the beams and the flare.
  fx.light({
    name: 'torches', color: 'primary', pos: [-lx, H],
    intensity: (u) => 1.4 * k * litA(u), radius: 2.1 * gap, close: { alpha: shut },
  });
  fx.light({
    name: 'torches', color: 'primary', pos: [lx, H],
    intensity: (u) => 1.4 * k * litB(u), radius: 2.1 * gap, close: { alpha: shut },
  });
  fx.light({
    name: 'flash', color: 'primary', pos: [0, H],
    intensity: (u) => (calm ? 0.8 : 2.0 * env(u)) * k, radius: 2.8 * gap, close: { alpha: shut },
  });

  fx.sound('click', { at: SWITCH_B * PERIOD, pitch: 1.75, volume: 0.34 });
  fx.sound('click', { at: SWITCH_A * PERIOD, pitch: 1.5, volume: 0.3 });
  fx.sound('zap', { at: SWITCH_B * PERIOD, pitch: 1.3, volume: 0.26 });
  fx.sound('zap', { at: SWITCH_A * PERIOD, pitch: 1.55, volume: 0.24 });
}

export default defineEffect({
  id: 'light.blue-handoff-flash',
  title: 'Blue flash between switching flashlights',
  category: 'light',
  use: 'Place where two flashlights facing each other hand over the light: a blue flare blooms in the gap as one beam snaps off and the other ignites.',
  find: {
    en: ['blue flash between switching flashlights', 'two flashlights swapping light', 'torch handoff blue flare', 'one flashlight off another on', 'twin torch switch flash', 'blue flare between torches'],
    zh: ['两只手电筒切换之间的蓝光', '手电交接蓝色闪光', '双光束切换闪蓝光', '两把手电筒一灭一亮', '蓝色闪光在两只手电之间'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: PERIOD, release: RELEASE,
  extent: 2.2, center: [0, 1.15], extentMax: 2.7,
  kind: 'lightcast', objects: ['torches'],
  params: {
    gap: { default: 0.72, min: 0.55, max: 0.95, about: 'Half-distance between the two lenses in units.' },
    reach: { default: 1.55, min: 1.2, max: 2.0, about: 'Length of each beam past its lens in units.' },
    beamWidth: { default: 0.34, min: 0.2, max: 0.55, about: 'Half-width of a beam at its far cap.' },
    focus: { default: 0.42, min: 0.2, max: 0.75, about: 'Share of the beam taken by its bright axial lobe.' },
    flash: { default: 0.9, min: 0.55, max: 1.3, about: 'Size of the blue flare between the torches.' },
    rays: { default: 10, min: 6, max: 15, about: 'Spikes on the star of the flare.' },
    linger: { default: 0.5, min: 0.2, max: 0.65, about: 'Seconds the blue flare lingers after a switch.' },
    sparks: { default: 16, min: 6, max: 30, about: 'Sparks thrown out by each handoff.' },
    dust: { default: 24, min: 6, max: 44, about: 'Dust motes drifting in each beam per second.' },
    slant: { default: 0.24, min: 0.06, max: 0.42, about: 'Diagonal offset of the torch pair in radians.' },
    torch: { default: 1, min: 0.8, max: 1.25, about: 'Scale of the flashlight bodies.' },
    floorGlow: { default: 0.85, min: 0.4, max: 1.2, about: 'Size of the light pooled on the floor.' },
  },
  variants: {
    cobalt: { about: 'Deep cobalt beams and an ice-blue flare forced even in warm palettes.',
      colors: { core: '#f2fdff', primary: '#5fd2ff', secondary: '#2a4fe8', accent: '#8d7bff' },
      params: { flash: 1.05, focus: 0.5, beamWidth: 0.38, dust: 30 } },
    brisk: { about: 'A quick nervous handoff with a snappy, wide blue flare and a shower of sparks.',
      speed: 1.55, params: { linger: 0.2, reach: 1.85, flash: 1.12, sparks: 24, rays: 13 } },
    flood: { about: 'Broad soft flood beams that swap under a modest, steady blue bloom.',
      params: { beamWidth: 0.55, focus: 0.74, flash: 0.72, reach: 1.3, dust: 42, torch: 1.15, gap: 0.66 } },
    warmCamp: { about: 'A warm amber handoff of old camping torches for firelight palettes.',
      colors: { core: '#fff8e8', primary: '#ffc66d', secondary: '#c96a2a', accent: '#ff8b52' },
      params: { flash: 0.8, focus: 0.34, sparks: 10 } },
  },
  build, reduced: build,
});
