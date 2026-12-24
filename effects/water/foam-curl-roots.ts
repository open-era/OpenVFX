import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { foamCollar, rootTangle, streamFlow } from '../../shapes/foam-curl-roots.ts';

type Param = 'reach' | 'width' | 'rootSize' | 'limbs' | 'foam' | 'curl' | 'flow' | 'spray' | 'froth';

// 4 s is a whole number of drawings at 15 and 12 fps, and the longest life (1 s) divides it.
const PERIOD = 4;
const RELEASE = 0.72;
const ATTACK = 0.16;

// Close over the release: hold, then shrink and fade away before the end.
const CLOSE_SIZE = keys([0, 1], [0.45, 1], [0.9, 0]);
const CLOSE_ALPHA = keys([0, 1], [0.55, 1], [0.96, 0]);
const CLOSE = { size: CLOSE_SIZE, alpha: CLOSE_ALPHA };

// Root torsos: ground x factor, depth factor (world z toward the viewer), height factor, yaw, phase,
// lean, spread.
const ROOTS: readonly (readonly [number, number, number, number, number, number, number])[] = [
  [-0.04, 0.02, 1.0, 0.08, 0.3, 0.15, 1.0],
  [-0.56, -0.3, 0.86, -0.42, 1.7, -0.5, 0.95],
  [0.58, 0.26, 0.9, 0.42, 2.9, 0.5, 0.97],
  [0.24, -0.52, 0.74, 0.62, 4.1, -0.15, 1.02],
  [-0.4, 0.46, 0.78, -0.56, 5.3, -0.35, 1.01],
  [0.06, 0.68, 0.7, 0.2, 0.9, 0.35, 0.96],
];

// Foam coils around the first three roots: root, radius factors, rise factor, phase, handedness.
const COILS: readonly (readonly [number, number, number, number, number, number])[] = [
  [0, 0.62, 0.16, 0.5, 0.4, 1],
  [1, 0.48, 0.14, 0.4, 2.3, -1],
  [2, 0.5, 0.14, 0.42, 4.1, -1],
];

// Foam streaks peeling off downstream: lane offset, sway, phase, reach factor, width factor.
const WAKES: readonly (readonly [number, number, number, number, number])[] = [
  [0.26, 0.13, 0.8, 0.95, 0.92],
  [-0.2, 0.11, 3.0, 0.82, 0.74],
];

