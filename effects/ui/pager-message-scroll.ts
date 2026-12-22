import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { pagerBody, pagerChirpRing, pagerLcdScreen, pagerSpeakerWaves } from '../../shapes/ui-pager-message-scroll.ts';

type Params =
  | 'chirpCount'
  | 'ringSpread'
  | 'screenGlow'
  | 'pagerSize'
  | 'scrollSpeed'
  | 'ringWidth'
  | 'sparks'
  | 'motes';

const UP = Math.PI / 2;
const DURATION = 2.6;

/** Shared builder for standard and reduced-motion versions so parts, timings and sounds stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const chirps = Math.round(fx.p.chirpCount);
  const spread = fx.p.ringSpread;
  const glowAmt = fx.p.screenGlow;
  const P = fx.p.pagerSize;
  const scrollSpd = fx.p.scrollSpeed;
  const ringW = fx.p.ringWidth;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const pagerQuad = P * 1.12;
  // Speaker grille sits on the upper-right face of the pager body.
  const spkPos: readonly [number, number] = [P * 0.62, P * 0.12];

  // Schedule the `chirps` wake-up beeps cleanly inside the first half of the effect so every ring thins to
  // nothing well before the screen settles into its calm steady glow.
  const chirpStart = 0.12;
  const chirpGap = chirps > 1 ? Math.min(0.32, 0.88 / (chirps - 1)) : 0;
  const ringDur = 0.82;
  const ringQuad = spread * 1.32;

  // Overall pager scale curve: snaps onto the belt clip fast, holds steady through chirps & settle, then exits cleanly.
  const bodyDur = DURATION * 0.94;
  const bodyScaleAt = (u: number): number => {
    if (u < 0.06) return 0.35 + 0.65 * ease.outBack(u / 0.06);
    if (flat) {
      if (u > 0.82) {
        const s = 1 - ease.in((u - 0.82) / 0.14);
        return s < 0.26 ? 0 : s;
      }
      return 1;
    }
    return u > 0.84 ? 1 - 0.08 * ease.in((u - 0.84) / 0.16) : 1;
  };
  const bodyAlpha = flat ? 1 : keys([0, 0.2], [0.05, 1], [0.80, 0.96], [0.92, 0.45], [1, 0]);

  // Helper returning 0..1 chirp pulse intensity at time `tSec` across all scheduled chirps.
  const chirpPulseAt = (tSec: number): number => {
    let peak = 0;
    for (let i = 0; i < chirps; i += 1) {
      const dt = tSec - (chirpStart + i * chirpGap);
      if (dt >= 0 && dt < 0.26) {
        const v = dt < 0.04 ? ease.out(dt / 0.04) : Math.pow(1 - (dt - 0.04) / 0.22, 1.8);
        if (v > peak) peak = v;
      }
    }
    return peak;
  };

  // Subtle belt-clip shiver during each chirp (calm reduced-motion holds completely still).
  const shiverRot = (u: number): number => {
    if (calm) return 0;
    const t = u * bodyDur;
    const pulse = chirpPulseAt(t);
    return pulse * 0.065 * Math.sin(t * 72);
  };

  // ---- 1. Spreading thin wake-up chirp rings (drawn behind pager so they emerge cleanly past the belt clip).
  const baseRingW = (0.036 + 0.024 * ringW) * (flat ? Math.sqrt(chunk) * 0.95 : 1.0);
  for (let i = 0; i < chirps; i += 1) {
    const at = chirpStart + i * chirpGap;
    const alt = i % 2 === 1;
    fx.shape(pagerChirpRing, {
      name: 'chirpRings',
      at,
      dur: ringDur,
      facing: 'floor',
      size: ringQuad,
      color: alt ? 'accent' : 'primary',
      color2: 'core',
      color3: alt ? 'primary' : 'accent',
      glow: soft ? 0.90 : 0.12,
      alpha: flat ? 1 : keys([0, 0], [0.10, 0.92], [0.55, 0.62], [1, 0]),
      p: {
        radius: ramp(0.16, 0.72, ease.outCubic),
        width: flat
          ? keys([0, 0], [0.08, baseRingW], [0.74, baseRingW * 0.42], [0.84, 0])
          : ramp(baseRingW * 1.05, 0.004, ease.out),
      },
    });
  }

  // ---- 2. Clipped grey belt pager body.
  // Shaded rear slices behind the body give the pager real thickness when orbited. They vanish before the body
  // fades, so 2D never shows them; the count shrinks as chirps rise to stay inside the draw-item budget.
  const rearZ = chirps <= 2 ? [-0.2 * P, -0.1 * P] : chirps === 3 ? [-0.14 * P] : [];
  for (const z of rearZ) {
    fx.shape(pagerBody, {
      name: 'pager',
      dur: bodyDur,
      pos: [0, 0, z],
      facing: 'upright',
      size: (u) => pagerQuad * bodyScaleAt(u),
      rot: shiverRot,
      color: 'secondary',
      color2: 'secondary',
      color3: 'secondary',
      glow: 0,
      alpha: keys([0, 0], [0.06, 0], [0.08, 0.9], [0.78, 0.9], [0.8, 0]),
      p: { scale: 0.78, spill: 0, chirp: 0 },
    });
  }
  fx.shape(pagerBody, {
    name: 'pager',
    dur: bodyDur,
    pos: [0, 0, 0],
    facing: 'upright',
    size: (u) => pagerQuad * bodyScaleAt(u),
    rot: shiverRot,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.14 : 0,
    alpha: bodyAlpha,
    p: {
      scale: 0.78,
      spill: (u) => {
        const t = u * bodyDur;
        const awake = t < chirpStart ? 0.18 : 0.75 + 0.45 * chirpPulseAt(t);
        return awake * glowAmt;
      },
      chirp: (u) => chirpPulseAt(u * bodyDur),
    },
  });

  // ---- 3. Backlit pale-green LCD screen with scrolling segmented digits settling into a steady glow.
  const scrollDist = (calm ? 1.8 : 4.2) * scrollSpd;
  fx.shape(pagerLcdScreen, {
    name: 'screen',
    dur: bodyDur,
    pos: [0, 0, 0.04 * P],
    facing: 'upright',
    size: (u) => pagerQuad * bodyScaleAt(u),
    rot: shiverRot,
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.78 : 0.12,
    alpha: bodyAlpha,
    p: {
      scale: 0.78,
      glow: (u) => {
        const t = u * bodyDur;
        const wake = t < chirpStart ? 0.25 : 0.85 + 0.35 * chirpPulseAt(t);
        return wake * glowAmt;
      },
      flash: (u) => {
        const t = u * bodyDur;
        return t < chirpStart ? 0.05 : 0.18 + 0.82 * chirpPulseAt(t);
      },
      scroll: (u) => {
        // Scroll briskly across the window while chirping, then lock cleanly onto the message as it settles.
        const t = u * bodyDur;
        const x = clamp01((t - chirpStart) / 1.45);
        return scrollDist * ease.outCubic(x);
      },
    },
  });

  // Warm backlit LCD light pool synced with the screen part.
  fx.light({
    name: 'screen',
    at: chirpStart * 0.5,
    dur: bodyDur - chirpStart * 0.5,
    pos: [0, 0.1],
    color: 'primary',
    intensity: (u) => {
      const t = chirpStart * 0.5 + u * (bodyDur - chirpStart * 0.5);
      const base = (0.65 + 0.55 * chirpPulseAt(t)) * glowAmt;
      return u > 0.82 ? base * (1 - ease.in((u - 0.82) / 0.18)) : base;
    },
    radius: spread * 2.2,
  });

  // ---- 4. Directional sound-wave arcs leaving the upper-right speaker grille on each chirp.
  const waveDur = 0.46;
  const waveQuad = P * 1.25;
  const waveW = (0.052 + 0.024 * ringW) * (flat ? Math.sqrt(chunk) * 0.92 : 1.0);
  for (let i = 0; i < chirps; i += 1) {
    const at = chirpStart + i * chirpGap;
    fx.shape(pagerSpeakerWaves, {
      name: 'speakerArcs',
      at,
      dur: waveDur,
      pos: [spkPos[0] + P * 0.34, spkPos[1] + P * 0.24, 0.1 * P],
      facing: 'upright',
      size: waveQuad,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: soft ? 0.88 : 0.12,
      alpha: flat ? 1 : keys([0, 0], [0.14, 0.95], [1, 0]),
      p: {
        progress: ramp(0, 1, ease.outCubic),
        width: flat ? keys([0, 0], [0.10, waveW], [0.76, waveW * 0.4], [0.86, 0]) : ramp(waveW, 0.005, ease.out),
      },
    });
  }

  // ---- 5. Tiny crisp chirp sparks flicking out from the speaker grille on each beep (real positive gravity).
  const sparksPerChirp = fx.p.sparks > 0 ? Math.max(1, Math.round((fx.p.sparks * k) / chirps)) : 0;
  if (sparksPerChirp > 0) {
    for (let i = 0; i < chirps; i += 1) {
      const at = chirpStart + i * chirpGap;
      fx.sprites({
        name: 'chirpSparks',
        sprite: 'spark',
        at,
        emit: 0.08,
        count: sparksPerChirp,
        life: [0.28, 0.46],
        from: { shape: 'point', at: spkPos },
        depthOffset: 0.1 * P,
        dir: 0.55,
        spread: calm ? 0.55 : 1.15,
        speed: calm ? [0.8, 1.5] : [1.4, 2.7],
        gravity: 2.9,
        drag: 2.4,
        rot: 'velocity',
        size: [0.055, 0.09],
        aspect: [1.8, 3.0],
        sizeOver: pix ? keys([0, 0.5], [0.18, 1], [0.76, 0.85], [1, 0]) : keys([0, 0.4], [0.16, 1], [1, 0.12]),
        alphaOver: pix ? undefined : fade(0.06, 0.3),
        color: ['core', 'accent', 'primary'],
        glow: soft ? 0.95 : 0.1,
      });
    }
  }

  // ---- 6. Fine backlit ambient motes rising gently in front of the glowing LCD screen (real negative buoyant gravity).
  const moteCount = Math.round(fx.p.motes * k);
  fx.sprites({
    name: 'screenMotes',
    sprite: 'mote',
    at: chirpStart + 0.06,
    emit: 1.25,
    count: moteCount,
    life: [0.48, 0.82],
    from: { shape: 'box', w: P * 1.15, h: P * 0.55, at: [-P * 0.05, P * 0.12] },
    depthOffset: 0.2 * P,
    dir: UP,
    spread: calm ? 0.35 : 0.75,
    speed: calm ? [0.2, 0.38] : [0.3, 0.62],
    gravity: -0.68,
    drag: 0.85,
    wobble: calm ? { amp: 0.03, freq: 0.6 } : { amp: 0.08, freq: 1.3 },
    size: [0.05, 0.082],
    sizeOver: pix ? keys([0, 0.4], [0.18, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.25], [0.2, 1], [0.78, 0.8], [1, 0.15]),
    alphaOver: pix ? undefined : fade(0.14, 0.35),
    color: ['core', 'primary', 'accent'],
    glow: soft ? 0.88 : 0.1,
  });

  // ---- Feel & timed 90s pager chirp sounds.
  for (let i = 0; i < chirps; i += 1) {
    const at = chirpStart + i * chirpGap;
    fx.feel({ at, shake: 0.08 + 0.02 * i, zoom: i === 0 ? 0.014 : 0 });
    fx.sound('coin', { at, pitch: 1.55 + 0.08 * i, volume: 0.42 });
  }
  fx.sound('sparkle', { at: chirpStart + (chirps - 1) * chirpGap + 0.22, pitch: 1.15, volume: 0.24 * Math.min(1.2, glowAmt) });
}

export default defineEffect({
  id: 'ui.pager-message-scroll',
  title: 'Pager Message Scroll',
  category: 'ui',
  source: 'pager-message-scroll/pager-wakeup-chirp-ring',
  use: 'A belt-clipped 1990s pager wakes with crisp speaker chirps and thin spreading rings of light while its pale backlit LCD scrolls segmented digits and settles into a steady glow.',
  find: {
    en: ['pager', 'beeper', 'chirp ring', 'message scroll', 'lcd screen', 'retro alert', 'notification beep'],
    zh: ['寻呼机', 'BP机', '消息滚动', '提示音光环', '复古提醒'],
  },
  events: ['ui.confirm', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 2.45,
  // At ringSpread 2.8, pagerSize 1.5: ringQuad reaches 3.70 (ring drawn inside 0.72 * 3.70 = 2.66),
  // speaker arcs and particles stay well inside 3.75.
  extentMax: 3.75,
  elemental: false,
  params: {
    chirpCount: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Number of wake-up chirp rings and speaker beeps before the screen settles; rounded to a whole number.',
    },
    ringSpread: {
      default: 1.85,
      min: 1.0,
      max: 2.8,
      about: 'How far each thin chirp ring spreads past the belt clip, in units.',
    },
    screenGlow: {
      default: 1.0,
      min: 0.3,
      max: 1.6,
      about: 'Brightness and backlight spill of the pale glowing LCD screen.',
    },
    pagerSize: { default: 1.18, min: 0.70, max: 1.60, about: 'Size of the belt-clipped pocket pager body in units.' },
    scrollSpeed: {
      default: 1.0,
      min: 0.4,
      max: 2.2,
      about: 'How swiftly the segmented message digits scroll across the backlit LCD window.',
    },
    ringWidth: {
      default: 1.0,
      min: 0.5,
      max: 1.8,
      about: 'Thickness of the spreading chirp rings: 0.5 is razor thin, 1.8 is bold.',
    },
    sparks: { default: 10, min: 0, max: 26, about: 'Tiny crisp signal sparks flicking from the speaker grille; 0 for none.' },
    motes: { default: 10, min: 0, max: 26, about: 'Fine ambient motes drifting upward through the screen backlight; 0 for none.' },
  },
  variants: {
    classicGreen: {
      about: 'Iconic nineties grey belt pager flashing a pale green backlit LCD with two crisp chirp rings.',
      colors: ['#7ff0a2', '#4a5562', '#d4ffe2'],
      params: { chirpCount: 2, screenGlow: 1.25, ringSpread: 2.0 },
    },
    urgentTriple: {
      about: 'High-priority red alert pager firing four rapid wide chirp rings, fast scrolling digits and dense sparks.',
      colors: ['#ff4f5e', '#382a34', '#ffcf6e'],
      params: { chirpCount: 4, ringSpread: 2.6, scrollSpeed: 2.0, sparks: 24, ringWidth: 1.5 },
      speed: 1.2,
    },
    translucentTeal: {
      about: 'Clear nineties aqua-teal pager with a bright screen glow, broad rings and buoyant backlit motes.',
      colors: ['#3ef2d6', '#165a6e', '#c7fff6'],
      params: { screenGlow: 1.55, pagerSize: 1.3, motes: 24, chirpCount: 3 },
    },
    quietNight: {
      about: 'Soft amber bedside pager with a single gentle wake ring and no speaker arcs, sparks or motes.',
      colors: ['#ffba5a', '#42362c', '#ffe9b8'],
      params: { chirpCount: 1, ringSpread: 1.25, sparks: 0, motes: 0, screenGlow: 0.7 },
      parts: { speakerArcs: { off: true } },
      speed: 0.85,
    },
    miniClip: {
      about: 'Compact cobalt pocket beeper with thin crisp signal rings and swift scrolling digits.',
      colors: ['#5cb8ff', '#2b3b5c', '#e0f4ff'],
      params: { pagerSize: 0.72, ringWidth: 0.6, scrollSpeed: 1.7, chirpCount: 2 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
