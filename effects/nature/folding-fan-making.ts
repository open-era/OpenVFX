import { bump, clamp01, defineEffect, ease, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, MarkShape, Role } from '../../core/index.ts';
import { fanBambooStalk, fanRibCrest, fanSplittingBlade } from '../../shapes/nature-folding-fan-making.ts';

type FanParams =
  | 'splitCount'
  | 'fiberSpark'
  | 'curlLength'
  | 'ribLength'
  | 'fanSpread'
  | 'ribWidth'
  | 'dustCount'
  | 'peelPace';

/** How far fiber sparks stretch along their flight, by the mark shape the theme or game assigns. */
const SPARK_STRETCH: Partial<Record<MarkShape, number>> = {
  streak: 1,
  drop: 0.9,
  triangle: 0.8,
  diamond: 0.7,
  glow: 0.5,
  disc: 0.4,
  petal: 0.5,
};

function buildFan(fx: Fx<FanParams>, reduced: boolean): void {
  const { fiberSpark, curlLength, ribLength, fanSpread, ribWidth, dustCount, peelPace } = fx.p;
  const splitCount = Math.max(4, Math.min(10, Math.round(fx.p.splitCount)));
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const k = Math.sqrt(fx.intensity);
  const pivotY = -0.52 * ribLength;
  const stalkCenterY = pivotY + 0.5 * ribLength;
  // Every layer ends cleanly by 0.98 s inside the 1.10 s duration so stepped flat/pixel frames end spotless.
  const endAll = 0.98;
  const pace = Math.min(peelPace, 0.56);
  // Seeded craft lean gives each play its own organic stance without breaking symmetry.
  const playLean = (fx.rand.next() - 0.5) * 0.08;

  // 1. Segmented bamboo stalk: starts as a plump bamboo culm and narrows as strips peel away from top to pivot.
  const stalkDur = Math.min(0.76, 0.2 + pace * 0.96);
  const stalkHalfW = Math.max(0.32, ribWidth * 2.3 + 0.12) * k;
  const stalkHalfH = ribLength * 0.56 * k;
  const stalkRemain = keys([0, 1], [0.14, 1], [0.74, 0.3], [0.94, 0]);
  const stalkSplitY = ramp(0.9, -0.78, ease.inOut);
  fx.shape(fanBambooStalk, {
    name: 'stalk',
    at: 0,
    dur: stalkDur,
    pos: [0, stalkCenterY],
    size: [stalkHalfW, stalkHalfH],
    rot: playLean * 0.35,
    color: 'primary',
    color2: 'secondary',
    color3: hot('stalk'),
    alpha: fall(0.92),
    glow: soft ? 0.5 : 0.15,
    p: {
      width: 0.62,
      remain: stalkRemain,
      splitY: stalkSplitY,
      glow: soft ? 0.55 : 0,
    },
  });

  // 2. Steel splitting blade: angled workshop knife biting into the cleft and withdrawing cleanly once split.
  const bladeDur = Math.min(0.68, 0.18 + pace * 0.84);
  const bladeSize = (0.48 + 0.18 * (ribLength / 1.75)) * k;
  const bladeStartY = pivotY + ribLength * 0.94;
  const bladeEndY = pivotY + ribLength * 0.2;
  const bladeSide = fx.rand.sign();
  fx.shape(fanSplittingBlade, {
    name: 'blade',
    at: 0,
    dur: bladeDur,
    pos: (u) => {
      const glide = reduced ? ease.out(clamp01(u / 0.78)) : ease.inOut(clamp01(u / 0.74));
      const withdraw = ease.in(clamp01((u - 0.72) / 0.28));
      const xBase = 0.82 * bladeSize * 1.15;
      const xPull = 0.44 * bladeSize * withdraw;
      return [(xBase + xPull) * bladeSide, lerp(bladeStartY, bladeEndY, glide)];
    },
    size: [bladeSize * 1.15, bladeSize * 0.68],
    rot: reduced ? -0.32 * bladeSide : (u) => (-0.42 + 0.16 * ease.outCubic(u)) * bladeSide,
    color: 'accent',
    color2: 'secondary',
    color3: hot('blade'),
    alpha: fall(0.9),
    glow: soft ? 0.65 : 0.2,
    p: {
      open: keys([0, 0.42], [0.09, 1], [0.72, 1], [0.94, 0]),
      glint: ramp(-0.7, 0.7, ease.outCubic),
      glow: soft ? 0.65 : 0,
      side: bladeSide,
    },
  });

  // Outside-in alternating peel order: outer guard ribs spring free first, peeling inward in quick sequence.
  const ordered = Array.from({ length: splitCount }, (_, i) => {
    const tPos = splitCount === 1 ? 0 : (i / (splitCount - 1)) * 2 - 1;
    return { i, tPos };
  }).sort((a, b) => {
    const diff = Math.abs(b.tPos) - Math.abs(a.tPos);
    if (Math.abs(diff) > 1e-6) return diff;
    return (a.tPos - b.tPos) * bladeSide;
  });

  const ribOrder = new Array<number>(splitCount).fill(0);
  ordered.forEach((entry, rank) => {
    ribOrder[entry.i] = rank;
  });

  const lengthScale = ribLength / 1.75;
  // Ease curl slightly on very wide fans so outer guard ribs never droop past horizontal away from the crest rim.
  const wideEase = 1 - 0.26 * clamp01((fanSpread - 1.9) / 0.8);

  // 3. Curved bamboo ribs peeling apart top-down in quick sequence until the whole stalk lies open side by side.
  for (let i = 0; i < splitCount; i += 1) {
    const tPos = splitCount === 1 ? 0 : (i / (splitCount - 1)) * 2 - 1;
    const rank = ribOrder[i] ?? 0;
    const orderFrac = splitCount > 1 ? rank / (splitCount - 1) : 0;
    const at = reduced ? 0.04 + orderFrac * pace * 0.32 : 0.04 + orderFrac * pace;
    const dur = Math.max(0.32, endAll - at);
    const guard = i === 0 || i === splitCount - 1;
    const side = tPos === 0 ? (i % 2 === 0 ? -1 : 1) : Math.sign(tPos);
    const targetTheta = tPos * (fanSpread * 0.5) + playLean;
    const jitterAng = (fx.rand.next() - 0.5) * 0.04;
    const jitterLen = 1 + (fx.rand.next() - 0.5) * 0.05;
    const jitterCurl = 0.88 + fx.rand.next() * 0.24;
    const len = ribLength * (guard ? 1.02 : 0.99) * jitterLen;
    const baseX = tPos * 0.09 * Math.min(1.25, lengthScale);

    // Outer guard ribs (oyabone) are slightly broader and carry the accent role; inner ribs alternate shades cleanly.
    const w = ribWidth * (guard ? 1.26 : 0.96) * k;
    const ribWidthCurve = keys([0, w * 0.45], [0.08, w], [0.76, w * 0.94], [0.9, 0]);
    const headCurve = ramp(0.72, 1, ease.outCubic);
    const tailCurve = keys([0, 0], [0.76, 0], [0.92, 0.52]);

    const ribColor: readonly Role[] | Role = own('ribs')
      ? ['secondary', 'primary', 'primary']
      : guard
        ? soft
          ? ['secondary', 'accent', 'core']
          : ['accent', 'accent']
        : soft
          ? ['secondary', 'primary', 'core']
          : i % 2 === 0
            ? ['secondary', 'primary']
            : ['primary', 'primary'];

    fx.ribbon({
      name: 'ribs',
      at,
      dur,
      head: headCurve,
      tail: tailCurve,
      width: ribWidthCurve,
      taper: (s) => 0.72 + 0.34 * Math.sin(s * Math.PI * 0.85) * (1 - 0.16 * s),
      color: ribColor,
      alpha: fall(0.92),
      glow: soft ? (guard ? 0.68 : 0.54) : 0.1,
      segments: 18,
      path: (s, u) => {
        // Tip-first peel: upper length (s near 1) springs off the stalk slightly ahead of the lower base.
        const peelSpan = reduced ? 0.26 : 0.34;
        const q = clamp01((u / peelSpan) * (0.72 + 0.46 * s));
        const openP = reduced ? ease.outCubic(q) : lerp(ease.outCubic(q), ease.outBack(q), 0.46);
        const theta = (targetTheta + jitterAng) * openP;
        const whip = reduced ? 0 : Math.sin(clamp01(u / 0.36) * Math.PI) * 0.36;
        const curlAmt = curlLength * wideEase * jitterCurl * (0.62 + 0.38 * Math.abs(tPos)) * (1 + whip);
        const ux = Math.sin(theta);
        const uy = Math.cos(theta);
        const nx = Math.cos(theta);
        const ny = -Math.sin(theta);
        const along = s * len * (1 - 0.14 * curlAmt * curlAmt * s * s);
        const bend = side * curlAmt * len * 0.4 * s * s * (0.58 + 0.42 * s);
        return [baseX + ux * along + nx * bend, pivotY + uy * along + ny * bend];
      },
    });
  }

  // 4. Fresh bamboo fiber sparks flicked off the splitting blade in a single pooled emitter over the peel window.
  const totalSparks = Math.max(6, Math.round((8 + 20 * fiberSpark) * (reduced ? 0.45 : 1) * fx.intensity));
  const stretchAmt = pixel ? 0 : (SPARK_STRETCH[fx.look.sprites.spark] ?? 0.3) * (soft ? 1 : 0.45);
  const sparkAt = 0.05;
  const sparkEmit = Math.max(0.12, pace * 0.92);
  const sparkMaxLife = Math.min(0.32, Math.max(0.14, endAll - sparkAt - sparkEmit));
  const speedMul = (0.7 + 0.54 * fiberSpark) * Math.sqrt(lengthScale) * (reduced ? 0.5 : 1);
  const sparkSizeScale = (0.85 + 0.22 * Math.sqrt(fiberSpark)) * Math.sqrt(lengthScale);
  fx.sprites({
    name: 'fiberSparks',
    sprite: 'spark',
    count: totalSparks,
    at: sparkAt,
    emit: sparkEmit,
    life: [sparkMaxLife * 0.55, sparkMaxLife],
    from: { shape: 'line', from: [0, bladeStartY], to: [0, bladeEndY] },
    dir: Math.PI * 0.5 - playLean,
    spread: Math.min(Math.PI * 1.1, fanSpread * 0.95 + 0.35),
    speed: [1.5 * speedMul, 3.6 * speedMul],
    drag: 4.8,
    gravity: 3.4,
    size: pixel
      ? [0.054 * sparkSizeScale, 0.078 * sparkSizeScale]
      : [0.058 * sparkSizeScale, 0.098 * sparkSizeScale],
    aspect: [1 + 1.4 * stretchAmt, 1 + 2.8 * stretchAmt],
    rot: 'velocity',
    sizeOver: fall(0.32),
    alphaOver: fall(0.55),
    color: own('fiberSparks')
      ? ['primary', 'secondary']
      : soft
        ? ['core', 'accent', 'primary']
        : ['accent', 'primary'],
    glow: soft ? 0.85 : 0.2,
  });

  // 5. Pale dust motes flicked from the fresh inside of the curving strips along the opening fan arc.
  const totalDust = Math.max(6, Math.round(dustCount * (reduced ? 0.45 : 1) * fx.intensity));
  const dustAt = 0.08;
  const dustEmit = Math.max(0.16, pace * 0.96);
  const dustMaxLife = Math.min(0.4, Math.max(0.15, endAll - dustAt - dustEmit));
  const dustSpeed = Math.sqrt(lengthScale) * (reduced ? 0.45 : 1);
  const dustSpan = fanSpread * 0.5;
  fx.sprites({
    name: 'dustMotes',
    sprite: 'mote',
    count: totalDust,
    at: dustAt,
    emit: dustEmit,
    life: [dustMaxLife * 0.55, dustMaxLife],
    from: {
      shape: 'arc',
      r: ribLength * 0.72,
      a0: Math.PI * 0.5 - dustSpan - playLean,
      a1: Math.PI * 0.5 + dustSpan - playLean,
      at: [0, pivotY],
    },
    spread: 1.15,
    speed: [0.6 * dustSpeed, 1.7 * dustSpeed],
    drag: 2.5,
    gravity: 1.6,
    wobble: reduced ? undefined : { amp: 0.08, freq: 4.5 },
    size: pixel ? [0.052, 0.078] : [0.054, 0.092],
    sizeOver: keys([0, 0.35], [0.22, 1], [0.65, 0.85], [1, 0]),
    alphaOver: fall(0.58),
    color: own('dustMotes')
      ? ['primary', 'secondary']
      : soft
        ? ['core', 'primary', 'secondary']
        : ['primary', 'secondary'],
    glow: soft ? 0.65 : 0.1,
  });

  // 6. Scalloped outer crest arc hugging the fanned rib tips, tightly framed over the upper fan arc.
  const arcAt = 0.08 + pace * 0.22;
  const arcDur = Math.max(0.36, endAll - arcAt - 0.02);
  const arcRadius = ribLength * (0.96 - 0.08 * curlLength * wideEase) * k;
  const arcSpan = Math.min(Math.PI * 1.06, fanSpread + curlLength * wideEase * 0.34);
  const arcHalfW = arcRadius * 1.14;
  const arcYScale = 0.62;
  const arcYOff = 0.46;
  const arcHalfH = arcHalfW * arcYScale;
  fx.shape(fanRibCrest, {
    name: 'splitArc',
    at: arcAt,
    dur: arcDur,
    pos: [0, pivotY + arcHalfW * arcYOff],
    size: [arcHalfW, arcHalfH],
    rot: -playLean,
    color: 'accent',
    color2: 'primary',
    color3: hot('splitArc'),
    alpha: fall(0.9),
    glow: soft ? 0.55 : 0.15,
    p: {
      radius: 0.86,
      width: keys([0, 0.028], [0.16, 0.068], [0.74, 0.06], [0.91, 0]),
      spread: arcSpan,
      progress: ramp(0.08, 1, ease.outCubic),
      ribs: splitCount,
      glow: soft ? 0.55 : 0,
      yScale: arcYScale,
      yOff: arcYOff,
    },
  });

  // Warm workshop light accenting the bamboo split cleft.
  fx.light({
    name: 'light',
    at: 0.04,
    dur: Math.min(0.64, 0.26 + pace * 0.55),
    pos: [0, stalkCenterY],
    color: 'primary',
    intensity: bump(0.28),
    radius: ribLength * 1.8,
  });

  if (!reduced) {
    fx.feel({ at: 0.04, shake: 0.06, zoom: 0.015 });
  }

  // Timed workshop audio: steel blade bite, sequential bamboo peel sweep, and fresh mote flick.
  fx.sound('slash', { at: 0.03, pitch: 1.32, volume: 0.75 });
  fx.sound('sweep', { at: 0.1 + pace * 0.25, pitch: 1.2, volume: 0.65 });
  fx.sound('sparkle', { at: 0.18 + pace * 0.5, pitch: 1.15, volume: 0.45 });
}

