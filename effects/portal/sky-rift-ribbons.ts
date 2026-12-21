import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { skyRiftRim, skyRiftTear } from '../../shapes/sky-rift.ts';

type Params = 'height' | 'width' | 'jagged' | 'ribbons' | 'length' | 'ribbonWidth' | 'flutter' | 'waves' | 'radius' | 'wisps';

// Two seconds: whole drawings in the stepped themes (30 at 15 fps, 24 at 12 fps), so loops never stutter.
const PERIOD = 2;
// Quick rip in and a clean pinch shut after stop().
const ATTACK = 0.16;
const RELEASE = 0.58;
// Slit half-length inside its quad, leaving room for the sharp tips and halo.
const LEN = 0.82;

const PALETTES: readonly (readonly Role[])[] = [
  ['secondary', 'primary', 'accent'],
  ['accent', 'core', 'accent'],
  ['primary', 'accent', 'secondary'],
  ['secondary', 'primary', 'core'],
  ['accent', 'primary', 'accent', 'secondary'],
];

/** Radius of an ellipse (rx, ry) in the direction `angle`, so streamers can start just outside the tear's rim. */
function rimReach(angle: number, rx: number, ry: number): number {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return 1 / Math.sqrt((c * c) / (rx * rx) + (s * s) / (ry * ry));
}

// Ribbons thin and fade to nothing over the release in every theme, so even flat styles leave no ghost.
const shrink = (u: number): number => 1 - ease.smooth(clamp01(u / 0.62));
const fadeRibbon = (u: number): number => 1 - ease.smooth(clamp01(u / 0.58));
// Both shapes pinch shut from the tips and sides at the same time as the loop ends.
const closeShape = {
  len: (u: number): number => 1 - ease.in(clamp01(u / 0.62)),
  open: (u: number): number => 1 - ease.in(clamp01((u - 0.02) / 0.56)),
};

