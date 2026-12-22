import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/types.ts';
import { disc } from '../../shapes/basic.ts';
import { gownFan, gownGather } from '../../shapes/gown-train.ts';

const DURATION = 2.8;
/** Share of the fan radius where the falling folds meet the floor and the fan begins. */
const LANDED = 0.34;

type Params = 'length' | 'spread' | 'folds' | 'waist' | 'unfold' | 'hem' | 'billow' | 'glints';

function buildTrain(calm: boolean) {
  return function build(fx: Fx) {
    const { length, spread, folds, waist, unfold, hem, billow, glints } = fx.p as Record<Params, number>;
    const D = fx.duration;
    const k = Math.sqrt(fx.intensity);
    const n = Math.max(4, Math.round(folds));
    const motion = calm ? 0.16 : 1;
    const seedA = fx.rand.angle();
    const gx = fx.rand.range(-0.055, 0.055) * k;
    const R = length * k;
    const H = waist * k;

    // The train pours from the gathered waist first, then the fan swings open across the floor, settles and draws in.
    const headAt = (u: number) => ease.outCubic(clamp01((u - 0.03) / (0.60 * unfold)));
    const openA = (u: number) => ease.smooth(clamp01((u - 0.16) / (0.66 * unfold)));
    const open = (u: number) => 0.16 + 0.84 * openA(u);
    const finish = keys([0, 0], [0.055, 1], [0.855, 1], [0.925, 0.66], [0.965, 0]);
    const radiusAt = (u: number) => R * (0.30 + 0.70 * openA(u));
    const RAt = (u: number) => radiusAt(u) * finish(u);
    const WAt = (u: number) => RAt(u) * Math.sin(spread) * 1.03;
    const HAt = (u: number) => RAt(u) * 0.5;
    const landAt = 0.16 + 0.66 * unfold;
    const rip = (u: number) => {
      const a = u - landAt;
      return a <= 0 ? 0 : motion * Math.exp(-6.5 * a) * Math.sin(21 * a + seedA);
    };
    const wave = (u: number) => seedA + 1.3 * rip(u);
    const fadeEnd = keys([0, 1], [0.9, 1], [0.958, 0]);
    const ridges = Math.max(2, n - 1);
    const trimFrac = hem * k / Math.max(R, 0.001);

    // Soft contact shadow on the floor under the fan, drawn before the silk.
    fx.shape(disc, {
      name: 'shadow', space: 'ground', dur: D, glow: 0, alpha: 0.34,
      pos: u => [0, -HAt(u) * 1.01, 0],
      size: [u => WAt(u) * 1.03, u => HAt(u) * 1.01],
      color: fx.recoloured('shadow', true) ? 'primary' : 'dark',
      color2: fx.recoloured('shadow', true) ? 'secondary' : 'dark',
      p: { radius: 0.95, hole: -0.1, bloom: 0 },
    });

    // The pleated fan spread flat on the floor: its ridges line up under the falling folds and it swings open from
    // its apex at the wearer's feet towards the viewer.
    fx.shape(gownFan, {
      name: 'fan', space: 'ground', dur: D,
      pos: u => [0, -HAt(u), 0.02 * k * finish(u)],
      size: [u => WAt(u), u => HAt(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
      p: {
        spread: u => spread * open(u), folds: ridges, trim: trimFrac,
        sheen: u => 0.16 + 1.06 * ease.smooth(clamp01((u - 0.2) / 0.6)),
        wave, scallop: 1,
      },
    });

    // Gathered knot at the waist where the train leaves the gown.
    fx.shape(gownGather, {
      name: 'gather', dur: D,
      pos: u => [gx * finish(u), H * finish(u), 0.04 * k],
      size: u => 0.19 * k * (0.6 + 0.4 * n / 7) * ease.outCubic(clamp01((u - 0.02) / 0.12)) * finish(u),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08,
      p: { folds: n, wave: u => seedA * 0.5 + 1.1 * rip(u) },
    });

    // Embroidered hem band lying on the floor along the scalloped edge, stitched outward as the fan opens.
    const hemLift = 0.045 * k;
    fx.ribbon({
      name: 'trim', space: 'ground', dur: D, segments: 36,
      head: u => clamp01((openA(u) - 0.08) / 0.82),
      path: (s, u): Vec3 => {
        const fin = finish(u);
        const th = (-1 + 2 * s) * spread * open(u);
        const ridge = Math.cos(Math.PI * ridges * ((-1 + 2 * s) + 1) + wave(u));
        const hemR = 0.922 + 0.024 * ridge;
        const r = radiusAt(u) * fin * hemR - 0.5 * hem * k * fin;
        return [r * Math.sin(th), -r * Math.cos(th), hemLift * fin + 0.012 * k];
      },
      width: u => hem * k * 0.92 * finish(u),
      alpha: fadeEnd,
      taper: s => 0.55 + 0.45 * Math.pow(Math.sin(Math.PI * s), 0.35),
      color: ['accent', 'core', 'accent'],
      glow: 0.26,
    });

    // Satin folds falling from the waist gather to the floor: spatial ribbons whose width faces the camera, fanned in
    // depth and in angle so the 0 and 45 degree views show a skirt with real volume.
    const spacing = (LANDED * R * 2 * spread) / Math.max(1, n - 1);
    const baseW = Math.max(0.26 * k, spacing * 2.05);
    for (let i = 0; i < n; i++) {
      const base = -1 + 2 * i / (n - 1);
      const ai = Math.max(-1.02, Math.min(1.02, base + 0.045 * Math.sin(seedA * 1.3 + i * 2.1)));
      const crest = i % 2 === 0 ? 1 : 0;
      fx.ribbon({
        name: 'train', dur: D, segments: 24,
        head: u => headAt(u),
        path: (s, u): Vec3 => {
          const fin = finish(u);
          const th = ai * spread * open(u);
          const ru = radiusAt(u) * fin;
          const rLand = LANDED * ru;
          const rGather = 0.055 * k * fin;
          const f = clamp01(s);
          let rad = rGather + (rLand - rGather) * Math.pow(f, 0.78);
          rad += billow * 0.30 * k * fin * Math.sin(Math.PI * f) * (0.55 + 0.45 * Math.abs(ai));
          const y = H * Math.pow(1 - f, 1.28) * fin + 0.035 * k * fin * f
            + (crest ? 0.05 : 0.012) * k * fin * f
            + motion * 0.055 * k * fin * Math.sin(Math.PI * f) * Math.cos(2.2 * f + ai * 2.6 + seedA);
          const x = Math.sin(th) * rad + gx * (1 - f) * fin;
          const z = Math.cos(th) * rad;
          return [x, y, z];
        },
        width: u => baseW * finish(u),
        alpha: fadeEnd,
        taper: s => 0.10 + 0.90 * Math.pow(s, 1.05),
        color: i % 2 === 0 ? ['accent', 'primary', 'primary'] : ['secondary', 'primary', 'primary'],
        glow: 0.10,
      });
    }

    // Glints shaken loose from the silk as it unfolds: a spatial box over the floor fan, rising slowly.
    const Wf = R * Math.sin(spread) * 1.03;
    fx.field({
      name: 'glints', sprite: 'mote', count: Math.max(1, Math.round(glints * fx.intensity)),
      at: 0.14 * D, emit: 0.36 * D, life: [0.62, 1.22],
      from: { shape: 'box', w: 2 * Wf * 0.82, h: R * 0.82, at: [0, -R * 0.52] },
      from3d: { shape: 'box', w: 2 * Wf * 0.82, h: 0.6 * k, d: R * 0.82, at: [0, 0.30 * k, R * 0.52] },
      dir: Math.PI / 2, spread: 1.5, tilt: 0.32,
      speed: [0.25 * k * motion, 0.95 * k * motion], gravity: -0.42, drag: 1.05,
      flow: { strength: 0.16, scale: 0.6, scroll: 0.7, z: 0.12 },
      size: [0.032 * k, 0.072 * k], aspect: [1.1, 1.9], spin: [-2.4, 2.4],
      sizeOver: u => 1 - u * u, alphaOver: fade(0.1, 0.42),
      color: ['core', 'accent', 'primary'], glow: 0.85,
    });

    fx.sound('whoosh', { at: 0.04, pitch: 1.34, volume: 0.30 });
    fx.sound('shimmer', { at: 0.34 * D, pitch: 1.10, volume: 0.22 });
    fx.sound('sparkle', { at: 0.56 * D, pitch: 1.36, volume: 0.18 });
  };
}

export default defineEffect({
  id: 'ambient.dress-train-unfold', category: 'ambient', title: 'Dress train unfolding to floor',
  use: 'Place at the feet of a standing figure when a long gown train unfurls from the waist gather and fans out across the floor.',
  find: {
    en: ['dress train unfolding to floor', 'gown train unfurling', 'bridal train spreading on floor', 'long skirt train fanning out', 'dress hem pooling on ground'],
    zh: ['裙摆拖尾展开垂到地面', '礼服拖尾在地面铺开', '婚纱拖尾展开', '长裙裙摆铺地'],
  },
  events: ['victory', 'achievement', 'reward.big'],
  timing: 'once', duration: DURATION, extent: 1.75, center: [0, -0.3], extentMax: 2.2,
  kind: 'strips', objects: [],
  params: {
    length: { default: 1.7, min: 1.05, max: 2.15, about: 'Reach of the train across the floor, in units.' },
    spread: { default: 0.95, min: 0.55, max: 1.12, about: 'Half-angle of the fan the train opens into, in radians.' },
    folds: { default: 7, min: 5, max: 9, about: 'Number of satin folds in the train.' },
    waist: { default: 1.05, min: 0.8, max: 1.35, about: 'Height of the gather where the train leaves the gown.' },
    unfold: { default: 0.72, min: 0.5, max: 0.92, about: 'Share of the play spent opening the fan.' },
    hem: { default: 0.09, min: 0.055, max: 0.15, about: 'Width of the embroidered hem border, in units.' },
    billow: { default: 0.55, min: 0.2, max: 0.9, about: 'How far the falling folds balloon outward before reaching the floor.' },
    glints: { default: 16, min: 6, max: 36, about: 'Number of glints shaken loose as the silk unfolds.' },
  },
  variants: {
    bridal: {
      about: 'A long ivory bridal train opens into a wide fan with dense gold embroidery and a host of glints.',
      colors: ['#fff4e6', '#c3b0d6', '#ffd27a', '#ffffff'],
      params: { length: 2.05, spread: 1.08, folds: 9, hem: 0.13, unfold: 0.86, billow: 0.42, glints: 28 },
      speed: 0.9,
    },
    velvet: {
      about: 'A heavy wine-red court train falls in few thick folds and trails a broad gold border.',
      colors: ['#b81f47', '#3d0b2a', '#ffc34d', '#ffe0b8'],
      params: { length: 1.5, spread: 0.72, folds: 5, hem: 0.145, billow: 0.85, unfold: 0.8, glints: 9, waist: 0.95 },
      speed: 0.86,
    },
    short: {
      about: 'A short, lively pleated train snaps open in a hurry and throws a flurry of glints.',
      params: { length: 1.2, spread: 0.92, folds: 8, hem: 0.06, unfold: 0.5, billow: 0.3, glints: 34 },
      speed: 1.35,
    },
  },
  build: buildTrain(false),
  reduced: buildTrain(true),
});
