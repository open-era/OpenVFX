import { bump, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { elytraSeam, elytraShell, elytraWings } from '../../shapes/spawn-beetle-elytra-split.ts';

type Params =
  | 'seamWidth'
  | 'crackSpeed'
  | 'glowDepth'
  | 'shellSize'
  | 'wingSpan'
  | 'flutterRate'
  | 'glintSparks'
  | 'motes';

const DURATION = 0.96;
const UP = Math.PI / 2;

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const seamW = fx.p.seamWidth;
  const crackSpeed = fx.p.crackSpeed;
  const glowDepth = fx.p.glowDepth;
  const shellSize = fx.p.shellSize;
  const wingSpan = fx.p.wingSpan;
  const flutterRate = fx.p.flutterRate;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Per-play organic variation so repeated plays never look identical.
  const glintShift = fx.rand.range(-0.24, 0.24);
  const sheenOffset = fx.rand.range(-0.12, 0.12);
  const flutterPhase = fx.rand.angle();

  // How long the central hairline crack takes to zip from neck to tail; clamped so even at the slowest setting
  // the split, wings and sparks finish cleanly inside DURATION.
  const crackDur = Math.min(0.38, Math.max(0.13, 0.27 / crackSpeed));
  // Exact moment the hairline crack breaks through and the cases click open.
  const popAt = crackDur * 0.65;

  // ---- 1. Warm inner light spilling through the central hairline seam (drawn behind shell & wings)
  const seamDur = 0.84;
  const seamCrackU = Math.min(0.54, crackDur / seamDur);
  const seamPopU = popAt / seamDur;
  const seamOpenU = Math.min(0.68, seamPopU + 0.18);
  const peakSeamW = 0.075 + 0.34 * seamW;
  const seamAlpha = flat ? 1 : keys([0, 0.45], [seamPopU, 1], [0.76, 0.92], [1, 0]);

  fx.shape(elytraSeam, {
    name: 'seamGlow',
    dur: seamDur,
    size: shellSize * 1.18 * k,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: 0.95,
    alpha: seamAlpha,
    p: {
      crack: (u) => (u < seamCrackU ? 0.08 + 0.92 * ease.inOut(u / seamCrackU) : 1),
      width: keys(
        [0, 0.018],
        [seamPopU, 0.045],
        [seamOpenU, peakSeamW],
        [0.74, peakSeamW * 0.86],
        [0.95, 0],
      ),
      depth: (u) => glowDepth * keys([0, 0.3], [seamOpenU, 1], [0.74, 0.88], [0.96, 0])(u),
      length: 0.54,
    },
  });

  fx.light({
    name: 'seamGlow',
    at: popAt * 0.5,
    dur: 0.68,
    color: 'accent',
    intensity: (u) => 1.35 * glowDepth * keys([0, 0.25], [0.22, 1], [1, 0])(u),
    radius: shellSize * 2.8,
  });

  // ---- 2. Iridescent beetle wing cases cracking along the centre and hinging outward on shoulder pivots
  const shellDur = 0.86;
  const shellCrackU = Math.min(0.52, crackDur / shellDur);
  const shellPopU = popAt / shellDur;
  const shellOpenU = Math.min(0.66, shellPopU + 0.2);
  const shellAlpha = flat ? 1 : keys([0, 0.88], [0.08, 1], [0.78, 1], [1, 0]);

  fx.shape(elytraShell, {
    name: 'shell',
    dur: shellDur,
    size: shellSize * 1.42 * k,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.25,
    alpha: shellAlpha,
    p: {
      crack: (u) => (u < shellCrackU ? ease.inOut(u / shellCrackU) : 1),
      split: (u) => {
        if (u <= shellPopU) return 0;
        if (u >= shellOpenU) return 1;
        return ease.outBack((u - shellPopU) / (shellOpenU - shellPopU));
      },
      gap: 0.06 + 0.44 * seamW,
      angle: 0.38 + 0.66 * seamW,
      sheen: (u) => Math.max(0, Math.min(1, ease.inOut(u) + sheenOffset * Math.sin(u * Math.PI))),
      scale: keys([0, 0.86], [0.1, 1], [0.78, 1], [0.95, 0]),
    },
  });

  // ---- 3. Translucent veined hind wings slipping free, lifting upward and fluttering rapidly
  const wingAt = popAt * 0.84;
  const wingDur = 0.88 - wingAt;
  const wingAlpha = flat ? 1 : keys([0, 0.25], [0.14, 1], [0.78, 1], [1, 0]);
  const buzzAmt = calm ? 0 : Math.min(1, (flutterRate - 2) / 18);
  const flutterAmp = calm ? 0.14 : 0.22 + 0.18 * buzzAmt;

  fx.shape(elytraWings, {
    name: 'wings',
    at: wingAt,
    dur: wingDur,
    size: wingSpan * 1.24 * k,
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: 0.68,
    alpha: wingAlpha,
    p: {
      unfold: (u) => (u < 0.26 ? 0.08 + 0.92 * ease.outBack(u / 0.26) : 1),
      flutter: (u) =>
        calm
          ? flutterAmp * ease.out(Math.min(1, u / 0.4))
          : Math.sin(u * wingDur * flutterRate * TAU + flutterPhase) * flutterAmp * keys([0, 0.5], [0.18, 1], [0.84, 0.75], [1, 0])(u),
      buzz: buzzAmt,
      span: 0.94,
      close: keys([0, 1], [0.78, 1], [0.95, 0]),
    },
  });

  // ---- 4. Paired metallic glint arcs sweeping along the parting outer shoulders of the wing cases
  const glintDur = 0.38;
  const glintAlpha = flat ? 1 : fade(0.08, 0.28);
  const glintBaseW = (0.12 + 0.045 * chunk) * Math.min(1.25, shellSize * 0.78) * k;
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'glints',
      at: popAt,
      dur: glintDur,
      segments: 16,
      path: (s, u) => {
        const open = ease.outCubic(u);
        const theta = -0.25 + glintShift + s * 2.15;
        const rx = shellSize * (0.48 + seamW * 0.5 + 0.36 * open) * k;
        const ry = shellSize * (0.78 + 0.1 * open) * k;
        return [side * (0.12 * shellSize * k + Math.sin(theta) * rx), Math.cos(theta) * ry + 0.08 * shellSize * open * k];
      },
      head: ramp(0.08, 1, ease.outCubic),
      tail: keys([0, 0], [0.22, 0], [1, 1]),
      width: (u) => glintBaseW * keys([0, 0.25], [0.24, 1], [0.7, 0.68], [1, 0])(u),
      taper: (s) => Math.sin(s * Math.PI),
      color: ['core', 'accent', 'primary'],
      alpha: glintAlpha,
      glow: 0.92,
    });
  }

  // ---- 5. Crisp chitin-click ring snapping outward at the split moment
  const ringSize = (shellSize * 1.18 + seamW * 0.55) * k;
  if (flat) {
    fx.shape(solidRing, {
      name: 'clickRing',
      at: popAt,
      dur: 0.27,
      size: ringSize,
      color: 'secondary',
      color2: 'accent',
      glow: 0,
      p: {
        radius: ramp(0.24, 0.92, ease.outCubic),
        width: ramp(0.14 * chunk, 0),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'clickRing',
      at: popAt,
      dur: 0.28,
      size: ringSize,
      color: 'secondary',
      color2: 'accent',
      glow: 0.85,
      alpha: fall(0.15, ease.out),
      p: {
        radius: ramp(0.24, 0.92, ease.outCubic),
        width: ramp(0.13, 0.02, ease.out),
        bloom: 0.75,
      },
    });
  }

  // ---- 6. Metallic glint sparks snapping outward from the hairline seam under real gravity
  if (fx.p.glintSparks >= 1) {
    const sparkTop = 4.4 + crackSpeed * 1.2;
    fx.sprites({
      name: 'sparks',
      at: popAt,
      sprite: 'spark',
      count: fx.p.glintSparks * fx.intensity,
      emit: 0.1,
      life: [0.22, 0.42],
      from: { shape: 'ring', r: Math.max(0.22, shellSize * 0.28) },
      spread: TAU,
      speed: [sparkTop * 0.55, sparkTop],
      drag: 3.1,
      gravity: 4.6,
      size: [0.068, 0.11],
      aspect: [2.4, 4.2],
      rot: 'velocity',
      sizeOver: pix ? keys([0, 0.55], [0.15, 1], [0.75, 0.8], [1, 0]) : fall(0.32),
      alphaOver: pix ? undefined : fade(0.05, 0.35),
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });
  }

  // ---- 7. Warm luminous motes drifting buoyantly upward from beneath the opened cases
  if (fx.p.motes >= 1) {
    fx.sprites({
      name: 'motes',
      at: popAt + 0.04,
      sprite: 'mote',
      count: fx.p.motes * fx.intensity,
      emit: 0.16,
      life: [0.28, 0.44],
      from: { shape: 'box', w: Math.max(0.4, seamW * shellSize * 1.55), h: shellSize * 0.78 },
      dir: UP,
      spread: 1.85,
      speed: [0.85, 1.85],
      drag: 1.4,
      gravity: -2.5 * (0.65 + 0.35 * glowDepth),
      wobble: calm ? undefined : { amp: 0.16, freq: 2.8 },
      size: [0.068, 0.115],
      sizeOver: pix ? keys([0, 0.4], [0.18, 1], [0.76, 0.85], [1, 0]) : bump(0.28),
      alphaOver: pix ? undefined : fade(0.1, 0.38),
      color: ['accent', 'primary', 'secondary'],
      glow: 0.9,
    });
  }

  fx.feel({ at: popAt, shake: 0.14, zoom: 0.03, hitstop: 25 });
  fx.sound('pop', { at: popAt, volume: 0.75, pitch: 1.25 });
  fx.sound('whoosh', { at: popAt + 0.08, volume: 0.55, pitch: 1.3 });
  fx.sound('sparkle', { at: popAt + 0.16, volume: 0.45 });
}