export default defineEffect({
  id: 'nature.folding-fan-making',
  title: 'Folding Fan Making',
  category: 'nature',
  kind: 'peel',
  objects: ['stalk', 'blade', 'ribs'],
  use: 'A bamboo stalk splits along a steel blade into a fanned row of curved ribs shedding fine dust; place at the craft bench, weapon draw or fan reveal.',
  find: {
    en: ['folding fan', 'bamboo split', 'fan ribs', 'craft', 'bamboo', 'woodworking', 'fan open', 'splinters'],
    zh: ['折扇制作', '劈竹', '竹骨', '折扇', '竹片展开', '手工工艺'],
  },
  events: ['break.wood', 'attack.slash', 'spawn'],
  timing: 'once',
  duration: 1.1,
  extent: 2.1,
  extentMax: 3.3,
  elemental: true,
  source: 'folding-fan-making/bamboo-rib-split-ribbon',
  params: {
    splitCount: {
      default: 8,
      min: 4,
      max: 10,
      about: 'How many curved bamboo ribs peel apart from the stalk into the open fan.',
    },
    fiberSpark: {
      default: 1,
      min: 0.25,
      max: 2.2,
      about: 'Strength, speed and count of the fresh fiber sparks flicked off the splitting blade.',
    },
    curlLength: {
      default: 0.62,
      min: 0.15,
      max: 0.98,
      about: 'How strongly each peeled bamboo strip curves outward along its tip as it opens.',
    },
    ribLength: {
      default: 1.72,
      min: 0.95,
      max: 2.3,
      about: 'Length of the bamboo stalk and each split rib in units; longer ribs open a wider fan.',
    },
    fanSpread: {
      default: 2.15,
      min: 1.0,
      max: 2.65,
      about: 'Total angular span of the opened fan ribs in radians, from a narrow bundle to a wide arc.',
    },
    ribWidth: {
      default: 0.15,
      min: 0.06,
      max: 0.24,
      about: 'Thickness of each curved bamboo strip in units.',
    },
    dustCount: {
      default: 24,
      min: 6,
      max: 48,
      about: 'How many pale dust motes flick free from the fresh inside of the splitting ribs.',
    },
    peelPace: {
      default: 0.36,
      min: 0.14,
      max: 0.56,
      about: 'Seconds taken for the full sequence of strips to peel apart from outer guard ribs to centre.',
    },
  },
  variants: {
    freshBamboo: {
      about: 'Fresh green workshop bamboo with jade ribs, cool steel blade and abundant pale inner dust.',
      colors: ['#4fd678', '#1b7a43', '#bfe2f2', '#f7ffe8'],
      params: { splitCount: 9, curlLength: 0.72, dustCount: 36 },
    },
    lacquerGold: {
      about: 'Ornate crimson and gold festival fan: ten broad wide-spread ribs with bright golden sparks and no blade.',
      colors: ['#e0343a', '#7d1222', '#ffcf48', '#fff5cc'],
      params: { splitCount: 10, fanSpread: 2.55, ribWidth: 0.19, fiberSpark: 1.65, peelPace: 0.24 },
      parts: { blade: { off: true } },
    },
    fineSplint: {
      about: 'Delicate fine-cut bamboo splints: ten hair-thin ribs peeling slowly with deep tip curl and light sparks.',
      speed: 0.82,
      colors: ['#a8d672', '#4c782d', '#e8c476', '#fcffef'],
      params: { splitCount: 10, ribWidth: 0.065, curlLength: 0.96, fiberSpark: 0.35, peelPace: 0.54, dustCount: 38 },
    },
    quickSnap: {
      about: 'A brisk martial fan snap: five bold straighter ribs springing open almost at once with sharp sparks and no dust.',
      speed: 1.35,
      params: { splitCount: 5, fanSpread: 2.35, ribWidth: 0.21, curlLength: 0.24, peelPace: 0.14, fiberSpark: 1.9 },
      parts: { dustMotes: { off: true } },
    },
    handFanShiver: {
      about: 'A rose hand fan snaps open with a quick shiver along its gold-edged folds.',
      speed: 1.24,
      colors: ['#ef5079', '#751949', '#ffbf51', '#fff1ca'],
      scale: 1.28,
      params: { splitCount: 10, ribLength: 1.2, fanSpread: 1.95, ribWidth: 0.24, curlLength: 0.32, peelPace: 0.17 },
      parts: {
        ribs: { size: 1.5 },
        splitArc: { off: true },
        stalk: { off: true },
        blade: { off: true },
        fiberSparks: { off: true },
        dustMotes: { off: true },
      },
    },
    hinokiWood: {
      about: 'Warm hinoki cypress slats: six broad honey-amber ribs opening in a compact fan with lingering dust and no outer arc.',
      colors: ['#e8a44a', '#96511c', '#63c2b8', '#fff4d4'],
      params: { splitCount: 6, ribLength: 1.3, fanSpread: 1.45, ribWidth: 0.21, curlLength: 0.22, dustCount: 38 },
      parts: { splitArc: { off: true } },
    },
    steamedWood: {
      about: 'Steamed wooden ribs turn pale and translucent as a dense drift of pale steam passes over the opening fan without the steel blade.',
      speed: 0.88,
      wind: 26,
      colors: ['#c99051', '#7d4920', '#eaf4f4', '#ffffff'],
      params: { splitCount: 6, ribLength: 1.32, fanSpread: 1.5, ribWidth: 0.2, curlLength: 0.24, fiberSpark: 0.32, dustCount: 48, peelPace: 0.48 },
      parts: {
        blade: { off: true },
        ribs: { opacity: 0.68, brightness: 1.14, saturation: 0.85, colors: ['#c99051', '#f0c88a'] },
        stalk: { opacity: 0.86, brightness: 1.08 },
        dustMotes: { size: 2.5, opacity: 0.72, glow: 1.35, colors: ['#eef7f8', '#cfe6ea'] },
        splitArc: { opacity: 0.45, size: 1.08, glow: 1.4, colors: ['#e8f5f6', '#d5e9ec'] },
        fiberSparks: { density: 0.45 },
      },
    },
    fanSnapShut: {
      about: 'A crimson-and-gold hand fan snaps shut: the open ribs fold back into one tight closed bundle as a rival retreats.',
      colors: ['#b42846', '#43132b', '#e8b354', '#fff2dc'],
      reverse: true,
      speed: 1.32,
      scale: 1.16,
      params: { splitCount: 9, ribLength: 1.38, fanSpread: 1.72, ribWidth: 0.165, curlLength: 0.28, peelPace: 0.14 },
      parts: {
        ribs: { size: 1.3 },
        stalk: { off: true },
        blade: { off: true },
        splitArc: { off: true },
        fiberSparks: { off: true },
        dustMotes: { off: true },
      },
    },
  },
  build(fx) {
    buildFan(fx, false);
  },
  reduced(fx) {
    buildFan(fx, true);
  },
});
