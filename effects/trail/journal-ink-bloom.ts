import { clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import {
  fountainNibBody,
  journalPageRule,
  nibCapillarySlit,
  nibTipBead,
} from '../../shapes/trail-journal-ink-bloom.ts';

type Params =
  | 'flowRate'
  | 'beadSize'
  | 'nibScale'
  | 'strokeLength'
  | 'threadWidth'
  | 'waveAmp'
  | 'droplets';

// Two seconds: exact integer multiple of 1/3 s (30 drawings in toon at 15 fps, 24 in pixel at 12 fps).
const PERIOD = 2;
const OPEN = 0.24;
const RELEASE = 0.45;
// Nib tilt angle (radians): nib body angled up-left, tines pointing cleanly down-right to the page!
const NIB_ROT = -0.66;
// Tip offset in nib-local UV units (tip sits at (0, -0.62) in nib local space).
const NIB_TIP_LOCAL = -0.62;
// Angled upright writing plane in 3D space (faces slightly left of the front axis so 0 deg and 45 deg differ clearly).
const PAGE_YAW = -0.38;
const PAGE_COS = Math.cos(PAGE_YAW);
const PAGE_SIN = Math.sin(PAGE_YAW);
const PAGE_SLOPE = -Math.tan(PAGE_YAW);
const PAGE_NORMAL: Vec3 = [PAGE_SIN, 0, PAGE_COS];

function onPage(x: number, y: number, offset = 0): Vec3 {
  return [x + PAGE_NORMAL[0] * offset, y + PAGE_NORMAL[1] * offset, x * PAGE_SLOPE + PAGE_NORMAL[2] * offset];
}

/** Calligraphic unbroken writing stroke path in effect units as `s` runs 0 -> 1 left to right. */
function strokePoint(s: number, len: number, amp: number, offset = 0): Vec3 {
  const x = (s - 0.5) * len;
  // Graceful cursive ink undulation along the ruled journal baseline.
  const y = -0.34 + 0.20 * amp * Math.sin(s * TAU * 1.25 - 0.4) + 0.07 * amp * Math.sin(s * Math.PI);
  return onPage(x, y, offset);
}

/** Smooth periodic writing progress along the line (0 poised at left -> 1 drawn to right -> smooth lifted return to 0). */
function penMotion(u: number, strokeStart: number): { s: number; lift: number; drawing: number } {
  const drawEnd = 0.78;
  const retEnd = 0.96;
  if (u <= strokeStart) return { s: 0, lift: 0, drawing: 0 };
  if (u <= drawEnd) {
    const t = (u - strokeStart) / Math.max(0.08, drawEnd - strokeStart);
    return { s: ease.inOut(clamp01(t)), lift: 0, drawing: 1 };
  }
  if (u <= retEnd) {
    const t = (u - drawEnd) / (retEnd - drawEnd);
    return { s: 1 - ease.inOut(t), lift: Math.sin(t * Math.PI) * 0.24, drawing: 0 };
  }
  return { s: 0, lift: 0, drawing: 0 };
}

/** Compute nib quad centre from the writing tip position so the nib point always meets the ink thread exactly. */
function nibCenterFromTip(tip: Vec3, nibQuad: number, rot: number, offset = 0): Vec3 {
  // In rotated quad space on the angled page, local (0, -0.62) maps along fx = [PAGE_COS, 0, -PAGE_SIN] and fy = [0, 1, 0].
  const dx = -Math.sin(rot) * NIB_TIP_LOCAL * nibQuad;
  const dy = Math.cos(rot) * NIB_TIP_LOCAL * nibQuad;
  return [
    tip[0] - dx * PAGE_COS + PAGE_NORMAL[0] * offset,
    tip[1] - dy + PAGE_NORMAL[1] * offset,
    tip[2] + dx * PAGE_SIN + PAGE_NORMAL[2] * offset,
  ];
}

/** Shared builder for full-motion and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const len = fx.p.strokeLength;
  const amp = fx.p.waveAmp;
  const nibQuad = 0.94 * fx.p.nibScale;
  const beadQuad = 0.28 * fx.p.beadSize * Math.sqrt(fx.p.nibScale);
  const pageQuad = Math.max(1.45, len * 0.78);
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const solid = flat ? 1 : 0;

  // flowRate (0.45..1.85) controls how quickly capillary ink climbs down the slit and starts the stroke.
  const pace = 1 / (0.58 + 0.42 * fx.p.flowRate);
  const climbEnd = Math.min(0.36, 0.26 * pace);
  const strokeStart = Math.min(0.46, climbEnd + 0.1 * pace);

  // Per-part single-colour recolour handling so recolouring any one part shows that exact colour cleanly.
  const nibMain = fx.recoloured('nib', true) ? 'primary' : 'secondary';
  const beadMain = fx.recoloured('inkBead', true) ? 'primary' : 'accent';

  // Exact writing tip & nib centre trajectories across one 2 s cycle.
  const tipAt = (u: number, offset = 0): Vec3 => {
    if (calm) return strokePoint(0.55, len, amp, offset);
    const m = penMotion(u, strokeStart);
    const p = strokePoint(m.s, len, amp, offset + m.lift * 0.4);
    return [p[0], p[1] + m.lift, p[2]];
  };
  const nibAt = (u: number, offset = 0): Vec3 => nibCenterFromTip(tipAt(u, offset), nibQuad, NIB_ROT);
  const startTip = calm ? strokePoint(0.55, len, amp, 0.03) : strokePoint(0, len, amp, 0.03);
  const startNib = nibCenterFromTip(startTip, nibQuad, NIB_ROT, 0.02);
  const startSlitNib = nibCenterFromTip(startTip, nibQuad, NIB_ROT, 0.045);

  // Capillary climb curve (0 -> 1 down the split) and clean in-place drain while the nib returns lifted.
  const climbCurve = calm
    ? () => 0.95
    : (u: number): number => (u < climbEnd ? ease.outCubic(clamp01(u / Math.max(0.06, climbEnd))) : u < 0.96 ? 1 : 0);
  const drainCurve = calm
    ? () => 1
    : (u: number): number => (u < 0.78 ? 1 : u < 0.94 ? 1 - ease.inOut((u - 0.78) / 0.16) : 0);

  // Glossy ink bead curve: gathers plump at the tip right as capillary pull arrives, holds poised, then feeds into the thread!
  const beadSwell = calm
    ? () => 0.85
    : (u: number): number => {
        const gatherStart = climbEnd * 0.72;
        if (u < gatherStart) return 0.18;
        if (u < strokeStart) return 0.18 + 0.82 * ease.outBack(clamp01((u - gatherStart) / Math.max(0.06, strokeStart - gatherStart)));
        if (u < 0.78) return 0.72 + 0.22 * Math.sin(((u - strokeStart) / (0.78 - strokeStart)) * Math.PI);
        if (u < 0.92) return 0.72 * (1 - (u - 0.78) / 0.14);
        return 0.18;
      };

  // Clean release closing curves (finishing completely by e = 0.52 with zero ghosts in toon or pixel).
  const closeSize = keys([0, 1], [0.1, 1.03], [0.5, 0], [1, 0]);
  const closeOpen = keys([0, 1], [0.46, 0], [1, 0]);
  const closeSoftAlpha = flat ? undefined : keys([0, 1], [0.24, 0.85], [0.48, 0], [1, 0]);
  const shapeClose = {
    size: closeSize,
    ...(closeSoftAlpha ? { alpha: closeSoftAlpha } : {}),
    p: { open: closeOpen },
  };
  const pageClose = {
    size: keys([0, 1], [0.4, 0], [1, 0]),
    ...(closeSoftAlpha ? { alpha: closeSoftAlpha } : {}),
    p: { open: keys([0, 1], [0.36, 0], [1, 0]) },
  };

  // ---- 1. Ruled journal page lines & soft wet-paper bloom halo
  const pageProgress = calm ? () => 0.55 : (u: number): number => penMotion(u, strokeStart).s;
  const pagePos = onPage(0, 0, -0.05);
  fx.shape(journalPageRule, {
    name: 'pageRule',
    loop: false,
    dur: OPEN,
    pos: pagePos,
    facing: PAGE_NORMAL,
    size: pageQuad,
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: flat ? 0 : 0.35,
    alpha: flat ? 1 : fade(0.25, 0),
    p: { progress: 0, bloom: fx.p.threadWidth, open: ramp(0.15, 1, ease.outCubic), solid },
    close: pageClose,
  });
  fx.shape(journalPageRule, {
    name: 'pageRule',
    at: OPEN,
    pos: pagePos,
    facing: PAGE_NORMAL,
    size: pageQuad,
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: flat ? 0 : 0.35,
    p: { progress: pageProgress, bloom: fx.p.threadWidth, open: 1, solid },
    close: pageClose,
  });

  // ---- 2. Unbroken calligraphic ink thread drawn from the gliding nib tip (+ soft paper bloom under-ribbon)
  const ribW = 0.105 * fx.p.threadWidth * (flat ? 1.18 : 1);
  const threadHead = calm ? () => 0.85 : (u: number): number => (u <= 0.78 ? penMotion(u, strokeStart).s : 1);
  const threadTail = calm
    ? () => 0.05
    : (u: number): number => (u <= 0.78 ? 0 : ease.inOut(clamp01((u - 0.78) / 0.16)));
  const threadWidthCurve = calm
    ? () => ribW * 0.9
    : (u: number): number => {
        if (u < strokeStart) return 0;
        if (u <= 0.78) return ribW;
        if (u <= 0.94) return ribW * (1 - (u - 0.78) / 0.16);
        return 0;
      };
  const ribbonClose = {
    size: keys([0, 1], [0.32, 0]),
    alpha: keys([0, 1], [0.32, 1], [0.34, 0]),
  };

  // Soft wet-ink bloom halo ribbon under the main thread.
  fx.ribbon({
    name: 'inkThread',
    at: OPEN,
    path: (s) => strokePoint(s, len, amp, -0.02),
    head: threadHead,
    tail: threadTail,
    width: (u) => threadWidthCurve(u) * (flat ? 1.38 : 2.1),
    taper: (s) => 0.45 + 0.55 * Math.sin(s * Math.PI * 0.9 + 0.1),
    color: ['secondary', 'primary'],
    alpha: flat ? 1 : 0.48,
    glow: flat ? 0.05 : 0.42,
    segments: 26,
    close: ribbonClose,
  });

  // Main crisp unbroken calligraphic ink thread.
  fx.ribbon({
    name: 'inkThread',
    at: OPEN,
    path: (s) => strokePoint(s, len, amp, 0),
    head: threadHead,
    tail: threadTail,
    width: threadWidthCurve,
    taper: (s) => 0.52 + 0.48 * Math.sin(s * Math.PI * 2.1 + 0.35) ** 2,
    color: ['primary', 'accent', 'core'],
    alpha: flat ? 1 : 0.96,
    glow: flat ? 0.1 : 0.78,
    segments: 28,
    close: ribbonClose,
  });

  // ---- 3. Sculpted steel fountain-pen nib (lowers onto the page on opening, glides smoothly on standing cycle)
  const introOpen = ramp(0.2, 1, ease.outBack);
  fx.shape(fountainNibBody, {
    name: 'nib',
    loop: false,
    dur: OPEN,
    pos: startNib,
    facing: PAGE_NORMAL,
    size: nibQuad,
    rot: NIB_ROT,
    color: nibMain,
    color2: 'accent',
    color3: 'primary',
    glow: flat ? 0 : 0.25,
    p: { open: introOpen, sheen: 1, solid },
    close: shapeClose,
  });
  fx.shape(fountainNibBody, {
    name: 'nib',
    at: OPEN,
    pos: (u) => nibAt(u, 0.05),
    facing: PAGE_NORMAL,
    size: nibQuad,
    rot: NIB_ROT,
    color: nibMain,
    color2: 'accent',
    color3: 'primary',
    glow: flat ? 0 : 0.25,
    p: { open: 1, sheen: 1, solid },
    close: shapeClose,
  });

  // ---- 4. Capillary ink climbing along the steel nib's narrow split & breather hole
  fx.shape(nibCapillarySlit, {
    name: 'feedChannel',
    loop: false,
    dur: OPEN,
    pos: startSlitNib,
    facing: PAGE_NORMAL,
    size: nibQuad,
    rot: NIB_ROT,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: flat ? 0.08 : 0.85,
    p: { climb: ramp(0, 0.25), drain: 1, open: introOpen, solid },
    close: shapeClose,
  });
  fx.shape(nibCapillarySlit, {
    name: 'feedChannel',
    at: OPEN,
    pos: (u) => nibAt(u, 0.075),
    facing: PAGE_NORMAL,
    size: nibQuad,
    rot: NIB_ROT,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: flat ? 0.08 : 0.85,
    p: { climb: climbCurve, drain: drainCurve, open: 1, solid },
    close: shapeClose,
  });

  // ---- 5. Glossy ink bead gathering at the nib point before feeding the stroke (+ soft wet light)
  const beadClose = {
    size: closeSize,
    ...(closeSoftAlpha ? { alpha: closeSoftAlpha } : {}),
    p: { swell: closeOpen },
  };
  fx.shape(nibTipBead, {
    name: 'inkBead',
    loop: false,
    dur: OPEN,
    pos: startTip,
    facing: PAGE_NORMAL,
    size: beadQuad,
    color: beadMain,
    color2: 'core',
    color3: 'primary',
    glow: flat ? 0.08 : 0.82,
    p: { swell: ramp(0, 0.24, ease.outCubic), solid },
    close: beadClose,
  });
  fx.shape(nibTipBead, {
    name: 'inkBead',
    at: OPEN,
    pos: (u) => tipAt(u, 0.03),
    facing: PAGE_NORMAL,
    size: beadQuad,
    color: beadMain,
    color2: 'core',
    color3: 'primary',
    glow: flat ? 0.08 : 0.82,
    p: { swell: beadSwell, solid },
    close: beadClose,
  });
  fx.light({
    name: 'inkBead',
    at: OPEN,
    color: 'primary',
    intensity: (u) => 0.35 + 0.75 * beadSwell(u),
    radius: Math.max(1.4, len * 1.15),
    close: { alpha: keys([0, 1], [0.5, 0]) },
  });

  // ---- 6. Glistening wet-ink droplets & bloom motes falling with real gravity & wind
  if (fx.p.droplets > 0) {
    const pLeft = strokePoint(0.08, len, amp);
    const pRight = strokePoint(0.92, len, amp);
    const sc = Math.sqrt(fx.p.nibScale);
    const inkDepth = (p: { x: number; r: readonly number[]; u: number }) => p.x * PAGE_SLOPE + (p.r[3]! - 0.5) * 0.85 * p.u;
    // Longest life 0.5 s divides PERIOD (2 s) cleanly for exact seamless loops.
    fx.sprites({
      name: 'inkMist',
      at: OPEN,
      sprite: 'mote',
      rate: fx.p.droplets * fx.intensity * (calm ? 0.45 : 1),
      life: [0.26, 0.5],
      from: { shape: 'line', from: [pLeft[0], pLeft[1]], to: [pRight[0], pRight[1]] },
      dir: Math.PI * 0.32,
      spread: Math.PI * 0.9,
      speed: [0.35 * sc, 1.05 * sc],
      gravity: 2.3,
      drag: 1.8,
      size: [0.052 * sc * Math.sqrt(fx.p.beadSize), 0.092 * sc * Math.sqrt(fx.p.beadSize)],
      sizeOver: pix ? keys([0, 0.5], [0.2, 1], [0.75, 0.7], [1, 0]) : keys([0, 0.2], [0.18, 1], [1, 0]),
      ...(flat ? {} : { alphaOver: fade(0.08, 0.35) }),
      depthOffset: inkDepth,
      color: ['core', 'primary', 'accent'],
      glow: flat ? 0.14 : 0.88,
      close: { size: keys([0, 1], [0.3, 0]) },
    });

    // Brief closing flick of falling ink flecks when the pen lifts on stop().
    fx.sprites({
      name: 'inkMist',
      when: 'stop',
      at: 0.02,
      sprite: 'spark',
      count: Math.max(3, Math.round(fx.p.droplets * 0.85 * k)),
      life: [0.14, 0.25],
      from: { shape: 'line', from: [pLeft[0], pLeft[1]], to: [pRight[0], pRight[1]] },
      dir: Math.PI * 0.45,
      spread: Math.PI * 1.1,
      speed: [0.55 * sc, 1.55 * sc],
      gravity: 2.8,
      drag: 2.4,
      size: [0.048 * sc, 0.078 * sc],
      aspect: pix ? [1, 1.35] : [1.8, 3.0],
      sizeOver: fall(0.25),
      ...(flat ? {} : { alphaOver: fall(0.4) }),
      depthOffset: inkDepth,
      color: ['accent', 'secondary', 'primary'],
      glow: flat ? 0.1 : 0.82,
    });
  }

  // ---- Sound & camera feel
  fx.sound('sweep', { volume: 0.48, pitch: 1.08 });
  fx.sound('sparkle', { at: OPEN + strokeStart * PERIOD, volume: 0.45, pitch: 1.22 });
  fx.sound('pop', { when: 'stop', volume: 0.5, pitch: 0.88 });
  if (!calm) {
    fx.feel({ zoom: 0.01, shake: 0.02 });
    fx.feel({ when: 'stop', shake: 0.025 });
  }
}

export default defineEffect({
  id: 'trail.journal-ink-bloom',
  title: 'Journal Ink Bloom',
  category: 'trail',
  kind: 'trace',
  objects: ['pageRule', 'nib', 'feedChannel'],
  use: 'A fountain-pen capillary writing trail: ink climbs along a steel nib split, gathers into a glossy bead at the tip and draws out as one unbroken calligraphic thread across a ruled page until stopped.',
  find: {
    en: [
      'fountain pen',
      'ink bloom',
      'nib',
      'capillary',
      'ink bead',
      'journal',
      'calligraphy',
      'ink thread',
      'writing trail',
    ],
    zh: ['钢笔笔尖', '墨水晕染', '毛细吸墨', '墨珠', '日记书写', '书法笔迹', '连续墨线'],
  },
  events: ['ui.target', 'objective', 'charge.gather'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 2.3,
  // At strokeLength 2.6, nibScale 1.55 and waveAmp 1.85 the rotated nib quad and ink mist reach ~3.45 units.
  extentMax: 3.6,
  source: 'journal-ink-bloom/fountain-nib-feed-channel-draw',
  params: {
    flowRate: {
      default: 1,
      min: 0.45,
      max: 1.85,
      about: 'Speed of capillary pull drawing ink along the steel nib split before the writing stroke begins.',
    },
    beadSize: {
      default: 1,
      min: 0.45,
      max: 1.8,
      about: 'Size of the glossy ink bead gathering at the nib point before feeding the unbroken thread.',
    },
    nibScale: {
      default: 1,
      min: 0.65,
      max: 1.55,
      about: 'Overall size of the sculpted steel fountain-pen nib and capillary feed channel.',
    },
    strokeLength: {
      default: 1.85,
      min: 1.05,
      max: 2.6,
      about: 'Horizontal length of the unbroken calligraphic ink thread drawn across the ruled page, in units.',
    },
    threadWidth: {
      default: 1,
      min: 0.45,
      max: 1.85,
      about: 'Calligraphic thickness of the unbroken ink line and its soft wet-paper bloom.',
    },
    waveAmp: {
      default: 1,
      min: 0.25,
      max: 1.85,
      about: 'Vertical cursive undulation of the ink thread as the nib glides across the ruled line.',
    },
    droplets: {
      default: 8,
      min: 0,
      max: 22,
      about: 'Fine glistening ink flecks shed from the moving nib tip per second; 0 for none.',
    },
  },
  variants: {
    ironGall: {
      about: 'Classic deep indigo-and-slate iron-gall ink with a generous tip bead and lush calligraphic swells.',
      colors: ['#2b5cff', '#1f2b5c', '#9ec5ff'],
      params: { beadSize: 1.55, threadWidth: 1.45, waveAmp: 1.35, droplets: 12 },
    },
    sepiaQuill: {
      about: 'Warm chestnut archive ink with a fine slender line, unhurried capillary pull and graceful cursive loops.',
      colors: ['#c97a2b', '#6e3a12', '#ffe0a3'],
      params: { flowRate: 0.62, threadWidth: 0.6, waveAmp: 1.6, nibScale: 1.25 },
      speed: 0.8,
    },
    crimsonSeal: {
      about: 'Vivid vermilion journal ink with brisk capillary pull, bold ribbon flow and lively ink flecks.',
      colors: ['#ff2e55', '#8c122e', '#ffb347'],
      params: { flowRate: 1.65, beadSize: 1.4, strokeLength: 2.0, threadWidth: 1.55, droplets: 18 },
      speed: 1.25,
      pitch: 1.12,
    },
    pagePulse: {
      about: 'Violet ink marks swell and fade along a ruled page as a glossy bead sweeps across the line.',
      colors: ['#5831ac', '#48346e', '#aa7aff'],
      params: { flowRate: 1.8, beadSize: 1.55, strokeLength: 2.45, threadWidth: 0.55, waveAmp: 0.3, droplets: 19 },
      parts: {
        nib: { off: true },
        feedChannel: { off: true },
        inkThread: { off: true },
        inkBead: { size: 0.65 },
        inkMist: { size: 3, colors: ['#52269e', '#452285', '#8947cf', '#9862dd'] },
      },
      scale: 1.25,
      speed: 1.55,
      glow: 0.35,
      shake: 0,
    },
    drySketch: {
      about: 'A compact pocket-pen stroke with a tiny bead, flat baseline and no loose ink droplets.',
      params: { nibScale: 0.72, beadSize: 0.5, strokeLength: 1.05, waveAmp: 0.3, droplets: 0 },
      volume: 0.6,
      shake: 0,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
