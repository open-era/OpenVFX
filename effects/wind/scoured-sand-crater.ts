import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { sandCrater, scourPlume } from '../../shapes/sand-crater.ts';

type Params = 'radius' | 'depth' | 'scour' | 'wind' | 'grains' | 'flecks' | 'plume';

// 2 s period: 30 drawings at 15 fps in toon and 24 at 12 fps in pixel, so the stepped themes loop cleanly.
// The longest grain life (0.5 s) divides it.
const PERIOD = 2;
// Seconds the gust takes to die away after stop().
const RELEASE = 0.6;

/** Shared builder for the full and reduced-motion versions (`calm` keeps the hollow but slows the gust). */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, depth, scour, wind, grains, flecks, plume } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const gust = wind * k * (calm ? 0.45 : 1);
  const reach = wind * 0.24 * (calm ? 0.55 : 1);
  const phase = fx.rand.angle();
  const sandPx = pixel ? 1.2 : 1;
  // Closings: flat themes shrink shut cleanly inside a third of the release; soft themes fade to nothing.
  const shut = { size: keys([0, 1], [0.34, 0]) };
  const fadeOut = { alpha: keys([0, 1], [0.3, 1], [0.8, 0]) };

  // ---- 1. Wind-scoured hollow (`crater`): a ground shape for the bowl walls and lip, plus a low raised sand
  // ring (`fx.mesh`) around the rim so the hollow lifts off the ground plane in 3D.
  fx.shape(sandCrater, {
    name: 'crater', space: 'ground', size: R,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.04 : 0,
    p: {
      depth, scour,
      rim: 0.09 + 0.02 * Math.min(1, R / 1.4),
      grit: 0.55,
    },
    close: flat ? shut : fadeOut,
  });
  fx.mesh({
    name: 'rim', geometry: 'ring3', size: 0.66 * R,
    color: 'primary', color2: 'secondary', color3: 'accent',
    variation: 0.08, rim: 0.5, emissive: soft ? 0.08 : 0.03,
    close: flat ? shut : fadeOut,
    fallback: {
      shape: ring, spec: {
        name: 'rim', space: 'ground', size: 0.66 * R,
        color: 'primary', color2: 'secondary', glow: 0,
        p: { radius: 0.88, width: 0.16 },
        close: flat ? shut : fadeOut,
      },
    },
  });

  // ---- 2. Ground streamers (`gust`): raking sand ribbons sweeping across the bowl and over the lee lip.
  const streamers = calm ? 3 : 5;
  const streamW = keys([0, 0.35], [0.16, 1], [0.56, 0.72], [0.86, 0.28], [1, 0]);
  for (let i = 0; i < streamers; i++) {
    const lane = (i / (streamers - 1)) * 2 - 1;
    const y0 = lane * R * 0.46 + fx.rand.range(-0.05, 0.05);
    const swing = R * fx.rand.range(0.06, 0.11);
    const x0 = -(1.18 + 0.1 * (lane + 1)) * R;
    const x1 = (1.28 + 0.1 * wind + 0.1 * (1 - lane)) * R;
    const w0 = R * fx.rand.range(0.085, 0.14);
    const lag = 0.04 * i;
    const tOf = (u: number) => clamp01((u - lag) / (1 - lag));
    fx.ribbon({
      name: 'gust', space: 'ground', segments: 20,
      path: (s) => {
        const hug = Math.sin(Math.PI * s);
        const x = x0 + (x1 - x0) * s;
        const y = y0 + Math.sin(s * TAU * 1.35 + phase + i * 1.9) * swing * hug - lane * R * 0.24 * hug;
        return [x, y];
      },
      head: (u) => ease.outCubic(clamp01(tOf(u) / 0.82)),
      tail: (u) => clamp01((tOf(u) - 0.26) / 0.74) ** 1.4,
      width: (u) => w0 * streamW(tOf(u)),
      taper: (s) => Math.pow(Math.sin(Math.PI * clamp01(s)), 0.7),
      color: ['primary', 'accent', 'core'], alpha: 1, glow: soft ? 0.3 : 0,
      close: { size: keys([0, 1], [0.34, 0]), alpha: keys([0, 0.3], [1, 0]) },
    });
  }

  // ---- 3. Fine sand stream (`sandStream`): grains lifted out of the bowl and driven downwind in low hops.
  fx.field({
    name: 'sandStream', sprite: 'mote', rate: grains * 2.3 * fx.intensity * (calm ? 0.55 : 1),
    life: [0.36, 0.5],
    from3d: { shape: 'box', at: [-0.08 * R, 0.12, 0], w: 1.3 * R, h: 0.24, d: 0.84 * R },
    dir: 0.04, spread: 0.27, tilt: 0.08,
    speed: [0.66 * gust, 1.0 * gust],
    drag: 2.4, dragZ: 2.4, gravity: 1.6, gravityZ: -0.15,
    size: [0.038 * sandPx * k, 0.078 * sandPx * k],
    sizeOver: keys([0, 0.08], [0.16, 1], [0.72, 0.86], [1, 0]),
    alphaOver: fade(0.08, 0.28),
    color: ['core', 'primary', 'accent'], glow: soft ? 0.34 : 0.06,
    flow: { strength: 0.3 * k, scale: 0.5, scroll: 2.2, z: 0.2 },
    close: shut,
  });

  // ---- 4. Coarse clods and grit (`flecks`): heavier sand clods tumbling off the rim and settling downwind.
  fx.field({
    name: 'flecks', sprite: 'shard', rate: flecks * 2.1 * fx.intensity * (calm ? 0.5 : 1),
    life: [0.375, 0.5],
    from3d: { shape: 'box', at: [0.08 * R, 0.2, 0], w: 1.0 * R, h: 0.32, d: 0.66 * R },
    dir: 0.1, spread: 0.34, tilt: 0.1,
    speed: [0.7 * gust, 1.02 * gust],
    drag: 2.9, dragZ: 2.4, gravity: 3.1, gravityZ: -0.22,
    size: [0.045 * k, 0.092 * k], aspect: [1.1, 1.8], rot: [0, TAU], spin: calm ? [-2, 2] : [-8, 8],
    sizeOver: keys([0, 0.1], [0.18, 1], [0.7, 0.85], [1, 0]),
    alphaOver: fade(0.08, 0.26),
    color: ['accent', 'primary', 'secondary'], glow: soft ? 0.12 : 0,
    close: shut,
  });

  // ---- 5. Dust plume (`plume`): a ray-marched billow (ordinary shape fallback) lifting off the lee side and
  // streaming downwind, born and dying empty each period so the stream loops cleanly.
  const pSize = 0.9 * R * plume;
  const born = (u: number) => ease.smooth(clamp01(u / 0.14)) * (1 - ease.inCubic(clamp01((u - 0.78) / 0.22)));
  fx.volume({
    name: 'plume', material: 'earth', fallback: scourPlume,
    pos: (u) => [
      0.16 * R + reach * ease.out(u),
      0.26 * R + (0.22 + 0.15 * plume) * R * ease.outCubic(clamp01(u / 0.72)) + 0.12 * R * u,
    ],
    size: [
      (u) => pSize * (0.32 + 0.7 * ease.out(u)) * Math.max(0.0001, born(u)),
      (u) => pSize * (0.38 + 0.38 * ease.out(u)) * Math.max(0.0001, born(u)),
    ],
    thickness: 0.72,
    density: flat ? 1 : keys([0, 0], [0.16, 1], [0.6, 0.86], [0.9, 0.3], [1, 0.02]),
    turbulence: (u) => 0.55 + 0.35 * u,
    flow: 0.85 + 0.12 * wind,
    color: 'core', color2: 'primary', color3: 'secondary',
    glow: soft ? 0.2 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.14, 1], [0.6, 0.88], [0.86, 0.42], [1, 0]),
    p: { wisp: 0.62 + 0.14 * plume, core: 0.5, trail: 0.5 + 0.1 * plume },
    close: flat ? shut : fadeOut,
  });

  // ---- Sounds: the gust howls across the hollow while sand hisses, then drops away when stopped.
  fx.sound('whoosh', { loop: true, volume: 0.42, pitch: 0.74 + 0.03 * wind });
  fx.sound('hiss', { loop: true, volume: 0.22, pitch: 1.15 });
  fx.sound('sweep', { when: 'stop', volume: 0.22, pitch: 0.8 });
}

