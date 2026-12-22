import { defineEffect, ease, fade, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { laneAnchorPost, laneDamperRow, lanePoolDamp, laneTensionHum } from '../../shapes/water-lane-rope-wave-dampers.ts';

type Params = 'span' | 'ropeTension' | 'humPitch' | 'sagDepth' | 'discCount' | 'discSize' | 'sheen' | 'sprayRate';

// Two seconds: exact whole number of steps in toon (30 at 15 fps) and pixel (24 at 12 fps) so the loop never stutters.
const PERIOD = 2;
const OPEN = 0.3;
const RELEASE = 0.55;
const UP = Math.PI / 2;

/** Clean solid close curve: slight release pop then smooth shrink to zero well before the release finishes. */
function closeShrink(e: number): number {
  if (e < 0.14) return 1 + 0.06 * ease.out(e / 0.14);
  if (e >= 0.8) return 0;
  return 1.06 * (1 - ease.in((e - 0.14) / 0.66));
}

/** Thinning close curve for ribbons and wave bands so flat themes leave zero grey or checkered ghosts. */
function closeThin(e: number): number {
  if (e >= 0.72) return 0;
  return 1 - ease.in(e / 0.72);
}

/** Cuts alpha to zero right after a thinning or shrinking layer has reached zero width, preventing end-frame pops. */
const cutAfterThin = keys([0, 1], [0.68, 1], [0.74, 0]);
const cutAfterShrink = keys([0, 1], [0.78, 1], [0.84, 0]);

/** Shared builder for full and reduced-motion (`calm`) versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const halfSpan = fx.p.span * 0.5;
  const tension = fx.p.ropeTension;
  const humMode = Math.round(fx.p.humPitch);
  const sagDepth = fx.p.sagDepth;
  const discCount = Math.round(fx.p.discCount);
  const discSize = fx.p.discSize;
  const sheen = fx.p.sheen;
  const sprayRate = fx.p.sprayRate;
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Higher tension pulls the midpoint sag down toward a straight line.
  const effSag = sagDepth * (1 - 0.86 * tension);
  // Slack starting sag during the opening pull-in before the rope locks taut.
  const startSag = Math.min(0.95, effSag + 0.28 + 0.22 * tension);

  // Integer vibration cycles per period so the sustained loop wraps seamlessly.
  const humCycles = calm ? 0 : Math.max(2, humMode * 2);
  const vibAmp = calm ? 0 : (0.022 + 0.048 * tension) * (0.65 + 0.35 * k);
  const discTurns = calm ? 0 : Math.max(1, Math.round(1 + tension * 1.4));
  const poolFlow = calm ? 0 : 1;

  // Seeded per-play phases so different seeds vary wave crests, hum oscillation phase, and disc alignment.
  const waterPhase = fx.rand.next();
  const humPhase = fx.rand.next();
  const sheenOffset = fx.rand.next() * 0.5;
  const discPhaseSeed = fx.rand.next();

  // Seamless tension surge over each 2 s period: 0 at u=0 and u=1, 1 at u=0.5 so the rope visibly pulls
  // straighter and hums louder at peak tension, then eases back without any jump at the loop seam.
  const surgeCurve = (u: number): number => (calm ? 0 : 0.5 - 0.5 * Math.cos(u * TAU));

  // Exact parabolic rope centerline during the sustained loop.
  const ropeY = (s: number, u: number): number => {
    const env = 4 * s * (1 - s);
    const curSag = effSag * (1 - 0.52 * surgeCurve(u));
    const vib = vibAmp * Math.sin(u * TAU * humCycles + humPhase * TAU) * Math.sin(s * Math.PI * humMode) * env;
    return -curSag * env + vib;
  };

  // Opening rope curve: pulls taut from startSag to effSag with a slight taut overshoot.
  const introRopeY = (s: number, u: number): number => {
    const env = 4 * s * (1 - s);
    const curSag = lerp(startSag, effSag, ease.outBack(u));
    return -curSag * env;
  };

  // ---- 1. Pool water surface damping ripples (behind rope & discs)
  const poolH = 0.86 + effSag * 0.36;
  const poolCenterY = -effSag * 0.45 - 0.22;
  const poolSagUv = effSag / Math.max(poolH, 0.25);
  const poolWidth = (flat ? 0.088 : 0.072) * (0.8 + 0.2 * sheen);
  const poolBaseP = { flow: poolFlow, sagUv: poolSagUv, sheen, tension, phase: waterPhase };

  fx.shape(lanePoolDamp, {
    name: 'waterRipple', loop: false, dur: OPEN, pos: [0, poolCenterY],
    size: [(u) => halfSpan * 1.08 * (0.4 + 0.6 * ease.outCubic(u)), (u) => poolH * (0.45 + 0.55 * ease.outCubic(u))],
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0.32,
    p: { ...poolBaseP, flow: 0, width: ramp(poolWidth * 0.4, poolWidth, ease.out) },
  });
  fx.shape(lanePoolDamp, {
    name: 'waterRipple', at: OPEN, pos: [0, poolCenterY], size: [halfSpan * 1.08, poolH],
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0.32,
    p: { ...poolBaseP, width: poolWidth },
    close: { size: closeShrink, alpha: cutAfterThin, p: { width: closeThin } },
  });

  // ---- 2. Standing-wave acoustic tension hum lobes radiating clearly above & below the rope
  // Height scales gracefully with span so short spans with high harmonic modes stay smooth rather than spiky.
  const humH = Math.min(0.86, 0.34 + halfSpan * 0.34) + effSag * 0.44 + 0.14 * tension;
  const humCenterY = -effSag * 0.45;
  const humSagUv = effSag / Math.max(humH, 0.25);
  const humWidth = (flat ? 0.076 : 0.058) * (0.72 + 0.34 * sheen);
  const humBaseP = {
    modes: humMode, cycles: humCycles, tension, sagUv: humSagUv, sheen, phase: humPhase, surge: calm ? 0 : 1,
  };

  // Layered in time: hum rings out after the rope begins snapping taut (at 0.1 s).
  fx.shape(laneTensionHum, {
    name: 'humWaves', loop: false, at: 0.1, dur: OPEN - 0.1, pos: [0, humCenterY],
    size: [halfSpan * 0.94, humH],
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.62,
    p: { ...humBaseP, cycles: 0, surge: 0, width: ramp(0, humWidth, ease.outCubic) },
  });
  fx.shape(laneTensionHum, {
    name: 'humWaves', at: OPEN, pos: [0, humCenterY], size: [halfSpan * 0.94, humH],
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.62,
    p: { ...humBaseP, width: humWidth },
    close: { size: closeShrink, alpha: cutAfterThin, p: { width: closeThin } },
  });

  // ---- 3. Taut lane rope ribbon + travelling sunlit sheen ribbon
  const ropeW = (flat ? 0.09 : 0.078) * Math.sqrt(chunk) * (0.85 + 0.18 * sheen);
  const sheenW = (flat ? 0.046 : 0.04) * Math.sqrt(chunk) * (0.55 + 0.52 * sheen);
  const ropeTaper = (s: number): number => 0.84 + 0.16 * Math.sin(s * Math.PI);

  // Opening rope tightening into place
  fx.ribbon({
    name: 'rope', loop: false, dur: OPEN, segments: 24,
    path: (s, u): Vec2 => [lerp(-halfSpan, halfSpan, s), introRopeY(s, u)],
    width: ramp(ropeW * 0.45, ropeW, ease.outCubic), taper: ropeTaper,
    color: ['secondary', 'primary', 'secondary'], alpha: 1, glow: 0.4,
  });
  // Sustained taut rope body
  fx.ribbon({
    name: 'rope', at: OPEN, segments: 28,
    path: (s, u): Vec2 => [lerp(-halfSpan, halfSpan, s), ropeY(s, u)],
    width: ropeW, taper: ropeTaper,
    color: ['secondary', 'primary', 'secondary'], alpha: 1, glow: 0.4,
    close: { size: closeThin, alpha: cutAfterThin },
  });
  // Catching light along the rope's length: a crisp travelling sheen glint sweeping across the span.
  fx.ribbon({
    name: 'rope', at: OPEN, segments: 20,
    path: (s, u): Vec2 => [lerp(-halfSpan, halfSpan, s), ropeY(s, u) + ropeW * 0.18],
    head: calm ? 0.82 : (u) => {
      const p = (u + sheenOffset) % 1;
      return Math.min(1, p * 1.15 + 0.15);
    },
    tail: calm ? 0.18 : (u) => {
      const p = (u + sheenOffset) % 1;
      return Math.max(0, p * 1.15 - 0.25);
    },
    width: sheenW, taper: (s) => Math.sin(s * Math.PI),
    color: ['accent', 'core', 'accent'], alpha: 1, glow: 0.72,
    close: { size: closeThin, alpha: cutAfterThin },
  });

  // ---- 4. Floating wave-damper discs strung along the lane rope (2 batched parity passes = 2 draw items total)
  // Pass 0 paints even discs in primary/core/secondary; Pass 1 paints odd discs in accent/core/secondary.
  // Keeping the quad fixed and shrinking `p.radius` on close eliminates quad-clipping and keeps each disc seated in place.
  const rowW = halfSpan + discSize * 1.45;
  const rowH = Math.max(effSag, startSag) + discSize * 1.9 + 0.24;
  const rowBaseP = {
    count: discCount, radius: discSize, halfSpan, sag: effSag, surge: calm ? 0 : 1,
    modes: humMode, cycles: humCycles, vibAmp, turns: discTurns, sheen, tension,
    phase: discPhaseSeed, humPhase,
  };
  const discPasses = [
    { parity: 0, color: 'primary' as const, color2: 'core' as const, color3: 'secondary' as const },
    { parity: 1, color: 'accent' as const, color2: 'core' as const, color3: 'secondary' as const },
  ];

  for (const pass of discPasses) {
    fx.shape(laneDamperRow, {
      name: 'dampers', loop: false, dur: OPEN, pos: [0, 0], size: [rowW, rowH],
      color: pass.color, color2: pass.color2, color3: pass.color3, glow: 0.34,
      p: {
        ...rowBaseP, parity: pass.parity, surge: 0, cycles: 0, vibAmp: 0, turns: 0,
        sag: (u) => lerp(startSag, effSag, ease.outBack(u)),
        radius: (u) => discSize * (0.2 + 0.8 * ease.outBack(u)),
      },
    });
    fx.shape(laneDamperRow, {
      name: 'dampers', at: OPEN, pos: [0, 0], size: [rowW, rowH],
      color: pass.color, color2: pass.color2, color3: pass.color3, glow: 0.34,
      p: { ...rowBaseP, parity: pass.parity },
      close: { alpha: cutAfterShrink, p: { radius: closeShrink } },
    });
  }

  // ---- 5. Two poolside anchor posts at the ends of the span (padded quad so zero border clipping)
  const postSize = Math.max(0.4, discSize * 1.95) * (flat ? 1.05 : 1.08);
  for (const side of [-1, 1] as const) {
    const px = side * halfSpan;
    fx.shape(laneAnchorPost, {
      name: 'posts', loop: false, dur: OPEN, pos: [px, 0],
      size: (u) => postSize * (0.2 + 0.8 * ease.outBack(u)),
      color: 'secondary', color2: 'accent', color3: 'core', glow: 0.32,
      p: { side, tension, sheen },
    });
    fx.shape(laneAnchorPost, {
      name: 'posts', at: OPEN, pos: [px, 0], size: postSize,
      color: 'secondary', color2: 'accent', color3: 'core', glow: 0.32,
      p: { side, tension, sheen },
      close: { size: closeShrink, alpha: cutAfterShrink },
    });
  }

  // ---- 6. Water droplets & sunlit shimmer spray shaken off the humming rope
  // Uses real downward gravity so the game's gravity, wind and floor options naturally govern every droplet.
  if (sprayRate > 0) {
    const lineY = -effSag * 0.42;
    const fromRope = { shape: 'line' as const, from: [-halfSpan * 0.86, lineY] as Vec2, to: [halfSpan * 0.86, lineY] as Vec2 };
    const dropSizeOver = pix
      ? keys([0, 0.45], [0.16, 1], [0.76, 0.8], [1, 0])
      : keys([0, 0.25], [0.16, 1], [0.76, 0.8], [1, 0.2]);
    const dropAlphaOver = pix ? undefined : fade(0.08, 0.32);
    const dropClose = { size: keys([0, 1], [0.34, 0]) };
    const upSpeed = 1.25 + 1.05 * tension;

    // Opening splash flick as the rope snaps taut
    fx.sprites({
      name: 'spray', loop: false, at: 0.08, sprite: 'mote', count: Math.max(2, sprayRate * 0.55 * k), emit: 0.14,
      life: [0.28, 0.46], from: fromRope, dir: UP, spread: 1.0, speed: [upSpeed * 0.9, upSpeed * 1.45],
      gravity: 5.8, drag: 0.45, size: [0.055, 0.095], sizeOver: dropSizeOver, alphaOver: dropAlphaOver,
      color: ['core', 'primary', 'accent'], glow: 0.72,
    });

    // Sustained shimmer beads shaken off by the tension hum (max life 0.5 divides PERIOD = 2 cleanly)
    fx.sprites({
      name: 'spray', at: OPEN, sprite: 'mote', rate: sprayRate * 0.65 * fx.intensity,
      life: [0.32, 0.5], from: fromRope, dir: UP, spread: 1.05, speed: [upSpeed * 0.78, upSpeed * 1.38],
      gravity: 5.8, drag: 0.4, size: [0.052, 0.09], sizeOver: dropSizeOver, alphaOver: dropAlphaOver,
      color: ['core', 'primary', 'accent'], glow: 0.72, close: dropClose,
    });
    fx.sprites({
      name: 'spray', at: OPEN, sprite: 'drop', rate: sprayRate * 0.35 * fx.intensity,
      life: [0.34, 0.5], from: fromRope, dir: UP, spread: 0.85, speed: [upSpeed * 0.68, upSpeed * 1.22],
      gravity: 6.2, drag: 0.35, size: [0.058, 0.09], rot: 'velocity', aspect: [1.15, 1.55],
      sizeOver: dropSizeOver, alphaOver: dropAlphaOver,
      color: ['core', 'secondary'], glow: 0.55, close: dropClose,
    });

    // Stop release shake-off droplets, ending cleanly before RELEASE (0.55 s)
    fx.sprites({
      name: 'spray', when: 'stop', sprite: 'mote', count: Math.max(2, sprayRate * 0.45 * k), emit: 0.08,
      life: [0.22, 0.34], from: fromRope, dir: UP, spread: 1.1, speed: [0.9, 1.7],
      gravity: 6.2, drag: 0.4, size: [0.055, 0.088],
      sizeOver: keys([0, 1], [0.7, 0.85], [1, 0]), alphaOver: pix ? undefined : fade(0.05, 0.25),
      color: ['core', 'primary', 'secondary'], glow: 0.7,
    });
  }

  // ---- 7. Lighting along the lane
  fx.light({
    name: 'light', loop: false, dur: OPEN, pos: [0, -effSag * 0.4], color: 'primary',
    intensity: ramp(0.2, 0.85 * (0.7 + 0.3 * sheen), ease.out), radius: halfSpan * 2.2,
  });
  fx.light({
    name: 'light', at: OPEN, pos: [0, -effSag * 0.4], color: 'primary',
    intensity: (u) => (0.72 + 0.22 * tension * Math.cos(u * TAU * Math.max(1, humCycles))) * (0.7 + 0.3 * sheen),
    radius: halfSpan * 2.2,
    close: { alpha: keys([0, 1], [0.75, 0]) },
  });

  // ---- Audio & camera feel: hum pitch rises with both humPitch and ropeTension
  const humAudioPitch = Math.min(2.4, 0.65 + 0.16 * humMode + 0.38 * tension);
  fx.sound('rise', { pitch: 0.85 + 0.45 * tension, volume: 0.45 });
  fx.sound('charge', { loop: true, pitch: humAudioPitch, volume: 0.32 + 0.22 * tension });
  fx.sound('whoosh', { when: 'stop', pitch: 0.8 + 0.3 * tension, volume: 0.5 });

  if (!calm) {
    fx.feel({ shake: 0.04 * tension, zoom: 0.012 });
    fx.feel({ when: 'stop', shake: 0.03 });
  }
}

export default defineEffect({
  id: 'water.lane-rope-wave-dampers',
  title: 'Lane Rope Wave Dampers',
  category: 'water',
  kind: 'cord',
  objects: ['dampers', 'posts'],
  use: 'A taut competition pool lane rope with spinning wave-damper discs stretches between two anchor posts, humming and flattening its sag as tension rises; place centred across a water lane and stop when the lane relaxes.',
  find: {
    en: ['lane rope', 'wave damper', 'pool rope', 'swimming lane', 'taut rope', 'water barrier', 'buoy line', 'pool divider'],
    zh: ['泳道线', '消浪浮标', '泳池浮线', '水面阻浪绳', '拉紧绳索'],
  },
  events: ['shield.on', 'objective'],
  source: 'lane-rope-wave-dampers/taut-pool-rope-tension-hum',
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.25,
  extent: 2.1,
  // At span 4.2 (halfSpan 2.1), anchor posts + damper row + water ripple quads reach ~2.7 units horizontally.
  extentMax: 3.0,
  elemental: true,
  params: {
    span: { default: 3.0, min: 1.8, max: 4.2, about: 'Horizontal length of the lane rope between the two anchor posts, in units.' },
    ropeTension: {
      default: 0.62, min: 0.1, max: 1.0,
      about: 'Tension pulling the lane rope taut: higher values shrink the midpoint sag to a straight line and raise the hum.',
    },
    humPitch: {
      default: 2, min: 1, max: 5,
      about: 'Harmonic mode and pitch of the rope tension hum: higher values add more standing-wave nodes and raise the audio tone. Rounded to a whole number.',
    },
    sagDepth: {
      default: 0.55, min: 0.15, max: 0.95,
      about: 'Baseline midpoint sag of the rope in units when slack; flattened toward straight as rope tension rises.',
    },
    discCount: {
      default: 9, min: 3, max: 15,
      about: 'Number of floating wave-damper discs strung along the lane rope; rounded to a whole number.',
    },
    discSize: { default: 0.19, min: 0.12, max: 0.28, about: 'Radius of each floating wave-damper disc on the rope, in units.' },
    sheen: { default: 1.0, min: 0.25, max: 2.0, about: 'Strength and breadth of the sunlit sheen catching along the taut rope, damper discs and ripples.' },
    sprayRate: { default: 12, min: 0, max: 26, about: 'Water droplets and shimmer beads shaken off the vibrating lane rope per second; 0 for none.' },
  },
  variants: {
    raceTaut: {
      about: 'Competition-tight cyan and gold lane line pulled nearly straight with a high-pitched harmonic hum and brisk spray.',
      colors: ['#00d8ff', '#0057c8', '#ffd23f'],
      params: { ropeTension: 0.98, humPitch: 4, sagDepth: 0.25, sheen: 1.7, sprayRate: 20 },
      pitch: 1.25,
    },
    slackDusk: {
      about: 'A warm evening slack lane rope hanging in a deep curve with wide glowing damper floats and slow, gentle ripples.',
      colors: ['#ff8a3d', '#4c3b8f', '#ffe07a'],
      speed: 0.7,
      params: { ropeTension: 0.15, sagDepth: 0.88, humPitch: 1, discSize: 0.26, sprayRate: 4 },
    },
    chlorineNeon: {
      about: 'Vibrant aqua and coral pool dividers packed with fifteen tight spinning damper discs and strong caustic sheen.',
      colors: ['#24ffb8', '#0a6cff', '#ff4f8b'],
      params: { discCount: 15, discSize: 0.16, sheen: 1.85, humPitch: 3 },
      glow: 1.15,
    },
    stillLane: {
      about: 'Pre-race calm: a quiet, spray-free lane line with muted ripples and a gentle single-node hum.',
      params: { ropeTension: 0.85, humPitch: 1, sprayRate: 0, sheen: 0.65 },
      parts: { spray: { off: true }, waterRipple: { opacity: 0.55 } },
      volume: 0.45,
      shake: 0,
    },
    ropeShadow: {
      about: 'A slack rope casts a dark bowed shadow that trembles across blue-green ripples.',
      colors: ['#70c7c6', '#357e9b', '#9bdfdc'],
      params: { span: 3.5, ropeTension: 0.12, sagDepth: 0.94, humPitch: 5, sheen: 0.65, sprayRate: 0 },
      parts: {
        dampers: { off: true }, posts: { off: true }, humWaves: { off: true }, light: { off: true },
        rope: { brightness: 0.45, saturation: 0.55, opacity: 0.95, size: 1.8, offset: [0, -0.32] },
      },
      glow: 0, volume: 0, shake: 0,
    },
    longSpan: {
      about: 'A wide Olympic lane stretch spanning four units with bold floats and steady wave damping across the full lane.',
      params: { span: 4.0, discCount: 13, discSize: 0.24, ropeTension: 0.72, sprayRate: 16 },
    },
    underwaterSlack: {
      about: 'A submerged slack lane line bowing in a deep slow curve through dark teal water, with glowing floats and no spray.',
      colors: ['#2fe6d2', '#083a7a', '#8ff8ff'],
      speed: 0.55,
      params: { span: 3.3, ropeTension: 0.12, sagDepth: 0.92, humPitch: 2, discCount: 11, discSize: 0.22, sheen: 0.8, sprayRate: 0 },
      parts: {
        spray: { off: true }, posts: { off: true }, humWaves: { opacity: 0.45 },
        waterRipple: { opacity: 1, size: 1.12 },
      },
      glow: 0.7,
      volume: 0.5,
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