function make(motion: number) {
  return function build(fx: Fx<Param>) {
    const { reach, width, rootSize, limbs, foam, curl, flow, spray, froth } = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const calm = motion < 1;
    const soft = fx.look.edge > 0.2;
    const n = Math.max(3, Math.min(6, Math.round(limbs * Math.min(1.3, Math.max(0.85, k)))));
    const cycles = calm ? 1 : Math.max(1, Math.round(flow));
    // Looping drift phase: whole turns per period so the loop closes with no seam.
    const drift = calm ? (u: number) => 0.14 * Math.sin(TAU * u) : (u: number) => u * cycles;
    const swayAmp = (calm ? 0.004 : 0.014) * (0.6 + 0.4 * k);
    // Ground-space coordinates: local y is depth away from the viewer (world -z) and z is height.
    const rx = (gx: number) => gx * rootSize * 0.52;
    const gy = (rz: number) => -rz * rootSize * 0.55;
    const mainX = rx(ROOTS[0]![0]);
    const mainY = gy(ROOTS[0]![1]);

    // ---- 1. The current surface: streamlines splitting and bending around the roots.
    fx.shape(streamFlow, {
      name: 'current', space: 'ground', pos: [0, 0],
      size: [reach * 1.04, width * 1.02],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      close: CLOSE,
      p: { drift, curl },
    });

    // ---- 2. The roots: upright cards spread through the stream in depth and turned outward.
    for (let i = 0; i < n; i++) {
      const [gx, rz, hf, yaw, ph, lean, spread] = ROOTS[i] as readonly [number, number, number, number, number, number, number];
      const halfH = rootSize * hf * 0.5;
      const girth = 0.84 + 0.12 * fx.rand.next();
      const swayPhase = ph + fx.rand.range(-0.2, 0.2);
      fx.shape(rootTangle, {
        name: 'roots',
        pos: [rx(gx), halfH, rz * rootSize * 0.55],
        facing: [Math.sin(yaw), 0, Math.cos(yaw)],
        size: [halfH, halfH],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        close: CLOSE,
        p: {
          girth,
          sway: (u: number) => swayAmp * Math.sin(TAU * u + swayPhase),
          phase: ph,
          lean,
          spread,
        },
      });
    }

    // ---- 3. Foam collar wrapping the root bases on the water surface, with trailing streaks.
    fx.shape(foamCollar, {
      name: 'foam', space: 'ground', pos: [mainX, mainY],
      size: [1.32 + 0.71 * foam, 0.9 + 0.5 * foam],
      color: 'core', color2: 'primary', color3: 'accent', glow: soft ? 0.14 : 0.04,
      close: CLOSE,
      p: { drift, curl, lace: 0.6 + 0.4 * foam },
    });

    // ---- 4. Foam coils: spiralling ribbons that climb and curl around the root trunks in space.
    for (const [root, r0f, r1f, riseF, ph, handed] of COILS) {
      const [gx, rz] = ROOTS[root] as readonly [number, number, number, number, number, number, number];
      const cx = rx(gx);
      const cy = gy(rz);
      const r0 = r0f + 0.28 * foam;
      const r1 = r1f + 0.1 * foam;
      const rise = riseF * rootSize * (0.55 + 0.45 * curl);
      const turns = handed * (0.7 + 0.95 * curl);
      const w = foam * k * 0.24;
      fx.ribbon({
        name: 'foam', space: 'ground', segments: 46,
        width: (u: number) => w * (0.78 + 0.22 * Math.sin(TAU * cycles * u + ph)),
        taper: (s: number) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.55) * (0.8 + 0.2 * Math.sin(s * 17 + ph)),
        path: (s: number, u: number): Vec3 => {
          const wave = Math.sin(TAU * (cycles * u + 0.35 * s) + ph);
          const a = ph + TAU * turns * s + 0.3 * motion * wave;
          const r = (r0 + (r1 - r0) * s) * (1 + 0.08 * Math.sin(TAU * (cycles * u - s * 1.3) + ph));
          const z = 0.07 + rise * s + 0.05 * Math.sin(TAU * 1.5 * s + TAU * cycles * u + ph);
          return [cx + r * Math.cos(a) * 1.12, cy + r * Math.sin(a), z];
        },
        color: ['primary', 'core', 'core', 'accent'],
        glow: soft ? 0.22 : 0.06,
        alpha: 1,
        close: CLOSE,
      });
    }

    // ---- 5. Foam wake: two broken ribbons streaming downstream from the root feet.
    for (const [yOff, amp, ph, len, wf] of WAKES) {
      const w = foam * k * 0.26 * wf;
      fx.ribbon({
        name: 'wake', space: 'ground', segments: 38,
        width: (u: number) => w * (0.82 + 0.18 * Math.sin(TAU * cycles * u + ph)),
        taper: (s: number) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.7) * (0.7 + 0.3 * Math.sin(s * 22 + ph)),
        path: (s: number, u: number): Vec3 => {
          const x = 0.3 + (reach * len - 0.3) * s;
          const y = mainY + yOff * (0.5 + 0.5 * s) * (0.75 + 0.25 * foam)
            + amp * (0.2 + 0.8 * s) * Math.sin(TAU * 1.15 * s - TAU * cycles * u + ph);
          const z = 0.05 + 0.055 * motion * Math.sin(TAU * 1.3 * s - TAU * cycles * u + ph) + 0.02 * s;
          return [x, y, z];
        },
        color: ['core', 'primary', 'accent', 'primary'],
        glow: soft ? 0.18 : 0.05,
        alpha: 1,
        close: CLOSE,
      });
    }

    // ---- 6. Spray: water droplets flung up off the roots and foam, falling back under gravity.
    fx.field({
      name: 'spray', sprite: 'mote', space: 'ground',
      rate: spray * fx.intensity, life: [0.5, 1],
      from3d: { shape: 'box', w: 0.9 + 0.62 * rootSize, h: 0.55 + 0.42 * rootSize, d: 0.22, at: [mainX, mainY, 0.16] },
      tilt: 1.08, speed: [0.42, 1.1 * (0.7 + 0.3 * k)], gravityZ: -3.4, drag: 1, dragZ: 0.65,
      size: [0.022 * k, 0.058 * k],
      sizeOver: keys([0, 0.1], [0.18, 1], [0.78, 0.85], [1, 0]),
      alphaOver: keys([0, 0.12], [0.18, 1], [0.72, 0.9], [1, 0]),
      color: ['core', 'core', 'accent'], glow: soft ? 0.34 : 0.08,
      close: CLOSE,
    });

    // ---- 7. Froth: loose foam flecks and bubbles eddying around the roots downstream.
    fx.field({
      name: 'froth', sprite: 'mote', space: 'ground',
      rate: froth * fx.intensity, life: [0.8, 1],
      from3d: { shape: 'box', w: 0.8 + 0.7 * rootSize, h: 0.5 + 0.46 * rootSize, d: 0.09, at: [mainX - 0.05, mainY, 0.07] },
      dir: 0, spread: 0.62, tilt: 0.03, speed: [0.34 * k, 0.92 * k], drag: 0.55, dragZ: 1,
      flow: { strength: 0.3 * motion, scale: 0.55, scroll: Math.PI / 2, z: 0.05 * motion },
      size: [0.028 * k, 0.074 * k],
      sizeOver: keys([0, 0.16], [0.2, 1], [0.76, 0.85], [1, 0]),
      alphaOver: keys([0, 0.14], [0.2, 1], [0.74, 0.9], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: soft ? 0.3 : 0.06,
      close: CLOSE,
    });

    fx.sound('water', { loop: true, volume: 0.34, pitch: 0.92 });
  };
}

