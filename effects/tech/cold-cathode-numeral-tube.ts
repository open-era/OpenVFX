import { clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { tubeBulb, tubeCathode, tubeSocket } from '../../shapes/tech-cold-cathode-numeral-tube.ts';

type Params =
  | 'fillGlow'
  | 'warmupTime'
  | 'bulbRadius'
  | 'tubeHeight'
  | 'meshDensity'
  | 'glassSheen'
  | 'numeralSize'
  | 'ions';

const DURATION = 1.8;
const BODY_DUR = 1.72;

/** Shared builder for both normal and reduced-motion (`calm = true`) versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.bulbRadius;
  const fillGlow = fx.p.fillGlow;
  const warmupTime = fx.p.warmupTime;
  const heightRatio = fx.p.tubeHeight;
  const mesh = fx.p.meshDensity;
  const sheen = fx.p.glassSheen;
  const numSize = fx.p.numeralSize;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const lightBg = fx.look.backdrop === 'light' ? 1 : 0;

  // Tall sleek vacuum-tube proportions: glass cylinder half-width = R, tall domed height + exhaust pip.
  const bulbQuadW = R / 0.54;
  const bulbQuadH = R * heightRatio * 0.96;
  const socketW = R * 2.05;
  const socketH = R * 0.68;
  const socketY = -socketH * 0.18;
  // Plant the bottom of the glass bulb (uv.y = -0.74) directly into the ceramic socket top lip!
  const bulbCenterY = socketY + socketH * 0.44 + 0.74 * bulbQuadH;

  // Normalized warm-up timing over BODY_DUR:
  //  - 0.00..0.09: dark glass tube & circuit socket appear; high-voltage switch-on trace arrives.
  //  - skin climbs first on the wire cathode numeral, then fill gas spreads across the entire bulb over warmupTime.
  const ignU = 0.08;
  const warmSpanU = Math.min(0.72, Math.max(0.20, warmupTime / BODY_DUR));
  const peakU = Math.min(0.80, ignU + warmSpanU);
  const peakAt = peakU * BODY_DUR;

  // Overall tube & socket presence envelope: crisp entry, steady hold at full even glow, clean exit before DURATION.
  const bodyScale = (u: number): number => {
    if (u < 0.07) return 0.25 + 0.75 * ease.outBack(u / 0.07);
    if (u > 0.84) {
      const t = clamp01((u - 0.84) / 0.14);
      const s = 1 - ease.in(t);
      return flat && s < 0.2 ? 0 : s;
    }
    return 1;
  };
  // Keep bulb anchored to the circuit-board socket during pop-in and shrink-out so it never floats detached!
  const bulbPos = (u: number): Vec2 => [0, socketY + (bulbCenterY - socketY) * bodyScale(u)];
  const bodyAlpha = flat ? 1 : keys([0, 0.2], [0.06, 1], [0.86, 1], [0.98, 0]);

  // Cathode skin ignites briskly right after switch-on; gas fill spreads steadily outward over warmupTime.
  const skinCurve = (u: number): number => {
    const up = ease.outCubic(clamp01((u - ignU) / (warmSpanU * 0.42)));
    const down = u > 0.84 ? 1 - ease.in(clamp01((u - 0.84) / 0.13)) : 1;
    // Tiny subtle high-voltage warm-up shimmer (suppressed in calm reduced-motion mode).
    const shimmer = calm ? 1 : 0.96 + 0.04 * Math.sin(u * 26);
    return up * down * shimmer;
  };
  const warmCurve = (u: number): number => {
    const up = ease.smooth(clamp01((u - (ignU + 0.03)) / warmSpanU));
    const down = u > 0.84 ? 1 - ease.in(clamp01((u - 0.84) / 0.13)) : 1;
    return up * down;
  };

  // ---- 1. Circuit-board socket pad, glowing copper traces & pin collar
  fx.shape(tubeSocket, {
    name: 'socket', dur: BODY_DUR, pos: [0, socketY],
    size: [(u) => socketW * bodyScale(u), (u) => socketH * bodyScale(u)],
    color: 'secondary', color2: 'accent', color3: 'core', glow: soft ? 0.18 : 0, alpha: bodyAlpha,
    p: { warm: warmCurve, glow: fillGlow },
  });

  // ---- 2. High-voltage switch-on power traces racing into the socket along the PCB
  const traceDur = Math.min(0.42, warmupTime * 0.45 + 0.14);
  const traceWidth = (u: number): number => {
    const w = R * 0.11 * keys([0, 0.2], [0.22, 1], [0.78, 0.8], [1, 0])(u);
    return flat && w < 0.02 ? 0 : w;
  };
  const traceAlpha = flat ? 1 : fade(0.1, 0.35);
  const makeTrace = (side: -1 | 1) => (s: number, _u: number): Vec2 => [
    side * R * (1.72 - 1.15 * s),
    socketY - socketH * 0.14 + 0.06 * R * Math.sin(s * Math.PI),
  ];
  fx.ribbon({
    name: 'traces', at: 0.05, dur: traceDur, path: makeTrace(-1),
    head: ramp(0, 1, ease.outCubic), tail: ramp(0, 0.85, ease.in),
    width: traceWidth, taper: (s) => Math.sin(s * Math.PI) ** 0.65,
    color: ['accent', 'core'], alpha: traceAlpha, glow: soft ? 0.85 : 0, segments: 16,
  });
  fx.ribbon({
    name: 'traces', at: 0.07, dur: traceDur, path: makeTrace(1),
    head: ramp(0, 1, ease.outCubic), tail: ramp(0, 0.85, ease.in),
    width: traceWidth, taper: (s) => Math.sin(s * Math.PI) ** 0.65,
    color: ['accent', 'core'], alpha: traceAlpha, glow: soft ? 0.85 : 0, segments: 16,
  });

  // ---- 3. Sealed dark glass bulb filling evenly with warm gas discharge
  fx.shape(tubeBulb, {
    name: 'bulb', dur: BODY_DUR, pos: bulbPos,
    size: [(u) => bulbQuadW * bodyScale(u), (u) => bulbQuadH * bodyScale(u)],
    color: 'primary', color2: 'secondary', color3: 'core', glow: soft ? 0.38 : 0, alpha: bodyAlpha,
    p: { warm: warmCurve, glow: fillGlow, sheen, lightBg },
  });

  // ---- 4. Internal wire anode mesh & glowing cold-cathode wire numeral (0..9)
  fx.shape(tubeCathode, {
    name: 'cathode', dur: BODY_DUR, pos: bulbPos,
    size: [(u) => bulbQuadW * bodyScale(u), (u) => bulbQuadH * bodyScale(u)],
    color: 'core', color2: 'primary', color3: 'accent', glow: soft ? 0.68 : 0, alpha: bodyAlpha,
    p: { skin: skinCurve, numSize, mesh, glow: fillGlow },
  });

  // ---- 5. Ionized glass-rim warm-up halo ring blooming once the bulb reaches even glow
  const haloDur = Math.min(0.46, Math.max(0.28, DURATION - peakAt - 0.08));
  const haloW = R * 1.62;
  const haloH = bulbQuadH * 1.02;
  if (flat) {
    fx.shape(solidRing, {
      name: 'halo', at: peakAt, dur: haloDur, pos: [0, bulbCenterY], size: [haloW, haloH],
      color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.42, 0.88, ease.outCubic), width: keys([0, 0.085 * chunk], [0.60, 0.032 * chunk], [0.76, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'halo', at: peakAt, dur: haloDur, pos: [0, bulbCenterY], size: [haloW, haloH],
      color: 'accent', color2: 'core', glow: 0.85, alpha: fall(0.18, ease.out),
      p: { radius: ramp(0.42, 0.90, ease.outCubic), width: ramp(0.10, 0.022, ease.out), bloom: 0.8 },
    });
  }

  // ---- 6. High-voltage switch-on sparks (real positive gravity) & warm buoyant ion motes (negative gravity)
  if (fx.p.ions > 0) {
    const count = fx.p.ions * k;
    const partSizeOver = pix
      ? keys([0, 0.45], [0.2, 1], [0.74, 0.7], [1, 0])
      : flat
        ? keys([0, 0.35], [0.2, 1], [0.72, 0.55], [0.73, 0])
        : keys([0, 0.25], [0.18, 1], [1, 0.15]);
    const partAlphaOver = flat ? undefined : fade(0.06, 0.35);

    // Tiny high-voltage switch-on sparks snapping off the socket pins and falling under gravity.
    fx.sprites({
      name: 'ions', at: ignU * BODY_DUR, sprite: 'spark', count: count * 0.45, emit: 0.16, life: [0.26, 0.44],
      from: { shape: 'line', from: [-R * 0.55, socketY + socketH * 0.25], to: [R * 0.55, socketY + socketH * 0.25] },
      dir: Math.PI / 2, spread: calm ? 0.5 : 1.5, speed: [1.2 * R, 2.5 * R], gravity: 4.8, drag: 1.1,
      size: [0.055 * Math.sqrt(R), 0.092 * Math.sqrt(R)], aspect: [1.8, 3.2],
      sizeOver: partSizeOver, alphaOver: partAlphaOver,
      color: ['core', 'accent', 'primary'], glow: 0.95,
    });

    // Buoyant cathode-sputter / ionized gas motes drifting upward as the glass bulb fills with glow.
    fx.sprites({
      name: 'ions', at: (ignU + 0.08) * BODY_DUR, sprite: 'mote', count: count * 0.55,
      emit: Math.min(0.85, warmSpanU * BODY_DUR), life: [0.35, 0.58],
      from: { shape: 'box', w: R * 1.1, h: bulbQuadH * 0.85, at: [0, bulbCenterY * 0.85] },
      dir: Math.PI / 2, spread: calm ? 0.25 : 0.75, speed: [0.25 * R, 0.75 * R], gravity: -1.15, drag: 0.8,
      wobble: calm ? undefined : { amp: 0.08, freq: 1.4 },
      size: [0.055 * Math.sqrt(R), 0.095 * Math.sqrt(R)],
      sizeOver: partSizeOver, alphaOver: partAlphaOver,
      color: ['core', 'primary', 'accent'], glow: 0.9,
    });
  }

  // ---- 7. Warm gas-discharge ambient light swelling evenly over warmupTime
  fx.light({
    name: 'light', dur: BODY_DUR, pos: [0, bulbCenterY], color: 'primary',
    intensity: (u) => (0.18 + 1.15 * warmCurve(u) * Math.min(fillGlow, 1.6)),
    radius: R * 3.6,
  });

  // ---- Audio & subtle feel: switch-on click, soft electrical hum rise, settled chime
  fx.feel({ at: ignU * BODY_DUR, shake: 0.04, zoom: 0.012 });
  fx.sound('zap', { at: ignU * BODY_DUR, volume: 0.36, pitch: 1.45 });
  fx.sound('rise', { at: (ignU + 0.04) * BODY_DUR, volume: 0.45, pitch: 0.95 });
  fx.sound('sparkle', { at: peakAt, volume: 0.48, pitch: 1.1 });
}

export default defineEffect({
  id: 'tech.cold-cathode-numeral-tube',
  title: 'Cold-Cathode Numeral Tube',
  category: 'tech',
  kind: 'glow',
  objects: ['socket', 'traces', 'bulb', 'cathode'],
  source: 'cold-cathode-numeral-tube/cold-cathode-bulb-warmup',
  use: 'A sealed glass cold-cathode numeral bulb warms up on its circuit-board socket as ionized gas spreads from the wire numeral across the glass; play on retro instruments, power-ups or machine wake-up.',
  find: {
    en: ['cold cathode', 'numeral tube', 'glow tube', 'vacuum tube', 'glass bulb warmup', 'retro counter', 'gas discharge', 'cathode glow'],
    zh: ['冷阴极数字管', '辉光管', '电子管预热', '复古数字管', '玻璃辉光', '电路板电子管'],
  },
  events: ['ui.ready', 'ui.confirm', 'charge.release'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  center: [0, 0.75],
  extentMax: 4.8,
  elemental: true,
  params: {
    fillGlow: {
      default: 1.0, min: 0.35, max: 2.0,
      about: 'Intensity and fullness of the ionized gas glow spreading across the inside of the glass bulb.',
    },
    warmupTime: {
      default: 0.85, min: 0.35, max: 1.35,
      about: 'Seconds the cathode glow takes to spread from the wire numeral across the whole glass envelope.',
    },
    bulbRadius: {
      default: 0.78, min: 0.45, max: 1.25,
      about: 'Radius of the sealed cylindrical glass bulb in units; 0.78 suits a standing numeral tube.',
    },
    tubeHeight: {
      default: 1.65, min: 1.15, max: 2.35,
      about: 'Height of the glass bulb envelope relative to its width: 1.15 is squat, 2.35 is tall and slender.',
    },
    meshDensity: {
      default: 1.0, min: 0.35, max: 2.0,
      about: 'Fineness and visibility of the internal wire anode mesh grid behind the glowing numeral.',
    },
    glassSheen: {
      default: 1.0, min: 0.3, max: 2.0,
      about: 'Crispness of the curved glass wall reflection streaks and pinched exhaust tip highlight.',
    },
    numeralSize: {
      default: 1.0, min: 0.6, max: 1.4,
      about: 'Size of the glowing wire cathode numeral suspended inside the glass tube.',
    },
    ions: {
      default: 14, min: 0, max: 36,
      about: 'Ignition sparks at the pin socket and glowing ion motes drifting around the warm bulb; 0 for none.',
    },
  },
  variants: {
    amberVintage: {
      about: 'Authentic warm orange-amber glow tube on a dark circuit board with bright copper traces and unhurried warm-up.',
      colors: ['#ff7b1a', '#2c4238', '#ffb84d'],
      speed: 0.85,
      params: { fillGlow: 1.45, warmupTime: 1.15, glassSheen: 1.5, meshDensity: 1.4, ions: 12 },
    },
    argonBlue: {
      about: 'High-voltage argon-blue discharge tube firing swiftly in a tall slender bulb with brisk ignition sparks.',
      colors: ['#38c6ff', '#28324d', '#b86bff'],
      speed: 1.25,
      params: { tubeHeight: 2.15, warmupTime: 0.45, fillGlow: 1.6, ions: 28, meshDensity: 1.6 },
    },
    miniIndicator: {
      about: 'Compact squat pilot-lamp numeral tube with swift warm-up and bold digit for dense instrument panels.',
      colors: ['#ff5733', '#3b3342', '#ffd166'],
      params: { bulbRadius: 0.55, tubeHeight: 1.25, warmupTime: 0.5, numeralSize: 1.2, ions: 6 },
    },
    labOscillator: {
      about: 'Tall emerald-phosphor laboratory counter tube with crisp wire mesh, mirror glass sheen and no sparks or halo.',
      colors: ['#2ee89a', '#243b42', '#7cffd4'],
      params: { tubeHeight: 2.05, meshDensity: 1.9, glassSheen: 1.8, ions: 0 },
      parts: { halo: { off: true } },
    },
    overvoltSurge: {
      about: 'Overdriven crimson-magenta discharge bulb blooming wide and intense with heavy socket sparks.',
      colors: ['#ff2a6d', '#3a2240', '#ff9f1c'],
      params: { bulbRadius: 1.12, fillGlow: 2.0, warmupTime: 0.65, ions: 34, glassSheen: 1.7 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
