import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { buildBladeSolid, buildWhetstoneSolid, glintStar, honeBlade, whetstone } from '../../shapes/whetstone-glint.ts';

type Param = 'stroke' | 'arc' | 'glintSize' | 'sparkles' | 'grit' | 'fan' | 'bladeSize' | 'tilt' | 'sheen';

/** Total length of one sharpening pass and its glint, in seconds. */
const DUR = 2;
/** Two back-and-forth strokes across the wet stone. */
const S1_START = 0.18;
const S1_DUR = 0.68;
const S2_START = 0.94;
const S2_DUR = 0.62;
const S1_END = S1_START + S1_DUR;
const S2_END = S2_START + S2_DUR;

/** The blade's local cutting-edge contact point, in its shape uv units (the blade shader inset the geometry by 1.15). */
const CONTACT_X = 0;
const CONTACT_Y = -0.86 / 1.15;
/** Blade half-length and half-height per unit of bladeSize. */
const BLADE_HALF_W = 0.98;
const BLADE_HALF_H = 0.36;
/** Vertical lift so the whetstone bottom rests on y = 0 in grounded Three.js scenes (center shifts identically). */
const LIFT = 0.86;
/** Stone slab centre y and half-size in effect units at intensity 1. */
const STONE_Y = -0.44 + LIFT;
const STONE_HALF_W = 1.6;
const STONE_HALF_H = 0.42;
/** Contact line height on the wet top face and the depth of the arc bow at arc = 1. */
const PATH_Y = -0.2 + LIFT;
const ARC_DEPTH = 0.7;

/** Ease a stroke from rest across its window. */
function strokeEase(t: number, from: number, dur: number): number {
  return ease.inOut(clamp01((t - from) / dur));
}

