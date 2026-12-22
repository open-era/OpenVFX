import { clamp01, defineEffect, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec, Paint, Vec3 } from '../../core/index.ts';

type Param = 'drape' | 'height' | 'strip' | 'folds' | 'swing' | 'slip' | 'land' | 'pile' | 'puff';
const DURATION = 2.6;

// Fixed bed, in effect units: origin on the floor at the bed's centre, y up.
const BX = 1.14;
const BZ = 0.48;
const FRAME_TOP = 0.28;
const MAT_TOP = 0.5;
const HEAD_TOP = 0.88;
const RIM_X = 1.04;

const shrink = keys([0, 1], [0.86, 1], [0.97, 0], [1, 0]);
const fadeOut = keys([0, 1], [0.86, 1], [0.955, 0], [1, 0]);

const bedsteadGeometry: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [
    [-BX - 0.04, 0], [BX + 0.04, 0], [BX + 0.04, FRAME_TOP], [-BX + 0.06, FRAME_TOP],
    [-BX + 0.06, HEAD_TOP], [-BX - 0.04, HEAD_TOP],
  ],
  depth: 2 * BZ + 0.12,
  bevel: 0.025,
};

const mattressGeometry: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [
    [-BX + 0.04, FRAME_TOP + 0.005], [BX - 0.04, FRAME_TOP + 0.005], [BX - 0.04, MAT_TOP - 0.04],
    [BX - 0.13, MAT_TOP], [-BX + 0.13, MAT_TOP], [-BX + 0.04, MAT_TOP - 0.04],
  ],
  depth: 2 * BZ,
  bevel: 0.03,
};

const pillowGeometry: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [
    [-0.96, MAT_TOP - 0.005], [-0.36, MAT_TOP - 0.005], [-0.34, MAT_TOP + 0.05],
    [-0.42, MAT_TOP + 0.12], [-0.9, MAT_TOP + 0.12], [-0.98, MAT_TOP + 0.05],
  ],
  depth: 0.62,
  bevel: 0.03,
};

