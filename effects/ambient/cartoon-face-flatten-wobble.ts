import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { faceBrows, faceEar, faceEyes, faceHead, faceMouth, faceNose } from '../../shapes/cartoon-face.ts';

type Control = 'flatten' | 'spread' | 'springs' | 'damping' | 'hold' | 'faceSize' | 'nose' | 'puffs' | 'grin' | 'blush';

// The face stands upright on the floor at the origin, its features on cards at different depths so the same
// picture reads in 2D and gains parallax and turned ears in a 3D view. Squashing its height drops the face
// onto the floor, then it springs back tall and wobbles into shape.
const D = 2.6;
const HH = 0.78;
const FOOT = 0.06;

function face(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { flatten, spread, springs, damping, hold, faceSize, nose, puffs, grin, blush } = fx.p;
    const K = faceSize * Math.sqrt(fx.intensity);
    // Seeded character: where the eyes look, how the brows sit, which side the grin pulls.
    const glance = fx.rand.range(-0.55, 0.75);
    const browSeed = fx.rand.range(-0.3, 0.35);
    const quirk = fx.rand.sign();

    // Timing as a share of the play.
    const tIn = 0.10;
    const tFlat = 0.34;
    const tHold = tFlat + (calm ? 0.16 : hold);
    const tOut = 0.90;
    const span = Math.max(0.08, tOut - tHold);
    const impact = tFlat * D;

    // How far the face is squashed: 0 round, 1 flat, negative when the rebound stretches it tall.
    const squash = (u: number): number => {
      if (u <= tIn) return 0;
      if (u < tFlat) {
        const s = (u - tIn) / (tFlat - tIn);
        return calm ? ease.smooth(s) : 0.85 * ease.in(s) + 0.15 * ease.outCubic(s);
      }
      if (u < tHold) {
        const s = (u - tFlat) / Math.max(0.02, tHold - tFlat);
        return 1 + (calm ? 0.008 : 0.022) * Math.sin(Math.PI * s);
      }
      if (u < tOut) {
        const s = (u - tHold) / span;
        if (calm) return 1 - ease.smooth(s);
        return Math.exp(-damping * s) * Math.cos(TAU * springs * s) * (1 - s * s * s * s);
      }
      return 0;
    };
    const flat = (u: number): number => clamp01(squash(u));
    // Pop in with a small overshoot, and shrink away cleanly at the end.
    const pop = (u: number): number => ease.outBack(clamp01(u / 0.075)) * (1 - ease.in(clamp01((u - 0.92) / 0.08)));
    const sy = (u: number): number => Math.max(0.14, 1 - flatten * squash(u));
    const sx = (u: number): number => Math.max(0.22, 1 + spread * squash(u));
    const unit = (u: number): number => K * pop(u);
    // The face rests on the floor: its centre follows the squashed height so the bottom stays planted.
    const cy = (u: number): number => FOOT + HH * unit(u) * sy(u);

    // ---- floor contact: a soft shadow that widens as the face flattens, and a ripple ring when it slaps flat
    fx.shape(disc, {
      name: 'floorMark', space: 'ground', pos: [0, 0],
      size: [u => 0.60 * unit(u) * sx(u), u => 0.34 * unit(u) * sx(u)],
      color: 'dark', color2: 'dark', glow: 0,
      alpha: fx.look.solid > 0 ? 0.70 : 0.36,
      p: { radius: 0.96, hole: -0.2, bloom: 0 },
    });
    fx.shape(ring, {
      name: 'floorMark', space: 'ground', pos: [0, 0], at: impact, dur: 0.68,
      size: 1.02 * K,
      color: 'primary', color2: 'accent', glow: fx.look.edge > 0.2 ? 0.45 : 0.12,
      p: {
        radius: (u) => 0.24 + 0.68 * ease.outCubic(u),
        width: (u) => 0.26 * (1 - u) ** 1.35,
        bloom: 1,
      },
    });

    // ---- ears: behind the head at a small depth, turned outwards so the 3D view sees their angle
    const earX = (u: number): number => 0.77 * unit(u) * sx(u);
    const earY = (u: number): number => cy(u) + 0.02 * unit(u) * sy(u);
    for (const side of [-1, 1] as const) {
      fx.shape(faceEar, {
        name: 'ears', pos: (u) => [side * earX(u), earY(u), -0.08],
        facing: [side * 0.52, 0, 0.854],
        size: [u => 0.21 * unit(u) * (0.85 + 0.15 * sx(u)), u => 0.27 * unit(u) * sy(u)],
        color: 'accent', color2: 'accent', color3: 'accent', glow: 0.08,
      });
    }

    // ---- head: the main card, squashed by its own quad size
    fx.shape(faceHead, {
      name: 'head', pos: (u) => [0, cy(u), 0], facing: 'upright',
      size: [u => 0.74 * unit(u) * sx(u), u => 0.78 * unit(u) * sy(u)],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.10,
      p: { blush: (u) => blush * (0.8 + 0.2 * sx(u)), shine: 0.65 },
    });

    // ---- eyebrows: lifted and tilted as the face squashes, bouncing back with it
    fx.shape(faceBrows, {
      name: 'brows', pos: (u) => [0, cy(u) + 0.50 * unit(u) * sy(u), 0.24], facing: 'upright',
      size: [u => 0.46 * unit(u) * sx(u), u => 0.184 * unit(u) * sy(u)],
      color: 'secondary', color2: 'secondary', color3: 'secondary', glow: 0.06,
      p: {
        lift: (u) => browSeed + 0.22 + 0.32 * squash(u) - 0.18 * Math.max(0, -squash(u)),
        tilt: (u) => 0.18 + 0.32 * flat(u) - 0.10 * Math.max(0, -squash(u)),
      },
    });

    // ---- eyes: squint while flat, glance about and blink once when the face settles
    const blink = (u: number): number => {
      const quick = calm ? 0 : Math.exp(-(((u - 0.86) / 0.034) ** 2));
      return Math.max(0.52 * flat(u), 0.95 * quick);
    };
    fx.shape(faceEyes, {
      name: 'eyes', pos: (u) => [0, cy(u) + 0.16 * unit(u) * sy(u), 0.18], facing: 'upright',
      size: [u => 0.52 * unit(u) * sx(u), u => 0.379 * unit(u) * sy(u)],
      color: 'core', color2: 'secondary', color3: 'accent', glow: 0.10,
      p: {
        blink,
        lookX: (u) => glance * (1 - 0.25 * flat(u)) + 0.22 * quirk * flat(u),
        lookY: (u) => 0.20 - 0.38 * flat(u) + 0.10 * Math.max(0, -squash(u)),
        pupil: (u) => 1 - 0.12 * flat(u) + 0.18 * Math.max(0, -squash(u)),
        glint: 1,
      },
    });

    // ---- mouth: a wide flat grin when squashed, opening round when stretched tall
    fx.shape(faceMouth, {
      name: 'mouth', pos: (u) => [0, cy(u) - 0.42 * unit(u) * sy(u), 0.16], facing: 'upright',
      size: [u => 0.46 * unit(u) * sx(u), u => 0.26 * unit(u) * sy(u)],
      color: 'secondary', color2: 'accent', color3: 'core', glow: 0.06,
      p: {
        open: (u) => (calm ? 0.15 + 0.35 * flat(u) : 0.14 + 0.40 * flat(u) + 0.62 * Math.max(0, -squash(u))),
        grin: (u) => grin * (1 - 0.22 * flat(u)) * (1 + 0.15 * quirk),
      },
    });

    // ---- nose: a ball on its own card in front of the face, shrinking as the face flattens
    const noseR = (u: number): number => 0.23 * unit(u) * nose * (0.72 + 0.28 * sy(u));
    fx.shape(faceNose, {
      name: 'nose', pos: (u) => [0, cy(u) + 0.03 * unit(u) * sy(u), 0.40], facing: 'upright',
      size: [noseR, noseR],
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0.14,
      p: { shine: 0.85 },
    });

    // ---- squeeze: air puffs pushed out of both cheeks as the face flattens, and flecks that fly off the smack
    const puffCount = Math.max(1, Math.round(puffs * 0.5 * fx.intensity * (calm ? 0.6 : 1)));
    for (const side of [-1, 1] as const) {
      fx.sprites({
        name: 'squeeze', sprite: 'puff', count: puffCount,
        at: tIn * D, emit: Math.max(0.08, (tFlat - tIn) * D * 0.75),
        life: [0.45, 0.85],
        from: { shape: 'arc', r: 0.86 * K, a0: side < 0 ? Math.PI - 0.55 : -0.55, a1: side < 0 ? Math.PI + 0.55 : 0.55, at: [0, 0.52 * K] },
        flight: { from3d: { shape: 'sphere', at: [0, 0.52 * K, 0], r: 0.5 * K }, tilt: 0.38, dragZ: 2.4 },
        speed: [0.42, 0.95], drag: 2.9, gravity: -0.22,
        size: [0.17 * K, 0.30 * K], sizeOver: (u) => (0.65 + 0.55 * u) * (1 - u * u * u),
        alphaOver: (u) => Math.min(1, u / 0.12) * (1 - u) ** 1.2,
        color: ['accent', 'primary', 'core'], glow: 0.14,
        depthOffset: (p) => (p.r[3] - 0.5) * 0.42 * p.u,
      });
    }
    fx.sprites({
      name: 'squeeze', sprite: 'spark', count: Math.max(1, Math.round(puffs * 0.85 * fx.intensity * (calm ? 0.7 : 1))),
      at: impact - 0.03, emit: calm ? 0.18 : 0.12,
      life: [0.42, 0.78],
      from: { shape: 'ring', r: 0.66 * K, at: [0, 0.74] },
      flight: { from3d: { shape: 'sphere', at: [0, 0.74, 0], r: 0.55 * K }, tilt: 0.5, dragZ: 1.2 },
      speed: [0.65, 1.35], drag: 2.8, gravity: 3.2,
      size: [0.05 * K, 0.095 * K], aspect: [1.6, 2.6], sizeOver: (u) => 1 - 0.55 * u * u,
      alphaOver: (u) => Math.min(1, u / 0.1) * (1 - u) ** 1.1,
      color: ['core', 'accent', 'primary'], glow: 0.9,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.5 * p.u,
    });

    fx.sound('pop', { at: 0.01, volume: 0.35, pitch: 1.3 });
    fx.sound('hit', { at: impact, volume: 0.5, pitch: 0.82 });
    fx.sound('pop', { at: tHold * D, volume: 0.35, pitch: 0.75 });
  };
}

