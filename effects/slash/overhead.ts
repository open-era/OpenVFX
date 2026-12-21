import { defineEffect, ease, fade, fall, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'reach' | 'width' | 'dust' | 'rocks' | 'sparks' | 'flashSize' | 'smear' | 'hop';

const UP = Math.PI / 2;
const DURATION = 0.5;
// Moment the heavy weapon slams into the floor in front (+x).
const IMPACT = 0.15;
// Overhead arc angles around the shoulder pivot: starts behind the attacker's head (~144 deg)
// and crashes clockwise down to the floor in front (+x, ~-12.5 deg).
const ARC_START = 2.52;
const ARC_END = -0.22;

/** Both versions share one builder; `calm` is the reduced-motion version with gentler flash, slower debris and no shake. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.reach;
  const W = fx.p.width;
  const dustAmt = fx.p.dust;
  const rockAmt = fx.p.rocks;
  const sparkAmt = fx.p.sparks;
  const fSize = fx.p.flashSize;
  const smear = fx.p.smear;
  const hop = fx.p.hop;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;

  const pivotY = 0.22 * R;
  const arcR = R * 1.04;
  // Exact floor landing point where the vertical arc ends (s = 1).
  const hitX = Math.cos(ARC_END) * arcR;
  const hitY = Math.max(0, pivotY + Math.sin(ARC_END) * arcR);
  const scaleR = R / 1.5;

  /** Taper profile shared by the crescent body, smear and outer edge so all three stay welded together tip-to-tip. */
  const bladeTaper = (s: number): number => Math.sin(Math.PI * s) ** 0.48 * (0.3 + 0.7 * s);

  /** Depth of the swing plane: the heavy blade winds up out over the attacker's shoulder side (+z) behind the
   *  head and crosses back to the centre line as it slams into the floor, so the cleave is a curve in 3D space. */
  const arcDepth = (s: number): number => R * 0.44 * Math.max(0, 1 - s) ** 1.3;

  /** Point along the falling vertical crescent, pushed radially outward by `out(s, u)` units. */
  const arcPath = (out: (s: number, u: number) => number) => (s: number, u: number): [number, number, number] => {
    const a = lerp(ARC_START, ARC_END, s);
    // Slightly fuller extension at the bottom as the heavy weapon drops into the floor.
    const r = arcR * (0.93 + 0.07 * s) + out(s, u);
    return [Math.cos(a) * r, pivotY + Math.sin(a) * r, arcDepth(s)];
  };

  // ---- 1. Wide, heavy vertical crescent sweeping from behind the head to the floor in 0.15 s, with a smeared tail.
  const bodyDur = Math.min(0.32, 0.21 + 0.06 * smear);
  const impactU = Math.min(0.74, IMPACT / bodyDur);
  // Heavy accelerating drop: bold wind-up behind the head early, whipping hard into s = 1 right at 0.15 s.
  const headAt = (t: number): number => {
    const p = Math.min(1, t / IMPACT);
    return 0.3 * p + 0.7 * p * p;
  };
  // Hold the tail back through the impact beat so the full overhead arc reads at 0.15 s, then whip down cleanly.
  const bodyTailStart = Math.min(0.42, 0.26 + 0.08 * smear);
  const bodyTail = keys([0, 0], [bodyTailStart, 0], [impactU, 0.16], [0.9, 1], [1, 1]);

  // Smeared trailing wake behind the main crescent: wider, deeper-toned, and lagging behind the blade's tail.
  const smearDur = Math.min(0.38, bodyDur + 0.055 * smear);
  const smearImpactU = Math.min(0.68, IMPACT / smearDur);
  const smearTailStart = Math.min(0.46, 0.3 + 0.1 * smear);
  const smearWidth = keys(
    [0, W * (0.88 + 0.18 * smear)],
    [smearImpactU, W * (1.06 + 0.2 * smear)],
    [0.86, 0],
    [1, 0],
  );
  fx.ribbon({
    name: 'blade',
    dur: smearDur,
    path: arcPath((s) => -0.22 * W * (0.28 + 0.72 * bladeTaper(s))),
    head: (u) => headAt(u * smearDur),
    tail: keys([0, 0], [smearTailStart, 0], [smearImpactU + 0.04, 0.08], [0.92, 1], [1, 1]),
    width: smearWidth,
    taper: bladeTaper,
    color: ['secondary', 'secondary', 'primary'],
    alpha: flat ? 1 : keys([0, 0.72], [smearImpactU, 0.68], [0.85, 0], [1, 0]),
    glow: soft ? 0.5 : 0.1,
    segments: 30,
  });

  // Main thick crescent body.
  const bodyWidth = keys([0, W * 0.78], [impactU * 0.88, W * 1.05], [impactU, W * 0.96], [0.86, 0], [1, 0]);
  fx.ribbon({
    name: 'blade',
    dur: bodyDur,
    path: arcPath(() => 0),
    head: (u) => headAt(u * bodyDur),
    tail: bodyTail,
    width: bodyWidth,
    taper: bladeTaper,
    color: ['secondary', 'primary', 'core'],
    alpha: flat ? 1 : keys([0, 0.95], [impactU, 0.92], [0.88, 0], [1, 0]),
    glow: soft ? 0.8 : 0.16,
    segments: 30,
  });

  // Hot incandescent outer cutting edge welded tightly to the leading rim of the crescent.
  const edgeDur = Math.min(0.28, bodyDur * 0.84);
  const edgeImpactU = Math.min(0.8, IMPACT / edgeDur);
  fx.ribbon({
    name: 'edge',
    dur: edgeDur,
    path: arcPath((s, u) => 0.34 * bodyWidth(Math.min(1, (u * edgeDur) / bodyDur)) * bladeTaper(s)),
    head: (u) => headAt(u * edgeDur),
    tail: keys([0, 0], [bodyTailStart * 1.15, 0], [edgeImpactU, 0.24], [0.88, 1], [1, 1]),
    width: keys([0, W * 0.2], [edgeImpactU, W * 0.26], [0.84, 0], [1, 0]),
    taper: bladeTaper,
    color: ['primary', 'core', 'core'],
    alpha: flat ? 1 : keys([0, 1], [edgeImpactU, 0.95], [0.85, 0], [1, 0]),
    glow: soft ? 1 : 0.24,
    segments: 30,
  });

  // ---- 2. Short grounded impact flash and flat horizontal floor shock ellipse right at (hitX, 0) at 0.15 s.
  const flashR = 0.55 + 0.45 * scaleR;
  if (soft) {
    fx.shape(glow, {
      name: 'flash',
      at: IMPACT - 0.008,
      dur: calm ? 0.16 : 0.13,
      pos: [hitX, hitY + 0.05, 0],
      size: [
        ramp(0.55 * fSize * flashR, 1.25 * fSize * flashR, ease.outExpo),
        ramp(0.26 * fSize * flashR, 0.56 * fSize * flashR, ease.outExpo),
      ],
      color: 'primary',
      color2: 'core',
      glow: calm ? 0.45 : 1,
      alpha: calm ? keys([0, 0], [0.25, 0.48], [1, 0]) : keys([0, 0.95], [0.22, 0.72], [0.88, 0], [1, 0]),
      p: { power: 1.5 },
    });
  }
  if (!calm) {
    fx.shape(burst, {
      name: 'flash',
      at: IMPACT - 0.005,
      dur: 0.11,
      pos: [hitX, hitY + 0.08, 0],
      size: flat
        ? [
            keys([0, 0.55 * fSize * flashR], [0.35, 0.98 * fSize * flashR], [0.82, 0.12], [1, 0]),
            keys([0, 0.24 * fSize * flashR], [0.35, 0.44 * fSize * flashR], [0.82, 0.06], [1, 0]),
          ]
        : [
            ramp(0.48 * fSize * flashR, 1.05 * fSize * flashR, ease.outExpo),
            ramp(0.22 * fSize * flashR, 0.48 * fSize * flashR, ease.outExpo),
          ],
      rot: fx.rand.range(-0.1, 0.1),
      color: 'primary',
      color2: 'core',
      glow: 0.95,
      alpha: flat ? 1 : keys([0, 1], [0.35, 0.82], [0.9, 0], [1, 0]),
      p: { spikes: 8, sharp: 1.85, inner: ramp(0.44, 0.12), jitter: 0.4 },
    });
  }

  // Horizontal shockwave ring lying on the floor plane: a true ground circle in 3D, squashed by the view in 2D.
  const ringW = 1.14 * fSize * flashR;
  if (flat) {
    fx.shape(solidRing, {
      name: 'flash',
      space: 'ground',
      at: IMPACT,
      dur: 0.13,
      pos: [hitX, hitY + 0.02, 0.02],
      size: ringW,
      color: 'primary',
      color2: 'core',
      glow: 0,
      p: {
        radius: ramp(0.18, 0.88, ease.outExpo),
        width: keys([0, 0.24], [0.28, 0.16], [0.78, 0], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'flash',
      space: 'ground',
      at: IMPACT,
      dur: 0.14,
      pos: [hitX, hitY + 0.02, 0.02],
      size: ringW,
      color: 'primary',
      color2: 'core',
      glow: calm ? 0.5 : 0.92,
      alpha: calm ? keys([0, 0], [0.22, 0.48], [0.86, 0], [1, 0]) : keys([0, 0.92], [0.3, 0.58], [0.84, 0], [1, 0]),
      p: {
        radius: ramp(0.18, 0.88, ease.outExpo),
        width: ramp(0.2, 0.03, ease.out),
        bloom: calm ? 0.35 : 0.8,
      },
    });
  }

  // ---- 3. Flat dust burst skimming outward both ways along the floor from (hitX, 0).
  if (dustAmt >= 1) {
    const dustAlpha = pixel ? 0.88 : soft ? 0.78 : 0.84;
    const dustScale = (pixel ? 0.78 : soft ? 1.38 : 1.0) * Math.sqrt(scaleR);
    // Forward jet (+x) carries more of the weapon's swing momentum; backward jet (-x) is slightly tighter.
    const jets: Array<{ dir: number; share: number; spMin: number; spMax: number }> = [
      { dir: 0.1, share: 0.58, spMin: 1.6, spMax: 7.4 },
      { dir: Math.PI - 0.12, share: 0.42, spMin: 1.3, spMax: 5.8 },
    ];
    for (const jet of jets) {
      fx.sprites({
        name: 'dust',
        at: IMPACT,
        sprite: 'puff',
        count: Math.max(1, Math.round(dustAmt * jet.share * n)),
        emit: 0.025,
        life: [0.19, 0.29],
        from: { shape: 'box', w: 0.3 * scaleR, h: 0.06, at: [hitX, hitY + 0.06] },
        flight: { from3d: { shape: 'sphere', at: [hitX, hitY + 0.06, 0], r: 0.18 * scaleR } },
        dir: jet.dir,
        spread: 0.24,
        speed: calm
          ? [jet.spMin * 0.65 * scaleR, jet.spMax * 0.55 * scaleR]
          : [jet.spMin * scaleR, jet.spMax * scaleR],
        gravity: -0.45,
        drag: 5.0,
        size: [0.16 * dustScale, 0.27 * dustScale],
        aspect: [1.2, 1.6],
        sizeOver: keys([0, 0.52], [0.22, 1.08], [0.68, 1.0], [1, 0]),
        rot: [-0.22, 0.22],
        spin: calm ? [-0.5, 0.5] : [-1.8, 1.8],
        color: ['primary', 'secondary', 'secondary'],
        alpha: dustAlpha,
        alphaOver: pixel ? fade(0.05, 0.22) : fade(0.06, 0.34),
        glow: soft ? 0.34 : 0.05,
      });
    }
  }

  // ---- 4. Chunky rocks hopping clearly above the floor dust and falling back down under real gravity.
  if (rockAmt >= 1) {
    const rockScale = (soft ? 1.2 : 1.0) * Math.sqrt(scaleR);
    fx.sprites({
      name: 'rocks',
      at: IMPACT + 0.008,
      sprite: 'shard',
      count: Math.max(1, Math.round(rockAmt * k)),
      emit: 0.02,
      life: [0.22, 0.3],
      from: { shape: 'box', w: 0.42 * scaleR, h: 0.06, at: [hitX, hitY + 0.06] },
      flight: { from3d: { shape: 'sphere', at: [hitX, hitY + 0.06, 0], r: 0.2 * scaleR } },
      dir: UP,
      spread: 1.08,
      speed: calm ? [2.6 * hop, 4.2 * hop] : [4.2 * hop, 6.8 * hop],
      gravity: 24 * hop,
      drag: 0.6,
      size: [0.095 * rockScale, 0.155 * rockScale],
      aspect: [0.95, 1.35],
      rot: [0, TAU],
      spin: calm ? [-2.5, 2.5] : [-11, 11],
      sizeOver: keys([0, 0.78], [0.14, 1], [0.72, 0.88], [1, 0]),
      alphaOver: fade(0.04, 0.22),
      color: ['core', 'primary', 'secondary'],
      glow: soft ? 0.45 : 0.08,
    });
  }

  // ---- 5. Hot sparks: shed behind the upper overhead swing + a crisp upward spray from the floor slam.
  if (sparkAmt >= 1) {
    fx.sprites({
      name: 'sparks',
      at: 0.075,
      sprite: 'spark',
      count: Math.max(2, Math.round(sparkAmt * 0.32 * n)),
      emit: 0.06,
      life: [0.12, 0.2],
      from: { shape: 'arc', r: arcR * 1.03, a0: ARC_START - 0.1, a1: 1.05, at: [0, pivotY] },
      depthOffset: p => R * (0.2 + (p.r[3] - 0.5) * 0.4),
      spread: 0.7,
      speed: calm ? [1.2 * scaleR, 2.2 * scaleR] : [2.2 * scaleR, 4.2 * scaleR],
      gravity: 5.5,
      drag: 4.5,
      size: [0.045 * Math.sqrt(scaleR), 0.075 * Math.sqrt(scaleR)],
      aspect: [2.2, 3.8],
      sizeOver: fall(0.28),
      alphaOver: fade(0.04, 0.28),
      color: ['core', 'primary', 'secondary'],
      glow: 1,
    });
    fx.sprites({
      name: 'sparks',
      at: IMPACT,
      sprite: 'spark',
      count: Math.max(2, Math.round(sparkAmt * 0.68 * n)),
      emit: 0.02,
      life: [0.16, 0.28],
      from: { shape: 'box', w: 0.28 * scaleR, h: 0.06, at: [hitX, hitY + 0.06] },
      flight: { from3d: { shape: 'sphere', at: [hitX, hitY + 0.06, 0], r: 0.12 * scaleR } },
      dir: UP,
      spread: 1.9,
      speed: calm ? [1.8 * hop, 3.4 * hop] : [3.2 * hop, 6.2 * hop],
      gravity: 11,
      drag: 3.4,
      size: [0.05 * Math.sqrt(scaleR), 0.082 * Math.sqrt(scaleR)],
      aspect: [2.2, 4.0],
      sizeOver: keys([0, 0.7], [0.14, 1], [0.72, 0.6], [1, 0]),
      alphaOver: fade(0.04, 0.26),
      color: ['core', 'primary', 'secondary'],
      glow: 1,
    });
  }

  // ---- 6. Dynamic light, heavy swing + slam audio, and medium camera shake on impact.
  fx.light({
    name: 'light',
    at: IMPACT - 0.015,
    dur: 0.26,
    pos: [hitX, hitY + 0.2],
    color: 'primary',
    radius: R * 2.4,
    intensity: calm ? keys([0, 0], [0.2, 1.0], [1, 0]) : keys([0, 2.1], [0.18, 1.4], [1, 0]),
  });

  fx.sound('whoosh', { volume: 0.7, pitch: 0.72 });
  fx.sound('heavy', { at: IMPACT, volume: 0.9, pitch: 0.88 });

  if (!calm) {
    fx.feel({ at: IMPACT, shake: 0.28, zoom: 0.03, hitstop: 45 });
  }
}

export default defineEffect({
  id: 'slash.overhead',
  title: 'Overhead smash',
  category: 'slash',
  kind: 'trail',
  objects: ['blade'],
  use: 'A heavy weapon sweeps vertically from behind the attacker head down into the floor in front (+x), slamming up dust and hopping rocks. Place it at the attacker feet facing +x.',
  find: {
    en: ['overhead smash', 'overhead slash', 'heavy slam', 'cleave', 'vertical slash', 'axe slam', 'hammer smash', 'downward slash', 'heavy attack'],
    zh: ['重劈', '纵斩', '砸地斩', '重击', '下劈', '战斧重击'],
  },
  events: ['attack.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  center: [0.55, 0.75],
  extentMax: 4.9,
  elemental: true,
  params: {
    reach: { default: 1.5, min: 0.8, max: 2.8, about: 'Horizontal reach from the attacker to where the weapon slams the floor, in units.' },
    width: { default: 0.76, min: 0.26, max: 1.35, about: 'Thickness of the heavy vertical crescent at its widest point, in units.' },
    dust: { default: 14, min: 0, max: 32, about: 'Dust puffs bursting flat along the ground on impact; 0 leaves a clean slam.' },
    rocks: { default: 8, min: 0, max: 20, about: 'Chunky rocks hopping up from the floor where the weapon lands; 0 for none.' },
    sparks: { default: 14, min: 0, max: 34, about: 'Hot sparks thrown off the overhead swing and the floor slam; 0 for none.' },
    flashSize: { default: 1, min: 0.4, max: 1.8, about: 'Size of the short impact flash and flat floor shockwave at the landing spot.' },
    smear: { default: 1, min: 0.3, max: 1.8, about: 'How long and heavy the smeared trailing wake hangs behind the falling crescent.' },
    hop: { default: 1, min: 0.5, max: 1.6, about: 'How high the kicked-up rocks and impact sparks hop off the floor.' },
  },
  variants: {
    greataxe: {
      about: 'A brutal executioner cleaver: a wide crimson-orange arc slamming hard with heavy dust and high-hopping rocks.',
      colors: ['#ff5a2b', '#8f1210', '#ffe066'],
      params: { reach: 2.1, width: 1.15, dust: 24, rocks: 16, hop: 1.4, flashSize: 1.4 },
      shake: 1.6,
      hitstop: 1.4,
      pitch: 0.75,
    },
    hammer: {
      about: 'A warhammer crush: a broad golden-amber arc ending in an oversized ground flash, thick dust and flying boulders.',
      colors: ['#ffb82e', '#9c4b00', '#fff4b8'],
      params: { width: 1.25, dust: 28, rocks: 18, flashSize: 1.7, hop: 1.5, sparks: 22 },
      shake: 1.8,
      pitch: 0.7,
    },
    katana: {
      about: 'A razor-sharp overhead draw: a fast slender steel-cyan crescent with crisp sparks and no dust or rocks.',
      colors: ['#66e6ff', '#1b55d6', '#ffffff'],
      speed: 1.3,
      params: { width: 0.32, smear: 0.5, dust: 0, rocks: 0, sparks: 24, flashSize: 0.75 },
      parts: { dust: { off: true }, rocks: { off: true } },
      pitch: 1.35,
      shake: 0.5,
    },
    frostCleaver: {
      about: 'A glacial smash: an icy blue vertical arc shattering into diamond frost shards with no floor dust.',
      colors: ['#8ceeff', '#1d6ce0', '#eefcff'],
      shapes: { spark: 'diamond', shard: 'diamond' },
      params: { width: 0.85, dust: 0, rocks: 14, sparks: 26, hop: 1.3 },
      parts: { dust: { off: true } },
      pitch: 1.2,
    },
    voidSlam: {
      about: 'A dark gravity cleave: a slow, wide violet smeared crescent crashing down with deep rumble and lingering tail.',
      colors: ['#a855ff', '#3b0d8c', '#f0c6ff'],
      speed: 0.82,
      params: { width: 1.1, smear: 1.7, dust: 16, rocks: 10, flashSize: 1.35 },
      pitch: 0.65,
      shake: 1.4,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
