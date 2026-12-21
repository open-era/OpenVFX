import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import {
  carvingKnife,
  hazelTallyStick,
  notchLampGlint,
} from '../../shapes/ambient-tally-stick-notches.ts';

type Param =
  | 'notchDepth'
  | 'chipCount'
  | 'bladeGlint'
  | 'stickLength'
  | 'priorNotches'
  | 'curlSize'
  | 'knifeSize'
  | 'lampWarmth';

/**
 * Tally stick knife bite: a short whittling knife slides along a split hazel tally stick,
 * carves a fresh V-notch, peels up a curling ribbon of pale wood shaving and scatters wood chips,
 * while the fresh cut catches warm lamplight before dulling to cream.
 */
function buildTallyCut(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;

  const { stickLength, notchDepth: depth, priorNotches, chipCount, bladeGlint: glint, curlSize: curl,
    knifeSize, lampWarmth: warmth } = fx.p as Record<Param, number>;
  const stickL = stickLength * k;
  const prior = Math.round(priorNotches);
  const chips = Math.round(chipCount * (calm ? 0.5 : 1) * n);
  const knifeS = knifeSize * k;

  // Keep the low end of the tilted stock just above the bench.
  const stickTilt = -0.10;
  const stickY = stickL * (0.32 * 0.56 * Math.cos(stickTilt) - 0.88 * Math.sin(stickTilt));
  const stickQuadW = stickL / 0.76;
  const stickQuadH = stickQuadW * 0.56;

  // World position of the freshly carved notch at stick local uv x = +0.36, y = +0.28 (scaled by 0.76).
  const localNX = 0.36 * 0.76 * stickQuadW;
  const localNY = 0.28 * 0.76 * stickQuadH;
  const cT = Math.cos(stickTilt);
  const sT = Math.sin(stickTilt);
  const notchX = localNX * cT - localNY * sT;
  const notchY = stickY + localNX * sT + localNY * cT;

  // 1. The split hazel tally stick: opens cleanly, takes the knife bite (0.18..0.44s), glows on fresh cut, closes cleanly.
  const stickDur = 1.28;
  const stickOpen = keys([0, 0.76], [0.06, 1], [0.84, 1], [0.92, 0], [1, 0]);
  const biteCurve = keys([0, 0], [0.14, 0], [0.36, 1], [1, 1]);
  // Fresh notch catches the lamp brightly right after the cut, holds a bright edge, then dulls softly to cream.
  const shineCurve = keys([0, 0], [0.22, 0], [0.36, 1.25 * warmth], [0.62, 0.95 * warmth], [0.84, 0.22 * warmth], [1, 0]);

  // Extrude the split stock behind the grain. Match each V where its walls cross the top edge.
  const top = 0.32 * 0.56;
  const outline: Vec2[] = [[-0.875, -top + 0.025], [-0.875, top - 0.025], [-0.84, top]];
  for (let i = 0; i < prior; i++) {
    const x = -0.66 + 0.7 * (i + 0.5) / prior;
    const half = 0.052 * 0.13 / 0.145;
    outline.push([x - half, top], [x, top - 0.13 * 0.56], [x + half, top]);
  }
  const cut = 0.13 + 0.12 * depth;
  const halfCut = (0.072 + 0.04 * depth) * (cut - 0.02) / cut;
  outline.push([0.36 - halfCut, top], [0.36, top - (cut - 0.02) * 0.56], [0.36 + halfCut, top],
    [0.84, top], [0.875, top - 0.025], [0.875, -top + 0.025], [0.84, -top], [-0.84, -top]);
  const faceZ = 0.106 * stickL;
  fx.mesh({
    name: 'tallyStick', dur: stickDur, geometry: { kind: 'extrude', outline, depth: 0.2 },
    size: u => stickL * stickOpen(u), tilt: -stickTilt, pos: [0, 0, stickY],
    color: 'accent', color2: 'secondary', color3: 'primary', rim: 0.18, emissive: 0,
    alpha: flat ? 1 : fade(0.05, 0.14), fallback: 'none',
  });
  fx.shape(hazelTallyStick, {
    name: 'tallyStick',
    at: 0,
    dur: stickDur,
    pos: u => [0, stickY, faceZ * stickOpen(u)], facing: 'upright',
    size: [stickQuadW, stickQuadH],
    rot: stickTilt,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : fade(0.05, 0.14),
    glow: soft ? 0.48 : 0,
    p: {
      open: stickOpen,
      bite: biteCurve,
      depth,
      prior,
      shine: shineCurve,
    },
  });

  // 2. The short carving knife sliding into the notch face, biting forward, and lifting smoothly out.
  const knifeDur = 0.74;
  const knifeW = 0.94 * knifeS;
  const knifeH = 0.54 * knifeS;
  const knifePos = (u: number): Vec2 => {
    if (u < 0.26) {
      // Approach from upper-right toward the fresh notch point.
      const t = ease.outCubic(u / 0.26);
      const startX = notchX + (calm ? 0.52 : 0.72) * k;
      const startY = notchY + (calm ? 0.36 : 0.48) * k;
      return [startX + (notchX + 0.34 * knifeS - startX) * t, startY + (notchY + 0.18 * knifeS - startY) * t];
    }
    if (u < 0.62) {
      // Slide & bite diagonally forward-left into the hazel grain.
      const t = ease.inOut((u - 0.26) / 0.36);
      const bx = notchX + 0.34 * knifeS - 0.38 * knifeS * t;
      const by = notchY + 0.18 * knifeS - (0.14 + 0.06 * depth) * knifeS * Math.sin(t * Math.PI * 0.85);
      return [bx, by];
    }
    // Flick up and lift cleanly away off the fresh notch.
    const t = ease.out((u - 0.62) / 0.38);
    const fx0 = notchX - 0.04 * knifeS;
    const fy0 = notchY + 0.06 * knifeS;
    return [fx0 - (calm ? 0.22 : 0.42) * k * t, fy0 + (calm ? 0.38 : 0.62) * k * t];
  };
  const knifeRot = (u: number): number => {
    if (u < 0.26) return 0.58 - 0.14 * (u / 0.26);
    if (u < 0.62) return 0.44 - 0.32 * ease.inOut((u - 0.26) / 0.36);
    return 0.12 - 0.26 * ease.out((u - 0.62) / 0.38);
  };

  const knifeOpen = keys([0, 0.4], [0.12, 1], [0.80, 1], [0.92, 0], [1, 0]);
  const knifeZ = (u: number) => faceZ + knifeS * (0.014 + 0.24 * (1 - ease.outCubic(clamp01(u / 0.26)))
    + 0.36 * ease.out(clamp01((u - 0.62) / 0.38)));
  // The rounded grip projects behind the moving face and follows the bolster through the cut.
  fx.ribbon({
    name: 'tallyKnife', at: 0.02, dur: knifeDur, segments: 12,
    path: (s, u) => {
      const [x, y] = knifePos(u);
      const a = knifeRot(u), r = (0.13 + 0.68 * s) * knifeW * 0.76 * knifeOpen(u);
      return [x + Math.cos(a) * r, y + Math.sin(a) * r, knifeZ(u) - 0.1 * knifeS * knifeOpen(u)];
    },
    width: u => knifeH * 0.34 * knifeOpen(u), taper: s => 0.72 + 0.28 * Math.sin(Math.PI * s),
    color: ['secondary', 'primary', 'secondary'], alpha: flat ? 1 : fade(0.10, 0.22), glow: 0,
  });
  fx.shape(carvingKnife, {
    name: 'tallyKnife',
    at: 0.02,
    dur: knifeDur,
    pos: u => [...knifePos(u), knifeZ(u)], facing: 'upright',
    size: [knifeW, knifeH],
    rot: knifeRot,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : fade(0.10, 0.22),
    glow: soft ? 0.58 : 0,
    p: {
      open: knifeOpen,
      glint: ramp(0.05, 0.95, ease.inOut),
    },
  });

  // 3. Curling pale wood-shaving ribbon peeling upward off the notch as the blade slices through.
  if (curl >= 0.05) {
    const curlDur = 0.72;
    const curlBaseW = (flat ? 0.082 : 0.072) * (0.65 + 0.35 * curl) * k;
    const curlCount = curl >= 1.25 ? 2 : 1;
    for (let c = 0; c < curlCount; c += 1) {
      const sign = c === 0 ? 1 : -1;
      const delay = c * 0.05;
      const rScale = (0.34 + 0.22 * curl) * k * (c === 0 ? 1 : 0.72);
      const pitch = 0.48 + 0.22 * fx.rand.next();
      const curlPath = (s: number, u: number): Vec3 => {
        // Uncoil upward and spiral into a tight shaving curl as u progresses.
        const lift = ease.outCubic(u) * (0.52 + 0.26 * curl) * k;
        const driftX = sign * (-0.18 - 0.24 * ease.out(u)) * k;
        const turns = (1.15 + 1.15 * ease.out(u)) * Math.PI * s;
        const rad = rScale * (0.28 + 0.72 * (1 - s * 0.62)) * (0.45 + 0.55 * ease.out(u));
        const cx = notchX + driftX * s + sign * Math.cos(turns - 1.2) * rad * s;
        const cy = notchY + 0.04 * k + lift * s + Math.sin(turns - 1.2) * rad * s;
        return [cx, cy, faceZ + sign * s * (pitch * lift + 0.5 * Math.cos(turns) * rad)];
      };

      fx.ribbon({
        name: 'woodCurl',
        at: 0.22 + delay,
        dur: curlDur - delay,
        path: curlPath,
        head: keys([0, 0.08], [0.36, 1], [1, 1]),
        tail: keys([0, 0], [0.50, 0.05], [0.80, 0.94], [0.88, 1], [1, 1]),
        width: keys([0, curlBaseW * 0.5], [0.22, curlBaseW * 1.12], [0.64, curlBaseW * 0.65], [0.82, 0], [1, 0]),
        taper: (s) => 0.45 + 0.55 * Math.sin(s * Math.PI) ** 0.4,
        color: c === 0 ? ['core', 'accent', 'primary'] : ['primary', 'accent', 'secondary'],
        alpha: flat ? 1 : fade(0.08, 0.28),
        glow: soft ? 0.62 : 0,
        segments: 18,
      });
    }
  }

  // 4. Lamplight glint star blooming on the freshly cut notch edge and holding briefly before dulling.
  if (glint >= 0.05) {
    const glintSize = (0.34 + 0.24 * glint) * k;
    fx.shape(notchLampGlint, {
      name: 'notchGlint',
      at: 0.28,
      dur: 0.76,
      pos: [notchX, notchY + 0.03 * k, faceZ + 0.035 * k],
      size: glintSize,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      alpha: flat ? 1 : fade(0.10, 0.35),
      glow: soft ? 0.92 : 0,
      p: {
        open: keys([0, 0.15], [0.16, 1.08], [0.46, 0.92], [0.80, 0.38], [0.90, 0], [1, 0]),
        spin: calm ? 0.2 : ramp(0, 0.55, ease.out),
      },
    });
  }

  // 5. Pale wood chips arcing out of the bite under real gravity + drifting lamplight sawdust motes.
  if (chips >= 1) {
    const dropChunk = 1 / Math.sqrt(fx.look.chunk);
    const shardN = Math.max(1, Math.round(chips * 0.68));
    const moteN = Math.max(1, chips - shardN);

    // Lively wood chips kicked up and falling back onto the bench under gravity.
    fx.sprites({
      name: 'woodChips',
      sprite: 'shard',
      at: 0.23,
      emit: 0.18,
      count: shardN,
      depthOffset: p => faceZ + (p.r[3] - 0.5) * 1.45 * k * ease.out(p.u),
      life: [0.34, 0.64],
      from: { shape: 'disc', r: 0.08 * k, at: [notchX, notchY + 0.04 * k] },
      dir: Math.PI * 0.64,
      spread: 1.45,
      speed: [1.15 * (0.75 + 0.25 * depth), 2.55 * (0.75 + 0.25 * depth)],
      drag: 1.8,
      gravity: 6.2,
      size: [0.058 * k * dropChunk, 0.105 * k * dropChunk],
      aspect: pixel ? [1.25, 1.65] : [1.45, 2.4],
      rot: pixel ? 0 : [0, 6.28],
      spin: calm || pixel ? 0 : [-7, 7],
      sizeOver: flat ? keys([0, 0.6], [0.18, 1], [0.76, 0.6], [0.88, 0], [1, 0]) : fall(0.4),
      alphaOver: flat ? fade(0, 0) : fall(0.5),
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: soft ? 0.52 : 0,
    });

    // Fine pale sawdust specks drifting upward in the warm lamplight.
    fx.sprites({
      name: 'woodChips',
      sprite: 'mote',
      at: 0.26,
      emit: 0.20,
      count: moteN,
      depthOffset: p => faceZ + (p.r[3] - 0.5) * k * (0.12 + 0.62 * ease.out(p.u)),
      life: [0.42, 0.72],
      from: { shape: 'disc', r: 0.14 * k, at: [notchX, notchY + 0.08 * k] },
      dir: Math.PI / 2,
      spread: 1.6,
      speed: [0.35, 1.05],
      drag: 2.2,
      gravity: -0.7,
      size: [0.05 * k * dropChunk, 0.085 * k * dropChunk],
      sizeOver: flat ? keys([0, 0.55], [0.22, 1], [0.74, 0.5], [0.86, 0], [1, 0]) : bump(0.28),
      alphaOver: flat ? fade(0, 0) : fade(0.1, 0.45),
      color: ['accent', 'primary', 'secondary'],
      glow: soft ? 0.78 : 0,
    });
  }

  // Warm lamplight bounce off the freshly carved hazel notch.
  fx.light({
    name: 'tallyStick',
    at: 0.24,
    dur: 0.80,
    pos: [notchX, notchY + 0.08 * k],
    color: 'accent',
    intensity: keys([0, 0], [0.20, 1.3 * warmth], [0.60, 0.75 * warmth], [1, 0]),
    radius: 2.8 * k,
  });

  if (!calm) {
    fx.feel({ at: 0.24, shake: clamp01(0.06 * depth) });
  }

  fx.sound('slash', { at: 0.16, pitch: 1.38, volume: 0.52 });
  fx.sound('pop', { at: 0.28, pitch: 1.52, volume: 0.40 });
  if (glint >= 0.05) {
    fx.sound('sparkle', { at: 0.36, pitch: 1.15, volume: 0.36 });
  }
}

