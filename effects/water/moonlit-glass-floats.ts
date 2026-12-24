import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { floatMirror, moonDisc, moonlitPath, moonlitWater, rippleRing } from '../../shapes/moonlit-glass-floats.ts';

type Params =
  | 'count' | 'floatSize' | 'bob' | 'waveAmp' | 'waveFreq' | 'moonSize'
  | 'streakLength' | 'reflectStrength' | 'rippleReach' | 'glitter' | 'foamFringe';

const DURATION = 4;
const MOON_X = 1.16;
const MOON_Y = 1.58;
const MOON_Z = -1.5;
/** Unit glass fishing float: a round glass ball with a pinched neck and lip, [radius, height] from bottom to top. */
const FLOAT_PROFILE: readonly (readonly [number, number])[] = [
  [0.0, 0.0], [0.16, 0.012], [0.30, 0.065], [0.43, 0.17], [0.51, 0.32], [0.52, 0.47],
  [0.47, 0.63], [0.37, 0.77], [0.24, 0.87], [0.15, 0.92], [0.115, 0.98], [0.15, 1.035], [0.115, 1.08], [0.0, 1.10],
];
/** Height of the waterline on the unit profile: the ball sits a third of its height under the surface. */
const WATERLINE = 0.32;
/** Four berths in the pond: [right, away, relative size]. The nearest floats are larger. */
const BERTHS: readonly (readonly [number, number, number])[] = [
  [-1.75, -0.22, 0.90],
  [-0.62, 0.12, 0.80],
  [0.45, -0.10, 0.88],
  [1.78, 0.16, 0.74],
];

