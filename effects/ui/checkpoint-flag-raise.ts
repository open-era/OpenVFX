import { clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { checkpointPole, saveGlyph } from '../../shapes/ui-checkpoint-flag-raise.ts';

type Params =
  | 'climbSpeed'
  | 'pennantLength'
  | 'stopCount'
  | 'poleHeight'
  | 'snapWave'
  | 'rippleRadius'
  | 'glyphSize'
  | 'sparks';

const UP = Math.PI / 2;
const DURATION = 1.6;
const CLIMB_START = 0.08;

/** Stepped climb state at time t (seconds): normalised height (0..1), lift drag (0..1) and cloth snap energy (0..1). */
function climbState(
  t: number,
  climbEnd: number,
  stops: number,
  calm: boolean,
): { height: number; drag: number; snap: number; snapPhase: number } {
  if (t <= CLIMB_START) return { height: 0, drag: 0, snap: 0, snapPhase: 0 };
  const climbDur = Math.max(0.08, climbEnd - CLIMB_START);
  if (t >= climbEnd) {
    const after = t - climbEnd;
    const peakSnap = calm ? 0 : Math.exp(-after * 5.2);
    return { height: 1, drag: 0, snap: peakSnap, snapPhase: after * 3.4 };
  }
  const c = clamp01((t - CLIMB_START) / climbDur);
  if (calm) {
    return { height: ease.smooth(c), drag: 0, snap: 0.15 * Math.sin(c * Math.PI), snapPhase: c * 2 };
  }
  const stepF = c * stops;
  const idx = Math.min(stops - 1, Math.floor(stepF));
  const local = stepF - idx;
  // First 44% of each stop is a crisp upward jerk; the rest locks in place while a snap wave cracks down the cloth.
  const liftSpan = 0.44;
  if (local < liftSpan) {
    const p = local / liftSpan;
    const stepLift = ease.outCubic(p);
    return {
      height: (idx + stepLift) / stops,
      drag: Math.sin(p * Math.PI),
      snap: 0.18 * p,
      snapPhase: p * 0.4,
    };
  }
  const settle = (local - liftSpan) / (1 - liftSpan);
  const snap = Math.exp(-settle * 4.4);
  return {
    height: (idx + 1) / stops,
    drag: 0,
    snap,
    snapPhase: settle * 1.4,
  };
}

/** Shared builder for both normal and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const H = fx.p.poleHeight;
  const L = fx.p.pennantLength;
  const stops = Math.round(fx.p.stopCount);
  const snapAmp = fx.p.snapWave * (calm ? 0.18 : 1);
  const R = fx.p.rippleRadius;
  const gs = fx.p.glyphSize;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const own = (part: string): boolean => fx.recoloured(part, true);

  const climbDur = 0.56 / fx.p.climbSpeed;
  const climbEnd = CLIMB_START + climbDur;
  const flutterSeed = fx.rand.next() * TAU;
  const spinDir = fx.rand.sign();

  // ---- 1. Tamarack checkpoint pole: pops up from the ground, lights each climb stop in sequence, then retracts
  // cleanly AFTER the pennant folds and save glyph closes so nothing ever floats detached.
  const poleDur = 1.46;
  const poleHalfH = H * 0.58;
  const poleHalfW = Math.max(0.34, H * 0.16);
  // Base of shaft in checkpointPole is at uv.y = -0.86, top at uv.y = +0.78, so centre sits at y = 0.86 * poleHalfH.
  const poleCenterY = 0.86 * poleHalfH;
  const poleTopY = poleCenterY + 0.78 * poleHalfH;
  const poleGrow = (u: number): number => {
    const t = u * poleDur;
    if (t < 0.11) return ease.outCubic(t / 0.11);
    if (t < 1.28) return 1;
    return Math.max(0, 1 - ease.in((t - 1.28) / 0.15));
  };
  const poleProgress = (u: number): number => climbState(u * poleDur, climbEnd, stops, calm).height;
  const polePulse = (u: number): number => {
    const t = u * poleDur;
    if (t < climbEnd || t > climbEnd + 0.42) return 0;
    const p = (t - climbEnd) / 0.42;
    return p < 0.2 ? ease.out(p / 0.2) : 1 - ease.out((p - 0.2) / 0.8);
  };
  fx.shape(checkpointPole, {
    name: 'pole', dur: poleDur, pos: [0, poleCenterY], size: [poleHalfW * k, poleHalfH],
    color: 'secondary', color2: 'accent', color3: own('pole') ? 'primary' : 'core',
    glow: soft ? 0.55 : 0,
    p: { grow: poleGrow, progress: poleProgress, stops, shaft: 0.056, pulse: polePulse },
  });

  // ---- 2. Climbing triangular pennant: two layered ribbons (main cloth + contrast stripe) riding the stepped climb.
  const pennantAt = 0.04;
  const pennantDur = 1.28;
  const flagH = Math.min(0.88, 0.48 + 0.22 * L) * k;
  const yLow = Math.max(0.24, H * 0.12);
  const yHigh = poleTopY - flagH * 0.54;

  const pennantPath = (s: number, u: number): [number, number] => {
    const t = pennantAt + u * pennantDur;
    const st = climbState(t, climbEnd, stops, calm);
    const hoistY = yLow + (yHigh - yLow) * st.height;
    // Cloth whip: trails slightly during the upward lift, then snaps taut with a travelling wave along the tail.
    const snapWave = Math.sin(s * 6.2 - st.snapPhase * 9.5) * st.snap * 0.21 * snapAmp * s;
    const breeze = Math.sin(s * 4.4 - t * (calm ? 4.5 : 10.5) + flutterSeed) * (0.03 + 0.06 * snapAmp) * s;
    const liftDrag = -st.drag * 0.2 * snapAmp * s * s;
    // Slight arc compression when whipping strongly so the cloth keeps realistic length.
    const reach = L * (1 - 0.045 * Math.min(1.5, snapAmp) * st.snap * s);
    return [0.03 + s * reach, hoistY + snapWave + breeze + liftDrag];
  };

  // Width and head fold cleanly into the pole before the pole retracts at 1.28 s (zero ghosting in flat themes).
  const pennantOpen = (u: number): number => {
    const t = pennantAt + u * pennantDur;
    if (t < pennantAt + 0.08) return ease.outCubic((t - pennantAt) / 0.08);
    if (t > 1.15) return Math.max(0, 1 - ease.in((t - 1.15) / 0.15));
    const st = climbState(t, climbEnd, stops, calm);
    return 1 + 0.15 * st.snap * Math.min(1.5, snapAmp);
  };
  const pennantHead = (u: number): number => {
    const t = pennantAt + u * pennantDur;
    if (t < pennantAt + 0.09) return ease.outCubic((t - pennantAt) / 0.09);
    if (t > 1.17) return Math.max(0, 1 - ease.in((t - 1.17) / 0.13));
    return 1;
  };
  // Fuller pennant taper: broad confident hoist tapering smoothly to a crisp triangular point.
  const pennantTaper = (s: number): number => Math.max(0.08, (1 - 0.88 * s) ** 0.72);
  const stripeTaper = (s: number): number => (s < 0.06 ? s / 0.06 : 1) * Math.max(0.06, (1 - 0.9 * s) ** 0.78);

  fx.ribbon({
    name: 'pennant', at: pennantAt, dur: pennantDur, path: pennantPath, head: pennantHead, tail: 0,
    width: (u) => flagH * pennantOpen(u), taper: pennantTaper,
    color: soft ? ['primary', 'primary', own('pennant') ? 'primary' : 'core'] : 'primary',
    alpha: 1, glow: soft ? 0.65 : 0, segments: 22,
  });
  fx.ribbon({
    name: 'pennant', at: pennantAt, dur: pennantDur, path: pennantPath, head: pennantHead, tail: 0,
    width: (u) => flagH * 0.36 * pennantOpen(u), taper: stripeTaper,
    color: 'accent', alpha: 1, glow: soft ? 0.85 : 0, segments: 22,
  });

  // ---- 3. Ground confirmation ripple: small plant ring at base + broad confirmation double-ripple on peak arrival.
  const plantDur = 0.3;
  if (flat) {
    fx.shape(solidRing, {
      name: 'ripple', at: 0.02, dur: plantDur, space: 'ground', size: R * 0.5 * k,
      color: 'secondary', color2: 'accent', glow: 0,
      p: { radius: ramp(0.18, 0.84, ease.outCubic), width: ramp(0.14 * chunk, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'ripple', at: 0.02, dur: plantDur, space: 'ground', size: R * 0.5 * k,
      color: 'secondary', color2: 'accent', alpha: fall(0.2, ease.out), glow: 0.75,
      p: { radius: ramp(0.18, 0.82, ease.outCubic), width: ramp(0.14, 0.02, ease.out) },
    });
  }

  const rippleDur = Math.min(0.56, 1.46 - climbEnd);
  const rippleEdge: Role = own('ripple') ? 'primary' : 'core';
  if (flat) {
    fx.shape(solidRing, {
      name: 'ripple', at: climbEnd, dur: rippleDur, space: 'ground', size: R * k,
      color: 'accent', color2: rippleEdge, glow: 0,
      p: { radius: ramp(0.12, 0.86, ease.outCubic), width: ramp(0.14 * chunk, 0) },
    });
    fx.shape(solidRing, {
      name: 'ripple', at: climbEnd + 0.08, dur: Math.max(0.24, rippleDur - 0.08), space: 'ground', size: R * 0.84 * k,
      color: 'secondary', color2: 'primary', glow: 0,
      p: { radius: ramp(0.12, 0.84, ease.outCubic), width: ramp(0.1 * chunk, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'ripple', at: climbEnd, dur: rippleDur, space: 'ground', size: R * k,
      color: 'accent', color2: rippleEdge, alpha: fall(0.18, ease.out), glow: 0.9,
      p: { radius: ramp(0.12, 0.82, ease.outCubic), width: ramp(0.14, 0.02, ease.out) },
    });
    fx.shape(ring, {
      name: 'ripple', at: climbEnd + 0.08, dur: Math.max(0.24, rippleDur - 0.08), space: 'ground', size: R * 0.84 * k,
      color: 'secondary', color2: 'primary', alpha: fall(0.22, ease.out), glow: 0.75,
      p: { radius: ramp(0.12, 0.8, ease.outCubic), width: ramp(0.11, 0.02, ease.out) },
    });
    fx.shape(glow, {
      name: 'ripple', at: climbEnd, dur: rippleDur * 0.85, space: 'ground', size: R * 0.85 * k,
      color: 'accent', color2: 'primary', glow: 0.9, alpha: keys([0, 0], [0.16, 0.45], [1, 0]), p: { power: 1.8 },
    });
  }

  // ---- 4. Save confirmation glyph at the top of the pole: faceted diamond crest with bold animated checkmark.
  // Closes cleanly by 1.32 s so it settles before the pole finishes retracting (at any climbSpeed).
  const glyphEnd = 1.32;
  const glyphDur = Math.max(0.32, glyphEnd - climbEnd);
  const glyphOpen = (u: number): number => {
    const t = climbEnd + u * glyphDur;
    const since = t - climbEnd;
    if (since < 0.12) return Math.min(1.12, ease.outBack(since / 0.12));
    if (t < glyphEnd - 0.14) return 1;
    return Math.max(0, 1 - ease.in((t - (glyphEnd - 0.14)) / 0.13));
  };
  const glyphCheck = (u: number): number => clamp01((u * glyphDur - 0.05) / 0.16);
  const glyphRays = (u: number): number => {
    const t = climbEnd + u * glyphDur;
    const since = t - climbEnd;
    if (since < 0.04) return 0;
    if (since < 0.16) return ease.outCubic((since - 0.04) / 0.12);
    if (t < glyphEnd - 0.22) return 1;
    return Math.max(0, 1 - ease.in((t - (glyphEnd - 0.22)) / 0.16));
  };
  const glyphFlash = (u: number): number => {
    const since = u * glyphDur;
    return since < 0.1 ? ease.out(since / 0.1) : Math.max(0, 1 - (since - 0.1) / 0.24);
  };
  const glyphY0 = poleTopY + 0.28 * gs;
  const glyphY1 = poleTopY + 0.48 * gs;

  // Frame & beacon ticks in primary, diamond fill in accent, bold checkmark in core: crisp contrast on both dark
  // and light backdrops in every theme (neon, toon, pixel).
  fx.shape(saveGlyph, {
    name: 'saveGlyph', at: climbEnd, dur: glyphDur,
    pos: (u) => [0, glyphY0 + (glyphY1 - glyphY0) * ease.outCubic(clamp01((u * glyphDur) / 0.18))],
    size: gs * k,
    rot: calm ? 0 : (u) => spinDir * (1 - ease.outCubic(clamp01((u * glyphDur) / 0.16))) * 0.42,
    color: 'primary', color2: 'accent', color3: own('saveGlyph') ? 'primary' : 'core',
    glow: soft ? 0.85 : 0,
    p: { open: glyphOpen, check: glyphCheck, rays: glyphRays, ringW: 0.11, flash: glyphFlash },
  });

  // ---- 5. Celebratory sparks: crisp snap pops during the climb + a festive gravity-arcing fountain at the peak.
  const totalSparks = fx.p.sparks * fx.intensity;
  if (fx.p.sparks >= 0.5) {
    const sparkColor: Role[] = own('sparks')
      ? ['primary', 'accent', 'secondary']
      : soft ? ['core', 'primary', 'accent'] : ['primary', 'accent', 'secondary'];
    const sparkSizeOver = pixel
      ? keys([0, 0.55], [0.18, 1], [0.72, 0.65], [0.76, 0])
      : flat
        ? keys([0, 0.45], [0.15, 1], [0.76, 0.55], [0.8, 0])
        : keys([0, 0.45], [0.15, 1], [0.7, 0.72], [1, 0]);
    const sparkAlphaOver = flat ? fade(0, 0) : fade(0.05, 0.32);

    // Mini snap sparks emitted at each intermediate hoist stop off the snapping cloth tail.
    const stepSparks = Math.max(2, Math.round((totalSparks * 0.35) / Math.max(1, stops)));
    for (let i = 0; i < stops; i += 1) {
      const stopT = CLIMB_START + ((i + 0.46) / stops) * climbDur;
      const stopY = yLow + ((yHigh - yLow) * (i + 1)) / stops;
      const maxLife = Math.min(0.36, Math.max(0.16, 1.42 - stopT));
      fx.sprites({
        name: 'sparks', sprite: 'spark', at: stopT, count: stepSparks, life: [maxLife * 0.55, maxLife],
        from: { shape: 'line', from: [L * 0.35, stopY], to: [L * 0.92, stopY] },
        dir: 0.45, spread: 1.5, speed: calm ? [1.0, 2.0] : [1.8, 3.8], gravity: 4.8, drag: 2.2,
        size: [0.075, 0.12], aspect: pixel ? 1 : [1.8, 3.2], sizeOver: sparkSizeOver, alphaOver: sparkAlphaOver,
        color: sparkColor, glow: 0.95,
      });
    }

    // Main peak celebration fountain bursting outward/upward around the save glyph and arcing under real gravity.
    const peakCount = Math.max(4, Math.round(totalSparks * 0.75));
    const peakMaxLife = Math.min(0.6, Math.max(0.26, 1.42 - climbEnd));
    fx.sprites({
      name: 'sparks', sprite: 'flare', at: climbEnd, emit: 0.05, count: peakCount,
      life: [peakMaxLife * 0.55, peakMaxLife],
      from: { shape: 'ring', r: 0.24, at: [0, poleTopY + 0.22] },
      dir: UP, spread: 2.6, speed: calm ? [1.5, 2.6] : [2.8, 5.2], gravity: 6.2, drag: 1.5,
      size: pixel ? [0.09, 0.15] : [0.12, 0.2],
      rot: pixel ? 0 : [0, 1.5], spin: calm || pixel ? 0 : [-4, 4],
      sizeOver: sparkSizeOver, alphaOver: sparkAlphaOver,
      color: sparkColor, glow: 0.95,
    });
  }

  // ---- 6. Dynamic light, tactile camera feel and layered confirmation audio.
  fx.light({
    name: 'light', at: 0, dur: Math.min(0.38, climbEnd), pos: [0, 0.3], color: 'secondary',
    intensity: keys([0, 0], [0.25, 0.75], [1, 0]), radius: 2.4 * k,
  });
  fx.light({
    name: 'light', at: climbEnd, dur: Math.min(0.62, 1.48 - climbEnd), pos: [0, poleTopY + 0.2], color: 'accent',
    intensity: keys([0, 0], [0.14, 1.55], [1, 0]), radius: 3.8 * k,
  });

  fx.feel({ at: 0.03, shake: 0.09 });
  fx.feel({ at: climbEnd, shake: 0.14, zoom: 0.035 });

  fx.sound('pop', { at: 0.02, pitch: 0.92, volume: 0.65 });
  fx.sound('rise', { at: CLIMB_START, pitch: 0.95 + 0.2 * fx.p.climbSpeed, volume: 0.6 });
  fx.sound('sparkle', { at: climbEnd, volume: 0.9 });
  fx.sound('coin', { at: climbEnd + 0.04, pitch: 1.15, volume: 0.7 });
}

export default defineEffect({
  id: 'ui.checkpoint-flag-raise',
  title: 'Checkpoint Flag Raise',
  category: 'ui',
  kind: 'strips',
  objects: ['pole'],
  source: 'checkpoint-flag-raise/tamarack-pole-pennant-climb',
  use: 'A player activates a checkpoint or save station; place it at the foot of the pole on the ground.',
  find: {
    en: [
      'checkpoint', 'flag raise', 'pennant climb', 'save point', 'waymarker', 'flagpole',
      'checkpoint activated', 'save glyph', 'confirm flag', 'banner hoist',
    ],
    zh: ['存档点', '检查点', '升旗', '旗帜升起', '保存确认', '路标旗'],
  },
  events: ['checkpoint', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2.65,
  center: [0, 1.1],
  // At max poleHeight (3.2), glyphSize (1.05), pennantLength (2.0), rippleRadius (2.6), sparks (32).
  extentMax: 4.35,
  elemental: true,
  params: {
    climbSpeed: {
      default: 1, min: 0.65, max: 1.8,
      about: 'How fast the pennant climbs its pole; higher reaches the top sooner and triggers confirmation earlier.',
    },
    pennantLength: {
      default: 1.25, min: 0.6, max: 2.0,
      about: 'Length of the triangular checkpoint pennant from pole to tip, in units.',
    },
    stopCount: {
      default: 3, min: 2, max: 6,
      about: 'Number of crisp snapping lift stops along the climb; rounded to a whole number.',
    },
    poleHeight: {
      default: 2.2, min: 1.4, max: 3.2,
      about: 'Height of the flagpole from its ground footing to its finial, in units.',
    },
    snapWave: {
      default: 1, min: 0.2, max: 2.0,
      about: 'Strength of the cloth snap and flutter wave running down the pennant at each stop.',
    },
    rippleRadius: {
      default: 1.6, min: 0.7, max: 2.6,
      about: 'Maximum radius of the confirmation ripple spreading across the ground, in units.',
    },
    glyphSize: {
      default: 0.62, min: 0.35, max: 1.05,
      about: 'Half-size of the save confirmation glyph flashing at the top of the pole, in units.',
    },
    sparks: {
      default: 14, min: 0, max: 32,
      about: 'How many celebratory sparks burst from the climb stops and top finial; 0 for none.',
    },
  },
  variants: {
    quickSave: {
      about: 'A brisk autosave ping: a compact, rapid two-stop hoist with a short pennant and tight ground ripple.',
      speed: 1.35,
      params: { climbSpeed: 1.6, stopCount: 2, poleHeight: 1.7, pennantLength: 0.9, rippleRadius: 1.1, glyphSize: 0.5, sparks: 8 },
    },
    grandBanner: {
      about: 'A ceremonial royal checkpoint in crimson and gold: a tall pole, long sweeping pennant, five crisp stops and a big spark shower.',
      colors: ['#ff3b5c', '#d48a1c', '#ffe45e'],
      params: { poleHeight: 3.0, pennantLength: 1.85, stopCount: 5, snapWave: 1.6, rippleRadius: 2.3, glyphSize: 0.85, sparks: 28 },
      volume: 1.2,
    },
    emeraldWaystone: {
      about: 'A calm emerald trail marker: slow measured lifts with a wide ground ripple, large save glyph and no sparks.',
      colors: ['#26e896', '#0d8a7a', '#b8ff6b'],
      speed: 0.8,
      params: { climbSpeed: 0.75, stopCount: 4, rippleRadius: 2.2, glyphSize: 0.78 },
      parts: { sparks: { off: true } },
    },
    frostBeacon: {
      about: 'An icy alpine checkpoint in cyan and silver: a tall flagpole, taut pennant and large crystalline save glyph.',
      colors: ['#5ce1ff', '#3a66cc', '#e8f9ff'],
      params: { poleHeight: 2.6, pennantLength: 1.5, stopCount: 3, snapWave: 0.45, glyphSize: 0.95, rippleRadius: 1.8 },
    },
    minimal: {
      about: 'A clean HUD-style confirmation with no ground ripple: just the snapping pennant hoist and top save glyph.',
      params: { climbSpeed: 1.35, stopCount: 2, poleHeight: 1.9, pennantLength: 1.1, glyphSize: 0.7, sparks: 6 },
      parts: { ripple: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
