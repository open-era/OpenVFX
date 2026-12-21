import { clamp01, defineEffect, ease, fade, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { coneHaze, flashCone, lightPool } from '../../shapes/flashlight-dust-spiral.ts';

type Param =
  | 'reach' | 'spread' | 'turns' | 'swirl' | 'count' | 'grain' | 'speed' | 'pool' | 'haze' | 'lens';

const PERIOD = 3;
const RELEASE = 0.55;
const LENS_X = 0.16;
const LENS_Y = 1.02;
const STATIONS = 6;

// A torch beam thrown along +x from a lens held at chest height above the floor. Dust is drawn into the cone
// and winds around the beam in growing coils: a spatial field fills the cone in three dimensions, sprite clusters
// sit on the helix stations in world space, and the two helical streamers and floor pool follow the same design.
function make(fx: Fx<Param>, calm: boolean): void {
  const { reach, spread, turns, swirl, count, grain, speed, pool, haze, lens } = fx.p as Record<Param, number>;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const drift = fx.rand.range(-0.03, 0.03);
  const flow = calm ? 0.16 : 1;
  const spin = speed * flow;
  const spinTurns = TAU * turns;
  const shut = (u: number) => 1 - ease.smooth(clamp01(u / 0.36));
  const breath = (u: number) => 1 + (calm ? 0.03 : 0.09) * Math.sin(TAU * 2 * u + phase);
  const coil = (t: number) => (0.05 + spread * t) * swirl;
  const along = (t: number) => LENS_X + 0.05 + t * reach * 0.94;
  const halfH = spread * 1.16 + 0.02;
  const quadX = LENS_X + reach / 2;

  // 1. pool: the spilled light on the floor beneath the beam, on the world floor in 3D.
  const poolX = LENS_X + reach * 0.54;
  const rx = reach * 0.44 * pool * (0.92 + 0.08 * k);
  fx.shape(lightPool, {
    name: 'pool', space: 'ground', pos: [poolX, 0.02],
    size: [u => rx * (0.94 + 0.06 * breath(u)), u => rx * 0.27 * (0.94 + 0.06 * breath(u))],
    color: 'primary', color2: 'secondary', color3: 'core',
    glow: soft ? 0.52 : 0.28, alpha: soft ? 0.8 : 1,
    p: { shift: 0.05, widen: 0.24, core: 0.5, mottle: 0.5 + 0.3 * haze, breath: calm ? 0.06 : 0.24, phase, charge: 1 },
    close: { size: shut },
  });

  // 2. beam: the cone of torchlight opening rightward from the lens.
  fx.shape(flashCone, {
    name: 'beam', pos: [quadX, LENS_Y], size: [reach / 2, halfH],
    color: 'primary', color2: 'secondary', color3: 'core',
    glow: soft ? 0.58 : 0.22,
    p: { tip: 0.04 / halfH, spread: spread / halfH, core: 0.42, charge: 1, dust: 0.55 + 0.6 * haze,
      flicker: calm ? 0.08 : 0.28, phase },
    close: { alpha: shut, p: { charge: shut } },
  });

  // 3. beam haze: a ray-marched volume of lit dust inside the cone in 3D, with its flat shape fallback.
  fx.volume({
    name: 'beam', material: 'steam', fallback: coneHaze, pos: [quadX, LENS_Y], size: [reach / 2, halfH],
    thickness: (spread * 1.02) / (reach / 2),
    density: u => (soft ? (0.28 + 0.72 * haze) * (0.86 + 0.14 * breath(u)) : 0.55),
    turbulence: 0.45 + 0.45 * haze, flow: 0.32,
    color: 'primary', color2: 'accent', color3: 'core', alpha: soft ? 0.62 : 1,
    p: { tip: 0.04 / halfH, spread: spread / halfH, billow: 0.35 + 0.5 * haze, charge: 1, phase },
    close: { alpha: shut, p: { charge: shut } },
  });

  // 4. spiral: helical dust streamers winding around the beam; the phase flows along the cone over each period.
  for (let i = 0; i < 3; i++) {
    const off = phase + TAU * i / 3 + 0.11 * i * drift;
    const wide = grain * (soft ? 2.2 : 2.9) * (1 - 0.12 * i) * k;
    fx.ribbon({
      name: 'spiral', segments: 56,
      path(s, u) {
        const a = off + spinTurns * s - TAU * spin * u;
        return [along(s), LENS_Y + coil(s) * Math.cos(a)];
      },
      taper: s => Math.pow(Math.sin(Math.PI * s), 0.42) * (0.72 + 0.28 * Math.sin(s * 37 + i * 2.3 + phase)),
      width: u => wide * (0.8 + 0.2 * Math.sin(TAU * (u * 2 + i * 0.27) + phase)),
      color: ['primary', 'accent', 'core'], alpha: soft ? 0.72 : 1, glow: soft ? 0.65 : 0.22,
      close: { alpha: shut, size: shut },
    });
  }

  // 5. dust: a spatial cone field of grains caught in the beam, drifting outward along the rays in three dimensions.
  fx.field({
    name: 'dust', sprite: 'mote', count: Math.round(count * fx.intensity * 4.5), life: [0.75, 1.5],
    from3d: { shape: 'cone', r: spread, h: reach, at: [LENS_X, LENS_Y, 0] },
    dir: 0, speed: [0.05 * speed * flow, 0.15 * speed * flow],
    gravity: 0.1 * (calm ? 0.35 : 1), drag: 1.8, dragZ: 1.6, gravityZ: 0,
    size: [grain * 0.55, grain * 1.25],
    sizeOver: fade(0.16, 0.34), alphaOver: fade(0.12, 0.42),
    flow: { strength: 0.22 * (calm ? 0.3 : 1), scale: 0.55, scroll: 0.9, z: 0.1 },
    color: ['core', 'primary', 'accent', 'secondary'], glow: soft ? 0.78 : 0.24,
    close: { size: shut },
  });

  // 6. spiral: dust clusters born around each station of the helix, in world space in 3D and in the beam plane in 2D.
  for (let i = 0; i < STATIONS; i++) {
    const t = (i + 0.5) / STATIONS;
    const a = phase + spinTurns * t + drift * (i - 2.5);
    const r = coil(t);
    const x = along(t);
    const y = LENS_Y + r * Math.cos(a);
    const z = r * Math.sin(a);
    const cr = (0.07 + 0.16 * t) * (0.8 + 0.4 * fx.rand.next());
    fx.sprites({
      name: 'spiral', sprite: 'mote', rate: count * fx.intensity * 0.082, life: [0.75, 1.5],
      from: { shape: 'disc', at: [x, y], r: cr },
      flight: { from3d: { shape: 'sphere', at: [x, y, z], r: cr }, dragZ: 1.6, flowZ: 0.12 },
      speed: [0.05 * speed * flow, 0.17 * speed * flow], gravity: 0.2 * (calm ? 0.35 : 1), drag: 1.5,
      size: [grain * 0.55, grain * 1.15], sizeOver: fade(0.18, 0.36), alphaOver: fade(0.12, 0.4),
      color: ['core', 'accent', 'primary', 'secondary'], glow: soft ? 0.74 : 0.22,
      wobble: { amp: 0.015, freq: 5 }, close: { size: shut },
    });
  }

  // 7. lens: the hot aperture of the torch at the head of the cone.
  fx.shape(disc, {
    name: 'lens', pos: [LENS_X + 0.03, LENS_Y], size: [lens * 1.9 * k, lens * 1.9 * k],
    color: 'accent', color2: 'core', glow: soft ? 0.92 : 0.38,
    p: { radius: 0.52, hole: -0.1, bloom: 0.55 },
    close: { size: shut },
  });

  fx.sound('shimmer', { loop: true, volume: 0.16, pitch: 0.9 });
}

export default defineEffect({
  id: 'light.flashlight-dust-spiral',
  title: 'Dust spiraling around a flashlight beam',
  category: 'light', kind: 'vortex', objects: [],
  use: 'Play at the lens of a torch held in the dark when its cone of light should catch fine dust winding round the beam in a spiral.',
  find: {
    en: ['dust spiraling around flashlight beam', 'dust in a torch cone', 'motes swirling in flashlight', 'flashlight beam dust spiral', 'spinning dust in torchlight'],
    zh: ['围绕手电光束螺旋的尘埃', '手电筒光束中的浮尘', '灯光里旋转的灰尘', '尘粒绕光束盘旋'],
  },
  events: ['ambient.dust'], elemental: true,
  timing: 'sustained', duration: PERIOD, attack: 0.15, release: RELEASE,
  center: [1.39, 0.64], extent: 1.56, extentMax: 3.2,
  params: {
    reach: { default: 2.6, min: 1.9, max: 3.4, about: 'Distance from the lens to the far end of the beam.' },
    spread: { default: 0.5, min: 0.32, max: 0.64, about: 'Radius of the light cone at its far end.' },
    turns: { default: 2.4, min: 1.3, max: 3.6, about: 'Number of coils the dust winds around the beam.' },
    swirl: { default: 0.84, min: 0.45, max: 1.0, about: 'How wide the dust coils are compared with the cone.' },
    count: { default: 240, min: 110, max: 400, about: 'Number of dust grains caught in the beam.' },
    grain: { default: 0.045, min: 0.03, max: 0.068, about: 'Size of the sunlit dust grains.' },
    speed: { default: 1, min: 0.45, max: 1.75, about: 'Rate the spiral turns and flows along the beam over one cycle.' },
    pool: { default: 1, min: 0.55, max: 1.45, about: 'Size of the light pool spilled on the floor.' },
    haze: { default: 0.72, min: 0.32, max: 1, about: 'Thickness of the lit dust haze inside the beam.' },
    lens: { default: 0.16, min: 0.1, max: 0.25, about: 'Size of the bright lens flare at the torch.' },
  },
  variants: {
    attic: {
      about: 'A warm amber torch catches slow, coarse dust in a broad, loose spiral.',
      colors: ['#ffc46a', '#b86a2c', '#ffecb5', '#fff9e0'],
      params: { spread: 0.6, turns: 1.7, speed: 0.6, grain: 0.062, swirl: 0.95, pool: 1.2 },
    },
    searchlight: {
      about: 'A cold narrow searchlight throws a long beam and whips fine dust round in fast tight coils.',
      colors: ['#bfe4ff', '#3f7fd8', '#e8f7ff', '#ffffff'],
      params: { reach: 3.2, spread: 0.36, turns: 3.4, speed: 1.6, swirl: 0.7, count: 320, haze: 0.85 },
    },
    swarm: {
      about: 'A bright short torch lights big grains whirling wide in a compact, busy swarm.',
      colors: ['#ffe07a', '#e26a2e', '#fff3c4', '#fffbe8'],
      params: { reach: 2.05, spread: 0.56, turns: 3.1, swirl: 1.0, grain: 0.066, count: 150, pool: 0.68 },
    },
    crimson: {
      about: 'A red-orange flare sends sparse ember-lit dust through a tight hot beam.',
      colors: ['#ff7a4a', '#a32218', '#ffd08a', '#fff0d8'],
      params: { spread: 0.42, turns: 2.9, speed: 0.85, count: 130, grain: 0.054, swirl: 0.62, haze: 0.55 },
    },
  },
  build(fx) {
    make(fx, fx.reduced === true);
  },
});