function build(fx: Fx<Param>) {
  const { drape, height, strip, folds, swing, slip, land, pile, puff } = fx.p as Record<Param, number>;
  const calm = fx.reduced === true;
  const rnd = fx.rand;
  const k = Math.sqrt(fx.intensity);
  const W = drape;
  // Wider drape also makes the canopy longer along the bed, so its silhouette changes in the flat view.
  const rx = RIM_X * (0.84 + 0.16 * (W - 0.52) / 0.26);
  const H = height;
  const slipT = slip;
  const landT = land * DURATION;
  const dropDur = Math.max(0.25, landT - slipT);
  const swayAmp = (calm ? 0.3 : 1) * swing;
  const loop = strip * k;
  const pk = pile;

  // A seeded wobble so two plays never look the same.
  const wob = (n: number): number => rnd.range(-n, n);

  // Path of a net strip: the hanging panel blends to its crumpled fold on the mattress.
  function stripPath(
    hang: (s: number, t: number, sw: number) => Vec3,
    fold: (s: number) => Vec3,
    phase: number,
    delay: number,
    bow: number,
  ): (s: number, u: number) => Vec3 {
    return (s: number, u: number): Vec3 => {
      const t = u * DURATION;
      const raw = clamp01((t - slipT - delay) / dropDur);
      const f = Math.pow(clamp01(raw / 0.88), 1.55);
      const sw = swayAmp * clamp01(1 - raw * 2.2);
      const [hx, hy, hz] = hang(s, t, sw);
      const [cx, cy, cz] = fold(s);
      const arc = Math.sin(Math.PI * f);
      const tb = t - landT - delay;
      const bounce = tb > 0 ? Math.exp(-tb * 7) * Math.sin(tb * 22) * 0.045 : 0;
      const out = shrink(u);
      const w = Math.sin(Math.PI * s);
      const x = lerp(hx, cx, f) + 0.03 * arc * w * Math.sin(phase + 2.1);
      const y = lerp(hy, cy, f) + bounce * (0.55 + 0.45 * Math.sin(Math.PI * s + 0.6)) + 0.1 * arc * w * Math.cos(phase);
      const z = lerp(hz, cz, f) + bow * arc * w * Math.cos(phase * 1.3 + 0.4);
      return [x * out, y * out, z * out];
    };
  }

  // Hanging panel helpers: s 0 at the hem just above the mattress, s 1 at the rim.
  const hemY = MAT_TOP + 0.075;
  const topY = H - 0.025;
  const swayWave = (t: number, ph: number, sw: number, s: number): number =>
    sw * (1 - 0.85 * s) * (Math.sin(TAU * 1.05 * t + ph) + 0.3 * Math.sin(TAU * 1.6 * t + ph * 1.7));

  const hangFront = (x0: number, ph: number) => (s: number, t: number, sw: number): Vec3 => {
    const y = lerp(hemY, topY, s);
    const x = x0 * (1 - 0.06 * s) + 0.05 * Math.sin(s * 5.2 + ph);
    const z = W * (1 - 0.04 * s) + 0.05 * Math.sin(Math.PI * s) + swayWave(t, ph, sw, s);
    return [x, y, z];
  };
  const hangBack = (x0: number, ph: number) => (s: number, t: number, sw: number): Vec3 => {
    const y = lerp(hemY, topY, s);
    const x = x0 * (1 - 0.06 * s) + 0.05 * Math.sin(s * 5.2 + ph);
    const z = -W * (1 - 0.04 * s) - 0.04 * Math.sin(Math.PI * s) - swayWave(t, ph, sw, s) * 0.85;
    return [x, y, z];
  };
  const hangSide = (side: number, z0: number, ph: number) => (s: number, t: number, sw: number): Vec3 => {
    const y = lerp(hemY, topY, s);
    const z = z0 + 0.04 * Math.sin(s * 5.2 + ph);
    const x = side * rx * (0.86 + 0.14 * s) + 0.03 * side * Math.sin(Math.PI * s) + side * swayWave(t, ph, sw, s) * 0.7;
    return [x, y, z];
  };
  const hangRoof = (z0: number, ph: number) => (s: number, t: number, sw: number): Vec3 => {
    const x = lerp(-rx * 0.96, rx * 0.96, s);
    const y = H - 0.015 + 0.03 * Math.sin(Math.PI * s) + 0.04 * sw * Math.sin(TAU * 1.05 * t + ph) * Math.sin(Math.PI * s);
    const z = z0 + 0.05 * Math.sin(Math.PI * s);
    return [x, y, z];
  };

  // Crumpled fold helpers: a wavy fold lying on the mattress, with a low mound in the middle of the heap.
  const mound = (x: number, z: number): number => 0.06 * Math.exp(-(x * x) / 0.6 - (z * z) / 0.14);

  const foldAcross = (
    xA: number, xB: number, zC: number, ampZ: number, ampX: number, yOff: number, ph: number,
  ) => (s: number): Vec3 => {
    const a = s * folds * TAU;
    const x = lerp(xA * pk, xB * pk, s) + ampX * pk * Math.sin(a + ph);
    const z = zC + ampZ * Math.min(1, pk) * Math.sin(a * 0.85 + ph + 1.2) + 0.04 * Math.sin(s * 3.1 + ph);
    const y = MAT_TOP + 0.035 + yOff + 0.028 * (0.5 + 0.5 * Math.sin(a * 0.5 + ph * 1.4)) + mound(x, z);
    return [x, y, z];
  };

  const foldSide = (
    side: number, zA: number, zB: number, xC: number, ampX: number, ampZ: number, yOff: number, ph: number,
  ) => (s: number): Vec3 => {
    const a = s * folds * TAU;
    const z = lerp(zA, zB, s) + ampZ * Math.sin(a + ph);
    const x = side * (Math.abs(xC) + ampX * pk * Math.sin(a * 0.85 + ph + 1.1)) + 0.04 * Math.sin(s * 3.1 + ph);
    const y = MAT_TOP + 0.035 + yOff + 0.028 * (0.5 + 0.5 * Math.sin(a * 0.5 + ph * 1.4)) + mound(x, z);
    return [x, y, z];
  };

  const taper = (s: number): number => 0.82 + 0.18 * Math.sin(Math.PI * s);
  const addStrip = (
    hang: (s: number, t: number, sw: number) => Vec3,
    fold: (s: number) => Vec3,
    color: Paint,
    phase: number,
    delay: number,
    bow: number,
    widthMul = 1,
  ): void => {
    fx.ribbon({
      name: 'net', dur: DURATION, segments: 32, taper,
      width: (u) => loop * widthMul * shrink(u),
      color,
      alpha: fadeOut,
      glow: 0.1,
      path: stripPath(hang, fold, phase, delay, bow),
    });
  };

  // Rigid overhead rim the net slips off; it stays standing while the net drops.
  const outRim = (u: number): number => shrink(u);
  fx.ribbon({
    name: 'frame', dur: DURATION, segments: 40, taper: () => 1,
    width: (u) => 0.058 * k * outRim(u),
    color: ['secondary', 'accent', 'core', 'accent'],
    alpha: fadeOut,
    glow: 0.3,
    path: (s, u) => {
      const q = s * 4;
      const side = Math.min(3, Math.floor(q));
      const t = q - side;
      let x = 0, z = 0;
      if (side === 0) { x = lerp(-rx, rx, t); z = W; }
      else if (side === 1) { x = rx; z = lerp(W, -W, t); }
      else if (side === 2) { x = lerp(rx, -rx, t); z = -W; }
      else { x = -rx; z = lerp(-W, W, t); }
      const o = outRim(u);
      return [x * o, H * o, z * o];
    },
  });

  // Bed: bedstead, mattress and pillow, standing on the floor under the net.
  fx.mesh({
    name: 'bed', geometry: bedsteadGeometry, dur: DURATION, size: (u) => shrink(u), pos: [0, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.06, fallback: 'none',
  });
  fx.mesh({
    name: 'bed', geometry: mattressGeometry, dur: DURATION, size: (u) => shrink(u), pos: [0, 0, 0],
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: 0.05, fallback: 'none',
  });
  fx.mesh({
    name: 'bed', geometry: pillowGeometry, dur: DURATION, size: (u) => shrink(u), pos: [0, 0, 0],
    color: 'core', color2: 'primary', color3: 'accent', rim: 0.7, emissive: 0.08, fallback: 'none',
  });

  // Back panel first (behind the heap), two strips.
  addStrip(hangBack(-0.62 * rx, 1.2 + wob(0.2)), foldAcross(-0.8, 0.46, -0.3, 0.11, 0.11, 0.015, 1.2 + wob(0.3)), ['secondary', 'primary'], 1.2, 0.11, 0.2);
  addStrip(hangBack(0.62 * rx, 4.2 + wob(0.2)), foldAcross(0.82, -0.4, -0.16, 0.12, 0.1, 0.045, 4.2 + wob(0.3)), ['secondary', 'primary', 'accent'], 4.2, 0.16, 0.18);

  // Side panels, one strip each, which crumple into folds near the edges of the mattress.
  addStrip(hangSide(-1, -0.2 + wob(0.15), 2.8 + wob(0.2)), foldSide(-1, -0.32, 0.3, 0.84, 0.11, 0.08, 0.035, 2.8 + wob(0.3)), ['primary', 'secondary', 'accent'], 2.8, 0.12, 0.22);
  addStrip(hangSide(1, 0.2 + wob(0.15), 5.6 + wob(0.2)), foldSide(1, 0.32, -0.28, 0.85, 0.1, 0.08, 0.05, 5.6 + wob(0.3)), ['primary', 'accent', 'secondary'], 5.6, 0.07, 0.22);

  // Roof sheet strips, landing on top of the pile as brighter folds.
  addStrip(hangRoof(-0.2 + wob(0.1), 0.9 + wob(0.2)), foldAcross(-0.88, 0.5, -0.04, 0.15, 0.13, 0.085, 0.9 + wob(0.3)), ['accent', 'core', 'primary'], 0.9, 0.02, 0.3, 0.95);
  addStrip(hangRoof(0.19 + wob(0.1), 3.9 + wob(0.2)), foldAcross(0.84, -0.58, 0.08, 0.14, 0.12, 0.098, 3.9 + wob(0.3)), ['accent', 'core', 'secondary'], 3.9, 0.06, 0.3, 0.95);

  // Front panel, four strips that fold into the visible mound across the mattress.
  addStrip(hangFront(-0.74 * rx, 0.4 + wob(0.2)), foldAcross(-0.9, 0.1, 0.2, 0.12, 0.1, 0.02, 0.4 + wob(0.3)), ['primary', 'accent', 'secondary'], 0.4, 0.0, 0.24);
  addStrip(hangFront(-0.25 * rx, 2.1 + wob(0.2)), foldAcross(-0.32, 0.88, 0.34, 0.1, 0.12, 0.055, 2.1 + wob(0.3)), ['secondary', 'primary', 'accent'], 2.1, 0.09, 0.26);
  addStrip(hangFront(0.25 * rx, 3.6 + wob(0.2)), foldAcross(0.4, -0.55, 0.14, 0.13, 0.11, 0.03, 3.6 + wob(0.3)), ['primary', 'accent', 'core'], 3.6, 0.04, 0.26);
  addStrip(hangFront(0.74 * rx, 5.0 + wob(0.2)), foldAcross(0.92, -0.12, 0.38, 0.09, 0.09, 0.075, 5.0 + wob(0.3)), ['secondary', 'accent', 'primary'], 5.0, 0.13, 0.24);

  // Dust puffs kicked up off the mattress as the heap lands.
  const lifeMax = Math.max(0.2, DURATION * 0.97 - landT - 0.06);
  const dust = Math.round(puff * fx.intensity);
  if (dust > 0) {
    fx.sprites({
      name: 'puff', sprite: 'puff', count: dust, at: Math.max(0.1, landT - 0.04), emit: 0.1,
      life: [lifeMax * 0.55, lifeMax],
      from: { shape: 'box', w: 1.6, h: 0.1, at: [0, MAT_TOP + 0.08] },
      flight: { from3d: { shape: 'sphere', at: [0, MAT_TOP + 0.1, 0], r: 0.4 }, tilt: 0.25, dragZ: 1.2 },
      dir: Math.PI / 2, spread: 1.9, speed: [0.25, 0.85], gravity: 1.1, drag: 1.8,
      size: [0.055, 0.12], sizeOver: keys([0, 0.7], [1, 1.25]),
      alphaOver: keys([0, 0], [0.1, 1], [0.55, 0.8], [1, 0]),
      color: ['accent', 'primary', 'core'], glow: 0.15,
    });
  }

  fx.sound('whoosh', { volume: 0.22, pitch: 0.74, at: Math.max(0, slipT * 0.8) });
  fx.sound('step', { volume: 0.34, pitch: 0.6, at: Math.max(0, landT) });
  fx.signal('settled', landT + 0.1);
}

export default defineEffect({
  id: 'wind.mosquito-net-collapse',
  category: 'wind',
  title: 'Mosquito net crumpling onto bed',
  use: 'Center on a bed as a hanging mosquito net slips off its overhead rim, collapses and crumples into folds on the mattress.',
  find: {
    en: ['mosquito net crumples onto bed', 'bed canopy collapsing', 'net curtain falling onto mattress', 'hanging net dropping into folds'],
    zh: ['蚊帐落到床上', '床幔塌落堆成褶子', '蚊帐垂下折叠', '纱帐掉在床上'],
  },
  timing: 'once', duration: DURATION, extent: 1.32, extentMax: 1.5, center: [0, 0.75],
  events: ['charge.release'],
  kind: 'strips',
  objects: ['bed', 'frame'],
  params: {
    drape: { default: 0.6, min: 0.52, max: 0.78, about: 'Half-depth of the hanging net and overhead rim.' },
    height: { default: 1.62, min: 1.3, max: 1.95, about: 'Height of the overhead rim above the floor.' },
    strip: { default: 0.3, min: 0.2, max: 0.44, about: 'Width of each net band.' },
    folds: { default: 3.6, min: 2, max: 6, about: 'Number of crumple ripples along each fold on the mattress.' },
    swing: { default: 0.1, min: 0.02, max: 0.22, about: 'How far the hanging net sways before it slips.' },
    slip: { default: 0.34, min: 0.15, max: 0.65, about: 'Seconds the net hesitates before it slips off the rim.' },
    land: { default: 0.68, min: 0.55, max: 0.74, about: 'Fraction of the play when the heap settles on the mattress.' },
    pile: { default: 0.88, min: 0.62, max: 1.08, about: 'Spread of the crumpled folds across the mattress.' },
    puff: { default: 12, min: 0, max: 24, about: 'Dust puffs kicked up on landing; 0 for none.' },
  },
  variants: {
    gentle: {
      about: 'A tall light net drifts down slowly and settles in big soft folds with barely any dust.',
      params: { folds: 2.4, swing: 0.05, slip: 0.52, land: 0.73, strip: 0.36, puff: 6 },
      speed: 0.85,
    },
    tangled: {
      about: 'A wide coarse net drops fast and bunches into many tight folds across the whole mattress.',
      params: { folds: 5.6, strip: 0.24, drape: 0.74, pile: 1.05, land: 0.6, puff: 20 },
    },
    heavy: {
      about: 'Thick warm-toned fabric sags heavily, releases with a big sway and raises a cloud of dust.',
      colors: ['#e8c68a', '#b4532a', '#fff2cf'],
      params: { strip: 0.42, folds: 3.0, puff: 22, height: 1.42, swing: 0.18 },
      speed: 1.12,
    },
    compact: {
      about: 'A short quick collapse where the net drops almost at once and folds into a small tight pile.',
      params: { slip: 0.16, land: 0.56, folds: 4.6, pile: 0.66, height: 1.74, swing: 0.06 },
    },
  },
  build,
  reduced: build,
});