/** Shared builder for the play and the calm reduced-motion version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { height, width, jagged, ribbons, length, ribbonWidth, flutter, waves, radius, wisps } =
    fx.p as Record<Params, number>;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const phase = fx.rand.next();
  const pitch = fx.rand.next() * TAU;

  const hh = height * 0.5;
  const hw = width * 0.5;
  const halfH = hh / LEN;
  const slitIso = hw / halfH;
  const halfW = halfH * Math.max(0.8, slitIso + 0.22 * jagged + 0.36);

  const baseGeom = {
    len: LEN,
    slit: slitIso,
    open: 1,
    jag: jagged,
    flow: calm ? 0 : 1,
    phase,
    solid: flat ? 1 : 0,
  };
  const rimBase = pixel ? 0.078 : flat ? 0.088 * Math.sqrt(chunk) : 0.058;

  // ---- Suspended sky rift: a bright window of sky light framed by a ragged glowing rim.
  fx.shape(skyRiftTear, {
    name: 'tear', size: [halfW, halfH],
    color: 'core', color2: 'primary', color3: 'secondary', glow: 0.3,
    p: baseGeom, close: { size: closeShape.len, p: closeShape },
  });
  fx.shape(skyRiftRim, {
    name: 'rim', size: [halfW, halfH],
    color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.95,
    p: { ...baseGeom, rim: rimBase }, close: { size: closeShape.len, p: closeShape },
  });

  // ---- Loose streamers swirling around the tear, their free ends rippling in the wind.
  const count = Math.max(2, Math.round(ribbons * n));
  const hold = calm ? 0.4 : 1;
  const swirl = calm ? 0 : 1;
  const amp = flutter * hold;
  const bodyWidth = ribbonWidth * k * (flat ? 1.14 : 1);
  const segments = 18;
  for (let i = 0; i < count; i += 1) {
    const lane = i / count;
    const base = phase * TAU + lane * TAU + fx.rand.range(-0.12, 0.12);
    const r0 = rimReach(base, hw + 0.1, hh + 0.09);
    const r1 = Math.max(radius, r0 + 0.45);
    const run = length * fx.rand.range(0.86, 1.12);
    const span = run / Math.max(radius, 0.75);
    const laneWidth = bodyWidth * fx.rand.range(0.92, 1.08);
    const phA = fx.rand.range(0, TAU);
    const phB = fx.rand.range(0, TAU);
    const phC = fx.rand.range(0, TAU);
    const bob = fx.rand.range(0.85, 1.15);

    const point = (s: number, u: number): [number, number] => {
      const env = 0.18 + 0.82 * s;
      const wave1 = TAU * (waves * s - swirl * u + lane * 0.37) + phA;
      const wave2 = TAU * (waves * 1.87 * s + swirl * 2 * u + lane * 0.61) + phB;
      const wave3 = TAU * (waves * 0.7 * s + swirl * u + lane * 0.29) + phC;
      const dr = amp * env * (0.42 * Math.sin(wave1) + 0.2 * Math.sin(wave2) + 0.16 * Math.sin(wave3));
      const dy = amp * env * 0.24 * bob * Math.sin(wave3 + s * 1.7);
      const a = base + span * s
        + (0.05 + 0.04 * flutter) * swirl * Math.sin(TAU * (u + lane * 0.5) + phA * 0.5) * (0.25 + 0.75 * s);
      const r = Math.max(0.05, r0 + (r1 - r0) * Math.pow(s, 0.86) + dr);
      return [Math.cos(a) * r, Math.sin(a) * r + dy];
    };
    const taper = (s: number): number => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.42);
    const paint = PALETTES[i % PALETTES.length] ?? PALETTES[0]!;
    const path = (s: number, u: number): [number, number] => point(s, u);

    fx.ribbon({
      name: 'streamers', segments, path, width: laneWidth, taper,
      color: paint, glow: 0.22, close: { size: shrink, alpha: fadeRibbon },
    });
    // A thin bright selvedge runs inside each ribbon, catching the light like a silk edge.
    fx.ribbon({
      name: 'streamers', segments: 9,
      path: (s, u) => {
        const [x, y] = point(s, u);
        const d = Math.hypot(x, y) || 1;
        const inset = laneWidth * 0.22 * taper(s);
        return [x - (x / d) * inset, y - (y / d) * inset];
      },
      width: laneWidth * 0.32, taper: (s) => taper(s) * (0.6 + 0.4 * Math.sin(Math.PI * s)),
      color: 'core', glow: 0.55, close: { size: shrink, alpha: fadeRibbon },
    });
  }

  // ---- Glowing motes drifting outward around the tear, carried by the same circling air.
  if (wisps > 0) {
    const ringR = Math.max(0.5, radius * 0.88);
    fx.sprites({
      name: 'wisps', sprite: 'mote', rate: wisps * n, life: [0.5, 1],
      from: { shape: 'ring', r: ringR }, speed: [0.18, 0.55], drag: 1.6,
      gravity: calm ? -0.35 : -0.8,
      orbit: calm ? [0.25, 0.5] : [0.8, 1.5],
      wobble: { amp: 0.05, freq: 1.5 },
      size: [0.06, 0.11],
      sizeOver: keys([0, 0.2], [0.25, 0.92], [0.75, 0.7], [1, 0]),
      alphaOver: fade(0.16, 0.38),
      color: ['core', 'accent', 'primary', 'secondary'], glow: 0.75,
      close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  fx.sound('portal', { loop: true, pitch: 0.92 + 0.06 * pitch / TAU, volume: 0.58 });
  fx.sound('wind', { loop: true, pitch: 1.04, volume: 0.22 });
  if (!calm) fx.feel({ shake: 0.07, zoom: 0.01 });
}

export default defineEffect({
  id: 'portal.sky-rift-ribbons',
  title: 'Sky rift ribbons',
  category: 'portal',
  use: 'Hover a suspended tear of sky light in the air with loose ribbons fluttering around it: a celestial gate, sky portal or magic rift.',
  find: {
    en: ['ribbons flutter around sky rift', 'sky rift with fluttering streamers', 'fluttering ribbon portal', 'celestial tear in the sky', 'loose ribbons swirling around a tear'],
    zh: ['彩带在天空裂隙周围飘舞', '天空裂隙飘带', '天裂飘带', '裂隙周围飘动的丝带', '丝带环绕天空裂口'],
  },
  events: ['portal.open', 'spawn.portal'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 2.2,
  extentMax: 3.4,
  kind: 'strips',
  objects: [],
  elemental: true,
  params: {
    height: { default: 2.2, min: 1.2, max: 3.6, about: 'Total height of the vertical sky tear in units.' },
    width: { default: 0.85, min: 0.35, max: 1.6, about: 'Width of the eye-shaped opening at its middle in units.' },
    jagged: { default: 1.35, min: 0.15, max: 2, about: 'How ragged the torn lips are: 0.15 nearly smooth, 2 deeply toothed.' },
    ribbons: { default: 8, min: 3, max: 12, about: 'Number of loose streamers swirling around the tear, rounded to a whole number.' },
    length: { default: 2.5, min: 1.2, max: 3.5, about: 'Length of each streamer in units.' },
    ribbonWidth: { default: 0.2, min: 0.1, max: 0.3, about: 'Width of each ribbon at its fullest point.' },
    flutter: { default: 0.48, min: 0.15, max: 0.9, about: 'How far the free streamers wave as they flutter.' },
    waves: { default: 2.2, min: 1, max: 4, about: 'Ripple cycles along each streamer.' },
    radius: { default: 1.45, min: 0.95, max: 2.1, about: 'How far the streamers reach outward from the tear in units.' },
    wisps: { default: 14, min: 0, max: 36, about: 'Glowing motes drifting outward around the rift per second; 0 for none.' },
  },
  variants: {
    festival: {
      about: 'Ten long pink and gold streamers dance wide around a broad bright tear.',
      colors: ['#ff4d8d', '#8e3bff', '#ffd24a', '#fff1c9'],
      params: { ribbons: 10, length: 3.2, ribbonWidth: 0.2, flutter: 0.75, waves: 2.8, radius: 1.8, height: 2.5, width: 1.1 },
      speed: 1.12,
    },
    gentle: {
      about: 'A few pale blue ribbons ripple slowly around a narrow calm rift.',
      colors: ['#8fd3ff', '#5a7dff', '#e6f6ff'],
      speed: 0.72,
      params: { ribbons: 5, length: 2, ribbonWidth: 0.13, flutter: 0.25, waves: 1.3, radius: 1.25, height: 1.8, width: 0.6, wisps: 4, jagged: 0.5 },
    },
    storm: {
      about: 'A dozen taut violet streamers whip fast in a swirling gale around a tall jagged tear.',
      colors: ['#b14cff', '#3a1fd6', '#9ef7ff', '#ffffff'],
      speed: 1.35,
      params: { ribbons: 12, length: 3.4, ribbonWidth: 0.19, flutter: 0.88, waves: 3.8, radius: 2, height: 3.2, width: 1.1, jagged: 1.9, wisps: 22 },
    },
    void: {
      about: 'Four broad crimson streamers curl slowly around a tall thin dark tear.',
      colors: ['#ff3355', '#5a0620', '#ffb36b'],
      speed: 0.85,
      params: { ribbons: 4, length: 2.9, ribbonWidth: 0.25, flutter: 0.62, waves: 1.8, radius: 1.55, height: 3.3, width: 0.45, jagged: 1.5, wisps: 3 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
