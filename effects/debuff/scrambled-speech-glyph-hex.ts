import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { hexKnotCrest, speechBubbleGlyph } from '../../shapes/debuff-scrambled-speech-glyph-hex.ts';

type Params =
  | 'loopTightness'
  | 'bubbleCount'
  | 'knotSpeed'
  | 'bubbleSize'
  | 'tangleSpread'
  | 'glyphDust'
  | 'inkFlecks'
  | 'wispCount';

const DURATION = 1.45;

/** Computes one speech bubble's orbiting/cinching world position at normalized time u (0..1). */
function bubblePos(
  idx: number,
  count: number,
  u: number,
  spread: number,
  tight: number,
  bubS: number,
  cinchPeakU: number,
  calm: boolean,
  tilt: number,
): [number, number, number] {
  const baseAng = -Math.PI / 2 + (idx + 0.5) * (TAU / count) + (count === 3 ? 0.52 : 0.28);
  // Drift inward to cinch tight while preserving clear visibility of the central knot, then recoil slightly as it pops!
  const pull = u < cinchPeakU
    ? ease.inOut(clamp01(u / cinchPeakU))
    : 1 - 0.34 * ease.outCubic(clamp01((u - cinchPeakU) / (1 - cinchPeakU)));
  const minClear = (count >= 4 ? 0.62 : 0.54) * bubS;
  const minR = Math.max(minClear, spread * (0.68 - 0.16 * Math.min(tight, 1.8)));
  const r = spread * (1 - pull) + minR * pull;
  const twist = (calm ? 0.32 : 1.05) * (0.55 + 0.45 * tight) * pull;
  const ang = baseAng + twist;
  return [Math.cos(ang) * r, Math.sin(ang) * r + 0.1, -tilt * r * Math.cos(ang - 0.35)];
}