export default defineEffect({
  id: 'water.foam-curl-roots',
  title: 'Foam curling around roots',
  category: 'water',
  use: 'Place on a stream reach pointing downstream at an exposed tangle of roots to send the current and curling white foam around them.',
  find: {
    en: [
      'current foam curling around roots', 'foam curling around roots', 'stream swirling around exposed roots',
      'river current bending around tree roots', 'white foam wrapping roots in water', 'frothy eddy around roots',
      'roots standing in a rushing stream',
    ],
    zh: ['水流泡沫绕树根卷曲', '树根周围卷曲的白色泡沫', '溪水绕着树根打旋', '激流绕过裸露的树根', '树根旁的泡沫漩涡'],
  },
  events: ['weather.rain'],
  timing: 'loop', duration: PERIOD, attack: ATTACK, release: RELEASE,
  extent: 2.5, extentMax: 3.2, center: [0, 0.55],
  kind: 'liquid', objects: ['roots'], elemental: true,
  params: {
    reach: { default: 2.3, min: 1.65, max: 2.95, about: 'Half the length of the visible run of current.' },
    width: { default: 1.06, min: 0.75, max: 1.36, about: 'Half-width of the stream across the roots.' },
    rootSize: { default: 2.05, min: 1.45, max: 2.6, about: 'Height of the tallest trailing root tangle.' },
    limbs: { default: 4, min: 3, max: 6, about: 'Number of root torsos rising out of the water.' },
    foam: { default: 0.72, min: 0.36, max: 1.08, about: 'Width and reach of the curling foam bands and collar.' },
    curl: { default: 0.7, min: 0.3, max: 1.1, about: 'How tightly the foam coils around the roots.' },
    flow: { default: 2, min: 1, max: 4, about: 'Whole current pulses passing the roots in one loop.' },
    spray: { default: 22, min: 8, max: 44, about: 'Water droplets thrown off the roots per second.' },
    froth: { default: 26, min: 9, max: 42, about: 'Loose foam flecks and bubbles drifting in the current per second.' },
  },
  variants: {
    springFlood: {
      about: 'A fast swollen flood rushes through the roots under thick churning foam and heavy spray.',
      speed: 1.35, colors: ['#1fa3d8', '#0f3f7d', '#7fe7f2', '#f2ffff'],
      params: { reach: 2.85, width: 1.32, rootSize: 1.72, limbs: 4, foam: 1.02, curl: 0.95, flow: 4, spray: 38, froth: 36 },
    },
    stillPool: {
      about: 'A slow clear backwater where tall roots stand and only a thin lace of foam curls at their feet.',
      speed: 0.62, colors: ['#4fb3a4', '#1d4f55', '#c9ecd0', '#f6fffb'],
      params: { reach: 2.05, width: 0.9, rootSize: 2.35, limbs: 3, foam: 0.44, curl: 0.42, flow: 1, spray: 8, froth: 12 },
    },
    mangroveCreek: {
      about: 'Dark tea-coloured water winds round mossy mangrove roots with pale foam lingering in the bends.',
      speed: 0.8, colors: ['#3f8f6a', '#123828', '#c9e2a0', '#f7ffe9'],
      params: { reach: 2.6, width: 0.98, rootSize: 2.2, limbs: 5, foam: 0.88, curl: 0.9, flow: 1, spray: 12, froth: 22 },
    },
    gnarledThicket: {
      about: 'A dense thicket of tall twisted roots splits the stream into narrow foaming lanes.',
      colors: ['#5a9f8f', '#1d4a52', '#e4d59a', '#f8fff5'],
      params: { reach: 2.75, width: 1.14, rootSize: 2.5, limbs: 6, foam: 0.64, curl: 1.08, flow: 3, spray: 26, froth: 30 },
    },
  },
  build: make(1),
  reduced: make(0.15),
});
