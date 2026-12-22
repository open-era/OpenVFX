import { bump, clamp01, defineEffect, ease, fade, fall, keys, pulse, ramp } from '../../core/index.ts';
import type { Fx, Rgb, Role } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { pulseField, pulseWave } from '../../shapes/pulse-ring.ts';

type Params = 'radius' | 'period' | 'width' | 'waves' | 'disc' | 'ticks' | 'flash' | 'sparks';

// 4/3 s (~1.33 s): exact whole number of frames in every stepped theme (20 at 15 fps toon, 16 at 12 fps pixel).
const PERIOD = 4 / 3;
// Release time after stop(): long enough for one last ring to cross the radius and vanish cleanly.
const RELEASE = 0.6;
// Radius of the aura inside its quad: leaves room for outer bloom so the quad edge never clips it.
const FIELD_R = 0.8;
const UP = Math.PI / 2;

const lum = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** Windowed 0..1 progress inside a layer cycle, returning -1 outside [start, end]. */
function windowProgress(u: number, start: number, end: number): number {
  if (u <= start || u >= end) return -1;
  return (u - start) / (end - start);
}

/** Smooth outward wave curve: brisk launch off the feet while spending clear frames crossing the mid-floor. */
const waveTravel = (w: number): number => 0.38 * w + 0.62 * ease.out(w);