export default defineEffect({
  id: 'ambient.cartoon-face-flatten-wobble',
  title: 'Cartoon face flattens then wobbles',
  category: 'ambient',
  use: 'Play on a character or over a comic reaction when a cartoon face gets smacked flat and springs back with a wobble.',
  find: {
    en: ['cartoon face flattens then wobbles', 'face squashed flat and wobbling back', 'rubber cartoon face squash', 'jelly face flatten rebound', 'squash and stretch face'],
    zh: ['卡通脸被压扁又晃回来', '卡通脸压扁回弹', '橡皮脸压扁摇晃', '夸张表情压扁'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: D,
  extent: 1.6,
  extentMax: 2.2,
  center: [0, 0.58],
  kind: 'deform',
  objects: ['head', 'ears', 'eyes', 'brows', 'nose', 'mouth'],
  params: {
    flatten: { default: 0.64, min: 0.34, max: 0.78, about: 'How far the face flattens: the share of its height it loses at the flattest moment.' },
    spread: { default: 0.36, min: 0.12, max: 0.62, about: 'How much wider the face swells sideways as it flattens.' },
    springs: { default: 2.4, min: 1.2, max: 4.0, about: 'Wobble swings of the face as it springs back into shape.' },
    damping: { default: 4.4, min: 2.6, max: 7.0, about: 'How quickly the rebound wobble dies down, higher is sooner.' },
    hold: { default: 0.12, min: 0.03, max: 0.24, about: 'Share of the play the face stays squashed flat before springing back.' },
    faceSize: { default: 1, min: 0.78, max: 1.28, about: 'Overall size of the face in effect units.' },
    nose: { default: 1, min: 0.55, max: 1.4, about: 'Size of the round ball nose relative to the rest of the face.' },
    puffs: { default: 9, min: 2, max: 20, about: 'How many squeeze puffs and little flecks fly off when the face flattens.' },
    grin: { default: 0.58, min: 0.1, max: 1, about: 'Curvature of the mouth, 0 for a flat mouth and 1 for a wide grin.' },
    blush: { default: 0.5, min: 0, max: 1, about: 'Size of the cheek blush patches, 0 for no blush.' },
  },
  variants: {
    bonk: { about: 'A hard knock flattens the face almost to a pancake with a fast sharp wobble and lots of puffs.', params: { flatten: 0.77, spread: 0.58, springs: 3.5, damping: 3.1, hold: 0.18, faceSize: 1.08, nose: 1.25, puffs: 16, grin: 0.75, blush: 0.7 } },
    gentle: { about: 'A soft squash that melts flat and floats back with a slow, gentle jelly wobble.', params: { flatten: 0.44, spread: 0.16, springs: 1.35, damping: 6.2, hold: 0.06, faceSize: 1, nose: 0.85, puffs: 4, grin: 0.35, blush: 0.85 } },
    stretchy: { about: 'A rubbery face that springs tall and thin with long swings and a small nose.', params: { flatten: 0.56, spread: 0.12, springs: 2.0, damping: 2.9, hold: 0.09, faceSize: 1.16, nose: 0.7, puffs: 12, grin: 0.92, blush: 0.3 } },
    small: { about: 'A small close-up cartoon face with a quick little wobble.', params: { flatten: 0.6, spread: 0.3, springs: 1.8, damping: 5.2, hold: 0.1, faceSize: 0.8, nose: 0.9, puffs: 5, grin: 0.5, blush: 0.6 } },
    springFlat: { about: 'The face card wobbles tall, springs back down flat like a card slapped on the table, and holds its squashed shape before it pops away.', reverse: true, params: { flatten: 0.74, spread: 0.13, springs: 3.8, damping: 3.2, hold: 0.22, faceSize: 1.04, nose: 0.8, puffs: 6, grin: 0.24, blush: 0.3 } },
  },
  build: face(false),
  reduced: face(true),
});
