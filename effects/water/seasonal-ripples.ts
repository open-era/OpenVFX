import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { seasonGlints, seasonPool, seasonRipples } from '../../shapes/seasonal-ripples.ts';

type Params = 'area' | 'ringSize' | 'count' | 'thickness' | 'ringLife' | 'echo' | 'glint' | 'drift' | 'flutter' | 'moteSize';

// One full cycle of the four seasons: 8 s = four 2 s seasons, and two whole seconds is 30 drawings at 15 fps
// (toon) and 24 at 12 fps (pixel), so the loop closes cleanly in every stepped theme.
const PERIOD = 8;
const SEASON = PERIOD / 4;
// Seconds after stop() for the surface to clear.
const RELEASE = 0.9;
// Release progress where the rings have thinned and faded to nothing, so the empty quad closes after.
const SHUT = 0.76;

const closeOpen = keys([0, 1], [SHUT, 0]);
const closeQuad = keys([0, 1], [SHUT, 1], [0.8, 0]);

/** Shared builder for the full-motion and calm (reduced-motion) versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { area, ringSize, count, thickness, ringLife, echo, glint, drift, flutter, moteSize } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  // Flat themes have hard edges and coarse pixel grids: give the crests a firmer line there.
  const weight = 1 + 0.35 * (fx.look.chunk - 1);

  const quad = (area + ringSize) * 1.08 + 0.14;
  const uArea = area / quad;
  const uRing = ringSize / quad;
  const baseWidth = (0.068 * thickness * weight) / quad;
  const ringCount = Math.max(2, Math.min(8, Math.round(count * (calm ? 0.75 : 1))));
  const season = (u: number): number => u * 4;

  const shared = {
    count: ringCount,
    area: uArea,
    ring: uRing,
    width: baseWidth,
    life: Math.min(0.95, Math.max(0.3, ringLife)),
    open: 1,
    solid: flat ? 1 : 0,
    season,
  };
  const close = { p: { open: closeOpen }, size: closeQuad };

  // The shallow water pool itself: a softly wobbling sheen on the floor that shifts tint with the seasons.
  const poolReach = Math.min(0.93, (area + ringSize * 0.4) / quad);
  fx.shape(seasonPool, {
    name: 'pool',
    space: 'ground',
    size: quad,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.26,
    p: { reach: poolReach, open: 1, solid: flat ? 1 : 0, season, bands: 3, sheen: 0.6 },
    close: { p: { open: closeOpen }, size: closeQuad },
  });

  // Expanding ripple crests across the pool: the main body of the effect, shifting from fresh spring rings
  // through bright summer crests and slow amber autumn swells to thin crisp winter rings.
  fx.shape(seasonRipples, {
    name: 'ripples',
    space: 'ground',
    size: quad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.42,
    p: { ...shared, bloom: 0.78, echo },
    close,
  });

  // Specular highlight arcs, newborn drop beads and winter frost hairlines crowning the crests.
  fx.shape(seasonGlints, {
    name: 'glints',
    space: 'ground',
    size: quad,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.52,
    p: { ...shared, bloom: 0.85, lightAngle: 2.25 + fx.rand.range(-0.3, 0.3), strength: glint * (calm ? 0.85 : 1) },
    close,
  });

  // Seasonal matter drifting above the water surface: each kind is emitted in its own season's window and
  // lives just past it, so one season hands over smoothly to the next.
  const calmCount = calm ? 0.55 : 1;
  const flut = flutter * (calm ? 0.65 : 1);
  const flowBar = 0.10 + 0.20 * flut;
  const flowZ = 0.10 + 0.22 * flut;
  const fieldCount = (base: number): number => Math.max(2, Math.round(base * drift * k * calmCount));
  const ms = moteSize;
  const box = area * 1.32;

  // Spring: blossom petals fluttering down onto the freshening pool, turning pink and mint across the surface.
  fx.field({
    name: 'petals',
    space: 'ground',
    at: 0,
    dur: PERIOD,
    count: fieldCount(72),
    emit: SEASON,
    life: [0.8, 1.1],
    from3d: { shape: 'box', w: box, h: box, d: 0.22, at: [0, 0, 0.86] },
    speed: [0.06, 0.3],
    drag: 0.8,
    gravityZ: -1.3,
    dragZ: 0.1,
    flow: { strength: flowBar, scale: 0.85, scroll: 0.7, z: flowZ },
    size: [0.075 * ms, 0.125 * ms],
    sizeOver: keys([0, 0.5], [0.12, 1], [0.75, 0.9], [1, 0.15]),
    alphaOver: keys([0, 0], [0.09, 1], [0.78, 0.92], [1, 0]),
    sprite: 'petal',
    aspect: [0.7, 1.15],
    rot: [0, TAU],
    spin: [1, 3],
    color: ['primary', 'accent', 'core'],
    glow: 0.45,
  });

  // Summer: sun motes and fireflies lifting from the bright water, drifting upward in warm golden light.
  fx.field({
    name: 'sunMotes',
    space: 'ground',
    at: SEASON,
    dur: PERIOD,
    count: fieldCount(90),
    emit: SEASON,
    life: [0.8, 1.1],
    from3d: { shape: 'box', w: area * 1.26, h: area * 1.26, d: 0.1, at: [0, 0, 0.2] },
    speed: [0.05, 0.28],
    drag: 0.9,
    gravityZ: 0.95,
    dragZ: 0.4,
    flow: { strength: flowBar * 1.15, scale: 0.75, scroll: 0.9, z: flowZ * 0.8 },
    size: [0.058 * ms, 0.096 * ms],
    sizeOver: keys([0, 0.45], [0.15, 1], [0.7, 0.9], [1, 0.1]),
    alphaOver: keys([0, 0], [0.11, 1], [0.62, 0.9], [1, 0]),
    sprite: 'flare',
    rot: [0, TAU],
    spin: [0.6, 2.2],
    color: ['core', 'accent', 'primary'],
    glow: 0.9,
  });

  // Autumn: tumbling leaves settling onto the cooling surface as the rings broaden and slow.
  fx.field({
    name: 'leaves',
    space: 'ground',
    at: SEASON * 2,
    dur: PERIOD,
    count: fieldCount(64),
    emit: SEASON,
    life: [0.85, 1.05],
    from3d: { shape: 'box', w: box, h: box, d: 0.26, at: [0, 0, 0.82] },
    speed: [0.06, 0.3],
    drag: 0.6,
    gravityZ: -1.6,
    dragZ: 0.5,
    flow: { strength: flowBar * 0.9, scale: 0.9, scroll: 0.6, z: flowZ * 0.7 },
    size: [0.092 * ms, 0.15 * ms],
    sizeOver: keys([0, 0.65], [0.12, 1], [0.8, 0.95], [1, 0.15]),
    alphaOver: keys([0, 0], [0.09, 1], [0.78, 0.95], [1, 0]),
    sprite: 'petal',
    aspect: [0.55, 0.9],
    rot: [0, TAU],
    spin: [-2.8, 2.8],
    color: ['accent', 'secondary', 'core'],
    glow: 0.4,
  });

  // Winter: snowflakes drifting down over the pale, crisp rings while frost lines creep along the crests.
  fx.field({
    name: 'snow',
    space: 'ground',
    at: SEASON * 3,
    dur: PERIOD,
    count: fieldCount(140),
    emit: SEASON,
    life: [0.85, 1.12],
    from3d: { shape: 'box', w: box, h: box, d: 0.3, at: [0, 0, 1.02] },
    speed: [0.04, 0.26],
    drag: 1,
    gravityZ: -1.65,
    dragZ: 0.3,
    flow: { strength: flowBar * 0.8, scale: 0.8, scroll: 0.5, z: flowZ * 0.85 },
    size: [0.05 * ms, 0.092 * ms],
    sizeOver: keys([0, 0.75], [0.14, 1], [0.8, 0.9], [1, 0.1]),
    alphaOver: keys([0, 0], [0.12, 1], [0.78, 0.9], [1, 0]),
    sprite: 'mote',
    rot: [0, TAU],
    spin: [-1, 1],
    color: ['core', 'primary', 'secondary'],
    glow: 0.55,
  });

  // Gentle looping water patter that stops with the surface.
  fx.sound('water', { loop: true, volume: 0.36, pitch: 1.05 });
}

export default defineEffect({
  id: 'water.seasonal-ripples',
  title: 'Seasonal ripples',
  category: 'water',
  kind: 'rings',
  objects: [],
  use: 'Play on a pond or pool floor to show water ripples turning with the seasons: spring petals, summer sun motes, autumn leaves and winter snow drifting over the changing surface.',
  find: {
    en: [
      'water ripples cycling through seasons', 'seasonal water ripples', 'ripples through the seasons', 'pond ripples all year',
      'spring summer autumn winter water', 'seasonal pond surface', 'four seasons ripples', 'year-round water rings',
    ],
    zh: ['四季水波纹', '水波循环四季', '季节涟漪', '水面四季变化', '春夏秋冬水波', '四季池塘涟漪', '变化的季节水面'],
  },
  events: ['weather.rain', 'weather.snow'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.15,
  extent: 2.5,
  extentMax: 3.2,
  elemental: true,
  params: {
    area: { default: 1.45, min: 0.95, max: 1.95, about: 'Radius of the pool surface where ripples appear, in units.' },
    ringSize: { default: 0.66, min: 0.42, max: 0.86, about: 'Largest radius each expanding ring reaches before fading, in units.' },
    count: { default: 7, min: 4, max: 8, about: 'Ripple rings in rotation across the pool.' },
    thickness: { default: 1, min: 0.65, max: 1.5, about: 'Width of each ripple crest and its highlight arcs.' },
    ringLife: { default: 0.72, min: 0.5, max: 0.9, about: 'Share of its 2 s turn each ring stays visible across the water.' },
    echo: { default: 0.55, min: 0.15, max: 1, about: 'Strength of the trailing echo ring inside each crest.' },
    glint: { default: 1, min: 0.45, max: 1.6, about: 'Length and brightness of the highlight arcs and drop beads on the crests.' },
    drift: { default: 1, min: 0.5, max: 1.7, about: 'How much seasonal matter — petals, sun motes, leaves and snow — drifts over the water.' },
    flutter: { default: 0.55, min: 0, max: 1.2, about: 'How strongly the seasonal matter swirls as it drifts: 0 lets it fall and rise straight.' },
    moteSize: { default: 1, min: 0.7, max: 1.45, about: 'Size of the seasonal petals, sun motes, leaves and snowflakes.' },
  },
  variants: {
    springBloom: {
      about: 'A fresh green-blue pool covered with drifting blossom petals under gentle rings.',
      colors: ['#7dffc0', '#2e9e9a', '#ffbfe0', '#f4fff6'],
      params: { echo: 0.35, glint: 0.85, drift: 1.55, flutter: 0.9, ringLife: 0.62 },
      parts: { leaves: { off: true }, snow: { off: true } },
    },
    autumnAmber: {
      about: 'Warm amber rings broaden and slow while tumbling leaves settle across the cooling pool.',
      colors: ['#ffb347', '#b3401e', '#ffe07a', '#fff2d0'],
      speed: 0.85,
      params: { thickness: 1.3, glint: 0.75, drift: 1.4, flutter: 0.8, ringLife: 0.85, echo: 0.9 },
      parts: { petals: { off: true }, sunMotes: { off: true }, snow: { off: true } },
    },
    winterFrost: {
      about: 'Pale icy rings with frost hairlines and heavy falling snow over a still cold pool.',
      colors: ['#bfefff', '#2b5f9e', '#f2fbff', '#ffffff'],
      speed: 0.8,
      params: { thickness: 0.72, echo: 0.3, glint: 0.8, drift: 1.65, flutter: 0.7, ringLife: 0.88, ringSize: 0.58 },
      parts: { petals: { off: true }, sunMotes: { off: true }, leaves: { off: true } },
    },
    summerGlitter: {
      about: 'Bright hot rings ripple fast under a swarm of golden sun motes and strong crest sparkles.',
      colors: ['#ffe9a0', '#ff8a3c', '#fffbe0', '#ffffff'],
      speed: 1.2,
      params: { thickness: 0.85, glint: 1.5, drift: 1.6, flutter: 1.1, ringLife: 0.58, echo: 0.22, ringSize: 0.74 },
      parts: { petals: { off: true }, leaves: { off: true }, snow: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