export default defineEffect({
  id: 'spawn.beetle-elytra-split',
  title: 'Beetle Elytra Split',
  category: 'spawn',
  kind: 'peel',
  objects: ['shell', 'wings'],
  use: 'A shapeshifter or insectoid creature splits its wing cases open along a glowing hairline seam and unfurls buzzing wings; play centred on the character torso.',
  find: {
    en: ['beetle elytra split', 'wing case crack', 'shapeshift', 'insect wings', 'carapace split', 'chitin crack', 'shell open', 'metamorphosis'],
    zh: ['甲虫鞘翅裂开', '虫壳裂变', '变形展开', '翅膀展开', '鞘翅分裂', '甲壳开裂'],
  },
  events: ['spawn', 'spawn.enemy'],
  timing: 'once',
  duration: DURATION,
  attack: 0.2,
  extent: 2.2,
  // At max shellSize (1.9), wingSpan (2.2), seamWidth (0.65), crackSpeed (2), glowDepth (2), all shapes and sparks stay inside 3.4 units.
  extentMax: 3.4,
  elemental: true,
  source: 'beetle-elytra-split/ashvale-hairline-seam-crack',
  params: {
    seamWidth: { default: 0.28, min: 0.1, max: 0.65, about: 'How wide the central seam opens between the parted wing cases, as a share of shell width.' },
    crackSpeed: { default: 1, min: 0.45, max: 2, about: 'How fast the hairline crack zips from neck to tail and pops the cases apart.' },
    glowDepth: { default: 1, min: 0.3, max: 2, about: 'Strength and reach of the warm inner light spilling through the seam.' },
    shellSize: { default: 1.25, min: 0.65, max: 1.9, about: 'Half-height of the curved beetle wing cases in units.' },
    wingSpan: { default: 1.55, min: 0.7, max: 2.2, about: 'Outward reach of the unfurling translucent hind wings in units.' },
    flutterRate: { default: 7.5, min: 3, max: 22, about: 'Wing flutter beats per second as the hind wings slip free.' },
    glintSparks: { default: 14, min: 0, max: 32, about: 'Metallic glint sparks snapping out of the seam on split; 0 for none.' },
    motes: { default: 12, min: 0, max: 30, about: 'Warm luminous motes drifting up from beneath the opened cases; 0 for none.' },
  },
  variants: {
    scarabGold: {
      about: 'A gilded royal scarab split with burnished gold shells, emerald-mint wings, deeper seam light and rich sparks.',
      colors: ['#ffd24a', '#9e5e10', '#4ef2a1', '#fff8d6'],
      params: { shellSize: 1.55, wingSpan: 1.75, glowDepth: 1.6, glintSparks: 24 },
    },
    quickSnap: {
      about: 'A brisk, compact combat split that cracks open rapidly with fast wing flutter and no lingering motes.',
      speed: 1.35,
      params: { crackSpeed: 1.85, seamWidth: 0.45, shellSize: 0.9, wingSpan: 1.05, flutterRate: 18, motes: 0 },
    },
    obsidianMoth: {
      about: 'A nocturnal violet-indigo carapace opening slowly with cyan translucent wings, drifting motes and no click ring.',
      colors: ['#5c3dff', '#221048', '#78f5ff', '#e8ffff'],
      speed: 0.8,
      params: { crackSpeed: 0.6, seamWidth: 0.52, glowDepth: 1.5, motes: 26, glintSparks: 6 },
      parts: { clickRing: { off: true } },
    },
    emeraldSheen: {
      about: 'An iridescent forest beetle split with emerald-bronze cases, lime-gold inner glow and wide buzzing wings.',
      colors: ['#1fd676', '#105c45', '#d4ff4a', '#f2ffcf'],
      params: { seamWidth: 0.34, wingSpan: 1.65, flutterRate: 14, glintSparks: 18 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
