import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { causticPool, causticWeb } from '../../shapes/caustics.ts';
import { sunlitShell, sunWash } from '../../shapes/sunlit-shell.ts';

type Params =
  | 'shellSize'
  | 'ribs'
  | 'causticCells'
  | 'causticDrift'
  | 'causticWidth'
  | 'causticWarp'
  | 'sunStrength'
  | 'glints'
  | 'bubbles';

/** Three seconds: a whole number of drawings at 12 fps (pixel) and 15 fps (toon), so the loop closes cleanly. */
const PERIOD = 3;
const RELEASE = 0.5;

/** Shared builder for the full and reduced-motion plays so parts, framing and sounds stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { shellSize, ribs, causticCells, causticDrift, causticWidth, causticWarp, sunStrength, glints, bubbles } = fx.p;
  const n = fx.intensity;
  const unit = shellSize * Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const phase0 = fx.rand.range(0, Math.PI * 2);
  const motion = calm ? 0.3 : 1;
  const cycles = calm ? 1 : 2;
  const drift = causticDrift * unit * motion;
  const sheenAmp = calm ? 0.42 : 0.95;
  const cells = causticCells * (fx.look.theme.pixel > 0 ? 0.62 : 1);
  // Shape quads carry extra transparent margin (see shapes/sunlit-shell.ts); the layer sizes below
  // compensate so the drawn picture is sized and placed exactly as before.
  const sunQuad = 2.365;
  const shellQuad = 1.346;

  const phase = (u: number): number => phase0 + Math.PI * 2 * u;
  const closeHold = keys([0, 1], [0.7, 1], [0.85, 0], [1, 0]);
  const closeSprouts = keys([0, 1], [0.34, 0], [1, 0]);

  // 1. Sun shafts fanning down behind the shell.
  fx.shape(sunWash, {
    name: 'sunbeams',
    pos: [0.12 * unit, 0.30 * unit],
    size: [sunQuad * unit, sunQuad * unit],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.5 : 0,
    p: { phase, drift: 0.25 * motion, strength: sunStrength },
    close: { size: closeHold },
  });

  // 2. A soft pool of refracted light under everything (soft themes only: flat themes keep hard caustics).
  const sweep = (u: number): [number, number] => [drift * Math.sin(phase(u)), -0.05 * unit];
  if (soft) {
    fx.shape(causticPool, {
      name: 'caustics',
      pos: (u) => [drift * 0.7 * Math.sin(phase(u)), -0.05 * unit],
      size: 1.95 * unit,
      color: 'primary',
      color2: 'accent',
      glow: 0.45,
      p: { radius: 0.82, cycles, glow: 0.9 },
      close: { size: closeHold },
    });
  }

  // 3. The shell itself: the object the sunlight falls on.
  fx.shape(sunlitShell, {
    name: 'shell',
    pos: [0, 0.24 * unit],
    size: shellQuad * unit,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.18 : 0,
    p: { ribs, sheen: (u) => sheenAmp * Math.sin(phase(u)) },
    close: { size: closeHold },
  });

  // 4. The shifting caustic net sweeping across the shell and the sand around it.
  fx.shape(causticWeb, {
    name: 'caustics',
    pos: sweep,
    size: 2.05 * unit,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.55 : 0,
    p: { cells, cycles, width: causticWidth, warp: causticWarp, strength: 1, spin: 0, offset: 0, radius: 0.84 },
    close: { size: closeHold },
  });

  // 5. Bright flecks catching the rippling light on the shell and around it.
  fx.sprites({
    name: 'glints',
    sprite: 'spark',
    rate: glints * n,
    life: [0.75, 1.5],
    from: { shape: 'box', w: 2.5 * unit, h: 1.8 * unit, at: [0, -0.05 * unit] },
    dir: 0,
    spread: Math.PI * 2,
    speed: [0.02 * unit, 0.14 * unit],
    drag: 1.5,
    size: [0.045 * unit, 0.105 * unit],
    aspect: [1.25, 2.1],
    rot: [0, Math.PI * 2],
    color: ['core', 'primary', 'accent'],
    alphaOver: keys([0, 0], [0.18, 1], [0.62, 0.75], [1, 0]),
    sizeOver: keys([0, 0.4], [0.22, 1], [0.68, 0.85], [1, 0.15]),
    glow: 0.85,
    close: { size: closeSprouts },
  });

  // 6. Tiny bubbles rising past the shell from the seabed.
  fx.sprites({
    name: 'bubbles',
    sprite: 'mote',
    rate: bubbles * n,
    life: [0.75, 1.5],
    from: { shape: 'box', w: 1.9 * unit, h: 0.35 * unit, at: [0, -0.62 * unit] },
    dir: Math.PI / 2,
    spread: 0.42,
    speed: [0.75 * unit * (calm ? 0.55 : 1), 1.25 * unit * (calm ? 0.55 : 1)],
    gravity: -0.14 * unit,
    drag: 0.25,
    wobble: { amp: 0.10 * unit, freq: 3.4 },
    size: [0.035 * unit, 0.085 * unit],
    aspect: [0.95, 1.12],
    color: ['secondary', 'primary', 'core'],
    alphaOver: keys([0, 0.25], [0.18, 0.9], [0.75, 0.85], [1, 0]),
    sizeOver: keys([0, 0.5], [0.2, 1], [0.8, 1], [1, 0.15]),
    glow: 0.4,
    close: { size: closeSprouts },
  });

  fx.sound('hum', { loop: true, volume: 0.12, pitch: 0.72 });
}

export default defineEffect({
  id: 'water.sunlit-shell-caustics',
  title: 'Sunlit shell caustics',
  category: 'water',
  use: 'Place on a shell resting in shallow water when shifting sunlight should ripple and sparkle over it, as a beach pickup or tidal-pool ambience.',
  find: {
    en: ['shifting underwater sunlight over shell', 'sunlit shell', 'caustics on shell', 'underwater sunlight shell', 'sun dapples on seashell'],
    zh: ['水下阳光照在贝壳上', '贝壳上的水波光斑', '水下焦散贝壳', '阳光贝壳'],
  },
  events: [],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.4,
  extentMax: 3.9,
  kind: 'lightcast',
  objects: ['shell'],
  params: {
    shellSize: { default: 1, min: 0.65, max: 1.45, about: 'Overall size of the shell and the sunlit patch around it.' },
    ribs: { default: 7, min: 4, max: 10, about: 'Number of fan ribs across the shell.' },
    causticCells: { default: 3, min: 1.8, max: 4.6, about: 'How tightly the shifting caustic web breaks up.' },
    causticDrift: { default: 0.14, min: 0.04, max: 0.45, about: 'How far the caustic net sweeps side to side, in units.' },
    causticWidth: { default: 0.068, min: 0.035, max: 0.12, about: 'Thickness of the caustic light lines.' },
    causticWarp: { default: 1, min: 0.4, max: 1.8, about: 'How much the caustic cells bend and flow.' },
    sunStrength: { default: 0.85, min: 0.35, max: 1.4, about: 'Brightness and width of the sun shafts behind the shell.' },
    glints: { default: 12, min: 4, max: 30, about: 'Sparkling light flecks catching the caustics per second.' },
    bubbles: { default: 5, min: 2, max: 14, about: 'Tiny bubbles rising past the shell per second.' },
  },
  variants: {
    lagoon: {
      about: 'A bright turquoise shallow-water swell with thicker, busier caustics and many glints.',
      colors: ['#5af2dd', '#0e7f9c', '#e4fff5'],
      params: { causticCells: 3.7, causticWidth: 0.095, glints: 22, sunStrength: 1.1, causticDrift: 0.22 },
      speed: 1.15,
    },
    moonlit: {
      about: 'A dim blue night pool where the shell sits quietly under slow pale caustics.',
      colors: ['#a9c8ff', '#233d8f', '#f0f6ff'],
      params: { sunStrength: 0.45, glints: 6, bubbles: 3, causticDrift: 0.07, causticWidth: 0.048 },
      speed: 0.7,
    },
    goldenHour: {
      about: 'Warm late sun throws broad amber ripples over the shell and lights the shafts gold.',
      colors: ['#ffc266', '#b9552b', '#fff0b0'],
      params: { causticCells: 2.2, causticWidth: 0.058, causticWarp: 1.4, sunStrength: 1.25, glints: 16 },
      speed: 0.9,
    },
    deepCurrent: {
      about: 'A large shell in green-blue deep water with a fast wide sweep of light and a steady stream of bubbles.',
      colors: ['#8dffd0', '#0b5b6b', '#f2ffd9'],
      params: { shellSize: 1.3, causticDrift: 0.4, bubbles: 11, glints: 20, causticCells: 2.6 },
      speed: 1.35,
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