/** Shared builder for full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { loopTightness: tight, bubbleCount, knotSpeed: kSpeed, bubbleSize: bubS, tangleSpread: spread,
    glyphDust, wispCount, inkFlecks } = fx.p as Record<Params, number>;
  const count = Math.round(bubbleCount);
  const tilt = fx.rand.range(0.38, 0.64);
  const k = fx.intensity;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop !== 'light';

  const hot: Role = onDark ? 'core' : 'accent';

  // Beat 1: bubbles drift inward while their tails loop & twist toward the central hex knot.
  // Beat 2 (cinchAt): knot cinches tight with bright central tangle glow.
  // Beat 3 (popAt): knot loosens and bubbles pop into buoyant glyph dust & gravity-falling ink shards!
  const cinchAt = Math.min(0.76, Math.max(0.34, 0.56 / kSpeed));
  const popAt = Math.min(0.92, cinchAt + 0.2);
  const bubDur = Math.min(DURATION * 0.86, popAt + 0.24);
  const cinchPeakU = clamp01(cinchAt / bubDur);
  const knotCenter: [number, number] = [0, 0.04];

  // 1. Thin smoky wisps curling gently upward behind the bubbles as the knot loosens (buoyant negative gravity).
  const wispTotal = Math.round(wispCount * k);
  if (wispTotal > 0) {
    fx.sprites({
      name: 'hexWisps',
      at: popAt - 0.04,
      sprite: 'puff',
      count: wispTotal,
      emit: 0.12,
      life: [0.2, 0.32],
      from: { shape: 'disc', r: spread * 0.58, at: [0, 0.08] },
      depthOffset: (p) => (p.r[3] - 0.5) * spread * (tilt + 0.65 * p.u),
      dir: Math.PI / 2,
      spread: 1.5,
      speed: [0.45, 1.05],
      gravity: -0.7,
      drag: 1.5,
      size: flat ? [0.1, 0.17] : [0.17, 0.27],
      sizeOver: pix
        ? keys([0, 0.45], [0.24, 1], [0.72, 0.85], [0.94, 0], [1, 0])
        : keys([0, 0.35], [0.28, 1], [0.76, 1.1], [0.95, 0], [1, 0]),
      rot: [-3.14, 3.14],
      spin: calm ? [-0.4, 0.4] : [-1.5, 1.5],
      alpha: flat ? 1 : 0.48,
      alphaOver: pix ? undefined : fade(0.12, 0.45),
      color: ['primary', 'secondary'],
      glow: 0.36,
    });
  }

  // 2. Twisting speech-bubble tails looping like wet string from each bubble into the central knot!
  const tailDur = Math.min(DURATION * 0.84, popAt + 0.2);
  for (let i = 0; i < count; i++) {
    fx.ribbon({
      name: 'tailKnot',
      at: 0.03,
      dur: tailDur,
      head: (u) => ease.outCubic(Math.min(1, u / 0.28)),
      tail: (u) => ease.in(clamp01((u - 0.68) / 0.26)),
      width: (u) => (0.068 + 0.032 * tight) * keys([0, 0.35], [0.16, 1], [0.72, 0.88], [0.9, 0], [1, 0])(u),
      taper: (s) => 0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, s)),
      color: i % 2 === 0
        ? (onDark ? [hot, 'accent', 'primary'] : ['accent', 'primary', 'secondary'])
        : ['primary', 'secondary', 'accent'],
      alpha: flat ? keys([0, 1], [0.87, 1], [0.92, 0]) : keys([0, 0.9], [0.74, 0.82], [0.93, 0]),
      glow: 0.68,
      segments: 20,
      path: (s, u) => {
        const bu = clamp01((u * tailDur + 0.03) / bubDur);
        const [bx, by, bz] = bubblePos(i, count, bu, spread, tight, bubS, cinchPeakU, calm, tilt);
        const [kx, ky] = knotCenter;
        const toAng = Math.atan2(ky - by, kx - bx);
        const x0 = bx + Math.cos(toAng) * 0.24 * bubS;
        const y0 = by + Math.sin(toAng) * 0.24 * bubS;
        const lx = x0 + (kx - x0) * s;
        const ly = y0 + (ky - y0) * s;
        // Curly wet-string loop swelling in the middle and cinching tighter with loopTightness.
        const loopR = (0.14 + 0.16 * tight) * Math.sin(Math.PI * s) * (1 - 0.35 * ease.outCubic(Math.min(1, u / 0.7)));
        const swirl = TAU * (s * (1.1 + 0.45 * tight) - u * (calm ? 0.5 : 1.45)) + i * (TAU / count);
        const z = bz * (1 - s) + loopR * Math.sin(2 * swirl) * 0.7;
        return [lx + Math.cos(swirl) * loopR, ly + Math.sin(swirl) * loopR, z];
      },
    });
  }

  // 3. Central braided trefoil knot crest tightening where the bubble tails cross + hex cinch light!
  const crestDur = Math.min(DURATION * 0.82, popAt + 0.18);
  fx.shape(hexKnotCrest, {
    name: 'knotCrest',
    at: 0.08,
    dur: crestDur,
    pos: [knotCenter[0], knotCenter[1], 0], facing: 'upright',
    size: (0.78 + 0.22 * tight) * bubS,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.68,
    p: {
      cinch: (u) => {
        const t = u * crestDur + 0.08;
        const up = ease.inOut(clamp01((t - 0.1) / Math.max(0.18, cinchAt - 0.1)));
        const loose = t < popAt ? 0 : ease.outCubic(clamp01((t - popAt) / 0.18));
        return clamp01(up * (1 - 0.75 * loose));
      },
      tight,
      life: (u) => (
        u < 0.16
          ? ease.outCubic(u / 0.16)
          : u < 0.72
            ? 1
            : 1 - ease.in(clamp01((u - 0.72) / 0.22))
      ),
      bloom: 0.72,
    },
  });

  fx.light({
    name: 'knotCrest',
    at: cinchAt - 0.08,
    dur: 0.46,
    pos: knotCenter,
    color: 'accent',
    intensity: keys([0, 0.5], [0.35, 1.35], [1, 0]),
    radius: spread * 1.9,
  });

  // 4. Round scrambled speech bubbles drifting together symmetrically, trembling under the knot, then popping cleanly!
  for (let i = 0; i < count; i++) {
    fx.shape(speechBubbleGlyph, {
      name: 'speechBubbles',
      facing: [tilt * 0.7, 0.24, 1],
      dur: bubDur,
      pos: (u) => bubblePos(i, count, u, spread, tight, bubS, cinchPeakU, calm, tilt),
      size: (u) => {
        const sIn = u < 0.14 ? 0.28 + 0.72 * ease.outBack(u / 0.14) : 1;
        return 0.88 * bubS * sIn;
      },
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0.48,
      p: {
        glyph: i,
        tailAng: (u) => {
          const [bx, by] = bubblePos(i, count, u, spread, tight, bubS, cinchPeakU, calm, tilt);
          return Math.atan2(knotCenter[1] - by, knotCenter[0] - bx);
        },
        tangle: (u) => {
          const t = u * bubDur;
          return ease.inOut(clamp01((t - 0.12) / Math.max(0.16, cinchAt - 0.12)));
        },
        pop: (u) => {
          const t = u * bubDur;
          if (t < popAt - 0.03) return 0;
          return ease.in(clamp01((t - (popAt - 0.03)) / 0.22));
        },
        bloom: 0.65,
      },
    });
  }

  // 5. Sparkling glyph-dust motes bursting upward as the knotted bubbles pop (buoyant negative gravity).
  const dustTotal = Math.round(glyphDust * k);
  if (dustTotal > 0) {
    fx.sprites({
      name: 'glyphSparks',
      at: popAt,
      sprite: 'star',
      count: dustTotal,
      emit: 0.12,
      life: [0.2, 0.34],
      from: { shape: 'ring', r: spread * 0.56, at: [0, 0.1] },
      depthOffset: (p) => (p.r[3] - 0.5) * spread * (tilt + 0.65 * p.u),
      dir: Math.PI / 2,
      spread: TAU,
      speed: [0.75, 1.85],
      gravity: -0.9,
      drag: 1.5,
      size: [0.075, 0.135],
      sizeOver: pix ? keys([0, 0.55], [0.22, 1], [0.72, 0.85], [0.94, 0], [1, 0]) : keys([0, 0.4], [0.22, 1], [0.95, 0], [1, 0]),
      rot: [-3.14, 3.14],
      spin: calm ? [-0.6, 0.6] : [-3.2, 3.2],
      wobble: { amp: calm ? 0.02 : 0.09, freq: 2.2 },
      alphaOver: pix ? undefined : fade(0.08, 0.36),
      color: onDark ? [hot, 'accent', 'primary'] : ['accent', 'primary', 'secondary'],
      glow: 0.88,
    });
  }

  // 6. Broken ink-glyph shards scattering outward and falling under real downward gravity when the bubbles pop!
  const fleckTotal = Math.round(inkFlecks * k);
  if (fleckTotal > 0) {
    fx.sprites({
      name: 'inkShards',
      at: popAt,
      sprite: 'shard',
      count: fleckTotal,
      emit: 0.11,
      life: [0.2, 0.32],
      from: { shape: 'ring', r: spread * 0.5, at: [0, 0.1] },
      depthOffset: (p) => (p.r[3] - 0.5) * spread * (tilt + 0.65 * p.u),
      dir: Math.PI / 2,
      spread: TAU,
      speed: [0.85, 1.95],
      gravity: 3.2,
      drag: 1.25,
      size: [0.075, 0.125],
      aspect: [1.35, 2.05],
      sizeOver: pix ? keys([0, 0.55], [0.2, 1], [0.72, 0.85], [0.94, 0], [1, 0]) : keys([0, 0.4], [0.2, 1], [0.95, 0], [1, 0]),
      rot: [-3.14, 3.14],
      spin: calm ? [-0.8, 0.8] : [-4.5, 4.5],
      alphaOver: pix ? undefined : fade(0.06, 0.32),
      color: ['accent', 'secondary', 'primary'],
      glow: 0.58,
    });
  }

  // ---- Timed playful curse audio & tactile snap: twisting string pull, tight cinch creak, bubbly glyph pop!
  fx.sound('whoosh', { at: 0.08, volume: 0.32, pitch: 0.82 + 0.16 * kSpeed });
  fx.sound('sweep', { at: cinchAt, volume: 0.44, pitch: 0.9 + 0.14 * tight });
  fx.sound('pop', { at: popAt, volume: 0.52, pitch: 1.05 + 0.12 * count });
  fx.sound('sparkle', { at: popAt + 0.03, volume: 0.34, pitch: 1.18 });
  fx.feel({ at: popAt, shake: 0.09 });
}

export default defineEffect({
  id: 'debuff.scrambled-speech-glyph-hex',
  title: 'Scrambled Speech Glyph Hex',
  category: 'debuff',
  kind: 'orbit',
  source: 'scrambled-speech-glyph-hex/snarlwhisk-bubble-knot',
  use: 'Round speech bubbles filled with jumbled glyphs drift together as their tails twist into a tight central knot, then pop into sparkling glyph dust and ink flecks; play for silence, confuse or muddled-speech hexes.',
  find: {
    en: ['speech bubble', 'scrambled speech', 'glyph hex', 'bubble knot', 'garbled', 'confuse', 'silence curse', 'tangled tails', 'mumble', 'word curse'],
    zh: ['乱码对话泡', '结绳诅咒', '缄默', '混乱', '符文气泡', '语言诅咒', '乱语术'],
  },
  events: ['spell.cast', 'ui.error', 'enemy.alert'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  center: [0, 0.08],
  // At tangleSpread 1.75, bubbleSize 1.45, loopTightness 1.9, bubbleCount 4.
  extentMax: 3.9,
  elemental: true,
  params: {
    loopTightness: {
      default: 1.0, min: 0.4, max: 1.9,
      about: 'How tightly the speech-bubble tails cinch inward and curl around the central hex knot.',
    },
    bubbleCount: {
      default: 3, min: 2, max: 4,
      about: 'Number of round scrambled speech bubbles drifting together into the knot; rounded to a whole number.',
    },
    knotSpeed: {
      default: 1.0, min: 0.55, max: 1.75,
      about: 'Speed at which the bubbles pull together, twist their tails tight and pop into glyph dust.',
    },
    bubbleSize: {
      default: 1.08, min: 0.6, max: 1.45,
      about: 'Scale of each round speech bubble and its scrambled glyph markings.',
    },
    tangleSpread: {
      default: 1.15, min: 0.65, max: 1.75,
      about: 'Starting orbit radius of the drifting speech bubbles before the knot pulls them together, in units.',
    },
    glyphDust: {
      default: 20, min: 0, max: 44,
      about: 'Sparkling glyph-dust motes released when the tangled speech bubbles pop; 0 for none.',
    },
    inkFlecks: {
      default: 18, min: 0, max: 42,
      about: 'Broken ink-glyph shards scattering outward and falling under gravity on pop; 0 for none.',
    },
    wispCount: {
      default: 12, min: 0, max: 28,
      about: 'Thin hazy wisps curling upward as the knot loosens and dissolves; 0 for none.',
    },
  },
  variants: {
    jesterCurse: {
      about: 'Playful royal-violet speech bubbles and plum ink with electric lime runes knotting swiftly into a four-bubble tangle.',
      colors: ['#9b5de5', '#2b194d', '#c7f950'],
      params: { bubbleCount: 4, knotSpeed: 1.35, loopTightness: 1.5, glyphDust: 34 },
    },
    tavernRumor: {
      about: 'Warm amber market bubbles and deep mahogany ink pulling tight with lively crimson-coral scramble sparks.',
      colors: ['#f4a261', '#4a2511', '#ff4d6d'],
      params: { bubbleSize: 1.22, tangleSpread: 1.45, inkFlecks: 34, wispCount: 20 },
    },
    arcaneSilence: {
      about: 'Crisp icy-cyan muffling hex cinching two oversized speech bubbles into a crushing tight knot with bright sparks.',
      colors: ['#4cc9f0', '#1d2d50', '#f72585'],
      glow: 1.25,
      params: { bubbleCount: 2, bubbleSize: 1.38, loopTightness: 1.85, glyphDust: 36 },
    },
    quietMumble: {
      about: 'Two small slow-drifting speech bubbles knotting loosely with no falling ink shards, no wisps and knot crest off.',
      speed: 0.78,
      params: { bubbleCount: 2, bubbleSize: 0.78, loopTightness: 0.55, inkFlecks: 0, wispCount: 0 },
      parts: { knotCrest: { off: true } },
    },
    chaoticBabble: {
      about: 'Four frantic teal-and-amber speech bubbles tangling fast and bursting into dense falling ink shards and sparks.',
      colors: ['#2ec4b6', '#1b263b', '#ff9f1c'],
      speed: 1.24,
      params: { bubbleCount: 4, knotSpeed: 1.65, inkFlecks: 40, glyphDust: 38 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
