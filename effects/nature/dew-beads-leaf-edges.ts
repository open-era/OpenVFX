import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import {
  dewBead, leafAxis, leafBlade, leafEdge, LEAF_AXIS_A, LEAF_AXIS_B, LEAF_LOBES, LEAF_NORM, LEAF_POW_S, LEAF_POW_T, LEAF_WAVE, LEAF_YFIT,
} from '../../shapes/leaf-edge-dew.ts';

type Params = 'beads' | 'beadSize' | 'leafWidth' | 'leafSpan' | 'swellTime' | 'drops' | 'sparkle' | 'glint';

const DURATION = 2.85;
/** Body radius of the bead shape in its own quad units; the layer quad is the bead radius divided by this. */
const BEAD_R = 0.52;

export default defineEffect({
  id: 'nature.dew-beads-leaf-edges',
  title: 'Dew beads along leaf edges',
  category: 'nature',
  use: 'Play on a leaf or plant when morning dew beads up in a line along its margins, swells, glints and drips from the tip.',
  find: {
    en: ['dew beads along leaf edges', 'dew lining leaf margins', 'beaded leaf edge', 'dew drops along leaf rim', 'morning dew on leaf edge'],
    zh: ['叶缘上的露珠', '叶边成串露珠', '树叶边缘的露水', '叶缘挂珠'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 1.45,
  extentMax: 1.5,
  center: [0, 0.92],
  kind: 'drops',
  objects: ['leaf'],
  params: {
    beads: { default: 4, min: 3, max: 5, about: 'Number of dew beads strung along each leaf margin; rounded to a whole number.' },
    beadSize: { default: 0.105, min: 0.068, max: 0.15, about: 'Full-grown radius of the largest dew beads, in units.' },
    leafWidth: { default: 0.78, min: 0.56, max: 0.95, about: 'Half-width of the leaf blade and the spread of its margins, in units.' },
    leafSpan: { default: 2, min: 1.65, max: 2.35, about: 'Height of the leaf from its base on the floor to its tip, in units.' },
    swellTime: { default: 0.85, min: 0.45, max: 1.45, about: 'Seconds for the wave of swelling beads to run from the leaf base to its tip.' },
    drops: { default: 10, min: 2, max: 20, about: 'Number of drops that let go from the leaf tip and fall to the floor.' },
    sparkle: { default: 12, min: 4, max: 24, about: 'Number of tiny drifting glints that twinkle around the wet beads.' },
    glint: { default: 0.85, min: 0.2, max: 1.4, about: 'Brightness and arm length of the twinkling star gleams on the beads.' },
  },
  variants: {
    morning: {
      about: 'Cool pale-blue dawn dew that swells slowly along a broad leaf with long bright star glints.',
      colors: ['#8fe6ff', '#2b6fa8', '#f2fdff'],
      speed: 0.85,
      params: { beads: 5, beadSize: 0.112, leafWidth: 0.82, swellTime: 1.25, drops: 14, sparkle: 18, glint: 1.1 },
    },
    heavyDew: {
      about: 'Big swollen drops that bead fast, drip hard off a broad leaf and splash ripples below.',
      colors: ['#4fd8ff', '#0f4a6b', '#dffbff'],
      speed: 1.08,
      params: { beads: 4, beadSize: 0.145, leafWidth: 0.92, leafSpan: 2.15, swellTime: 0.55, drops: 20, sparkle: 16, glint: 0.7 },
    },
    frost: {
      about: 'Frost-pale beads frozen in place with no falling drops, dense along a slim upright leaf.',
      colors: ['#dff4ff', '#7aa6c9', '#ffffff'],
      speed: 0.82,
      parts: { drops: { off: true } },
      params: { beads: 5, beadSize: 0.082, leafWidth: 0.62, leafSpan: 1.9, swellTime: 1.05, sparkle: 8, glint: 0.6 },
    },
    sunlit: {
      about: 'Warm golden dew catching low light, slow to swell with glittering star gleams.',
      colors: ['#ffd36b', '#b97a1f', '#fff6d8'],
      glow: 1.35,
      speed: 0.9,
      params: { beads: 4, beadSize: 0.12, leafWidth: 0.78, swellTime: 1.25, drops: 8, sparkle: 22, glint: 1.3 },
    },
  },
  build(fx) {
    const { beads, beadSize, leafWidth, leafSpan, swellTime, drops, sparkle, glint } = fx.p;
    const D = DURATION;
    const k = Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const n = Math.max(3, Math.min(5, Math.round(beads)));
    const W = leafWidth * k;
    const span = leafSpan * k;
    // The margins curl toward the viewer: zero on the midrib plane at base and tip, deepest at the widest part.
    const fold = 0.21 * W;
    const edgeU = (t: number): number => leafEdge(t);
    const toX = (t: number, side: number): number => W * (leafAxis(t) + side * edgeU(t));
    const toY = (t: number): number => span * t;
    const toZ = (t: number): number => fold * clamp01(edgeU(t) / 0.86);
    const presence = keys([0, 0], [0.045, 1], [0.835, 1], [0.932, 0]);

    // ---- Contact mark on the floor first: a soft ripple spreading where the drops land below the leaf.
    const rippleQuad = (W * 0.5) / 0.68;
    fx.shape(ring, {
      name: 'ripple', space: 'ground', pos: [0, 0, 0], at: 1.42, dur: 1.06,
      size: (u) => rippleQuad * (0.2 + 0.8 * ease.outCubic(u)),
      color: 'primary', color2: 'accent',
      alpha: keys([0, 0], [0.08, 1], [0.62, 1], [0.95, 0]),
      glow: soft ? 0.5 : 0.08,
      p: { radius: 0.68, width: (u) => 0.13 * (1 - 0.72 * u), bloom: 0.7 },
    });

    // ---- The leaf itself: a drawn blade standing upright in space with a gentle bend and curved margins.
    fx.shape(leafBlade, {
      name: 'leaf', dur: D,
      pos: [0, span * 0.5, 0], facing: 'upright', size: [W, span / (2 * LEAF_YFIT)],
      color: 'secondary', color2: 'primary', color3: 'accent',
      alpha: presence, glow: 0,
      p: {
        norm: LEAF_NORM, powT: LEAF_POW_T, powS: LEAF_POW_S, yfit: LEAF_YFIT,
        axisA: LEAF_AXIS_A, axisB: LEAF_AXIS_B, wave: LEAF_WAVE, lobes: LEAF_LOBES, veins: 7,
      },
    });

    // ---- Wet margin line: one spatial band tracing both leaf edges in 3D, sweeping out toward the curled margins.
    const ribW = 0.052 * k * (W / 0.78);
    fx.ribbon({
      name: 'leaf', dur: D,
      path: (s: number): [number, number, number] => {
        const left = s < 0.5;
        const t = left ? s * 2 : 2 - 2 * s;
        const side = left ? -1 : 1;
        return [toX(t, side), toY(t), toZ(t)];
      },
      segments: 44,
      width: (u) => ribW * presence(u),
      taper: (s) => Math.pow(Math.abs(Math.sin(2 * Math.PI * s)), 0.5),
      color: ['primary', 'accent', 'core', 'accent', 'primary'],
      alpha: presence,
      glow: soft ? 0.35 : 0.1,
    });

    // ---- Dew beads: a line of glossy beads on each margin, each at its own depth along the curled edge.
    const tA = 0.14;
    const tB = 0.86;
    const dripAt = 0.26 + 0.9 * swellTime;
    const rec = 0.34;
    for (let side = -1; side <= 1; side += 2) {
      for (let j = 0; j < n; j += 1) {
        const baseT = tA + (tB - tA) * ((j + 0.5) / n);
        const jitter = (fx.rand.next() - 0.5) * ((tB - tA) / n) * 0.42;
        const t = Math.min(0.9, Math.max(0.1, baseT + jitter));
        const sizeVar = 0.74 + 0.42 * fx.rand.next();
        const hang = 1.12 - 0.26 * t;
        const rad = beadSize * k * sizeVar * hang;
        const edge = edgeU(t);
        const bx = W * (leafAxis(t) + side * edge) + side * rad * 0.26;
        const by = span * t;
        const bz = fold * clamp01(edge / 0.86) + rad * 0.1;
        const quad = rad / BEAD_R;
        const tIn = 0.05 + swellTime * 0.8 * t + 0.05 * fx.rand.next();
        const sw = 0.2 + swellTime * 0.28;
        const tOut = 1.94 + 0.34 * t;
        const freq = 1.35 + 0.55 * fx.rand.next();
        const phase = fx.rand.next();
        const growCurve = (u: number): number => {
          const sec = u * D;
          if (sec <= tIn) return 0;
          const grow = ease.outBack(clamp01((sec - tIn) / sw));
          const fall = 1 - ease.smooth(clamp01((sec - tOut) / rec));
          return Math.max(0, grow * fall);
        };
        const glintCurve = (u: number): number => {
          const sec = u * D;
          if (sec <= tIn) return 0;
          const env = ease.smooth(clamp01((sec - tIn) / (sw * 0.75))) * (1 - ease.smooth(clamp01((sec - tOut) / rec)));
          const tw = Math.pow(0.5 + 0.5 * Math.cos(TAU * (sec * freq + phase)), 3);
          return glint * env * (0.24 + 0.95 * tw);
        };
        fx.shape(dewBead, {
          name: 'beads', dur: D,
          pos: [bx, by, bz],
          size: (u) => quad * growCurve(u),
          color: 'core', color2: 'primary', color3: 'accent',
          glow: soft ? 0.32 : 0.04,
          p: { radius: BEAD_R, glint: glintCurve },
        });
      }
    }

    // ---- Droplets letting go of the leaf tip and falling under real gravity to the floor, spread through depth.
    const tipX = W * leafAxis(1);
    const tipY = span * 0.985;
    const dropEmit = Math.max(0.12, Math.min(0.88, 1.86 - dripAt));
    fx.sprites({
      name: 'drops', sprite: 'mote', at: dripAt, emit: dropEmit,
      count: Math.max(1, Math.round(drops * fx.intensity)),
      life: [0.72, 0.76],
      from: { shape: 'box', w: 0.05, h: 0.04, at: [tipX, tipY] },
      dir: -Math.PI / 2, spread: 0.5,
      speed: [0.02 * k, 0.14 * k],
      gravity: 7 * k, drag: 0.02,
      depthOffset: (p) => (p.r[3] - 0.42) * 0.34,
      size: [0.045 * k, 0.08 * k],
      aspect: [1.15, 1.45], rot: Math.PI / 2,
      sizeOver: keys([0, 0.45], [0.12, 1], [0.78, 0.94], [1, 0]),
      alphaOver: keys([0, 0], [0.07, 1], [0.68, 1], [0.94, 0]),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.65 : 0.12,
    });

    // ---- Tiny drifting glints twinkling around the wet bead line, spread through depth and rising gently.
    fx.sprites({
      name: 'glints', sprite: 'flare', at: 0.2, emit: 1.72,
      count: Math.max(1, Math.round(sparkle * fx.intensity)),
      life: [0.42, 0.72],
      from: { shape: 'box', w: W * 1.86, h: span * 0.8, at: [0, span * 0.5] },
      dir: Math.PI / 2, spread: 2.6,
      speed: [0.04 * k, 0.22 * k], drag: 0.9,
      gravity: -0.18 * k,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.7,
      size: [0.036 * k, 0.072 * k],
      sizeOver: keys([0, 0.2], [0.18, 1], [0.7, 0.82], [1, 0]),
      alphaOver: keys([0, 0], [0.14, 1], [0.72, 0.9], [1, 0]),
      rot: [0, Math.PI * 2], spin: [-1.8, 1.8],
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.85 : 0.14,
    });

    // ---- Soft morning light on the leaf while the dew beads swell and drip.
    fx.light({
      name: 'beads', dur: D * 0.9, color: 'accent', radius: 2.1 * k,
      intensity: (u) => presence(u * 0.9) * 0.5,
    });

    // ---- Delicate sounds of beading water, glints and drips.
    fx.sound('pop', { at: 0.18, pitch: 1.35, volume: 0.18 });
    fx.sound('pop', { at: 0.52, pitch: 1.15, volume: 0.2 });
    fx.sound('sparkle', { at: 0.95, pitch: 1.22, volume: 0.22 });
    fx.sound('drip', { at: 1.42, pitch: 1.06, volume: 0.26 });
    fx.sound('drip', { at: 1.9, pitch: 0.92, volume: 0.22 });
  },
});