/** Shared builder: `calm` draws the reduced-motion version, with the blade resting centred and the glint pulsing. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { stroke, arc, glintSize, sparkles, grit, fan, bladeSize, tilt, sheen } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const baseAngle = fx.rand.range(-0.2, 0.2);
  const Lb = BLADE_HALF_W * bladeSize * k;
  const Hb = BLADE_HALF_H * bladeSize * k;
  const rot = -tilt;
  const cs = Math.cos(rot);
  const sn = Math.sin(rot);

  // The stone top contact point for a stroke position s (0 left .. 1 right), with a gentle arc bow.
  const contact = (s: number): Vec2 => [
    (s - 0.5) * stroke * k,
    (PATH_Y - arc * ARC_DEPTH * Math.sin(Math.PI * s)) * k,
  ];
  // Blade quad centre that places its local cutting-edge point on `c`.
  const bladeCenter = (c: Vec2): Vec2 => {
    const lx = CONTACT_X * Lb;
    const ly = CONTACT_Y * Hb;
    return [c[0] - (lx * cs - ly * sn), c[1] - (lx * sn + ly * cs)];
  };

  // Where the blade is across the stone over the play (0 left .. 1 right).
  const strokeS = (t: number): number => {
    if (calm) return 0.5;
    if (t < S1_START) return 0;
    if (t < S1_END) return strokeEase(t, S1_START, S1_DUR);
    if (t < S2_START) return 1;
    if (t < S2_END) return 1 - strokeEase(t, S2_START, S2_DUR);
    return 0;
  };
  // The wet streak reveals with the first pass and stays across the stone.
  const reveal = (t: number): number => {
    if (calm) return 1;
    if (t < S1_START) return 0;
    if (t < S1_END) return strokeEase(t, S1_START, S1_DUR);
    return 1;
  };
  const stage = keys([0, 0], [0.06, 1], [0.88, 1], [1, 0]);

  // ---- 1. The 3D chamfered whetstone block behind its painted wet face, standing on y = 0 in 3D.
  const stoneBack = STONE_Y * k * (2 - Math.sqrt(3));
  const stoneFaceZ = -stoneBack + 0.02 * k;
  const bladeAway = PATH_Y * k * (2 - Math.sqrt(3)) + 0.14 * k;
  const bladeFaceZ = -bladeAway + 0.08 * k;
  const stoneSolid = buildWhetstoneSolid(STONE_HALF_W * 0.88, STONE_HALF_H * 0.78, 0.82);
  const bladeSolid = buildBladeSolid(BLADE_HALF_W * bladeSize * 0.9, BLADE_HALF_H * bladeSize * 0.88);
  const contactZ = (s: number): number => bladeFaceZ + arc * 0.4 * Math.sin(Math.PI * s) * k;
  const meshBase = { variation: 0, spin: 0, drag: 0, gravity: 0, fallback: 'none' as const };
  const bladeMesh = {
    name: 'blade', ...meshBase, geometry: bladeSolid, tilt,
    color: 'primary' as const, color2: 'core' as const, color3: 'accent' as const, rim: 0.34, emissive: 0.06,
  };

  fx.mesh({
    name: 'whetstone', dur: DUR, pos: [0, stoneBack, STONE_Y * k], geometry: stoneSolid, size: k,
    speed: 0, lift: 0, alpha: stage,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.28, emissive: 0.02, ...meshBase,
  });
  fx.shape(whetstone, {
    name: 'whetstone',
    dur: DUR,
    facing: 'upright',
    pos: [0, STONE_Y * k, stoneFaceZ],
    size: [STONE_HALF_W * k, STONE_HALF_H * k],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.05,
    alpha: stage,
    p: { wet: sheen },
  });

  // ---- 2. The wet streak bowing across the wet top face of the 3D stone.
  fx.ribbon({
    name: 'sheen',
    dur: DUR,
    path: (s): Vec3 => {
      const c = contact(s);
      return [c[0], c[1] - 0.1 * k, contactZ(s) - 0.02 * k];
    },
    head: (u) => reveal(u * DUR),
    tail: 0,
    width: (u) => 0.2 * sheen * k * keys([0, 0], [0.06, 1], [0.88, 1], [0.975, 0], [1, 0])(u),
    alpha: keys([0, 1], [0.9, 1], [0.975, 0], [1, 0]),
    taper: (s) => 0.35 + 0.65 * Math.sin(Math.PI * clamp01(s)),
    color: ['primary', 'core', 'primary'],
    glow: 0.55,
  });

  // ---- 3. The 3D honing blade sliding above the wet stone, paired with its shader bevel and sheen band.
  if (calm) {
    const bc = bladeCenter(contact(0.5));
    fx.mesh({ ...bladeMesh, dur: DUR, pos: [bc[0], bladeAway, bc[1]], size: k, speed: 0, lift: 0, alpha: stage });
  } else {
    const addSpan = (t0: number, t1: number, s0: number, s1: number, withStage: boolean): void => {
      const dt = t1 - t0;
      const b0 = bladeCenter(contact(s0));
      const b1 = bladeCenter(contact(s1));
      fx.mesh({
        ...bladeMesh, loop: false, at: t0, dur: dt, pos: [b0[0], bladeAway, b0[1]], size: k,
        speed: (b1[0] - b0[0]) / dt, lift: (b1[1] - b0[1]) / dt,
        alpha: withStage ? (pu) => stage((t0 + pu * dt) / DUR) : 1,
      });
    };
    const e0 = ease.inOut(0.25), e1 = ease.inOut(0.75);
    addSpan(0, S1_START, 0, 0, true);
    addSpan(S1_START, S1_START + S1_DUR * 0.25, 0, e0, false);
    addSpan(S1_START + S1_DUR * 0.25, S1_START + S1_DUR * 0.75, e0, e1, false);
    addSpan(S1_START + S1_DUR * 0.75, S1_END, e1, 1, false);
    addSpan(S1_END, S2_START, 1, 1, false);
    addSpan(S2_START, S2_START + S2_DUR * 0.25, 1, 1 - e0, false);
    addSpan(S2_START + S2_DUR * 0.25, S2_START + S2_DUR * 0.75, 1 - e0, 1 - e1, false);
    addSpan(S2_START + S2_DUR * 0.75, S2_END, 1 - e1, 0, false);
    addSpan(S2_END, DUR, 0, 0, true);
  }
  fx.shape(honeBlade, {
    name: 'blade',
    dur: DUR,
    facing: 'upright',
    pos: (u): Vec3 => {
      const s = strokeS(u * DUR);
      const bc = bladeCenter(contact(s));
      return [bc[0], bc[1], contactZ(s)];
    },
    size: [Lb, Hb],
    rot,
    color: 'primary', color2: 'core', color3: 'accent', glow: 0.18,
    alpha: stage,
    p: { sheen: (u) => -0.35 + 1.1 * strokeS(u * DUR) },
  });

  // ---- 4. The travelling glint star, riding the blade's 3D contact point with the stone.
  const glintQuad = glintSize * 1.45 * k;
  const starP = { stretch: 1.35, sharp: 0.55, streak: 0.9, bloom: 0.8 };
  if (calm) {
    const c = contact(0.5);
    fx.shape(glintStar, {
      name: 'glint',
      dur: DUR,
      facing: 'camera',
      pos: [c[0], c[1], contactZ(0.5) + 0.08 * k],
      size: (u) => glintQuad * keys([0, 0], [0.12, 0.15], [0.3, 1], [0.5, 0.6], [0.7, 1], [0.88, 0.25], [1, 0])(u),
      rot: baseAngle + 0.1,
      color: 'core', color2: 'primary', color3: 'accent', glow: 0.9,
      alpha: keys([0, 0], [0.1, 1], [0.85, 1], [1, 0]),
      p: starP,
    });
  } else {
    for (const pass of [{ at: S1_START, dur: S1_DUR, dir: 1 }, { at: S2_START, dur: S2_DUR, dir: -1 }] as const) {
      fx.shape(glintStar, {
        name: 'glint',
        at: pass.at,
        dur: pass.dur,
        facing: 'camera',
        pos: (u): Vec3 => {
          const s = pass.dir > 0 ? ease.inOut(u) : 1 - ease.inOut(u);
          const c = contact(s);
          return [c[0], c[1], contactZ(s) + 0.08 * k];
        },
        size: (u) => glintQuad * keys([0, 0.06], [0.12, 1], [0.42, 0.82], [0.68, 1.06], [0.88, 0.5], [1, 0])(u),
        rot: (u) => baseAngle + 0.55 * pass.dir * u,
        color: 'core', color2: 'primary', color3: 'accent', glow: 0.9,
        alpha: keys([0, 0], [0.08, 1], [0.84, 1], [1, 0]),
        p: starP,
      });
    }
  }

  // ---- 5. Tiny sparkles lifting off the wet stone in 3D space as the blade passes.
  const sparkleCount = Math.round(sparkles * fx.intensity);
  if (sparkleCount > 0) {
    fx.sprites({
      name: 'sparkles', sprite: 'flare',
      at: calm ? 0.2 : S1_START, emit: calm ? 1.33 : 1.36,
      count: sparkleCount, life: [0.24, 0.44],
      from: { shape: 'line', from: [-stroke * 0.42 * k, PATH_Y * k], to: [stroke * 0.42 * k, PATH_Y * k] },
      depthOffset: (p) => bladeFaceZ + (p.r[3] - 0.5) * 0.72 * k * (0.4 + p.u),
      dir: Math.PI / 2, spread: 1.5, speed: [0.2 * k, 0.6 * k], gravity: -0.4 * k, drag: 1.8,
      size: [0.06 * k, 0.12 * k], sizeOver: keys([0, 0.4], [0.35, 1], [1, 0]),
      alphaOver: fade(0.08, 0.45),
      color: ['core', 'accent', 'primary'], glow: 0.85,
    });
  }

  // ---- 6. Grit sparks spraying off the contact line in 3D depth under gravity.
  const gritCount = Math.round(grit * fx.intensity);
  if (gritCount > 0) {
    if (calm) {
      const c = contact(0.5);
      fx.sprites({
        name: 'grit', sprite: 'spark', at: 0.22, emit: 1.1, count: gritCount,
        life: [0.18, 0.34], from: { shape: 'point', at: [c[0], c[1] + 0.02 * k] },
        depthOffset: (p) => bladeFaceZ + (p.r[3] - 0.45) * 0.9 * k * p.u,
        dir: Math.PI / 2, spread: fan, speed: [0.8 * k, 2.1 * k], gravity: 6.5 * k, drag: 1,
        size: [0.035 * k, 0.07 * k], aspect: [1.5, 2.6], rot: 'velocity',
        sizeOver: keys([0, 1], [0.85, 1], [1, 0]), alphaOver: fade(0.08, 0.4),
        color: ['core', 'accent', 'primary'], glow: 0.9,
      });
    } else {
      const per = Math.max(1, Math.round(gritCount / 2));
      for (const pass of [{ at: S1_START, dur: S1_DUR, dir: 1 }, { at: S2_START, dur: S2_DUR, dir: -1 }] as const) {
        const a = contact(pass.dir > 0 ? 0 : 1);
        const b = contact(pass.dir > 0 ? 1 : 0);
        fx.sprites({
          name: 'grit', sprite: 'spark', at: pass.at, emit: pass.dur * 0.94, count: per,
          life: [0.18, 0.36],
          from: { shape: 'line', from: [a[0], a[1] + 0.02 * k], to: [b[0], b[1] + 0.02 * k] },
          depthOffset: (p) => bladeFaceZ + (p.r[3] - 0.45) * 1.1 * k * p.u,
          dir: Math.PI / 2 + 0.16 * pass.dir, spread: fan,
          speed: [0.9 * k, 2.4 * k], gravity: 6.5 * k, drag: 1,
          size: [0.035 * k, 0.07 * k], aspect: [1.5, 2.8], rot: 'velocity',
          sizeOver: keys([0, 1], [0.85, 1], [1, 0]), alphaOver: fade(0.08, 0.4),
          color: ['core', 'accent', 'primary'], glow: 0.9,
        });
      }
    }
  }

  // ---- 7. Wet stone hiss and bright steel sparkle on each stroke.
  if (calm) {
    fx.sound('hiss', { at: 0.2, volume: 0.5, pitch: 1 });
    fx.sound('sparkle', { at: 0.72, volume: 0.42, pitch: 1.3 });
  } else {
    fx.sound('hiss', { at: S1_START, volume: 0.45, pitch: 1.05 });
    fx.sound('sparkle', { at: S1_START + 0.32, volume: 0.4, pitch: 1.3 });
    fx.sound('hiss', { at: S2_START, volume: 0.45, pitch: 0.95 });
    fx.sound('sparkle', { at: S2_START + 0.3, volume: 0.4, pitch: 1.4 });
  }
}

export default defineEffect({
  id: 'ambient.whetstone-glint',
  title: 'Blade glint across whetstone',
  category: 'ambient',
  use: 'Play over a sharpening bench when a blade is drawn along a wet whetstone and a bright glint travels with its edge.',
  find: {
    en: ['blade glints across whetstone', 'blade glint across whetstone', 'whetstone blade glint', 'blade honing glint', 'knife sharpening sheen', 'steel glint on whetstone'],
    zh: ['刀刃在磨刀石上滑动闪光', '磨刀石上的刀刃寒光', '磨刀石反光', '刀刃磨石闪光'],
  },
  events: ['ui.ready'],
  timing: 'once',
  duration: DUR,
  extent: 1.65,
  extentMax: 2.1,
  center: [0, -0.18 + LIFT],
  kind: 'glints',
  objects: ['whetstone', 'blade'],
  source: 'timber-planer-shaving-curl/night-lamp-iron-sharpening-ritual',
  params: {
    stroke: { default: 1, min: 0.7, max: 1.3, about: 'How far the blade slides across the stone in a pass, in units.' },
    arc: { default: 0.1, min: 0, max: 0.22, about: 'Bow of the stroke across the wet face of the stone, in units; 0 for a straight pass.' },
    glintSize: { default: 0.5, min: 0.3, max: 0.64, about: 'Reach of the travelling glint star, in units at its peak.' },
    sparkles: { default: 10, min: 0, max: 18, about: 'Small sparkles lifting off the stone as the blade passes; 0 for none.' },
    grit: { default: 20, min: 0, max: 36, about: 'Grit sparks thrown off the contact line; 0 for none.' },
    fan: { default: 0.85, min: 0.35, max: 1.4, about: 'Spread angle of the grit sparks, in radians.' },
    bladeSize: { default: 1, min: 0.75, max: 1.35, about: 'Scale of the blade prop.' },
    tilt: { default: 0.2, min: 0, max: 0.42, about: 'How far the blade handle rises off the stone, in radians.' },
    sheen: { default: 0.65, min: 0, max: 1, about: 'Brightness and width of the wet streak left on the stone; 0 for none.' },
  },
  variants: {
    coarseGrit: {
      about: 'A gritty coarse stone kicking up a hot orange fan of grit with only a thin wet streak.',
      colors: ['#9bb0c4', '#4a4f5c', '#ffb347', '#fff1c9'],
      params: { grit: 34, fan: 1.25, sheen: 0.25, glintSize: 0.36, sparkles: 4, stroke: 0.75 },
    },
    finePolish: {
      about: 'A slow gentle polish on a flooded stone: a wide wet streak, a large calm glint and few sparks.',
      speed: 0.8,
      colors: ['#bfe6ff', '#39506b', '#7fd9ff', '#f4fdff'],
      params: { stroke: 0.8, arc: 0.16, glintSize: 0.6, grit: 5, fan: 0.45, sheen: 1, sparkles: 15, tilt: 0.14, bladeSize: 1.05 },
    },
    hungrySteel: {
      about: 'A broad heavy blade swept in a long arc across the full stone, throwing a wide fan of grit.',
      colors: ['#d8c8a8', '#5b5342', '#f0a35e', '#fff5d8'],
      params: { stroke: 1.2, arc: 0.2, bladeSize: 1.32, tilt: 0.34, glintSize: 0.56, grit: 26, fan: 1.1, sheen: 0.55, sparkles: 9 },
    },
    quickHone: {
      about: 'A brisk short pass: a slim blade, a small tight glint and a quick burst of sparks.',
      speed: 1.4,
      params: { stroke: 0.72, arc: 0.04, bladeSize: 0.8, tilt: 0.12, glintSize: 0.36, grit: 20, fan: 0.55, sheen: 0.4, sparkles: 5 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
