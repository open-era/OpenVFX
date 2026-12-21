import { clamp01, defineEffect, ease, keys, lerp } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

type Pt = readonly [number, number];
/** Seconds the blade takes to sweep its arc. */
const SWING = 0.44;
/** Whole play length: the cut, the reeds falling and settling, then a clean fade. */
const DUR = 1.15;
/** Starting height of the hand above the floor, in effect units at intensity 1. */
const CUT_H = 0.6;
/** Height of the hand's arch at the middle of the swing. */
const ARCH = 0.18;
/** Reed ribbon width at the stalk, before its taper profile. */
const REED_W = 0.095;

/** Centreline of the crescent blade, from the heel at the handle to the hook at the tip, as [radial, up]. */
const BLADE_PATH: readonly Pt[] = [
  [0.067, 0.0], [0.235, 0.0134], [0.403, 0.047], [0.571, 0.0986], [0.706, 0.162], [0.806, 0.224], [0.885, 0.274],
];
/** Blade tip in local [radial, up], where the crescent ends. */
const TIP_X = 0.885;
const TIP_Z = 0.274;

function bladeCurve(t: number): Pt {
  const f = t * (BLADE_PATH.length - 1);
  const i = Math.min(BLADE_PATH.length - 2, Math.max(0, Math.floor(f)));
  const u = f - i;
  const p0 = BLADE_PATH[Math.max(0, i - 1)]!;
  const p1 = BLADE_PATH[i]!;
  const p2 = BLADE_PATH[i + 1]!;
  const p3 = BLADE_PATH[Math.min(BLADE_PATH.length - 1, i + 2)]!;
  const cr = (a: number, b: number, c: number, d: number): number =>
    0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
  return [cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])];
}

/** Outline of the sickle blade: a broad convex spine and a thinner cutting edge on the leading side. */
function bladeOutline(): Pt[] {
  const N = 8;
  const spine: Pt[] = [];
  const edge: Pt[] = [];
  for (let i = 0; i <= N; i += 1) {
    const t = i / N;
    const c = bladeCurve(t);
    const c0 = bladeCurve(Math.max(0, t - 0.02));
    const c1 = bladeCurve(Math.min(1, t + 0.02));
    const tx = c1[0] - c0[0];
    const ty = c1[1] - c0[1];
    const len = Math.hypot(tx, ty) || 1;
    const nx = -ty / len;
    const ny = tx / len;
    const wOut = i === N ? 0 : 0.15 * Math.pow(Math.max(0, Math.sin(Math.PI * (0.18 + 0.82 * t))), 0.8);
    const wIn = i === N ? 0 : (0.013 + 0.047 * Math.sin(Math.PI * t)) * (1 - t ** 6);
    spine.push([c[0] - nx * wOut, c[1] - ny * wOut]);
    edge.push([c[0] + nx * wIn, c[1] + ny * wIn]);
  }
  edge.pop();
  return [...spine, ...edge.reverse()];
}

const HANDLE_OUTLINE: readonly Pt[] = [
  [-0.24, -0.03], [-0.22, -0.048], [-0.07, -0.051], [0.03, -0.044], [0.075, -0.024],
  [0.075, 0.024], [0.03, 0.044], [-0.07, 0.051], [-0.22, 0.048], [-0.24, 0.03],
];

const BLADE_GEOMETRY = { kind: 'extrude', outline: bladeOutline(), depth: 0.07 } as const;
const HANDLE_GEOMETRY = { kind: 'extrude', outline: HANDLE_OUTLINE, depth: 0.085 } as const;

interface Reed {
  bx: number;
  bz: number;
  h: number;
  leanX: number;
  leanZ: number;
  curveX: number;
  curveZ: number;
  cutT: number;
  fallDur: number;
  fdx: number;
  fdz: number;
  slide: number;
  phase: number;
  plume: number;
  waveAmp: number;
}

/** Reed stalk width profile along s (0 at the ground, 1 at the tip): slim stalk and a feathered plume. */
function reedTaper(plume: number): (s: number) => number {
  return (s: number): number => {
    const stalk = 0.62 + 0.1 * s;
    const bulge = 1.38 * plume * Math.exp(-(((s - 0.84) / 0.075) ** 2));
    const tip = s > 0.95 ? Math.max(0.12, 1 - (s - 0.95) / 0.05) : 1;
    return (stalk + bulge) * tip;
  };
}