function make(calm: boolean) {
  return function build(fx: Fx<Params>) {
    const p = fx.p as Record<Params, number>;
    const k = Math.sqrt(fx.intensity);
    const motion = calm ? 0.25 : 1;
    const turns = calm ? 1 : 2;
    const start = fx.rand.angle();
    const n = Math.max(2, Math.round(p.count));
    const soft = fx.look.edge > 0.2;
    const close = { size: keys([0, 1], [0.34, 0.9], [0.66, 0]) };
    const reflK = 0.7 + 0.3 * p.reflectStrength;

    // The pond surface on the ground. Its wave rows scroll nearward and carry pale crests.
    fx.shape(moonlitWater, {
      name: 'water', space: 'ground', pos: [0, -0.30, 0.02], size: [2.9, 1.75],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.06, close,
      p: {
        phase: u => start + TAU * turns * u,
        rows: Math.round(p.waveFreq),
        chop: p.waveAmp,
        shimmer: 0.42 + 0.32 * p.waveAmp,
        shore: p.foamFringe,
      },
    });

    // The full moon stands far behind the pond in the night sky.
    fx.shape(moonDisc, {
      name: 'moonlight', pos: [MOON_X, MOON_Y, MOON_Z], size: p.moonSize,
      color: 'core', color2: 'primary', color3: 'accent', glow: 0.36, close,
      p: { rad: 0.47, mute: 0.38 + 0.22 * (1 - p.moonSize * 0.5) },
    });

    // The broken path of moonlight on the water, running from the far shore toward the viewer.
    const halfLen = 0.72 + 0.33 * p.streakLength;
    const pathTop = 0.48;
    fx.shape(moonlitPath, {
      name: 'moonlight', space: 'ground', pos: [MOON_X - 0.04, pathTop - halfLen, 0.03],
      size: [1.08 * (0.78 + 0.25 * p.moonSize) * (0.74 + 0.32 * p.reflectStrength), halfLen],
      color: 'core', color2: 'primary', color3: 'accent', glow: 0.44, close,
      p: {
        phase: u => start * 1.7 + TAU * turns * u,
        rows: Math.max(6, Math.round(6 + 2.6 * p.reflectStrength)),
        spread: (0.62 + 0.28 * p.moonSize) * (0.55 + 0.55 * p.reflectStrength),
        chop: 0.35 + 0.4 * p.waveAmp,
        sheen: 0.45 + 0.55 * Math.min(1.2, p.reflectStrength),
      },
    });

    // Moonlit glints lift off the water and fall back across a shallow slab of space.
    fx.field({
      name: 'moonlight', space: 'ground', sprite: 'mote',
      rate: (p.glitter * fx.intensity) / 0.8,
      life: [0.6, 1.0],
      from3d: { shape: 'box', w: 5.0, h: 2.6, d: 0.1, at: [0, -0.3, 0.1] },
      dir: Math.PI / 2, spread: TAU, tilt: 1.12,
      speed: [0.12, 0.46], drag: 0.5, dragZ: 1.5, gravity: 0, gravityZ: -0.62 * (0.7 + 0.5 * p.waveAmp),
      size: [0.032, 0.07], sizeOver: u => 0.7 + 0.45 * Math.sin(Math.PI * u),
      aspect: [1, 1.6], spin: [-1.4, 1.4],
      color: ['core', 'primary', 'accent'], alphaOver: fade(0.12, 0.5),
      glow: soft ? 0.85 : 0.35,
      close: { size: keys([0, 1], [0.4, 0.7], [0.8, 0]) },
    });

    const floats = Array.from({ length: n }, (_, i) => {
      const [bx, by, rel] = BERTHS[i]!;
      const size = 1.06 * rel * p.floatSize * k;
      const phase = start + i * 1.37 + fx.rand.range(-0.35, 0.35);
      const sw = (u: number) => TAU * turns * u + phase;
      const heave = (u: number) => p.bob * motion * Math.sin(sw(u));
      const drift = (u: number) => 0.045 * motion * Math.sin(sw(u) + 0.5) * (0.6 + 0.4 * rel);
      const x = (u: number) => bx + drift(u);
      const tilt = (u: number) => motion * (0.06 + 1.05 * p.bob) * Math.sin(sw(u) + 0.65);
      const pz = (u: number) => 0.02 - WATERLINE * size + heave(u);
      const yaw = fx.rand.range(-0.35, 0.35);
      return { bx, by, rel, size, phase, sw, heave, x, tilt, pz, yaw };
    });

    // Each glass float is a lathe-turned solid bobbing and rocking on the swell.
    for (const f of floats) {
      fx.mesh({
        name: 'floats', geometry: { kind: 'lathe', profile: FLOAT_PROFILE, segments: 12 },
        size: f.size, rot: f.yaw, tilt: f.tilt, variation: 0,
        pos: u => [f.x(u), f.by, f.pz(u)],
        color: 'primary', color2: 'secondary', color3: 'core',
        rim: 0.9, emissive: soft ? 0.16 : 0.08,
        fallback: 'none', close,
      });
    }

    // A bright rippling mirror reflection of each float lies on the water below it.
    for (const f of floats) {
      const mw = 0.78 * f.size * reflK;
      const mh = 0.92 * f.size * reflK;
      fx.shape(floatMirror, {
        name: 'reflections', space: 'ground',
        pos: u => [f.x(u) + 0.018 * Math.sin(f.sw(u) + 0.4), 0.5 * f.by - 0.66 * f.size, 0.04],
        size: [mw, mh], rot: u => 0.05 * Math.sin(f.sw(u) + 0.4),
        color: 'primary', color2: 'core', color3: 'accent', glow: 0.28, close,
        p: { phase: u => f.phase + TAU * turns * u, chop: 0.42 + 0.42 * p.waveAmp, shape: 0.66 },
      });
    }

    // A ripple ring spreads around each float, its phase staggered per berth.
    for (let i = 0; i < n; i++) {
      const f = floats[i]!;
      const ringSize = 1.12 * f.rel * p.rippleReach * p.floatSize * k;
      const stagger = i * 0.31;
      const ph = (u: number) => (u + stagger) % 1;
      const ringAlpha = keys([0, 0], [0.12, 1], [0.68, 0.8], [1, 0]);
      fx.shape(rippleRing, {
        name: 'ripples', space: 'ground', dur: 2, loop: true,
        pos: u => [f.x(u), f.by, 0.05],
        size: ringSize,
        color: 'primary', color2: 'core', color3: 'accent', glow: 0.24, close,
        p: {
          radius: u => 0.24 + 0.6 * ease.outCubic(ph(u)),
          width: u => Math.max(0, 0.24 * (1 - ph(u) * ph(u)) * (0.7 + 0.3 * p.rippleReach)),
          wobble: 0.05,
          phase: u => f.phase + TAU * u,
        },
        alpha: u => ringAlpha(ph(u)),
      });
    }

    fx.sound('water', { loop: true, volume: 0.12, pitch: 0.72 });
  };
}