export default defineEffect({
  id: 'wind.scoured-sand-crater',
  title: 'Scoured sand crater',
  category: 'wind',
  use: 'Play on open sand or a dune while a gust scours a shallow crater: the hollow stays carved and grains and a dust plume stream downwind until stopped.',
  find: {
    en: [
      'wind scouring sand crater', 'wind scours sand crater', 'sand blowout hollow', 'deflation hollow in sand',
      'gust carving sand bowl', 'scoured sand pit', 'wind erosion crater',
    ],
    zh: ['风蚀沙坑', '风把沙子吹出凹坑', '风沙吹蚀沙地', '风吹沙坑', '风蚀凹地'],
  },
  events: ['ambient.dust', 'weather.storm'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.3,
  extentMax: 2.85,
  center: [0.85, 0.35],
  elemental: true,
  kind: 'grains',
  objects: [],
  params: {
    radius: { default: 1.12, min: 0.78, max: 1.55, about: 'Half-width of the scoured hollow in units; 0.78 a small pit, 1.55 a broad blowout.' },
    depth: { default: 0.7, min: 0.3, max: 1.2, about: 'How deep the bowl reads: shade on the upwind wall and light on the downwind wall.' },
    scour: { default: 0.62, min: 0.25, max: 1, about: 'Strength of the wind-carved scour grooves running downwind through the bowl.' },
    wind: { default: 5.2, min: 3.2, max: 7.8, about: 'Gust speed in units per second driving the sand stream, lifted flecks and dust plume downwind.' },
    grains: { default: 280, min: 120, max: 520, about: 'Number of fine sand grains streaming off the hollow at once.' },
    flecks: { default: 42, min: 18, max: 84, about: 'Number of coarse sand clods and grit lifted and tumbling downwind.' },
    plume: { default: 1, min: 0.5, max: 1.6, about: 'Size and density of the dust plume that lifts off the lee side of the hollow.' },
  },
  variants: {
    dune: {
      about: 'A wide, shallow blowout in warm desert sand, scoured by a steady drying wind with a broad dust plume.',
      colors: ['#e0a14c', '#8a4f25', '#ffe0a0'],
      params: { radius: 1.42, depth: 0.78, wind: 6.2, grains: 380, plume: 1.25 },
    },
    gale: {
      about: 'A violent gale digs a small deep bowl and whips a thick dust plume far downwind with heavy grit.',
      colors: ['#cab9a3', '#6b5747', '#fff2dc'],
      params: { radius: 0.88, depth: 1.12, scour: 0.95, wind: 7.4, grains: 480, flecks: 78, plume: 1.5 },
      speed: 1.12,
    },
    sink: {
      about: 'A deep narrow scour pit opens in dark damp sand with few grains escaping and a thin low plume.',
      colors: ['#8b6a48', '#3d2c20', '#d9ba8c'],
      params: { radius: 0.8, depth: 1.18, scour: 0.86, wind: 3.5, grains: 170, flecks: 22, plume: 0.55 },
    },
    spindrift: {
      about: 'Pale powder snow is scoured out of a shallow bowl into a cold, wide spindrift.',
      colors: ['#dceef8', '#7f9fbb', '#ffffff'],
      params: { radius: 1.24, depth: 0.85, scour: 0.52, wind: 4.6, grains: 410, flecks: 26, plume: 1.5 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