export default defineEffect({
  id: 'nature.sickle-reeds-arc',
  title: 'Sickle reaping reeds',
  category: 'nature',
  use: 'A reaper swings a sickle through a clump of reeds: the blade sweeps an arc, the stalks are cut and fall away with chaff. Place it at the reeds to be cut.',
  find: {
    en: ['sickle cuts reeds in arc', 'reaping reeds', 'sickle swing', 'cut grass arc', 'harvest reeds', 'scythe sweep', 'mow reeds'],
    zh: ['镰刀割芦苇', '挥镰割草', '收割芦苇', '镰刀弧线', '割倒草丛'],
  },
  events: ['attack.slash', 'attack.melee', 'hit.light'],
  timing: 'once',
  duration: DUR,
  extent: 2.1,
  extentMax: 2.9,
  center: [-0.1, 0.9],
  kind: 'sweep',
  objects: ['sickle', 'reeds'],
  params: {
    reach: { default: 1, min: 0.75, max: 1.25, about: 'Reach of the sickle and radius of the swing arc in units; the reed clump spreads with it.' },
    sweep: { default: 2.1, min: 1.1, max: 2.6, about: 'Angle in radians the blade sweeps through the reeds; a wider sweep cuts a wider clump.' },
    count: { default: 6, min: 3, max: 8, about: 'Number of reeds standing in the clump.' },
    height: { default: 1.7, min: 1.3, max: 2.05, about: 'Height of the reeds in the clump, in units.' },
    arcWidth: { default: 0.2, min: 0.08, max: 0.26, about: 'Thickness of the bright arc left behind the swinging blade.' },
    fling: { default: 1, min: 0.55, max: 1.35, about: 'How fast the cut reeds fall and how far the clippings are thrown.' },
    chaff: { default: 18, min: 8, max: 26, about: 'Number of loose leaf bits and chaff thrown from the cut reeds.' },
    sway: { default: 0.1, min: 0.02, max: 0.22, about: 'Side-to-side sway of the standing reeds before the blade reaches them.' },
  },
  variants: {
    heavy: {
      about: 'A heavy broad swing: taller, denser reeds fall far with a thick bright arc and plenty of chaff.',
      scale: 1.16, speed: 0.82, params: { reach: 1.15, sweep: 2.4, count: 8, height: 1.95, arcWidth: 0.24, fling: 1.3, chaff: 26, sway: 0.1 },
    },
    quick: {
      about: 'A small, fast flick: a short tight arc cuts a few short reeds and only a scatter of chaff.',
      speed: 1.45, params: { reach: 0.85, sweep: 1.3, count: 4, height: 1.4, arcWidth: 0.1, fling: 1, chaff: 9, sway: 0.06 },
    },
    golden: {
      about: 'Ripe golden reeds sway and fall in a gentle, wide sweep.',
      colors: ['#e8b64c', '#9c6b1f', '#fff1b8'], speed: 0.85, params: { sweep: 1.7, height: 1.95, sway: 0.2, chaff: 22, reach: 1 },
    },
    moonlit: {
      about: 'A pale cool blade sweeps tall silver reeds with no ground shadow beneath them.',
      colors: ['#9fd8ff', '#2a5f9e', '#e8fbff'], params: { sweep: 2.4, arcWidth: 0.2, height: 1.9 },
      parts: { shadow: { off: true } },
    },
  },
  build(fx) {
    const { reach, sweep, count, height, arcWidth, fling, chaff, sway } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const reachS = reach * k;
    const heightS = height * k;
    const cutH = CUT_H * k;
    const arcW = arcWidth * k;
    const shadowOwn = fx.recoloured('shadow');
    const swayAmp = sway * k * (fx.reduced ? 0.25 : 1);

    // The swing: the hand travels from right to left in an arch, across the clump and a little toward the viewer,
    // while the blade turns in the vertical plane from a level hook to one scooped upward.
    const clumpHalf = 0.3 * sweep * reachS;
    const tipStart = -(clumpHalf + 0.22 * reachS);
    const tipEnd = clumpHalf + 0.12 * reachS;
    const b0 = 0.152 * sweep;
    const b1 = -0.176 * sweep;
    /** Blade-plane components of a blade point (lx, lz) turned by b: radial along the swing and up. */
    const bladeX = (lx: number, lz: number, b: number): number => lx * Math.cos(b) + lz * Math.sin(b);
    const bladeY = (lx: number, lz: number, b: number): number => -lx * Math.sin(b) + lz * Math.cos(b);
    const travelZ = 0.26 * reachS;
    let travelX = tipEnd - tipStart;
    let theta = 0;
    let rX = 1;
    let rZ = 0;
    let handX0 = tipStart;
    for (let it = 0; it < 3; it += 1) {
      theta = Math.atan2(-travelZ, travelX);
      rX = Math.cos(theta);
      rZ = -Math.sin(theta);
      const tx0 = rX * bladeX(TIP_X, TIP_Z, b0);
      const tx1 = rX * bladeX(TIP_X, TIP_Z, b1);
      handX0 = tipStart - tx0 * reachS;
      travelX = (tipEnd - tipStart) - (tx1 - tx0) * reachS;
    }
    const dx = Math.cos(theta);
    const dy = Math.sin(theta);
    const dist = Math.hypot(travelX, travelZ);
    const speed = dist / SWING;
    const gravity = (8 * ARCH * k) / (SWING * SWING);
    const lift = (gravity * SWING) / 2;
    const away0 = 0.13 * reachS;
    const swingB = (t: number): number => lerp(b0, b1, ease.inOut(clamp01(t / SWING)));
    const handAt = (t: number): [number, number, number] => [
      handX0 + dx * speed * t,
      cutH + lift * t - 0.5 * gravity * t * t,
      -(away0 + dy * speed * t),
    ];
    const onBlade = (lx: number, lz: number, t: number): [number, number, number] => {
      const h = handAt(t);
      const b = swingB(t);
      const rad = bladeX(lx, lz, b);
      return [h[0] + rX * rad * reachS, h[1] + bladeY(lx, lz, b) * reachS, h[2] + rZ * rad * reachS];
    };

    // The solid sickle: a crescent blade and a grip cut from flat outlines, swung as one solid prop.
    const meshPos: readonly [number, number, number] = [handX0, away0, cutH];
    const swingAlpha = keys([0, 0.2], [0.06, 1], [0.7, 1], [1, 0]);
    const swingTilt = (u: number): number => swingB(u * SWING);
    fx.mesh({
      name: 'sickle', geometry: BLADE_GEOMETRY, size: reachS, pos: meshPos, variation: 0, dur: SWING,
      rot: theta, tilt: swingTilt, speed, lift, gravity, alpha: swingAlpha,
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.85, emissive: 0.5, fallback: 'none',
    });
    fx.mesh({
      name: 'sickle', geometry: HANDLE_GEOMETRY, size: reachS, pos: meshPos, variation: 0, dur: SWING,
      rot: theta, tilt: swingTilt, speed, lift, gravity, alpha: swingAlpha,
      color: 'accent', color2: 'secondary', color3: 'core', rim: 0.35, emissive: 0.08, fallback: 'none',
    });

    // The bright arc: a band laid along the blade's own 3D path, trailing behind it.
    const arcDur = 0.8;
    fx.ribbon({
      name: 'arc', at: 0, dur: arcDur, segments: 30,
      head: (u) => clamp01((u * arcDur) / SWING),
      tail: (u) => clamp01((u * arcDur - 0.36) / SWING),
      width: (u) => arcW * keys([0, 0.25], [0.22, 1], [0.55, 0.85], [0.68, 0.25], [0.76, 0], [1, 0])(u),
      alpha: keys([0, 1], [0.5, 1], [0.66, 0.45], [0.76, 0], [1, 0]),
      path: (s) => {
        const p = onBlade(0.62, 0.13, s * SWING);
        return [p[0], 0.866 * p[1] - 0.5 * p[2] + 0.02, p[2]];
      },
      color: ['secondary', 'primary', 'core'], glow: 1,
    });

    // The reed clump: a 3D thicket standing on the ground, cut from right to left as the blade passes.
    const n = Math.max(1, Math.round(count));
    const reeds: Reed[] = [];
    for (let j = 0; j < n; j += 1) {
      const frac = (j + 0.5) / n;
      const x = lerp(-clumpHalf, clumpHalf, frac) + fx.rand.range(-0.05, 0.05) * reachS;
      const prog = clamp01((x - tipStart) / (tipEnd - tipStart));
      const z = lerp(-0.13, 0.13, prog) * reachS + fx.rand.range(-0.24, 0.24) * reachS;
      const h = heightS * fx.rand.range(0.8, 1.06);
      const fdx0 = 0.85 + fx.rand.range(0, 0.35);
      const fdz0 = fx.rand.range(-0.5, 0.5);
      const fl = Math.hypot(fdx0, fdz0) || 1;
      reeds.push({
        bx: x, bz: z, h,
        leanX: fx.rand.range(-0.14, 0.14) * k,
        leanZ: fx.rand.range(-0.12, 0.12) * k,
        curveX: fx.rand.range(-0.09, 0.09) * k,
        curveZ: fx.rand.range(-0.08, 0.08) * k,
        cutT: clamp01(prog) * SWING * 0.94,
        fallDur: fx.rand.range(0.34, 0.44) / Math.sqrt(fling),
        fdx: fdx0 / fl,
        fdz: fdz0 / fl,
        slide: fx.rand.range(0.03, 0.12) * fling * k,
        phase: fx.rand.range(0, Math.PI * 2),
        plume: fx.rand.range(0.82, 1.2),
        waveAmp: fx.rand.range(0.55, 1.1),
      });
    }
    const baseY = 0.02;
    const reedW = REED_W * k;
    const reedAlpha = keys([0, 1], [0.62, 1], [0.76, 0], [1, 0]);
    const reedWidth = (u: number): number => reedW * (1 - ease.in(clamp01((u - 0.66) / 0.12)));
    for (const d of reeds) {
      const standing = (s: number, t: number): [number, number, number] => {
        const waveX = swayAmp * Math.sin(t * 2.2 + d.phase) * d.waveAmp;
        const waveZ = swayAmp * 0.45 * Math.sin(t * 1.7 + d.phase + 1.3) * d.waveAmp;
        const s1 = Math.pow(s, 1.45);
        const s2 = Math.pow(s, 1.8);
        return [
          d.bx + d.leanX * s1 + d.curveX * s2 + waveX * s2,
          baseY + d.h * s * (1 - 0.04 * s),
          d.bz + d.leanZ * s1 + d.curveZ * s2 + waveZ * s2,
        ];
      };
      const reedPos = (s: number, t: number): [number, number, number] => {
        const tau = Math.max(0, t - d.cutT);
        if (tau <= 0) return standing(s, t);
        const c0 = standing(s, d.cutT);
        const f = clamp01(tau / d.fallDur);
        let g = ease.inOut(f);
        if (tau > d.fallDur) g += 0.05 * Math.sin((tau - d.fallDur) * 15) * Math.exp(-(tau - d.fallDur) * 8);
        // The felled reed bends over in the blade's direction: a curved stalk drooping toward the ground.
        const hx = d.h * (0.86 * s - 0.22 * s * s) * g;
        const slide = d.slide * ease.outCubic(f);
        const sx = c0[0] - d.bx;
        const sz = c0[2] - d.bz;
        // Height blends from the standing stalk (slightly bowed) to the fallen droop as g goes 0 to 1.
        const hy = d.h * s * ((1 - 0.04 * s) * (1 - g) + (0.55 - 0.49 * s) * g);
        return [
          d.bx + slide * d.fdx + (1 - g) * sx + hx * d.fdx,
          Math.max(baseY, baseY + hy),
          d.bz + slide * d.fdz + (1 - g) * sz + hx * d.fdz,
        ];
      };
      fx.ribbon({
        name: 'reeds', at: 0, dur: DUR, segments: 24,
        width: reedWidth, alpha: reedAlpha, taper: reedTaper(d.plume),
        path: (s, u) => reedPos(s, u * DUR),
        color: ['secondary', 'primary', 'accent'], glow: 0.12,
      });
    }

    // Loose chaff and leaf bits flung up and to the side as the blade cuts through the clump.
    fx.field({
      name: 'clippings', sprite: 'petal', count: Math.round(chaff * fx.intensity),
      at: 0.01, emit: SWING * 0.9, life: [0.44, 0.7],
      from3d: { shape: 'box', w: (clumpHalf * 2 + 0.3 * reachS), h: 0.5 * k, d: 0.55 * reachS, at: [0, cutH + 0.18 * k, 0.02 * reachS] },
      dir: 0.69, spread: 1.1, tilt: 0.42,
      speed: [0.9 * fling * k, 2.6 * fling * k],
      gravity: 1.9, drag: 1.5, spin: [-7, 7],
      size: [0.055 * k, 0.12 * k], aspect: [1.6, 2.8],
      sizeOver: keys([0, 0.55], [0.16, 1], [0.72, 0.85], [1, 0]),
      alphaOver: keys([0, 1], [0.65, 1], [1, 0]),
      color: ['accent', 'primary', 'secondary'], glow: 0.15,
    });

    // Contact shadow on the floor under the clump.
    const shadowW = clumpHalf + 0.3 * reachS;
    fx.shape(disc, {
      name: 'shadow', space: 'ground', pos: [0, -0.04 * reachS],
      size: [shadowW, 0.42 * reachS],
      color: shadowOwn ? 'secondary' : 'dark', color2: shadowOwn ? 'primary' : 'dark',
      alpha: keys([0, 0], [0.06, 0.32], [0.66, 0.28], [0.84, 0], [1, 0]), glow: 0,
      p: { radius: 0.86, bloom: 0, hole: -0.1 },
    });

    fx.feel({ at: 0.05, shake: 0.08 });
    fx.sound('slash', { at: 0.04, volume: 0.5, pitch: 1.15 });
    fx.sound('sweep', { at: 0.02, volume: 0.22, pitch: 0.9 });
  },
});