/** Shared builder for normal and reduced-motion (`calm`) plays so both stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const beat = fx.p.period;
  const k = Math.sqrt(fx.intensity);
  const quad = R / FIELD_R;
  const chunk = fx.look.chunk;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const soft = fx.look.edge > 0.2;

  // On light backdrops some themes invert `core` to dark ink; keep highlights bright by falling back to primary/accent there.
  const hotPrimary: Role = lum(fx.look.rgb.core) > lum(fx.look.rgb.primary) ? 'core' : 'primary';
  const hotAccent: Role = lum(fx.look.rgb.core) > lum(fx.look.rgb.accent) ? 'core' : 'accent';

  const waveCount = calm ? 1 : Math.round(fx.p.waves);
  const tickCount = Math.round(fx.p.ticks);
  const discStrength = fx.p.disc;
  const flashStrength = fx.p.flash;
  const sparkCount = fx.p.sparks * (calm ? 0.5 : 1) * k;

  // Base wave thickness scales gently with theme chunkiness so pixel/toon lines stay bold and readable.
  const baseWidth = (flat ? 0.078 * Math.sqrt(chunk) : 0.072) * fx.p.width;
  const baseWake = (flat ? 0.16 : 0.22) * fx.p.width;

  // ---- Standing floor disc: marks the aura's outer radius between pulses and surges as each wave arrives.
  if (discStrength > 0.01) {
    const discWidth = (flat ? 0.052 * Math.sqrt(chunk) : 0.036) * (0.55 + 0.45 * discStrength);
    const discFill = soft ? 0.16 * discStrength : 0;
    const tickLen = (flat ? 0.155 * Math.sqrt(chunk) : 0.13) * (0.7 + 0.3 * discStrength);
    const tickW = (flat ? 0.044 * Math.sqrt(chunk) : 0.034) * (0.75 + 0.25 * discStrength);

    // Arrival surge synced to the lead wave reaching the outer perimeter (~0.56..0.90 of the beat).
    const surgeCurve = (u: number): number => {
      const w = windowProgress(u, 0.56, 0.9);
      if (w < 0) return 0;
      return (calm ? 0.45 : 1) * bump(0.45)(w);
    };
    const breath = pulse(1);

    fx.shape(pulseField, {
      name: 'disc',
      space: 'ground',
      dur: beat,
      size: quad,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      glow: soft ? 0.55 : 0,
      alpha: flat ? 1 : (u) => clamp01((0.68 + 0.18 * breath(u)) * Math.min(1.25, 0.55 + 0.45 * discStrength)),
      p: {
        radius: FIELD_R,
        width: discWidth,
        fill: discFill,
        ticks: tickCount,
        tickLen: tickCount > 0 ? tickLen : 0,
        tickW,
        surge: surgeCurve,
        solidMode: flat ? 1 : 0,
        bloom: soft ? 0.85 : 0,
      },
      close: flat
        ? {
            size: keys([0, 1], [0.5, 1.02], [0.82, 0]),
            p: { width: keys([0, 1], [0.5, 0.9], [0.8, 0]), tickLen: keys([0, 1], [0.45, 0.9], [0.76, 0]) },
          }
        : {
            alpha: keys([0, 1], [0.8, 0]),
            size: keys([0, 1], [0.85, 1.04]),
          },
    });
  }

  // ---- Rhythmic outgoing pulse ring(s): thin ring of light + trailing wake expanding from feet to outer radius.
  const waveSpan = 0.76;
  const waveGap = 0.11;
  const flatWaveWidth = keys([0, 0], [0.07, 1], [0.68, 0.88], [0.96, 0]);
  const softWaveAlpha = keys([0, 0], [0.08, 0.98], [0.64, 0.76], [1, 0]);
  const ringClose = flat
    ? { size: keys([0, 1], [0.26, 1], [0.32, 0]), p: { width: keys([0, 1], [0.24, 0]), wake: keys([0, 1], [0.2, 0]) } }
    : { alpha: keys([0, 1], [0.3, 0]) };

  for (let i = 0; i < waveCount; i += 1) {
    const start = 0.02 + i * waveGap;
    const end = Math.min(0.97, start + waveSpan);
    const weight = 1 - 0.2 * i;
    const wPeak = baseWidth * weight;
    const wakePeak = baseWake * weight;

    fx.shape(pulseWave, {
      name: 'ring',
      space: 'ground',
      dur: beat,
      size: quad,
      color: 'primary',
      color2: 'secondary',
      color3: hotPrimary,
      glow: soft ? 0.92 : 0,
      alpha: flat
        ? 1
        : (u) => {
            const w = windowProgress(u, start, end);
            return w < 0 ? 0 : (calm ? 0.74 : 1) * weight * softWaveAlpha(w);
          },
      p: {
        radius: (u) => {
          const w = windowProgress(u, start, end);
          if (w < 0) return 0;
          const progress = calm ? 0.55 * w + 0.45 * ease.out(w) : waveTravel(w);
          return 0.07 + (FIELD_R - 0.07) * progress;
        },
        width: (u) => {
          const w = windowProgress(u, start, end);
          if (w < 0) return 0;
          return flat ? wPeak * flatWaveWidth(w) : wPeak * (1 - 0.48 * w);
        },
        wake: (u) => {
          const w = windowProgress(u, start, end);
          if (w < 0) return 0;
          return flat ? wakePeak * flatWaveWidth(w) : wakePeak * (0.45 + 0.55 * Math.sin(w * Math.PI));
        },
        bloom: soft ? 0.95 : 0,
        solidMode: flat ? 1 : 0,
      },
      close: ringClose,
    });
  }

  // ---- Launch flash at the feet: soft luminous bloom (neon) or crisp shrinking pop (toon/pixel) launching each ring.
  if (flashStrength > 0.01) {
    const flashEnd = 0.25;
    const flashScale = (0.3 + 0.2 * flashStrength) * (calm ? 0.7 : 1);
    const flashClose = flat
      ? { size: keys([0, 1], [0.22, 0]) }
      : { alpha: keys([0, 1], [0.24, 0]) };

    if (flat) {
      fx.shape(disc, {
        name: 'flash',
        space: 'ground',
        dur: beat,
        size: (u) => {
          const w = windowProgress(u, 0.015, flashEnd);
          if (w < 0) return 0;
          return R * flashScale * keys([0, 0], [0.22, 1], [0.52, 0.72], [1, 0])(w);
        },
        color: 'accent',
        color2: hotAccent,
        glow: 0,
        alpha: 1,
        p: { radius: 0.85, hole: 0, bloom: 0 },
        close: flashClose,
      });
    } else {
      fx.shape(glow, {
        name: 'flash',
        space: 'ground',
        dur: beat,
        size: (u) => {
          const w = windowProgress(u, 0.015, flashEnd);
          if (w < 0) return 0;
          return R * (flashScale * 1.45) * (0.45 + 0.55 * ease.out(w));
        },
        color: 'accent',
        color2: hotAccent,
        glow: 1,
        alpha: (u) => {
          const w = windowProgress(u, 0.015, flashEnd);
          if (w < 0) return 0;
          return clamp01((calm ? 0.52 : 0.9) * Math.min(1.25, 0.5 + 0.5 * flashStrength) * bump(0.24)(w));
        },
        p: { radius: 1, power: 1.8 },
        close: flashClose,
      });
    }
  }

  // ---- Sparks lifted off each launching pulse: arcing up and out under real gravity + wind so game forces reach them.
  if (sparkCount > 0) {
    const sparkSizeOver = pix ? keys([0, 0.5], [0.16, 1], [0.74, 0.82], [1, 0]) : keys([0, 0.25], [0.18, 1], [1, 0.28]);
    const sparkAlphaOver = pix ? undefined : fade(0.08, 0.32);

    fx.sprites({
      name: 'sparks',
      dur: beat,
      at: 0.03,
      sprite: 'spark',
      count: sparkCount,
      emit: Math.min(0.12, beat * 0.14),
      life: [0.26, Math.min(0.5, beat * 0.58)],
      from: { shape: 'ring', r: R * 0.32 },
      dir: UP,
      spread: 2.2,
      speed: calm ? [0.65 * R, 1.05 * R] : [1.0 * R, 1.75 * R],
      gravity: 2.6,
      drag: 2.0,
      size: [0.065, 0.11],
      aspect: [1.5, 2.5],
      sizeOver: sparkSizeOver,
      alphaOver: sparkAlphaOver,
      color: [hotAccent, 'accent'],
      glow: soft ? 0.9 : 0,
      close: { size: keys([0, 1], [0.3, 0]) },
    });
  }

  // ---- Pulsing floor light synced to the launch beat.
  fx.light({
    name: 'light',
    dur: beat,
    pos: [0, 0.2],
    color: 'primary',
    intensity: (u) => {
      const w = windowProgress(u, 0.015, 0.62);
      const kick = w < 0 ? 0 : bump(0.18)(w);
      return 0.42 + (calm ? 0.35 : 0.95) * kick;
    },
    radius: R * 2.4 + 0.8,
    close: { alpha: keys([0, 1], [0.8, 0]) },
  });

  // ---- On stop: one last ring goes out cleanly across the full radius, launched by a final feet flash.
  const finalDur = RELEASE * 0.82;
  fx.shape(pulseWave, {
    name: 'ring',
    when: 'stop',
    space: 'ground',
    dur: finalDur,
    size: quad,
    color: 'primary',
    color2: 'secondary',
    color3: hotPrimary,
    glow: soft ? 0.95 : 0,
    alpha: flat ? 1 : (u) => (calm ? 0.74 : 1) * softWaveAlpha(u),
    p: {
      radius: (u) => 0.08 + (FIELD_R - 0.08) * (calm ? ease.out(u) : waveTravel(u)),
      width: flat ? (u) => baseWidth * 1.12 * flatWaveWidth(u) : ramp(baseWidth * 1.15, baseWidth * 0.42),
      wake: flat ? (u) => baseWake * flatWaveWidth(u) : (u) => baseWake * (0.45 + 0.55 * Math.sin(u * Math.PI)),
      bloom: soft ? 1 : 0,
      solidMode: flat ? 1 : 0,
    },
  });

  if (flashStrength > 0.01) {
    const stopFlashDur = RELEASE * 0.34;
    const flashScale = (0.28 + 0.2 * flashStrength) * (calm ? 0.7 : 1);
    if (flat) {
      fx.shape(disc, {
        name: 'flash',
        when: 'stop',
        space: 'ground',
        dur: stopFlashDur,
        size: (u) => R * flashScale * keys([0, 0], [0.22, 1], [0.52, 0.7], [1, 0])(u),
        color: 'accent',
        color2: hotAccent,
        glow: 0,
        alpha: 1,
        p: { radius: 0.85, hole: 0, bloom: 0 },
      });
    } else {
      fx.shape(glow, {
        name: 'flash',
        when: 'stop',
        space: 'ground',
        dur: stopFlashDur,
        size: (u) => R * (flashScale * 1.4) * (0.45 + 0.55 * ease.out(u)),
        color: 'accent',
        color2: hotAccent,
        glow: 1,
        alpha: (u) => clamp01((calm ? 0.48 : 0.84) * Math.min(1.25, 0.5 + 0.5 * flashStrength) * bump(0.24)(u)),
        p: { radius: 1, power: 1.8 },
      });
    }
  }

  if (sparkCount > 0) {
    fx.sprites({
      name: 'sparks',
      when: 'stop',
      at: 0.02,
      sprite: 'spark',
      count: sparkCount * 0.7,
      emit: 0.06,
      life: [0.2, 0.36],
      from: { shape: 'ring', r: R * 0.36 },
      dir: UP,
      spread: 2.2,
      speed: calm ? [0.65 * R, 1.05 * R] : [1.0 * R, 1.65 * R],
      gravity: 2.6,
      drag: 2.0,
      size: [0.06, 0.1],
      aspect: [1.5, 2.4],
      sizeOver: keys([0, 0.45], [0.18, 1], [0.75, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fall(0.4),
      color: [hotAccent, 'accent'],
      glow: soft ? 0.9 : 0,
    });
  }

  fx.light({
    name: 'light',
    when: 'stop',
    dur: finalDur,
    pos: [0, 0.2],
    color: 'primary',
    intensity: (u) => (calm ? 0.6 : 1.1) * bump(0.18)(u),
    radius: R * 2.5 + 0.8,
  });

  // ---- Sound and subtle camera feel.
  fx.sound('shield', { volume: 0.5, pitch: 1.1 });
  fx.sound('portal', { loop: true, volume: 0.3, pitch: 1.35 });
  fx.sound('sweep', { when: 'stop', volume: 0.52, pitch: 1.15 });
  if (!calm) {
    fx.feel({ shake: 0.04, zoom: 0.012 });
    fx.feel({ when: 'stop', shake: 0.03 });
  }
}

export default defineEffect({
  id: 'aura.pulse-ring',
  title: 'Pulse aura',
  category: 'aura',
  kind: 'rings',
  objects: [],
  use: 'A periodic wave radiates along the floor from a character to buff or affect nearby allies; place it at their feet and stop it when the aura ends.',
  find: {
    en: ['pulse aura', 'pulse ring', 'radiating aura', 'aoe ring', 'buff aura', 'support aura', 'sonar ring', 'area pulse', 'floor wave'],
    zh: ['脉冲光环', '扩散光环', '范围光环', '增益光环', '波纹光环', '脚底扩散环'],
  },
  events: ['buff.regen', 'buff.defense'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 2.0,
  // At radius 3.0, the floor quad (3.0 / FIELD_R = 3.66) and arcing sparks stay inside 3.8 units.
  extentMax: 3.8,
  elemental: true,
  params: {
    radius: { default: 1.6, min: 0.8, max: 3.0, about: 'Outer radius of the aura on the floor in units; 1.6 covers nearby allies.' },
    period: { default: PERIOD, min: 0.7, max: 2.6, about: 'Seconds between outgoing pulse rings; 1.33 matches the default steady rhythm.' },
    width: { default: 1, min: 0.5, max: 2.0, about: 'Thickness of the outgoing pulse ring and its trailing wake; 1 is a crisp thin band.' },
    waves: { default: 1, min: 1, max: 3, about: 'Rings sent out per pulse beat: 1 is a single wave, 2 or 3 send close echoes. Rounded to a whole number.' },
    disc: { default: 1, min: 0, max: 2.0, about: 'Strength of the standing floor disc and perimeter boundary between pulses; 0 for none.' },
    ticks: { default: 8, min: 0, max: 16, about: 'Radial marker ticks around the aura perimeter; 0 for none. Rounded to a whole number.' },
    flash: { default: 1, min: 0, max: 2.0, about: 'Size and strength of the launch flash at the feet on each pulse; 0 for none.' },
    sparks: { default: 10, min: 0, max: 28, about: 'Sparks kicked up around the ring on each pulse; 0 for none.' },
  },
  variants: {
    regen: {
      about: 'A restorative emerald pulse: soft double-wave green rings with a steady boundary and gentle motes.',
      colors: ['#2ee88a', '#0c7a48', '#b8ffd6'],
      params: { waves: 2, disc: 1.3, ticks: 8, sparks: 12 },
    },
    ward: {
      about: 'A defensive golden bastion: thick slow-beating barrier rings with twelve perimeter ticks and a bold rim.',
      colors: ['#ffc83d', '#9e5c00', '#fff1a8'],
      params: { period: 2.0, width: 1.7, disc: 1.8, ticks: 12, flash: 1.4 },
    },
    beacon: {
      about: 'A rapid tactical radar ping: tight triple cyan echoes sweeping a wide radius with crisp compass ticks and no sparks.',
      colors: ['#32e6ff', '#0b5fa5', '#d4faff'],
      params: { radius: 2.4, period: 0.9, waves: 3, width: 0.65, ticks: 16, sparks: 0 },
    },
    curse: {
      about: 'A creeping violet hex field: wide pulsing purple-crimson waves with a bare boundary and dense sparks.',
      colors: ['#b83dff', '#5c0c7a', '#ff3b7a'],
      params: { width: 1.5, ticks: 0, sparks: 24, period: 1.6 },
    },
    compact: {
      about: 'A tight personal aura: compact fast ring close around one character with a subtle floor marker.',
      params: { radius: 0.9, period: 0.85, disc: 0.7, ticks: 4, sparks: 6 },
      volume: 0.7,
    },
    alertZone: {
      about: 'A broad red warning band spreads across a shaded danger zone toward a marked perimeter.',
      colors: ['#ff3920', '#ed1325', '#ff680c', '#ff7828'],
      glow: 0.15,
      blend: 'normal',
      params: { radius: 1.65, period: 2, width: 2, waves: 3, disc: 2, ticks: 8, flash: 0, sparks: 0 },
      parts: { light: { off: true } },
    },
    tokenBase: {
      about: 'A fixed blue ring under a token dims and brightens in place.',
      colors: ['#e0ffff', '#246cc3', '#f3ffff'],
      blend: 'normal',
      params: { radius: 0.95, disc: 2, ticks: 0, flash: 0, sparks: 0 },
      parts: { ring: { off: true }, light: { off: true } },
      volume: 0,
    },
    territoryCapture: {
      about: 'A blue capture zone pulses turquoise along its fixed border between eight bright markers.',
      colors: ['#9affdf', '#184ab6', '#a0faff'],
      glow: 1.6,
      reverse: true,
      params: { radius: 1.75, disc: 2, ticks: 8, flash: 0, sparks: 0 },
      parts: { ring: { off: true }, light: { off: true } },
      volume: 0,
    },
    pinkSpill: {
      about: 'Spilled pink drink ripples: concentric strawberry-pink rings expanding across the floor with splashing droplets and no aura rim.',
      colors: ['#ff4fa8', '#d41778', '#ff85c4', '#ff70ba'],
      glow: 0.35,
      blend: 'normal',
      params: { radius: 1.85, period: 1.15, width: 0.78, waves: 3, disc: 0, ticks: 0, flash: 0.5, sparks: 18 },
      parts: { light: { off: true }, flash: { colors: ['#ff4fa8', '#d41778', '#ff5eb2', '#ff7ac0'] } },
      volume: 0.5,
    },
    cleanupPulse: {
      about: 'A calm blue decontamination sweep: soft wide waves wash outward and fade away to clear a spill, with no ticks or debris.',
      colors: ['#0080ff', '#0046b0', '#c4e8ff', '#7ac4ff'],
      glow: 1.35,
      saturation: 1.15,
      brightness: 0.95,
      params: { radius: 1.9, period: 1.7, width: 1.25, waves: 2, disc: 0.7, ticks: 0, flash: 0.2, sparks: 0 },
      volume: 0.45,
    },
    tableGlow: {
      about: 'A warm candlelight pulse circles a table and its seats, with a soft amber boundary between eight seat markers.',
      colors: ['#ffb54d', '#9e4d10', '#fff2cc', '#ffd08a'],
      glow: 1.35,
      saturation: 1.15,
      brightness: 1.0,
      params: { radius: 1.9, period: 2.1, width: 1.2, disc: 1.7, ticks: 8, flash: 0.7, sparks: 4 },
      volume: 0.65,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