export default defineEffect({
  id: 'ambient.tally-stick-notches',
  title: 'Tally stick notches',
  kind: 'peel',
  category: 'ambient',
  objects: ['tallyStick', 'tallyKnife'],
  use: 'A short carving knife slices a fresh notch into a split hazel tally stick, peeling up a pale curl of wood while the cut edge catches lamplight before dulling to cream. Place it where a trade or count is recorded.',
  find: {
    en: ['tally stick', 'wood notch', 'carving knife', 'wood shaving', 'whittle', 'counting stick', 'wood chips', 'blade glint', 'trade tally'],
    zh: ['计数木棒', '刻痕', '削木花', '木屑', '刀光', '刻木记数', '榛木筹'],
  },
  events: ['score.gain', 'ui.confirm', 'break.wood'],
  timing: 'once',
  duration: 1.4,
  extent: 1.95,
  // At max stickLength 1.92, knifeSize 1.55 and curlSize 1.8 the knife approach and stick stay inside 2.95 units.
  extentMax: 3.05,
  center: [0, 0.68],
  elemental: true,
  source: 'tally-stick-notches/tally-stick-knife-bite',
  params: {
    notchDepth: { default: 1.0, min: 0.4, max: 1.75, about: 'How deeply the fresh V-notch bites into the split face of the hazel tally stick.' },
    chipCount: { default: 14, min: 0, max: 32, about: 'How many pale wood chips and sawdust motes fly off the knife bite; 0 for none.' },
    bladeGlint: { default: 1.0, min: 0, max: 1.85, about: 'Size and brightness of the lamplight glint star catching the freshly carved notch; 0 for none.' },
    stickLength: { default: 1.48, min: 0.85, max: 1.92, about: 'Half-length of the split hazel tally stick in units.' },
    priorNotches: { default: 4, min: 1, max: 7, about: 'How many older count notches are already carved along the stick; rounded to a whole number.' },
    curlSize: { default: 1.0, min: 0, max: 1.8, about: 'Size and spiral reach of the curling wood-shaving ribbon peeled up by the blade; 0 for none.' },
    knifeSize: { default: 1.0, min: 0.55, max: 1.55, about: 'Scale of the short tally carving knife sliding along the wood.' },
    lampWarmth: { default: 1.0, min: 0.3, max: 1.8, about: 'Strength of the bright lamplight edge sheen along the new notch before it dulls to cream.' },
  },
  variants: {
    hearthLight: {
      about: 'Amber firelight catches the newest notch on a long wooden tally stick.',
      colors: ['#ef752b', '#541914', '#ffbb44', '#ffe297'],
      params: { priorNotches: 6, notchDepth: 1.2, chipCount: 0, curlSize: 0, bladeGlint: 0.22, lampWarmth: 1.75, stickLength: 1.8 },
      parts: { tallyKnife: { off: true } },
      speed: 0.72,
      glow: 1.1,
    },
    hazelLamp: {
      about: 'A warm honey-hazel tally stick in golden oil-lamp light with a deep bite, bright edge glint and brisk wood chips.',
      colors: ['#e8c382', '#6b4226', '#fff2a6', '#ffffff'],
      params: { notchDepth: 1.3, bladeGlint: 1.35, lampWarmth: 1.5, chipCount: 20 },
    },
    greenWillow: {
      about: 'Fresh pale willow wood with fine shallow ticks, a broad curling shaving and crisp cool blade gleam.',
      colors: ['#c2e09b', '#3f6336', '#f2ffd9', '#ffffff'],
      params: { notchDepth: 0.65, priorNotches: 6, curlSize: 1.5, bladeGlint: 1.4, chipCount: 10 },
      speed: 1.15,
    },
    deepScore: {
      about: 'A heavy debt score carved deep into dark seasoned oak with a wide double curl and a shower of wood chips.',
      colors: ['#d4884c', '#4a2515', '#ffd27d', '#fff7e0'],
      params: { notchDepth: 1.7, chipCount: 28, curlSize: 1.45, knifeSize: 1.35, stickLength: 1.72 },
      speed: 0.85,
    },
    quietMark: {
      about: 'A quick tidy scribe tick on a slender pale stick with soft glint and no flying wood chips.',
      colors: ['#b8d4e8', '#334d66', '#e8f6ff'],
      params: { notchDepth: 0.6, chipCount: 0, bladeGlint: 0.7, curlSize: 0.65 },
      parts: { woodChips: { off: true } },
      scale: 0.88,
      speed: 1.25,
    },
  },
  build(fx) {
    buildTallyCut(fx, false);
  },
  reduced(fx) {
    buildTallyCut(fx, true);
  },
});
