import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Rgb, Role, Vec3 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { weakPointFlash, weakPointMark, weakPointRing } from '../../shapes/weak-point.ts';

type Param = 'ringSize' | 'ringWidth' | 'lineSpan' | 'sparks' | 'sparkSpeed' | 'glints' | 'ticks' | 'markSize';

const DURATION = 0.6;
const lum = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** Shared builder for normal and reduced-motion versions. */
function make(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const R = fx.p.ringSize * k;
  const ringW = fx.p.ringWidth * (1 + 0.16 * (chunk - 1));
  const span = fx.p.lineSpan * k;
  const sparkCount = fx.p.sparks;
  const sparkSpeed = fx.p.sparkSpeed;
  const glintCount = fx.p.glints;
  const tickScale = fx.p.ticks;
  const markScale = fx.p.markSize;

  const recoloured = fx.recoloured();
  const flashRecoloured = recoloured || fx.recoloured('flash');
  const ringsRecoloured = recoloured || fx.recoloured('rings');
  const markRecoloured = recoloured || fx.recoloured('mark');
  const sparksRecoloured = recoloured || fx.recoloured('sparkles');
  const glintsRecoloured = recoloured || fx.recoloured('glints');

  // Avoid putting a deep-ink `core` (e.g. neon on light backdrop) inside the warm red/gold flash and rings.
  const hot: Role = recoloured || lum(fx.look.rgb.core) > lum(fx.look.rgb.gold) ? 'core' : 'gold';

  // ---- 1. Gold sparkle spray & star glints (drawn behind rings and pinpoint mark so pixel/toon targets stay crisp).
  if (sparkCount >= 1) {
    const sp = sparkSpeed * (0.72 + 0.28 * (R / 1.15));
    fx.sprites({
      name: 'sparkles',
      sprite: 'spark',
      at: 0.045,
      count: sparkCount * n,
      emit: 0.07,
      life: [0.22, 0.4],
      from: { shape: 'ring', r: 0.24 * R },
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.24 * R }, tilt: 0.3 },
      depthOffset: p => (p.r[3] - 0.5) * 0.6 * (0.3 + 0.7 * p.u),
      spread: 0.45,
      speed: calm ? [1.8 * sp, 3.8 * sp] : [3.8 * sp, 8.6 * sp],
      drag: 4.8,
      gravity: 3.4,
      size: flat ? [0.04, 0.068] : [0.052, 0.088],
      aspect: flat ? [1.7, 2.9] : [2.4, 4.3],
      sizeOver: pix
        ? keys([0, 0.7], [0.12, 1], [0.74, 0.75], [1, 0])
        : keys([0, 0.65], [0.12, 1], [0.74, 0.65], [1, 0]),
      alphaOver: flat ? keys([0, 1], [0.85, 1], [1, 0]) : fall(0.35),
      color: sparksRecoloured ? ['core', 'secondary', 'accent'] : [hot, 'gold', 'gold'],
      glow: flat ? 0 : 1,
    });
  }

  if (glintCount >= 1) {
    const sp = sparkSpeed * (0.75 + 0.25 * (R / 1.15));
    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      at: 0.065,
      count: glintCount * n,
      emit: 0.085,
      life: [0.22, 0.42],
      from: { shape: 'ring', r: 0.34 * R },
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.34 * R }, tilt: 0.35 },
      depthOffset: p => (p.r[3] - 0.5) * 0.7 * (0.3 + 0.7 * p.u),
      spread: 0.6,
      speed: calm ? [0.9 * sp, 2.0 * sp] : [1.8 * sp, 4.2 * sp],
      drag: 4.2,
      gravity: -0.9,
      size: flat ? [0.062, 0.105] : [0.09, 0.16],
      sizeOver: keys([0, 0.3], [0.2, 1], [0.74, 0.75], [1, 0]),
      rot: [0, TAU],
      spin: calm ? [-1, 1] : [-4, 4],
      alphaOver: flat ? keys([0, 1], [0.85, 1], [1, 0]) : fade(0.08, 0.38),
      color: glintsRecoloured ? ['core', 'secondary', 'accent'] : [hot, 'gold'],
      glow: flat ? 0 : 0.95,
    });
  }

  // ---- 2. Faint precision target mark lingering at the point until 0.6 s.
  const markQuad = 0.66 * R * markScale;
  const markW = pix ? 0.125 : flat ? 0.1 : 0.085;
  fx.shape(weakPointMark, {
    name: 'mark',
    at: 0.1,
    dur: 0.48,
    pos: (u: number): Vec3 => [0, 0, 0.26 - 0.10 * ease.outCubic(u)],
    facing: [0, 0.43, 0.9],
    size: markQuad,
    color: 'bad',
    color2: hot,
    color3: markRecoloured ? 'secondary' : 'accent',
    alpha: flat ? 1 : keys([0, 0], [0.12, 0.76], [0.64, 0.44], [1, 0]),
    glow: flat ? 0 : 0.6,
    p: {
      radius: flat
        ? keys([0, 0.48], [0.76, 0.44], [0.94, 0.12], [1, 0])
        : ramp(0.48, 0.42, ease.out),
      width: flat
        ? keys([0, markW], [0.76, markW * 0.88], [0.93, 0], [1, 0])
        : markW,
      dot: flat
        ? keys([0, 0.15], [0.76, 0.12], [0.93, 0], [1, 0])
        : ramp(0.15, 0.08, ease.out),
      bloom: soft ? 0.55 : 0,
      altTick: markRecoloured ? 1 : 0,
    },
  });

  // ---- 3. Three concentric target rings in the bad role snapping inward one after another onto the point.
  const ringDefs: readonly { at: number; dur: number; scale: number; r0: number; r1: number; rot: number; tick: number; c3: 'secondary' | 'accent'; useAlt: boolean; z0: number; z1: number; face: Vec3 }[] = [
    { at: 0.0, dur: 0.24, scale: 1.18, r0: 0.9, r1: 0.22, rot: 0, tick: 0.15, c3: 'secondary', useAlt: false, z0: -0.32, z1: -0.08, face: [-0.44, 0.38, 0.81] },
    { at: 0.048, dur: 0.24, scale: 0.96, r0: 0.86, r1: 0.18, rot: Math.PI / 4, tick: 0.12, c3: 'secondary', useAlt: true, z0: -0.06, z1: 0.04, face: [0, 0.43, 0.9] },
    { at: 0.096, dur: 0.24, scale: 0.76, r0: 0.82, r1: 0.12, rot: 0, tick: 0.09, c3: 'accent', useAlt: true, z0: 0.24, z1: 0.12, face: [0.32, 0.52, 0.79] },
  ];
  for (let i = 0; i < ringDefs.length; i += 1) {
    const rd = ringDefs[i]!;
    const r0 = calm ? rd.r0 * 0.84 : rd.r0;
    const wPeak = ringW * (1.06 - i * 0.08);
    fx.shape(weakPointRing, {
      name: 'rings',
      at: rd.at,
      dur: calm ? rd.dur + 0.04 : rd.dur,
      pos: (u: number): Vec3 => [0, 0, rd.z0 + (rd.z1 - rd.z0) * ease.outCubic(u)],
      facing: rd.face,
      size: R * rd.scale,
      rot: rd.rot,
      color: 'bad',
      color2: hot,
      color3: rd.c3,
      alpha: flat ? 1 : keys([0, 0.25], [0.14, 1], [0.78, 0.92], [1, 0]),
      glow: flat ? 0 : 0.75,
      p: {
        radius: ramp(r0, rd.r1, ease.outCubic),
        width: flat
          ? keys([0, wPeak * 0.85], [0.12, wPeak], [0.82, wPeak * 0.85], [0.94, 0], [1, 0])
          : keys([0, wPeak * 0.85], [0.14, wPeak], [0.78, wPeak * 0.75], [1, 0]),
        ticks: rd.tick * tickScale,
        bloom: soft ? 0.75 : 0,
        mixC2: ringsRecoloured && rd.useAlt ? 1 : 0,
      },
    });
  }

  // ---- 4. Tight optical starburst that opens on contact and narrows swiftly to a thin horizontal line within 0.15 s.
  const flashQuad = span * 1.16;
  const flashDur = calm ? 0.19 : 0.15;
  if (soft && !calm) {
    fx.shape(glow, {
      name: 'flash',
      at: 0,
      dur: 0.13,
      pos: [0, 0, 0.04],
      size: 0.7 * R,
      color: 'bad',
      color2: hot,
      alpha: ramp(0.7, 0, ease.out),
      glow: 1,
      p: { power: 2.0 },
    });
  }
  fx.shape(weakPointFlash, {
    name: 'flash',
    at: 0,
    dur: flashDur,
    pos: (u: number): Vec3 => [0, 0, 0.18 - 0.07 * ease.outCubic(u)],
    facing: [0, 0.43, 0.9],
    size: flashQuad,
    color: 'gold',
    color2: hot,
    color3: 'accent',
    alpha: flat ? 1 : fall(0.68, ease.out),
    glow: flat ? 0 : 1,
    p: {
      span: ramp(calm ? 0.52 : 0.48, 0.88, ease.outExpo),
      height: calm
        ? ramp(0.16, 0.01, ease.outCubic)
        : keys([0, 0.62], [0.16, 0.54], [0.46, 0.04], [1, 0.01]),
      diag: calm ? 0 : keys([0, 0.42], [0.15, 0.34], [0.4, 0], [1, 0]),
      thick: flat
        ? keys([0, 0.115], [0.2, 0.095], [0.78, 0.06], [0.95, 0], [1, 0])
        : keys([0, 0.1], [0.2, 0.085], [0.78, 0.042], [1, 0]),
      coreR: calm
        ? keys([0, 0.1], [0.65, 0.06], [1, 0])
        : keys([0, 0.18], [0.2, 0.12], [0.6, 0.04], [1, 0]),
      bloom: soft ? 1 : 0,
      altMix: flashRecoloured ? 0.7 : 0,
    },
  });

  // ---- 5. Light, medium hit-stop feel and precision sounds.
  fx.light({
    name: 'light',
    at: 0,
    dur: 0.25,
    color: 'bad',
    intensity: calm ? keys([0, 0.75], [0.22, 0.5], [1, 0]) : keys([0, 2.0], [0.22, 0.9], [1, 0]),
    radius: 3.0 * R,
  });
  fx.feel(calm ? { hitstop: 55 } : { shake: 0.2, hitstop: 75, zoom: 0.035 });
  fx.sound('hit', { at: 0, volume: 0.95, pitch: 1.25 });
  fx.sound('sparkle', { at: 0.055, volume: 0.6, pitch: 1.3 });
}

