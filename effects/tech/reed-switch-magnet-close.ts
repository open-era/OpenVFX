import { bump, clamp01, defineEffect, ease, fade, fall, keys, lerp, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { reedBlades, reedCapsule } from '../../shapes/tech-reed-switch-magnet-close.ts';

type Param =
  | 'gasTint'
  | 'glassClarity'
  | 'capsuleSize'
  | 'leafGap'
  | 'fieldReach'
  | 'sparks'
  | 'gasMotes'
  | 'pulseCycles';

// Two seconds: 30 drawings in toon (15 fps) and 24 in pixel (12 fps), so stepped loops never stutter.
const PERIOD = 2;
const RELEASE = 0.55;
// Opening snap duration: finishes cleanly after attack (0.22 s) where the standing loop begins.
const OPEN = 0.24;
const SNAP_AT = 0.14;

/** Smooth solid close curve over release (0 at stop, 1 at end), reaching 0 cleanly before the end. */
function closeShut(flat: boolean): (e: number) => number {
  return (e) => {
    const s = e < 0.1 ? 1 + 0.05 * ease.out(e / 0.1) : 1.05 * (1 - ease.in(clamp01((e - 0.1) / 0.65)));
    return flat && s < 0.18 ? 0 : s;
  };
}

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Param>, calm: boolean): void {
  const gasTint = fx.p.gasTint;
  const clarity = fx.p.glassClarity;
  const capHalf = fx.p.capsuleSize;
  const leafGap = fx.p.leafGap;
  const fieldR = fx.p.fieldReach;
  const cycles = calm ? 1 : Math.round(fx.p.pulseCycles);
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const sizeK = Math.min(1.18, 0.84 + 0.16 * k);
  const shut = closeShut(flat);

  // Quad dimensions for the horizontal glass reed tube and its inner blades.
  const quadW = capHalf * 1.15 * sizeK;
  const quadH = capHalf * 1.04 * sizeK;
  const quadBox: readonly [number, number] = [quadW, quadH];
  const capParams = { gasTint, clarity, cycles };

  // ---- 1. Opening snap (0..OPEN, loop: false): tube scales in and magnetic leaves snap together at SNAP_AT
  const introScale = (u: number): number => 0.35 + 0.65 * (calm ? ease.outCubic(u) : ease.outBack(u));
  fx.shape(reedCapsule, {
    name: 'capsule', loop: false, dur: OPEN, size: [(u) => quadW * introScale(u), (u) => quadH * introScale(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.45,
    alpha: flat ? 1 : fade(0.06, 0),
    p: {
      ...capParams,
      flare: (u) => Math.sin(clamp01((u - 0.35) / 0.65) * Math.PI),
    },
  });
  fx.shape(reedBlades, {
    name: 'blades', loop: false, dur: OPEN, size: [(u) => quadW * introScale(u), (u) => quadH * introScale(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.65,
    alpha: flat ? 1 : fade(0.06, 0),
    p: {
      closed: (u) => ease.inCubic(clamp01(u / 0.62)),
      gap: leafGap,
      cycles,
    },
  });

  // Activation snap contact flash & sparks right at SNAP_AT when the two reed blades touch.
  if (!calm) {
    fx.shape(burst, {
      name: 'contactSpark', loop: false, at: SNAP_AT, dur: 0.16, pos: [0, 0],
      size: ramp(0.18 * capHalf, 0.56 * capHalf * sizeK, ease.outExpo), rot: fx.rand.angle(),
      color: 'accent', color2: 'core', alpha: flat ? keys([0, 1], [0.65, 1], [1, 0]) : fall(0.32), glow: 0.95,
      p: { spikes: 6, sharp: 2.2, inner: ramp(0.32, 0.12), jitter: 0.45 },
    });
  }
  if (fx.p.sparks >= 1) {
    fx.sprites({
      name: 'contactSpark', loop: false, at: SNAP_AT, sprite: 'spark', count: fx.p.sparks * n, emit: 0.05,
      life: [0.22, 0.44], from: { shape: 'disc', r: 0.08 }, spread: TAU,
      speed: calm ? [1.1 * capHalf, 2.2 * capHalf] : [2.2 * capHalf, 4.8 * capHalf],
      drag: 3.4, gravity: 4.8,
      size: [0.05, 0.085], aspect: [2.2, 4.0],
      sizeOver: pix ? keys([0, 0.55], [0.2, 1], [0.76, 0.65], [1, 0]) : fall(0.3),
      alphaOver: pix ? undefined : fall(0.45),
      color: ['core', 'accent', 'primary'], glow: 0.95,
    });
  }
  // Opening magnetic snap ring circling the centre of the tube.
  const snapRingSize: readonly [number, number] = [fieldR * 0.72 * sizeK, fieldR * 1.15 * sizeK];
  if (flat) {
    fx.shape(solidRing, {
      name: 'fieldRings', loop: false, at: SNAP_AT, dur: 0.3, size: snapRingSize,
      color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.18, 0.9, ease.outCubic), width: ramp(0.16, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'fieldRings', loop: false, at: SNAP_AT, dur: 0.34, size: snapRingSize,
      color: 'accent', color2: 'core', glow: 0.85,
      alpha: calm ? keys([0, 0], [0.22, 0.58], [1, 0]) : fall(0.22, ease.out),
      p: { radius: ramp(0.16, 0.92, ease.outCubic), width: ramp(0.15, 0.03, ease.out) },
    });
  }

  // ---- 2. Standing energized state (at: OPEN, seamless PERIOD = 2 s loop)
  fx.shape(reedCapsule, {
    name: 'capsule', at: OPEN, size: quadBox,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.45,
    p: { ...capParams, flare: 0 },
    close: { size: shut },
  });
  fx.shape(reedBlades, {
    name: 'blades', at: OPEN, size: quadBox,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.65,
    p: { closed: 1, gap: leafGap, cycles },
    // On stop(), closed scales from 1 -> 0 so the blades visibly spring back open as the switch releases!
    close: { size: shut, p: { closed: keys([0, 1], [0.42, 0]) } },
  });

  // Periodic magnetic field ring pulsing softly around the closed reed switch once per period.
  const fieldBox: readonly [number, number] = [fieldR * 0.78 * sizeK, fieldR * 1.2 * sizeK];
  if (flat) {
    fx.shape(solidRing, {
      name: 'fieldRings', at: OPEN, size: fieldBox, color: 'accent', color2: 'core', glow: 0,
      p: {
        radius: (u) => 0.26 + 0.64 * ease.out(clamp01((u - 0.18) / 0.54)),
        width: keys([0, 0], [0.18, 0], [0.25, 0.16], [0.64, 0.075], [0.7, 0], [1, 0]),
      },
      close: { size: keys([0, 1], [0.4, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'fieldRings', at: OPEN, size: fieldBox, color: 'accent', color2: 'core', glow: 0.8,
      alpha: keys([0, 0], [0.16, 0], [0.3, 0.56], [0.88, 0], [1, 0]),
      p: {
        radius: (u) => 0.24 + 0.68 * ease.out(clamp01((u - 0.15) / 0.72)),
        width: ramp(0.11, 0.03),
        bloom: 0.85,
      },
      close: { size: keys([0, 1], [0.45, 0]) },
    });
  }

  // Flowing closed-circuit current shimmer along the left and right lead wires.
  const leadEnd = capHalf * 1.05 * sizeK;
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'leadCurrent', at: OPEN, segments: 12,
      path: (s, u): Vec2 => {
        const wave = calm ? 0 : 0.025 * Math.sin(s * Math.PI) * Math.sin(u * TAU * cycles + side);
        return [lerp(side * capHalf * 0.56 * sizeK, side * leadEnd, s), wave];
      },
      width: (u) => (flat ? 0.08 : 0.068) * (0.82 + 0.22 * Math.cos(u * TAU * cycles)),
      taper: (s) => 0.5 + 0.5 * Math.sin(s * Math.PI),
      color: ['core', 'primary', 'secondary'],
      alpha: flat ? 1 : 0.88,
      glow: 0.85,
      close: { size: keys([0, 1], [0.42, 0]), alpha: keys([0, 1], [0.42, 0]) },
    });
  }

  // Buoyant inert-gas shimmer motes rising softly from the energized glass tube (max life 1.0 divides PERIOD 2.0!).
  if (fx.p.gasMotes >= 0.5) {
    fx.sprites({
      name: 'gasMotes', sprite: 'mote', rate: fx.p.gasMotes * n, life: [0.5, 1],
      from: { shape: 'box', w: capHalf * 1.15, h: capHalf * 0.28 },
      dir: Math.PI / 2, spread: 0.9, speed: [0.22, 0.55], drag: 1.4, gravity: -1.4,
      size: [0.05, 0.088],
      sizeOver: pix ? keys([0, 0.45], [0.2, 1], [0.76, 0.7], [1, 0]) : bump(0.3),
      alphaOver: pix ? undefined : fade(0.12, 0.38),
      wobble: { amp: 0.05, freq: 1.5 },
      color: ['core', 'accent', 'secondary'], glow: 0.95,
      close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  // ---- 3. Release when stopped (when: 'stop'): blades spring open with a tiny parting spark & ring
  if (flat) {
    fx.shape(solidRing, {
      name: 'fieldRings', when: 'stop', dur: 0.24, size: snapRingSize, color: 'secondary', color2: 'core', glow: 0,
      p: { radius: ramp(0.75, 0.16, ease.outCubic), width: ramp(0.14, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'fieldRings', when: 'stop', dur: 0.26, size: snapRingSize, color: 'secondary', color2: 'core', glow: 0.75,
      alpha: fall(0.2, ease.out),
      p: { radius: ramp(0.78, 0.18, ease.outCubic), width: ramp(0.12, 0.02, ease.out) },
    });
  }
  if (fx.p.sparks >= 1) {
    fx.sprites({
      name: 'contactSpark', when: 'stop', at: 0.02, sprite: 'spark', count: Math.max(3, fx.p.sparks * 0.5) * n, emit: 0.04,
      life: [0.16, 0.3], from: { shape: 'disc', r: 0.08 }, spread: TAU,
      speed: calm ? [0.9 * capHalf, 1.8 * capHalf] : [1.8 * capHalf, 3.6 * capHalf],
      drag: 3.5, gravity: 4.2,
      size: [0.048, 0.08], aspect: [2.0, 3.6],
      sizeOver: pix ? keys([0, 0.6], [0.2, 1], [0.75, 0.6], [1, 0]) : fall(0.3),
      alphaOver: pix ? undefined : fall(0.4),
      color: ['core', 'primary', 'secondary'], glow: 0.9,
    });
  }

  // ---- 4. Light, feel, and audio cues (looping hum stops cleanly on stop())
  const breathe = pulse(cycles);
  fx.light({
    name: 'light', loop: false, dur: 0.34, color: 'accent',
    intensity: keys([0, 0.6], [SNAP_AT / 0.34, 1.7], [1, 0]), radius: 2.8 * capHalf,
  });
  fx.light({
    name: 'light', at: OPEN, color: 'primary',
    intensity: (u) => 0.7 + 0.3 * breathe(u), radius: 2.4 * capHalf,
    close: { alpha: keys([0, 1], [0.72, 0]) },
  });
  fx.feel(calm ? { at: SNAP_AT, hitstop: 15 } : { at: SNAP_AT, shake: 0.09, zoom: 0.02 });
  fx.sound('zap', { at: SNAP_AT, volume: 0.72, pitch: 1.48 });
  fx.sound('charge', { loop: true, volume: 0.32, pitch: 1.15 });
  fx.sound('pop', { when: 'stop', volume: 0.62, pitch: 1.25 });
}

export default defineEffect({
  id: 'tech.reed-switch-magnet-close',
  title: 'Reed Switch Snap',
  category: 'tech',
  kind: 'glow',
  objects: ['capsule', 'blades'],
  source: 'reed-switch-magnet-close/reed-capsule-gas-glint',
  use: 'A sealed glass magnetic reed switch snaps closed with a subtle spark and holds an energized inert-gas glow until stopped; place on the switch or sensor.',
  find: {
    en: ['reed switch', 'magnetic switch', 'glass capsule', 'contact snap', 'inert gas tube', 'circuit close', 'relay spark', 'sensor switch'],
    zh: ['干簧管', '磁控开关', '玻璃管开关', '触点闭合', '继电器火花', '磁性传感器'],
  },
  events: ['charge.gather', 'objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.22,
  extent: 2.1,
  // At capsuleSize 2.2 and fieldReach 1.9 the glass tube leads, rings and snap sparks reach ~3.3 units.
  extentMax: 3.7,
  elemental: true,
  params: {
    gasTint: {
      default: 0.55, min: 0, max: 1,
      about: 'Shifts the inert gas tint inside the glass capsule between bright main (0) and deeper secondary (1) colour.',
    },
    glassClarity: {
      default: 0.72, min: 0.2, max: 1,
      about: 'Clarity of the sealed glass walls: 0.2 is a frosty tinted gas tube, 1 crystal-clear glass with crisp bench-light glints.',
    },
    capsuleSize: {
      default: 1.35, min: 0.7, max: 2.2,
      about: 'Half-length of the sealed glass reed capsule and its lead wires, in units.',
    },
    leafGap: {
      default: 0.8, min: 0.35, max: 1.4,
      about: 'How wide the two magnetic reed leaves start apart before snapping closed and spring apart on release.',
    },
    fieldReach: {
      default: 1.15, min: 0.6, max: 1.9,
      about: 'Reach of the pulsing magnetic field rings circling the activated reed tube, in units.',
    },
    sparks: {
      default: 12, min: 0, max: 30,
      about: 'Number of miniature contact sparks thrown off when the reed leaves snap shut and part; 0 for none.',
    },
    gasMotes: {
      default: 10, min: 0, max: 26,
      about: 'Buoyant inert-gas shimmer motes rising softly off the energized capsule per second; 0 for none.',
    },
    pulseCycles: {
      default: 2, min: 1, max: 4,
      about: 'Bench-light sheen and current pulse cycles per 2 s loop; rounded to a whole number so the loop stays seamless.',
    },
  },
  variants: {
    argonTube: {
      about: 'A glowing violet-blue argon gas capsule: frosty tinted fill, wide magnetic field rings and rich drifting motes.',
      colors: ['#7c5cff', '#2d1a8a', '#7cf0ff', '#ffffff'],
      glow: 1.35,
      params: { gasTint: 0.85, glassClarity: 0.45, fieldReach: 1.45, gasMotes: 20 },
    },
    goldContact: {
      about: 'A precision rhodium-gold relay tube: crystal-clear amber glass, wide leaf snap and lively golden contact sparks.',
      colors: ['#ffd24c', '#c26d14', '#fff5b0', '#ffffff'],
      params: { glassClarity: 0.96, gasTint: 0.2, leafGap: 1.25, sparks: 24 },
    },
    miniSensor: {
      about: 'A compact mint-green door-alarm micro reed: small glass tube, brisk pulse rhythm and no drifting gas motes.',
      colors: ['#2fe89a', '#0c7c5c', '#c8ff5c', '#f2fffa'],
      params: { capsuleSize: 0.8, fieldReach: 0.75, pulseCycles: 3, gasMotes: 0, sparks: 6 },
      parts: { gasMotes: { off: true } },
    },
    heavyRelay: {
      about: 'An industrial crimson high-current reed switch: oversized tube, broad field rings, slow pulse and intense spark burst.',
      colors: ['#ff4d4d', '#8c1428', '#ffcf5c', '#fff4e6'],
      speed: 0.8, shake: 1.6,
      params: { capsuleSize: 1.9, fieldReach: 1.65, sparks: 28, gasMotes: 18 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
