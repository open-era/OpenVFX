import { bump, clamp01, defineEffect, ease, fade, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { frostHand, frostHexRing, frostStar } from '../../shapes/ice-numb-fingers-frost-hex.ts';

type Params =
  | 'tipGlowStrength'
  | 'pallorTint'
  | 'tipCount'
  | 'handScale'
  | 'hexRadius'
  | 'ribbonWidth'
  | 'rimeRate'
  | 'flakeRate';

// Two seconds: exact whole frame count in both stepped themes (30 at 15 fps toon, 24 at 12 fps pixel).
const PERIOD = 2;
const OPEN = 0.3;
const RELEASE = 0.55;
const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;

// Normalized q-space fingertip coordinates matching frostHand (inside q = uv * 1.44):
// Ordered by priority: middle, index, ring, pinky, thumb.
const TIP_COORDS: readonly Vec2[] = [
  [0.0, 0.65],
  [-0.24, 0.57],
  [0.24, 0.55],
  [0.44, 0.35],
  [-0.48, 0.08],
];

/** Clean shrink-out multiplier over release (0 at stop, 1 at end), cutting off cleanly on flat themes. */
function makeCloseSize(flat: boolean): (e: number) => number {
  return (e) => {
    const s = 1 - ease.in(clamp01(e / 0.74));
    return flat && s < 0.24 ? 0 : s;
  };
}

/** Shared builder for full and reduced-motion sustained plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const tipGlow = fx.p.tipGlowStrength;
  const pallor = fx.p.pallorTint;
  const tips = Math.round(fx.p.tipCount);
  const handS = fx.p.handScale * k;
  const hexR = fx.p.hexRadius * k;
  const ribW = fx.p.ribbonWidth * k;
  const flat = fx.look.solid > 0;
  const closeS = makeCloseSize(flat);
  // Fingertip rime stars snuff out first during thaw so they never float detached as the hand shrinks.
  const closeTips = (e: number): number => {
    const s = 1 - ease.in(clamp01(e / 0.44));
    return flat && s < 0.24 ? 0 : s;
  };

  const handPosY = -0.08;
  const hexPosY = 0.02;
  // Subtle seeded cant so each play tilts the hex ring & hand by a slight natural angle.
  const hexStartSpin = fx.rand.angle();

  // Exact world-space fingertip coordinate for finger index i (0..4).
  const tipWorld = (i: number): Vec2 => {
    const coord = TIP_COORDS[i] ?? TIP_COORDS[0]!;
    return [(coord[0] / 1.44) * handS, handPosY + ((coord[1] - 0.014) / 1.44) * handS];
  };

  // ---- 1. Six-pointed crystalline frost-hex sigil ring framing the cursed hand.
  const hexW = 0.105 + 0.028 * fx.look.chunk;
  fx.shape(frostHexRing, {
    name: 'hexRing',
    loop: false,
    dur: OPEN,
    pos: [0, hexPosY],
    size: (u) => hexR * 1.38 * (0.28 + 0.72 * ease.outCubic(u)),
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    alpha: flat ? 1 : (u) => 0.88 * ease.out(u),
    glow: 0.62,
    p: { radius: 0.72, width: hexW, breath: 0, spin: hexStartSpin },
  });
  fx.shape(frostHexRing, {
    name: 'hexRing',
    at: OPEN,
    pos: [0, hexPosY],
    size: hexR * 1.38,
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    alpha: flat ? 1 : (u) => 0.82 + 0.14 * (0.5 - 0.5 * Math.cos(u * TAU)),
    glow: 0.66,
    p: {
      radius: 0.72,
      width: hexW,
      breath: (u) => 0.5 - 0.5 * Math.cos(u * TAU),
      // 1/6 turn (TAU / 6) maps 6-fold hex symmetry identically onto itself at u = 1!
      spin: calm ? hexStartSpin : (u) => hexStartSpin + (TAU / 6) * u,
    },
    close: {
      size: closeS,
      p: { width: (e) => (flat && closeS(e) <= 0 ? 0 : 1) },
    },
  });

  // ---- 2. Chilled frosted hand silhouette with spreading icy pallor and glowing numb fingertips.
  fx.shape(frostHand, {
    name: 'frostHand',
    loop: false,
    dur: OPEN,
    pos: [0, handPosY],
    size: (u) => handS * (0.32 + 0.68 * ease.outBack(u)),
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    alpha: flat ? 1 : (u) => ease.out(clamp01(u / 0.5)),
    glow: 0.82,
    p: {
      glow: (u) => tipGlow * (0.35 + 0.65 * ease.out(u)),
      pallor: (u) => pallor * (0.25 + 0.75 * ease.out(u)),
      tips,
      curl: 0.3,
    },
  });
  fx.shape(frostHand, {
    name: 'frostHand',
    at: OPEN,
    pos: [0, handPosY],
    size: handS,
    // Faint chilled stiff-finger shudder on full motion; completely steady on reduced motion.
    rot: calm ? 0 : (u) => 0.025 * Math.sin(u * TAU * 2),
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    alpha: 1,
    glow: 0.88,
    p: {
      // Steady cold sheen that swells softly through each breath.
      glow: (u) => tipGlow * (0.88 + 0.24 * (0.5 - 0.5 * Math.cos(u * TAU))),
      pallor,
      tips,
      curl: (u) => 0.25 + 0.25 * (0.5 - 0.5 * Math.cos(u * TAU)),
    },
    close: {
      size: closeS,
    },
  });

  // ---- 3. Six-pointed rime crystal glints pulsing over each of the `tipCount` lit fingertips.
  const starBase = (0.19 + 0.14 * tipGlow) * k;
  for (let i = 0; i < tips; i += 1) {
    const pos = tipWorld(i);
    const phase = (i / Math.max(1, tips)) * TAU;
    fx.shape(frostStar, {
      name: 'tipOrbs',
      at: OPEN,
      pos,
      size: (u) => starBase * (0.86 + 0.22 * Math.sin(u * TAU + phase)),
      color: 'primary',
      color2: 'accent',
      color3: 'core',
      alpha: flat ? 1 : (u) => 0.84 + 0.16 * Math.sin(u * TAU + phase),
      glow: 0.95,
      p: {
        size: 0.72,
        // 1/6 turn wraps 6-fold star symmetry seamlessly at u = 1.
        spin: calm ? phase : (u) => phase + (TAU / 6) * u,
      },
      close: {
        size: closeTips,
      },
    });
  }

  // ---- 4. Two pale cold-ink ribbons curling gently up around the numb fingers inside the hex ring.
  const ribbonClose = {
    size: keys([0, 1], [0.48, 0]),
    alpha: keys([0, 1], [0.44, 1], [0.56, 0]),
  };
  for (let side = 0; side < 2; side += 1) {
    const dir = side === 0 ? -1 : 1;
    const uStart = side === 0 ? 0.04 : 0.52;
    const uSpan = 0.44;
    fx.ribbon({
      name: 'chillRibbons',
      at: OPEN,
      segments: 16,
      path: (s): Vec2 => {
        const ang = (side === 0 ? 2.55 : 0.6) + dir * (calm ? s * 0.65 : s * 1.35);
        const rad = hexR * (0.94 + 0.14 * Math.sin(s * Math.PI));
        return [Math.cos(ang) * rad, hexPosY + Math.sin(ang) * rad];
      },
      head: (u) => ease.outCubic(clamp01((u - uStart) / (uSpan * 0.72))),
      tail: (u) => {
        const w = (u - (uStart + uSpan * 0.22)) / (uSpan * 0.78);
        return w <= 0 ? 0 : ease.in(clamp01(w));
      },
      width: (u) => {
        const local = clamp01((u - uStart) / uSpan);
        const env = u < uStart || u > uStart + uSpan ? 0 : bump(0.45)(local);
        const w = ribW * env;
        return flat && w < 0.02 ? 0 : w;
      },
      taper: (s) => Math.sin(s * Math.PI) ** 0.7,
      color: ['core', 'accent', 'primary'],
      alpha: flat ? 1 : 0.9,
      glow: 0.88,
      close: ribbonClose,
    });
  }

  // ---- 5. Sparkling rime motes lifting buoyantly off the glowing fingertips (real negative gravity).
  if (fx.p.rimeRate >= 1) {
    fx.sprites({
      name: 'rimeMotes',
      at: OPEN * 0.6,
      sprite: 'mote',
      rate: fx.p.rimeRate * fx.intensity,
      life: [0.52, 0.88],
      from: { shape: 'box', w: 0.85 * handS, h: 0.32 * handS, at: [0, handPosY + 0.42 * handS] },
      dir: UP,
      spread: 0.9,
      speed: [0.55, 1.35],
      gravity: -1.35,
      drag: 1.25,
      wobble: calm ? undefined : { amp: 0.12, freq: 1.6 },
      size: [0.052 * k, 0.095 * k],
      sizeOver: flat ? keys([0, 0.4], [0.16, 1], [0.76, 0.75], [1, 0]) : keys([0, 0.25], [0.16, 1], [1, 0.15]),
      alphaOver: flat ? undefined : fade(0.1, 0.28),
      color: ['core', 'primary', 'accent'],
      glow: 0.95,
      close: { size: keys([0, 1], [0.32, 0]) },
    });
  }

  // ---- 6. Crisp crystalline frost flecks shedding downward off the chilled knuckles under real gravity.
  if (fx.p.flakeRate >= 1) {
    fx.sprites({
      name: 'frostFlakes',
      at: OPEN,
      sprite: 'shard',
      rate: fx.p.flakeRate * fx.intensity,
      life: [0.48, 0.82],
      from: { shape: 'box', w: 0.9 * handS, h: 0.32 * handS, at: [0, handPosY + 0.06 * handS] },
      dir: DOWN,
      spread: 0.55,
      speed: [0.45, 1.1],
      gravity: 2.45,
      drag: 0.55,
      spin: calm ? 0 : [-4, 4],
      size: [0.058 * k, 0.105 * k],
      sizeOver: flat ? keys([0, 0.4], [0.15, 1], [0.78, 0.8], [1, 0]) : keys([0, 0.25], [0.15, 1], [0.8, 0.85], [1, 0.1]),
      alphaOver: flat ? undefined : fade(0.08, 0.24),
      color: ['accent', 'primary', 'core'],
      glow: 0.8,
      close: { size: keys([0, 1], [0.32, 0]) },
    });
  }

  // ---- 7. Cold fingertip aura light illuminating the cursed hand.
  fx.light({
    name: 'hexLight',
    at: OPEN,
    pos: [0, handPosY + 0.32 * handS],
    color: 'primary',
    intensity: (u) => (0.55 + 0.55 * tipGlow) * (0.84 + 0.18 * pulse(1)(u)),
    radius: (1.8 + 1.15 * hexR) * k,
    close: { alpha: keys([0, 1], [0.7, 0]) },
  });

  // ---- Thaw & release flourish when stop() is called: a brief puff of melting rime glints.
  if (fx.p.rimeRate >= 1) {
    fx.sprites({
      name: 'rimeMotes',
      when: 'stop',
      sprite: 'mote',
      count: Math.max(4, Math.round(fx.p.rimeRate * 0.38 * k)),
      emit: 0.08,
      life: [0.16, 0.24],
      from: { shape: 'box', w: 0.65 * handS, h: 0.35 * handS, at: [0, handPosY + 0.25 * handS] },
      dir: UP,
      spread: 1.0,
      speed: [0.6, 1.3],
      gravity: -1.2,
      drag: 1.6,
      size: [0.055 * k, 0.092 * k],
      sizeOver: keys([0, 1], [0.7, 0.8], [1, 0]),
      alphaOver: flat ? undefined : fade(0.05, 0.18),
      color: ['core', 'primary', 'accent'],
      glow: 0.9,
    });
  }

  // ---- Subtle frost-curse audio cues (chilled settle on apply, rime shimmer, quiet thaw).
  fx.sound('charge', { at: 0.04, pitch: 1.35, volume: 0.42 });
  fx.sound('sparkle', { at: OPEN, pitch: 1.25, volume: 0.34 });
  fx.sound('whoosh', { when: 'stop', pitch: 1.2, volume: 0.32 });
}

export default defineEffect({
  id: 'ice.numb-fingers-frost-hex',
  title: 'Numb Fingers Frost Hex',
  category: 'ice',
  kind: 'glyph',
  objects: ['frostHand'],
  source: 'numb-fingers-frost-hex/numb-fingers-tip-glow',
  use: 'A sustained chill status curse: pale light gathers on cursed fingertips with creeping icy pallor, a breathing six-pointed frost-hex sigil and drifting rime. Play while chilled and stop on thaw.',
  find: {
    en: ['numb fingers', 'frost hex', 'chill curse', 'icy fingertips', 'rime curse', 'cold debuff', 'freeze status'],
    zh: ['僵指霜咒', '寒指诅咒', '冰霜减益', '冻伤指尖', '霜印', '寒气状态'],
  },
  events: ['debuff.freeze', 'debuff.slow', 'debuff.curse'],
  timing: 'sustained',
  duration: PERIOD,
  attack: OPEN,
  release: RELEASE,
  extent: 2.05,
  center: [0, 0.04],
  // Max params: hexRadius 1.92 + handScale 1.85 + tipGlow 1.85 + buoyant rime & falling flakes.
  extentMax: 3.25,
  elemental: true,
  params: {
    tipGlowStrength: {
      default: 1.0, min: 0.35, max: 1.85,
      about: 'Size and brightness of the cold glow and crystal glints gathering at each cursed fingertip.',
    },
    pallorTint: {
      default: 0.62, min: 0.1, max: 1.0,
      about: 'How far the icy pallor creeps down from the fingertips across the knuckles and palm.',
    },
    tipCount: {
      default: 5, min: 2, max: 5,
      about: 'Number of fingertips carrying the active frost-hex tip glow and rime glints; rounded to a whole number.',
    },
    handScale: {
      default: 1.4, min: 0.85, max: 1.85,
      about: 'Overall scale of the chilled cursed hand silhouette, in units.',
    },
    hexRadius: {
      default: 1.38, min: 0.82, max: 1.92,
      about: 'Radius in units of the six-pointed frost-hex sigil ring framing the hand.',
    },
    ribbonWidth: {
      default: 0.095, min: 0.04, max: 0.2,
      about: 'Thickness in units of the pale cold-ink threads curling around the numb fingers.',
    },
    rimeRate: {
      default: 16, min: 0, max: 38,
      about: 'Sparkling rime motes lifting buoyantly off the cursed fingertips per second; 0 for none.',
    },
    flakeRate: {
      default: 12, min: 0, max: 30,
      about: 'Crystalline frost flecks detaching and falling from the knuckles per second; 0 for none.',
    },
  },
  variants: {
    frostbitePallor: {
      about: 'Deep winter chill: icy glacier-blue fingertips, crisp violet-frost hex ring, high pallor and heavy rime flakes.',
      colors: ['#5ee2ff', '#314c8c', '#a98cff', '#f0fcff'],
      params: { tipGlowStrength: 1.35, pallorTint: 0.88, tipCount: 5, flakeRate: 26, rimeRate: 24 },
    },
    twoFingerHex: {
      about: 'Focused two-finger curse mark: bright silver-teal glow on index and middle tips, compact ring and no falling flakes.',
      colors: ['#24c9b8', '#2c546e', '#74a8ff', '#e8ffff'],
      params: { tipCount: 2, tipGlowStrength: 1.2, pallorTint: 0.35, hexRadius: 1.0, flakeRate: 0, rimeRate: 14 },
    },
    glacialBind: {
      about: 'Heavy deep-freeze bind: wide crystalline hex cage, thick frost threads, slow breathing cadence and towering chill.',
      colors: ['#3b9cff', '#1f3366', '#6cf2ff', '#ffffff'],
      speed: 0.8,
      params: { hexRadius: 1.78, handScale: 1.55, ribbonWidth: 0.17, tipGlowStrength: 1.55, flakeRate: 22 },
    },
    spectralChill: {
      about: 'Disembodied frosted hand with vivid mint-jade glowing fingertips, rising rime and no outer hex ring.',
      colors: ['#26d99a', '#2d4b73', '#8b78ff', '#f0fff8'],
      params: { handScale: 1.48, tipGlowStrength: 1.3, pallorTint: 0.72, rimeRate: 28, flakeRate: 10 },
      parts: { hexRing: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
