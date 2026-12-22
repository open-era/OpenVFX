import { defineEffect, ease, fall, fade, keys } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { jacket, jacketSolid, swellSea } from '../../shapes/ambient-rig.ts';

/** One slow swell. 3 s is a whole number of drawings at 12 fps (pixel) and 15 fps (toon), so stepped themes loop exactly. */
const PERIOD = 3;
const RELEASE = 0.8;
// Half-size of the quad every part is drawn in, in units; the jacket stands about 4 units tall in it.
const Q = 2.6;
// Still waterline in the quad, as a share of its half-size (the shapes' own `level`).
const LEVEL = -0.25;
const TAU = 6.283185307179586;

export default defineEffect({
  id: 'ambient.offshore-rigs',
  title: 'Platform in a swell',
  category: 'ambient',
  use: 'An offshore platform or pier stands in a heavy sea: a swell rolls under the steel jacket, its braces flex and pale sheets of water climb the legs. Play it behind the scene and stop it when the weather clears.',
  find: {
    en: ['offshore platform', 'oil rig', 'storm sea', 'swell', 'steel jacket', 'heavy weather', 'sea waves', 'pier in storm'],
    zh: ['海上平台', '钻井平台', '海浪', '风暴海面', '涌浪'],
  },
  events: ['weather.storm'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.6,
  extent: Q,
  kind: 'liquid',
  objects: ['jacket'],
  source: 'offshore-rigs/leg-brace-swell',
  params: {
    swell: { default: 0.34, min: 0.1, max: 0.8, about: 'Height of the swell under the platform, in units.' },
    flex: { default: 0.22, min: 0, max: 0.45, about: 'How far the diagonal braces bow in and out, in units; 0 for stiff braces.' },
    bays: { default: 4, min: 2, max: 6, about: 'Bays of braces up the jacket. Rounded to a whole number.' },
    climb: { default: 0.8, min: 0.2, max: 1.6, about: 'How high the sheets of sea climb the legs above the surface, in units.' },
    waves: { default: 1.5, min: 0.8, max: 3, about: 'Crests across the picture: 0.8 one long swell, 3 a short choppy sea.' },
    width: { default: 0.9, min: 0.6, max: 1.5, about: 'Half-width of the jacket at its feet, in units.' },
    thickness: { default: 1, min: 0.6, max: 2, about: 'Thickness of the steel legs and braces, as a share of the usual.' },
    spray: { default: 14, min: 0, max: 40, about: 'Drops of spray thrown off the legs each second; 0 for none.' },
  },
  variants: {
    storm: {
      about: 'A storm sea: a tall short swell, braces working hard and spray flying.',
      params: { swell: 0.7, waves: 2.4, climb: 1.4, flex: 0.4, spray: 36 }, shake: 1.4,
    },
    calm: {
      about: 'A calm sea: a low swell, stiff braces and hardly any spray.',
      params: { swell: 0.14, waves: 1, climb: 0.35, flex: 0.05, spray: 3 },
    },
    arctic: {
      about: 'A cold grey-blue sea round a thick steel jacket, with a slow heavy swell.',
      colors: { primary: '#9fb4c9', secondary: '#4a6f94', accent: '#d7e6f5', core: '#f4fbff' },
      params: { thickness: 1.6, waves: 1, swell: 0.5 },
    },
    sunset: {
      about: 'Evening light: a copper sea and a warm rust-coloured jacket, with the sheets of sea left off.',
      colors: { primary: '#c46a3a', secondary: '#7d3a3a', accent: '#ffcf80', core: '#fff1d0' },
      parts: { wash: { off: true } },
    },
  },
  build(fx) {
    const soft = fx.look.edge > 0.2;
    const chunk = fx.look.chunk;
    const amp = fx.p.swell / Q;
    const w = fx.p.width / Q;
    // Thin steel vanishes in flat themes, so the theme's chunk thickens it.
    const thick = 0.028 * fx.p.thickness * Math.max(1, 0.7 * chunk);
    // The standing parts end by shrinking away, solid, which both soft and flat themes read.
    const end = { size: fall(0, ease.in), alpha: fall(0) };
    const seaP = { level: LEVEL, amp, waves: fx.p.waves, w };
    const bays = Math.round(fx.p.bays);
    const halfD = w * 0.72 * Q;

    fx.mesh({
      name: 'jacket', space: 'view', size: Q,
      geometry: jacketSolid(w, thick, bays),
      color: 'primary', color2: 'core', color3: 'accent', rim: 0.45, emissive: 0.08, close: end,
      fallback: {
        shape: jacket,
        spec: {
          size: Q, color: 'primary', color2: 'core', color3: 'accent', glow: 0.1, close: end,
          p: { w, thick, bays, flex: fx.p.flex / Q, level: LEVEL },
        },
      },
    });

    // A haze of pale light off the sea, for soft themes.
    if (soft) {
      fx.shape(glow, {
        name: 'light', pos: [0, LEVEL * Q + 0.3, -halfD * 0.65], facing: 'upright', size: [Q * 0.95, Q * 0.6], color: 'core', color2: 'secondary', glow: 1,
        alpha: (u) => 0.14 + 0.08 * Math.sin(TAU * u), p: { power: 1.8 }, close: { alpha: fall(0) },
      });
    }

    // The body of the sea, then the sheets of it that climb the legs over everything.
    fx.shape(swellSea, {
      name: 'sea', size: Q, pos: [0, 0, halfD * 0.3], facing: 'upright', color: 'secondary', color2: 'core', color3: 'accent', glow: 0, close: end, p: { ...seaP, climb: 0, sheet: 0 },
    });
    fx.shape(swellSea, {
      name: 'wash', size: Q, pos: [0, 0, halfD * 0.98], facing: 'upright', color: 'secondary', color2: 'core', color3: 'primary', glow: 0.6, close: end,
      p: { ...seaP, climb: fx.p.climb / Q, sheet: 1 },
    });

    // Spray thrown up where the swell hits the legs. Lives are 1 s at most, which divides the period.
    if (fx.p.spray >= 1) {
      const legX = fx.p.width * 0.85;
      fx.sprites({
        name: 'spray', sprite: 'mote', rate: fx.p.spray * fx.intensity, life: [0.5, 1],
        from: { shape: 'box', w: 2 * legX, h: 0.3, at: [0, LEVEL * Q + fx.p.swell * 0.4] },
        depthOffset: p => (p.r[3] - 0.5) * 2 * halfD * (0.7 + 0.5 * p.u),
        dir: Math.PI / 2, spread: 1.6, speed: [1.2, 2.8], gravity: 4.5, drag: 0.4,
        size: [0.05, 0.1], sizeOver: keys([0, 1], [0.7, 0.9], [1, 0]), alphaOver: fade(0.05, 0.3), color: ['core', 'accent', 'core'], glow: 0.8,
        close: { size: keys([0, 1], [0.35, 0]) },
      });
    }

    fx.sound('rain', { loop: true, volume: 0.3, pitch: 0.5 });
  },
});
