import { defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, disc, glow, ring } from '../../shapes/basic.ts';
import { natalVeil, planetGlobe } from '../../shapes/planet-globe.ts';

type Params = 'radius' | 'spin' | 'inwardPull' | 'count' | 'turbulence' | 'planet' | 'chunks' | 'shroud' | 'debris' | 'heat';

// The whole formation reads left to right over one scrubbable play:
//   0.00-0.95  a broad ring of dust orbits on the ground plane, churning and slowly draining inward
//   1.05       the protoplanet ignites at the centre (flare ring, burst, light, camera wave)
//   1.05-2.55  planetesimals and a shower of impact sparks fall out of the space above onto the molten world
//   1.60-4.00  the molten globe cools: crust plates grow over the lava until continents, seas and caps set
//   2.50-5.20  the leftover dust settles into a thin debris ring that orbits the finished solid planet
//   5.07-5.40  the planet and its ring shrink and fade out together
const D = 5.4;
const IGNITE = 1.05;
const PLANET_AT = 0.72;
const SOLID = 3.95;
const CALM = 0.18;

function between(u: number, a: number, b: number, e: (t: number) => number = ease.smooth): number {
  return e(Math.max(0, Math.min(1, (u - a) / Math.max(1e-6, b - a))));
}

/** Shared builder: the full and reduced-motion versions differ only in how fast the disc turns and churns. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, spin, inwardPull, count, turbulence, planet, chunks, shroud, debris, heat } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const Rp = planet * k;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const turn = calm ? CALM : 1;
  const spinNow = spin * turn;
  const churn = turbulence * (calm ? 0.22 : 1);
  const quad = Rp / 0.58;
  // Soft themes draw a mote as a tiny glow: give it a little more body there than the big flat-theme mark.
  const grainSoft = soft ? 1.9 : 1;
  const ringSoft = soft ? 1.6 : 1;
  const phase = fx.rand.angle();
  const spinPhase = fx.rand.next() * TAU;

  // ---- 1. Orbiting dust disc. Ground-plane fields: in a three.js scene they lie flat on the world's floor, in 2D
  // they read as the face-on disc. Three staggered bursts keep the disc full while grains orbit differentially and
  // the inward pull spirals each into the centre over the end of its life; short lives keep look lift and wind from
  // carrying grains out of the frame.
  const pullPow = 1 + 1.25 * inwardPull;
  const pull = (u: number): number => Math.pow(Math.max(0, u), pullPow);
  const grain = (share: number, at: number, emit: number, life: [number, number]): void => {
    fx.field({
      name: 'dust', sprite: 'mote', space: 'ground',
      at, emit, count: Math.round(count * fx.intensity * share),
      from: { shape: 'disc', r: R },
      life,
      speed: [0, 0],
      orbit: [spinNow * 0.62, spinNow * 1.38],
      pull: { to: [0, 0], over: pull },
      flow: { strength: 0.14 * R * (0.3 + 0.7 * turbulence) * (calm ? 0.3 : 1), scale: 0.55 * R, scroll: 1.0 },
      size: [0.014 * k * grainSoft, 0.03 * k * grainSoft],
      aspect: [1.0, 1.9],
      spin: [-0.7, 0.7],
      sizeOver: keys([0, 1], [0.78, 0.9], [1, 0.08]),
      alphaOver: keys([0, 1], [0.72, 0.92], [0.86, 0.5], [1, 0]),
      color: ['primary', 'primary', 'primary', 'accent', 'core'],
      glow: 0.85,
    });
  };
  grain(0.42, 0, 0, [1.3, 1.75]);
  grain(0.33, 0.85, 0.5, [1.15, 1.55]);
  grain(0.25, 1.7, 0.4, [0.95, 1.35]);

  // ---- 2. Glowing gas veil around the young world: an upright ray-marched volume whose ordinary veil shape carries
  // the same swirl and tearing in 2D hosts. It lights up at ignition, then tears apart and thins as the crust sets.
  const shroudFade = keys([0, 0], [0.16, 1], [0.72, 0.95], [0.9, 0.35], [1, 0]);
  const growVeil = (u: number): number => 0.9 + 0.55 * between(u, 0, 0.35, ease.outCubic);
  const settleVeil = (u: number): number => 0.55 + 0.45 * (1 - between(u, 0.55, 0.98));
  const veilSize = (u: number): number => Rp * growVeil(u) * settleVeil(u) * (0.65 + 0.42 * shroud);
  fx.volume({
    name: 'shroud', material: 'fire', fallback: natalVeil,
    at: 0.35, dur: 3.3, pos: [0, 0.05 * quad],
    size: [u => veilSize(u), u => veilSize(u) * 0.92],
    thickness: 1, flow: 0.5, glow: 0.35,
    density: u => flat ? (shroudFade(u) > 0.02 ? 1 : 0) : shroud * keys([0, 0.3], [0.28, 1], [0.62, 0.92], [0.85, 0.35], [1, 0])(u),
    turbulence: 0.5 + 0.5 * turbulence,
    color: 'core', color2: 'accent', color3: 'primary',
    alpha: shroudFade,
    p: {
      swirl: u => spinPhase + u * (calm ? 0.4 : 1.5),
      torn: u => between(u, 0.42, 0.98, ease.in),
      relief: 1,
    },
  });

  // ---- 3. Planetesimals: 3D mesh chunks launched from a ring high above the ground and falling into the planet.
  // Drawn before the globe so they sink behind its disc as they are absorbed. In 3D they tumble as solid rocks.
  const chunkSize = (0.14 + 0.05 * planet) * k;
  const chunkH = 1.25 + 0.42 * planet;
  const chunkR = (0.5 + 0.3 * planet) * k;
  fx.mesh({
    name: 'planetesimals', geometry: 'chunks',
    count: Math.round(chunks * fx.intensity),
    at: 1.15, dur: 1.3, pos: [0, 0, chunkH],
    radius: u => chunkR * (1 - 0.5 * u),
    size: u => chunkSize * keys([0, 0.35], [0.1, 1], [0.6, 0.92], [0.85, 0], [1, 0])(u),
    gravity: 2.6, lift: 0, speed: 0, drag: 0.25,
    spin: calm ? 2.2 : 5.5, variation: 0.42,
    erode: u => keys([0, 0], [0.45, 0.05], [0.75, 0.55], [0.95, 1], [1, 1])(u),
    rim: 0.7, emissive: 0.45,
    color: 'secondary', color2: 'primary', color3: 'accent',
    fallback: {
      shape: disc,
      spec: {
        size: u => chunkSize * 1.7 * keys([0, 0.35], [0.1, 1], [0.7, 0.92], [1, 0])(u),
        color: 'primary', color2: 'accent',
        alpha: u => keys([0, 0], [0.1, 1], [0.78, 0.9], [1, 0])(u),
      },
    },
  });

  // ---- 4. The planet itself: a rotating globe projected on a quad, molten at first and solidifying over the play.
  const planetDur = D - PLANET_AT;
  const grow = (u: number): number => between(u, 0.06, 0.21, ease.outCubic) * (1 - between(u, 0.93, 0.995, ease.in));
  const form = keys([0, 0], [0.20, 0.05], [0.35, 0.28], [0.62, 0.8], [0.7, 1], [1, 1]);
  const temp = keys([0, 0.32], [0.1, 0.85], [0.17, 1], [0.4, 0.95], [0.66, 0.42], [0.76, 0.2], [1, 0.16]);
  fx.shape(planetGlobe, {
    name: 'planet', at: PLANET_AT, dur: planetDur,
    size: u => quad * grow(u),
    alpha: keys([0, 1], [0.9, 1], [1, 0]),
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.22,
    p: {
      radius: 0.58,
      form,
      heat: u => heat * temp(u),
      turn: u => phase + TAU * (0.1 + 0.11 * spinNow) * u,
      detail: 1,
      atmo: 0.55,
    },
  });

  // ---- 5. Ignition: an expanding shock ring, a spiky star and (soft themes) a bloom of light at the birth of the core.
  const flare = Rp * 1.6 * k * (0.7 + 0.3 * Math.min(1.6, heat));
  fx.shape(ring, {
    name: 'flare', at: IGNITE, dur: 0.62, size: flare,
    color: 'core', color2: 'accent', alpha: fall(0.25, ease.out), glow: soft ? 0.9 : 0.15,
    p: { radius: ramp(0.22, 0.92, ease.outCubic), width: ramp(0.16, 0.025, ease.out), bloom: 0.85 },
  });
  fx.shape(burst, {
    name: 'flare', at: IGNITE, dur: 0.42,
    size: u => flare * 0.5 * (0.35 + 0.65 * ease.outCubic(u)) * (flat ? 1 - ease.in(u) : 1),
    rot: phase + spinPhase, color: 'core', color2: 'accent',
    alpha: flat ? 1 : fall(0.32, ease.out), glow: soft ? 0.95 : 0,
    p: { spikes: 8, sharp: 2.0, inner: ramp(0.3, 0.06), jitter: 0.3 },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'flare', at: IGNITE, dur: 0.46, size: flare * 0.85,
      color: 'core', color2: 'accent', alpha: fall(0.28, ease.out), glow: 0.85, p: { radius: 1, power: 2 },
    });
  }

  // ---- 6. Impact sparks falling out of a 3D box volume above the planet (from3d), drawn over the globe.
  fx.field({
    name: 'planetesimals', sprite: 'spark',
    at: 1.0, emit: 0.62, count: Math.round(chunks * 18 * fx.intensity),
    from3d: { shape: 'box', at: [0, 1.28 + 0.3 * planet, 0], w: 1.7, h: 0.42, d: 1.6 },
    dir: -Math.PI / 2, spread: 0.28,
    speed: [0.2, 1.0], gravity: 8, drag: 0.3,
    life: [0.45, 0.78],
    size: [0.026 * k, 0.055 * k],
    aspect: [1.9, 3.8],
    rot: 'velocity',
    sizeOver: keys([0, 0.55], [0.1, 1], [0.8, 0.75], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.72, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: 0.8,
  });

  // ---- 7. Leftover debris ring: a thin ground-plane ring orbiting the settled planet. Grains are born through the
  // solid phase and each lives under a second, so the ring thins and fades out with the planet.
  const ringR = R * 0.62;
  fx.field({
    name: 'dust', sprite: 'mote', space: 'ground',
    at: 2.45, emit: 2.05, count: Math.round(debris * fx.intensity),
    from: { shape: 'ring', r: ringR },
    life: [0.62, 0.86],
    speed: [-0.07 * ringR, 0.07 * ringR],
    orbit: [spinNow * 0.7, spinNow * 1.35],
    flow: { strength: 0.12 * ringR * churn, scale: 0.5 * R, scroll: 0.9 },
    size: [0.016 * k * ringSoft, 0.036 * k * ringSoft],
    aspect: [1.0, 1.8],
    spin: [-0.8, 0.8],
    sizeOver: keys([0, 0.4], [0.08, 1], [0.78, 0.88], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.72, 0.9], [0.88, 0.42], [1, 0]),
    color: ['accent', 'primary', 'core', 'secondary'],
    glow: 0.85,
  });

  // ---- 8. Core light: peaks at ignition, stays warm through the molten phase, dies as the crust sets.
  fx.light({
    name: 'flare', color: 'accent', radius: (Rp * 2.6 + 0.5) * k,
    intensity: u => fx.intensity * heat * keys([0, 0], [0.12, 0], [0.2, 1.1], [0.4, 0.7], [0.68, 0.22], [0.9, 0], [1, 0])(u),
  });

  // ---- 9. Sound and camera feel.
  fx.sound('sweep', { pitch: 0.72, volume: 0.38 });
  fx.sound('charge', { at: 0.35, pitch: 0.7, volume: 0.42 });
  fx.sound('whoosh', { at: IGNITE - 0.05, pitch: 0.68, volume: 0.5 });
  fx.sound('rise', { at: 1.45, pitch: 0.62, volume: 0.4 });
  fx.sound('chime', { at: SOLID, pitch: 0.66, volume: 0.42 });
  fx.feel({ at: IGNITE, shake: 0.16, zoom: 0.03, hitstop: 45 });
}

export default defineEffect({
  id: 'cosmic.planet-formation',
  category: 'cosmic',
  title: 'Planet formation',
  use: 'Place at the centre of a forming star system to play a scrubbable progression from orbiting dust to a molten protoplanet and a solid, ringed planet.',
  find: {
    en: ['scrub through planet formation', 'planet formation', 'protoplanetary dust disc', 'accretion disc forming a planet', 'dust to solid planet progression', 'planet accreting from dust'],
    zh: ['行星形成', '原行星演化', '尘埃盘吸积成行星', '从尘埃到行星', '行星形成过程'],
  },
  events: ['achievement'],
  timing: 'once',
  duration: D,
  extent: 2.05,
  extentMax: 2.6,
  kind: 'vortex',
  objects: [],
  elemental: true,
  params: {
    radius: { default: 1.8, min: 1.3, max: 2.3, about: 'Outer radius of the orbiting dust disc in units.' },
    spin: { default: 2, min: 0.7, max: 4.2, about: 'Orbital spin of the dust disc in radians per second.' },
    inwardPull: { default: 1, min: 0.5, max: 1.7, about: 'How fast the dust spirals inward and is absorbed by the planet.' },
    count: { default: 1200, min: 400, max: 2600, about: 'Number of dust grains in the disc.' },
    turbulence: { default: 0.5, min: 0, max: 1.3, about: 'Churn and eddies in the dust disc and shroud; 0 for a smooth swirl.' },
    planet: { default: 0.56, min: 0.4, max: 0.78, about: 'Radius of the forming planet in units.' },
    chunks: { default: 12, min: 6, max: 22, about: 'Number of rocky planetesimals and impact sparks falling into the young planet.' },
    shroud: { default: 0.85, min: 0.3, max: 1.25, about: 'Density and reach of the glowing gas veil around the young planet.' },
    debris: { default: 1400, min: 500, max: 2800, about: 'Number of grains left orbiting as the thin debris ring.' },
    heat: { default: 1, min: 0.5, max: 1.6, about: 'How brightly the molten young planet glows before it cools.' },
  },
  variants: {
    rocky: {
      about: 'A compact warm planet condenses quickly from a tight, dense disc of coarse rocks.',
      colors: ['#ffb35c', '#7d3728', '#ffe38a', '#fff6dc'],
      params: { radius: 1.45, planet: 0.6, count: 900, chunks: 18, spin: 2.7, inwardPull: 1.4, debris: 900 },
    },
    iceGiant: {
      about: 'A huge pale ice giant forms slowly from a broad, calm, cold disc.',
      colors: ['#93e4ff', '#2f4da6', '#d3f7ff', '#f8feff'],
      params: { radius: 2.25, planet: 0.76, spin: 1.1, count: 1800, chunks: 7, inwardPull: 0.75, shroud: 1.15, debris: 2200 },
      speed: 1.15,
    },
    fieryCollapse: {
      about: 'A violent hot collapse: the disc drains in a tight blazing spiral with many falling rocks.',
      colors: ['#ff6a2a', '#5e1e3a', '#ffc94a', '#fff3d0'],
      params: { inwardPull: 1.7, spin: 3.9, turbulence: 1.2, chunks: 22, heat: 1.5, shroud: 1.2, debris: 700 },
    },
    ringed: {
      about: 'A small slow planet keeps most of its dust in a broad, bright debris ring.',
      colors: ['#ffd98a', '#8c5a2a', '#fff0b8', '#fffbe8'],
      params: { radius: 2.1, planet: 0.48, debris: 2600, inwardPull: 0.65, spin: 1.5, shroud: 0.55 },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