export default defineEffect({
  id: 'impact.weak-point',
  title: 'Weak point hit',
  category: 'impact',
  use: 'A precise hit strikes a glowing weak spot such as a boss eye, armour crack or core. Place directly on the weak point on contact.',
  find: {
    en: ['weak point', 'weak spot', 'precision hit', 'boss eye', 'crit spot', 'headshot', 'armour crack', 'target hit', 'bulls-eye'],
    zh: ['弱点命中', '弱点击破', '精准打击', '要害命中', '暴击点', '破甲'],
  },
  events: ['hit.crit'],
  timing: 'once',
  duration: DURATION,
  extent: 1.75,
  extentMax: 3.4,
  source: 'weapon-impacts/weak-point-flash',
  params: {
    ringSize: { default: 1.15, min: 0.55, max: 2.1, about: 'Outer radius of the three concentric locking target rings in units.' },
    ringWidth: { default: 0.085, min: 0.045, max: 0.16, about: 'Stroke thickness of the closing target rings, as a share of ring radius.' },
    lineSpan: { default: 1.25, min: 0.6, max: 2.2, about: 'Half-length of the thin horizontal flash line the starburst narrows into, in units.' },
    sparks: { default: 14, min: 0, max: 36, about: 'Number of gold sparks sprayed out after the rings snap in; 0 for none.' },
    sparkSpeed: { default: 1.0, min: 0.5, max: 1.75, about: 'How fast and far the gold sparkle spray shoots outward, as a share of normal speed.' },
    glints: { default: 6, min: 0, max: 16, about: 'Number of twinkling star glints popping around the struck spot; 0 for none.' },
    ticks: { default: 1.0, min: 0, max: 1.8, about: 'Length of the crosshair alignment ticks on the closing target rings; 0 leaves plain rings.' },
    markSize: { default: 1.0, min: 0.45, max: 1.8, about: 'Size of the pinpoint target mark that lingers until the end.' },
  },
  variants: {
    sniper: {
      about: 'A razor-sharp headshot ping: tight amber-red rings, an extra-long horizontal glint line and fast fine sparks.',
      colors: ['#ff3b30', '#ff9f1c', '#fff3a8'],
      params: { ringSize: 0.85, ringWidth: 0.06, lineSpan: 2.0, sparks: 20, sparkSpeed: 1.45, ticks: 1.5 },
    },
    bossCore: {
      about: 'A heavy boss weak-spot break: wide thick crimson rings, a bold lingering mark and a rich shower of gold sparks.',
      params: { ringSize: 1.85, ringWidth: 0.135, lineSpan: 1.8, sparks: 32, glints: 14, markSize: 1.55 },
      shake: 1.5,
      hitstop: 1.35,
      volume: 1.2,
    },
    armorCrack: {
      about: 'An icy cyan chink-in-the-armour pierce with brisk speed, minimal ticks and no lingering target mark.',
      colors: ['#38e8ff', '#5b7cff', '#e6ffff'],
      speed: 1.25,
      params: { ringSize: 0.95, ticks: 0.3, sparks: 18, glints: 4 },
      parts: { mark: { off: true } },
    },
    arcaneEye: {
      about: 'A mystic violet weak-spot strike with wide slow-locking rings, abundant star glints and no spark spray.',
      colors: ['#c04dff', '#5d2dff', '#ff70e0'],
      speed: 0.8,
      params: { ringSize: 1.45, glints: 16, markSize: 1.3 },
      parts: { sparkles: { off: true } },
    },
    clean: {
      about: 'A compact tactical ping with plain tickless rings and restrained sparks for dense bullet-hell readability.',
      scale: 0.8,
      params: { ringSize: 0.8, ticks: 0, sparks: 8, glints: 3, markSize: 0.7 },
      volume: 0.7,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