export default defineEffect({
  id: 'water.moonlit-glass-floats',
  title: 'Moonlit glass floats',
  category: 'water',
  use: 'Place on calm night water to show glass fishing floats bobbing on slow ripples beneath a moon and its broken reflection.',
  find: {
    en: ['bobbing glass floats reflect moonlight', 'glass floats rocking on moonlit water', 'floating fishing buoys under the moon', 'moonlight reflection on night pond'],
    zh: ['月光下漂浮的玻璃浮球', '水面浮球倒映月光', '夜晚浮标随波摇晃', '月光倒影与玻璃浮子'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: DURATION,
  release: 0.65,
  extent: 2.85,
  extentMax: 3.15,
  kind: 'reflect',
  objects: ['floats'],
  elemental: true,
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of glass floats bobbing on the water, rounded to a whole float.' },
    floatSize: { default: 1, min: 0.82, max: 1.22, about: 'Scale of every glass float, its reflection and its ripples.' },
    bob: { default: 0.075, min: 0.025, max: 0.14, about: 'Height each float heaves and rocks on the swell, in units.' },
    waveAmp: { default: 0.65, min: 0.25, max: 1.1, about: 'Strength of the rolling wave crests across the water.' },
    waveFreq: { default: 10, min: 6, max: 15, about: 'Number of wave rows between the far shore and the viewer, rounded to a whole number.' },
    moonSize: { default: 0.78, min: 0.55, max: 0.9, about: 'Half-size of the moon disc and its halo in units.' },
    streakLength: { default: 1, min: 0.65, max: 1.35, about: 'Length of the broken moonlight path across the water.' },
    reflectStrength: { default: 1, min: 0.55, max: 1.45, about: 'Width and brightness of the moonlight path and the float reflections.' },
    rippleReach: { default: 1, min: 0.7, max: 1.22, about: 'Reach of the spreading ripple rings around each float.' },
    glitter: { default: 28, min: 8, max: 58, about: 'Number of moonlit glints lifting off the water.' },
    foamFringe: { default: 0.7, min: 0.25, max: 1, about: 'Brightness of the pale waterline foam around the pond edge.' },
  },
  variants: {
    stillPond: {
      about: 'Two small floats barely stir on glassy silver water while a broad steady moon path holds still.',
      colors: ['#cfe2ff', '#3f5b8c', '#9fc2ff', '#ffffff'],
      speed: 0.75,
      params: { count: 2, floatSize: 0.92, bob: 0.03, waveAmp: 0.34, waveFreq: 7, moonSize: 0.86, streakLength: 1.12, reflectStrength: 1.3, rippleReach: 1.05, glitter: 18, foamFringe: 0.45 },
    },
    heavySwell: {
      about: 'Four big floats pitch and rock hard on steep fast waves under a small wintry moon.',
      colors: ['#a8d8ff', '#1f4b78', '#e4f4ff', '#ffffff'],
      speed: 1.25,
      params: { count: 4, floatSize: 1.1, bob: 0.135, waveAmp: 1.05, waveFreq: 14, moonSize: 0.62, streakLength: 0.86, reflectStrength: 0.9, rippleReach: 1.18, glitter: 56, foamFringe: 1 },
    },
    harvestMoon: {
      about: 'A huge amber moon lays a wide golden path over dark water while three big floats glow warm.',
      colors: ['#ffb347', '#8a3b2e', '#ffd98a', '#fff6dc'],
      params: { moonSize: 0.9, streakLength: 1.3, reflectStrength: 1.4, waveAmp: 0.48, waveFreq: 9, bob: 0.06, floatSize: 1.08, rippleReach: 1.1, glitter: 40, foamFringe: 0.6 },
    },
    mistDusk: {
      about: 'Four small floats sit on hazy cool water with a short moon path and pale foam at the pond edge.',
      colors: ['#b4c7e2', '#434f78', '#d5e6f5', '#ffffff'],
      speed: 0.88,
      params: { count: 4, floatSize: 0.84, bob: 0.05, waveAmp: 0.42, waveFreq: 12, moonSize: 0.58, streakLength: 0.7, reflectStrength: 0.75, rippleReach: 0.86, glitter: 24, foamFringe: 1 },
    },
  },
  build: make(false),
  reduced: make(true),
});
