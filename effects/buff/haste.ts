import { clamp01, defineEffect, ease, fade, fall, keys, lerp, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { hasteChevrons, hasteDraft } from '../../shapes/haste.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'streaks' | 'spin' | 'width' | 'radius' | 'height' | 'lean' | 'lines' | 'chevrons';

// Two seconds: a whole number of drawings at both 15 fps (toon: 30) and 12 fps (pixel: 24),
// and evenly divisible by 0.5 s for the half-second ankle chevron ripples.
const PERIOD = 2;
const RELEASE = 0.55;
// Extra room around ground rings so their outer glow never touches the quad edge.
const ROOM = 1.25;

/** Both normal and reduced-motion versions share one builder so they stay in sync. */
function make(fx: Fx<Params>, calm: boolean): void {
  const count = Math.round(fx.p.streaks);
  const cycles = Math.max(1, Math.round(fx.p.spin));
  const R = fx.p.radius;
  const H = fx.p.height;
  const lean = fx.p.lean;
  const baseW = fx.p.width;
  const k = Math.sqrt(fx.intensity);
  const chunk = fx.look.chunk;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const playPhase = fx.rand.next() * TAU;

  // Flat and pixel themes have no glow to widen thin lines, so boost ribbon thickness slightly there.
  const ribbonW = baseW * (1 + 0.42 * (chunk - 1));
  const wrapBase = 1.55;
  const shrinkOut = { size: keys([0, 1], [0.24, 0]) };
  // Keep alpha 1 while width shrinks to 0 (solid in flat themes), then cut alpha to 0 once width is gone so zero-width vertices stop emitting.
  const ribbonClose = { size: keys([0, 1], [0.09, 0]), alpha: keys([0, 1], [0.09, 1], [0.11, 0]) };
  const draftClose = { size: keys([0, 1], [0.32, 0]) };
  const ribbonTaper = (q: number): number => Math.sin(Math.PI * q) ** 0.6 * (0.45 + 0.55 * q);
  const lineScale = flat ? 0.76 : 1;

  // Per-streak seeded variation so each play feels like living rushing air rather than a rigid coil.
  const strandSeeds = Array.from({ length: count }, (_, i) => ({
    phaseOff: (i + 0.18 + 0.64 * fx.rand.next()) / count,
    angOff: playPhase + (i / count) * TAU + (fx.rand.next() - 0.5) * 0.75,
    rScale: 0.84 + 0.3 * fx.rand.next(),
    wScale: 0.78 + 0.42 * fx.rand.next(),
    segLen: 0.42 + 0.2 * fx.rand.next(),
    wrap: wrapBase * (0.85 + 0.3 * fx.rand.next()),
    tilt: 0.22 + 0.08 * fx.rand.next(),
    stopH: 0.06 + 0.46 * fx.rand.next(),
  }));

  // ---- Opening: quick upward-whipping air streaks, a brisk foot gust, and an initial flick of speed lines.
  const introCount = Math.min(3, count);
  for (let i = 0; i < introCount; i += 1) {
    const st = strandSeeds[i]!;
    fx.ribbon({
      name: 'streaks', loop: false, dur: 0.28, segments: 20,
      color: i % 2 === 0 ? ['secondary', 'secondary', 'primary', 'core'] : ['primary', 'accent', 'accent', 'core'], glow: 0.9,
      taper: ribbonTaper,
      head: ramp(0.32, 1, ease.outCubic),
      tail: keys([0, 0], [0.32, 0], [1, 1]),
      path: (s, u) => {
        const h = clamp01(s * 0.85 * ease.outCubic(Math.min(1, u * 1.45 + 0.16)));
        const y = 0.05 + h * (H - 0.05);
        const r = R * st.rScale * (1.06 - 0.16 * h);
        const ang = st.angOff + h * st.wrap * TAU + u * 0.7 * TAU;
        const whipX = -0.14 * R * (1 - s);
        return [lean * y + r * Math.cos(ang) + whipX, y + r * st.tilt * Math.sin(ang)];
      },
      width: keys([0, ribbonW * st.wScale * 1.15], [0.55, ribbonW * st.wScale * 0.9], [0.95, 0]),
    });
  }

  if (flat) {
    fx.shape(solidRing, {
      name: 'footDraft', loop: false, space: 'ground', dur: 0.24, size: R * 1.12 * ROOM,
      color: 'primary', color2: 'core', glow: 0,
      p: { radius: ramp(0.25 / ROOM, 0.8 / ROOM, ease.outCubic), width: ramp(0.11 / ROOM, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'footDraft', loop: false, space: 'ground', dur: 0.26, size: R * 1.12 * ROOM,
      color: 'primary', color2: 'core', glow: 0.85, alpha: fall(0.25, ease.out),
      p: { radius: ramp(0.22 / ROOM, 0.78 / ROOM, ease.outCubic), width: ramp(0.11 / ROOM, 0.025 / ROOM, ease.out) },
    });
  }

  if (soft) {
    fx.shape(glow, {
      name: 'glow', loop: false, dur: 0.24, pos: [lean * H * 0.4, H * 0.45],
      size: [R * 1.08, H * 0.65], color: 'primary', color2: 'core', glow: 0.85,
      alpha: keys([0, 0], [0.22, 0.42], [1, 0]), p: { power: 1.7 },
    });
  }

  fx.sprites({
    name: 'speedLines', loop: false, sprite: 'spark', count: Math.round(fx.p.lines * 0.45 * k), emit: 0.07,
    life: [0.16, 0.28],
    from: { shape: 'line', from: [-R * 0.44, 0.12], to: [-R * 0.44 + lean * H * 0.9, H * 0.94] },
    depthOffset: (p) => (p.r[3] - 0.5) * 1.4 * R,
    dir: Math.PI, spread: 0.18, speed: [3.6, 6.0], drag: 4.8, gravity: -0.6,
    size: [0.038 * lineScale, 0.062 * lineScale], aspect: [3.4, 5.4], sizeOver: fall(0.25),
    color: ['core', 'accent', 'primary'], glow: 1,
  });

  // ---- Standing buff: soft slipstream glow, light spinning foot draft, wrapping air streaks,
  // trailing speed lines off the back, and forward-rippling chevrons at ankle height.
  if (soft) {
    const breathe = pulse(2);
    fx.shape(glow, {
      name: 'glow', pos: [lean * H * 0.42, H * 0.5], size: [R * 0.95, H * 0.66],
      color: 'secondary', color2: 'primary', glow: 0.8,
      alpha: (u) => (calm ? 0.15 : 0.12 + 0.08 * breathe(u)),
      p: { power: 1.9 },
      close: { alpha: keys([0, 1], [0.5, 0]) },
    });
  }

  // Light sweeping ground-plane wind wisps around the feet (kept subtle so the rising spiral dominates).
  fx.shape(hasteDraft, {
    name: 'footDraft', space: 'ground', pos: [lean * 0.06, 0], size: R * 1.02,
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.65,
    alpha: soft ? 0.76 : 0.95,
    p: {
      radius: 0.72,
      width: 0.056 * Math.sqrt(chunk),
      spin: calm ? 0 : cycles,
      arcs: 2,
      phase: playPhase / TAU,
    },
    close: draftClose,
  });

  // Thin streaks of air spiralling around the legs and feet, rising and wrapping round the body
  // in quick turns, leaning slightly forward along +x.
  for (let i = 0; i < count; i += 1) {
    const st = strandSeeds[i]!;
    const strandW = ribbonW * st.wScale;

    fx.ribbon({
      name: 'streaks',
      segments: 26,
      color: i % 2 === 0 ? ['secondary', 'secondary', 'primary', 'core'] : ['primary', 'accent', 'accent', 'core'],
      glow: 0.88,
      taper: ribbonTaper,
      path: (s, u) => {
        if (calm) {
          // Calm version holds graceful tilted helices wrapped around the body with a slow gentle sway.
          const band = (i + 0.5) / count;
          const h0 = clamp01(band * 0.52);
          const h1 = clamp01(h0 + 0.46);
          const h = lerp(h0, h1, s);
          const y = 0.06 + h * (H - 0.06);
          const r = R * st.rScale * (1.04 - 0.16 * h);
          const ang = st.angOff + h * st.wrap * 0.85 * TAU + 0.14 * Math.sin(u * TAU);
          const whipX = -0.14 * R * (1 - s);
          return [lean * y + r * Math.cos(ang) + whipX, y + r * st.tilt * Math.sin(ang)];
        }
        const tau = (u * cycles + st.phaseOff) % 1;
        const h0 = clamp01(tau * (1 + st.segLen) - st.segLen);
        const h1 = Math.max(h0 + 0.005, clamp01(tau * (1 + st.segLen)));
        const h = lerp(h0, h1, s);
        const y = 0.04 + h * (H - 0.04);
        // Full around ankles and legs, tapering sleeker up around the torso.
        const r = R * st.rScale * (1.06 - 0.18 * h);
        // Spin the spiral rail itself by `cycles` whole turns per period so the wrap dynamically turns
        // around the body while looping seamlessly at u = 0 and u = 1.
        const ang = st.angOff + (h * st.wrap + u * cycles) * TAU;
        // Trailing tail whips slightly backward along -x into the slipstream.
        const whipX = -0.18 * R * (1 - s) * (1 - s);
        return [lean * y + r * Math.cos(ang) + whipX, y + r * st.tilt * Math.sin(ang)];
      },
      width: (u) => {
        if (calm) return strandW * (0.82 + 0.18 * Math.sin(u * TAU + st.phaseOff * TAU));
        const tau = (u * cycles + st.phaseOff) % 1;
        const env = tau < 0.12 ? ease.out(tau / 0.12) : tau > 0.82 ? ease.in((1 - tau) / 0.18) : 1;
        return strandW * env;
      },
      close: ribbonClose,
    });
  }

  // Short speed lines flicking off the back of the character along -x.
  // Longest life (0.5 s) divides the 2 s period evenly so loops close seamlessly.
  fx.sprites({
    name: 'speedLines', sprite: 'spark',
    rate: fx.p.lines * (calm ? 0.45 : 1) * fx.intensity,
    life: [0.2, 0.5],
    from: { shape: 'line', from: [-R * 0.46, 0.12], to: [-R * 0.46 + lean * H * 0.92, H * 0.98] },
    depthOffset: (p) => (p.r[3] - 0.5) * 1.5 * R,
    dir: Math.PI, spread: 0.12,
    speed: calm ? [1.3, 2.2] : [3.4, 5.8],
    drag: 4.5, gravity: -0.65,
    size: [0.038 * lineScale, 0.064 * lineScale], aspect: [3.4, 5.8],
    sizeOver: keys([0, 0.25], [0.16, 1], [0.7, 0.85], [1, 0]),
    alphaOver: fade(0.08, 0.28),
    color: ['core', 'accent', 'secondary'], glow: 0.95,
    close: shrinkOut,
  });

  // Small chevrons rippling forward at ankle height every half second (4 pulses per 2 s period).
  const chevScale = fx.p.chevrons;
  const chevX = R * 0.78 + lean * 0.22 + 0.14 * chevScale;
  fx.shape(hasteChevrons, {
    name: 'chevrons',
    pos: [chevX, 0.28],
    size: [0.58 * chevScale, 0.34 * chevScale],
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.95,
    p: {
      pulses: 4,
      count: 3,
      thick: 0.145 * Math.sqrt(chunk),
      wing: 0.46,
      calm: calm ? 1 : 0,
    },
    close: { size: keys([0, 1], [0.28, 0]) },
  });

  fx.light({
    name: 'light', pos: [lean * H * 0.35, H * 0.45], color: 'primary',
    intensity: (u) => (calm ? 0.65 : 0.6 + 0.2 * Math.cos(u * TAU * 2)),
    radius: R * 3.2 + 1,
    close: { alpha: keys([0, 1], [0.55, 0]) },
  });

  // ---- On stop: the streaks unwind outward and blow away backward along -x, shedding air wisps.
  const stopDur = RELEASE * 0.78;
  for (let i = 0; i < count; i += 1) {
    const st = strandSeeds[i]!;
    const strandW = ribbonW * st.wScale;

    fx.ribbon({
      name: 'streaks', when: 'stop', at: 0.03, dur: stopDur, segments: 22,
      color: i % 2 === 0 ? ['secondary', 'secondary', 'primary', 'core'] : ['primary', 'accent', 'accent', 'core'], glow: 0.84,
      taper: ribbonTaper,
      tail: keys([0, 0], [0.16, 0], [0.94, 1]),
      head: 1,
      path: (s, u) => {
        const unwind = ease.outCubic(u);
        const h = clamp01(st.stopH + s * 0.42 + 0.16 * u);
        const y = 0.06 + h * (H - 0.06) + 0.2 * unwind;
        // Unwind: radius opens out, wrap flattens, and wind carries the strand backward along -x.
        const r = R * st.rScale * (1.0 + 0.65 * unwind);
        const ang = st.angOff + h * st.wrap * (1 - 0.55 * unwind) * TAU - (calm ? 0.25 : 0.9) * unwind;
        const blowX = -(calm ? 0.45 : 0.95) * ease.out(u);
        return [lean * y + r * Math.cos(ang) + blowX, y + r * st.tilt * Math.sin(ang)];
      },
      width: keys([0, strandW * 0.45], [0.12, strandW], [0.35, strandW * 0.85], [0.88, 0]),
      alpha: keys([0, 1], [0.88, 1], [0.94, 0]),
    });
  }

  fx.sprites({
    name: 'speedLines', when: 'stop', sprite: 'spark', count: Math.round(fx.p.lines * 0.5 * k), emit: 0.06,
    life: [0.15, 0.25],
    from: { shape: 'box', w: R * 1.1, h: H * 0.85, at: [lean * H * 0.3, H * 0.48] },
    depthOffset: (p) => (p.r[3] - 0.5) * 1.5 * R,
    dir: Math.PI, spread: 0.3, speed: calm ? [1.2, 2.0] : [2.8, 4.6], drag: 4.0, gravity: -0.75,
    size: [0.036 * lineScale, 0.056 * lineScale], aspect: [2.8, 4.6],
    sizeOver: keys([0, 1], [0.65, 0.8], [1, 0]),
    alphaOver: fade(0.05, 0),
    color: ['core', 'accent', 'secondary'], glow: 0.9,
  });

  // ---- Sound and camera feel
  fx.sound('whoosh', { pitch: 1.25, volume: 0.65 });
  fx.sound('rise', { at: 0.04, pitch: 1.3, volume: 0.42 });
  fx.sound('whoosh', { when: 'stop', pitch: 0.78, volume: 0.5 });
  if (!calm) {
    fx.feel({ shake: 0.04, zoom: 0.018 });
  }
}

export default defineEffect({
  id: 'buff.haste',
  title: 'Haste',
  category: 'buff',
  kind: 'vortex',
  objects: [],
  use: 'A character moves faster while the buff lasts: spiralling air streaks wrap the body, speed lines flick off the back and small chevrons ripple at ankle height. Place at their feet facing +x and stop when the buff ends.',
  find: {
    en: ['haste', 'speed boost', 'speed boost haste', 'speed buff', 'haste buff', 'swiftness', 'agility', 'quickness', 'sprint', 'tailwind', 'fast movement', 'wind wrap'],
    zh: ['加速', '疾跑', '敏捷增益', '移速提升', '迅捷', '顺风', '风绕'],
  },
  events: ['buff.speed'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.18,
  extent: 2.1,
  center: [0, 0.76],
  extentMax: 3.3,
  elemental: true,
  params: {
    streaks: { default: 5, min: 2, max: 8, about: 'Number of air streaks spiralling around the legs and body; rounded to a whole number.' },
    spin: {
      default: 2, min: 1, max: 4,
      about: 'Times each air streak climbs and wraps around the body every 2 s; rounded to a whole number so the loop has no jump.',
    },
    width: { default: 0.125, min: 0.045, max: 0.22, about: 'Thickness of the spiralling air streaks in units.' },
    radius: { default: 0.62, min: 0.35, max: 1.15, about: 'Radius of the spiral wrap around the legs and body in units; 0.62 hugs a character one unit wide.' },
    height: { default: 1.55, min: 0.9, max: 2.3, about: 'How high the spiralling streaks rise up the body in units.' },
    lean: { default: 0.25, min: 0, max: 0.5, about: 'Forward lean along +x per unit of height; 0 stands upright, 0.5 leans hard into a sprint.' },
    lines: { default: 18, min: 4, max: 44, about: 'Short speed lines flicking off the back of the character per second.' },
    chevrons: { default: 1, min: 0.5, max: 1.8, about: 'Scale of the forward-rippling chevrons at ankle height.' },
  },
  variants: {
    tailwind: {
      about: 'A crisp emerald wind blessing with wide sweeping ribbons, strong forward lean and bold ankle chevrons.',
      colors: ['#44ffaa', '#0d8a6a', '#d8fff0'],
      params: { streaks: 6, width: 0.14, lean: 0.4, chevrons: 1.35 },
    },
    overdrive: {
      about: 'Blistering sprint overdrive: fast-spinning amber spirals with a dense spray of back speed lines and stronger punch.',
      colors: ['#ffb82e', '#d9480f', '#fff3b0'],
      speed: 1.35,
      params: { streaks: 7, spin: 4, lines: 40, lean: 0.44, chevrons: 1.3 },
      shake: 1.5,
    },
    nimble: {
      about: 'A light rogue agility buff: tight, swift wisps wrapping close to the body with no floor draft or glow.',
      colors: ['#169cf0', '#1d4ed8', '#08b8a0'],
      params: { streaks: 5, spin: 3, radius: 0.5, width: 0.1, height: 1.4, lines: 24, chevrons: 1.05 },
      parts: { footDraft: { off: true }, glow: { off: true } },
      volume: 0.7,
    },
    berserk: {
      about: 'A fierce crimson frenzy: broad towering spirals leaning hard forward with heavy speed lines and no chevrons.',
      colors: ['#ff3b4e', '#8c0d24', '#ffd0a6'],
      params: { streaks: 6, radius: 0.85, height: 2.0, width: 0.17, lean: 0.4, lines: 34 },
      parts: { chevrons: { off: true } },
      pitch: 0.85,
    },
    phantom: {
      about: 'A ghostly violet phase-step: upright, slow-turning ribbons and sparse speed lines at softened opacity.',
      colors: ['#b388ff', '#4b20b8', '#f0e6ff'],
      speed: 0.7,
      opacity: 0.85,
      params: { streaks: 3, spin: 1, lean: 0.06, lines: 8, chevrons: 0.8 },
      parts: { footDraft: { opacity: 0.5 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
