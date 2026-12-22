import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { manaGauge, manaTrack } from '../../shapes/mana-gauge.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'motes' | 'fillTime' | 'gatherRadius' | 'ringRadius' | 'ringWidth' | 'swirl' | 'ticks' | 'overflow';

const UP = Math.PI / 2;
const DURATION = 1.6;
// Radius inside the shape quad so the gauge ring, its bright head orb and its closing swell never clip the quad edge.
const GAUGE_R = 0.68;

/** Shared builder for normal and reduced-motion plays; calm removes spinning orbit and camera zoom while keeping the gauge clear. */
function make(fx: Fx<Params>, calm: boolean): void {
  const n = fx.intensity;
  const fillTime = fx.p.fillTime;
  const gatherR = fx.p.gatherRadius;
  const ringR = fx.p.ringRadius;
  const widthScale = fx.p.ringWidth;
  const swirl = calm ? 0 : fx.p.swirl;
  const ticks = Math.round(fx.p.ticks);
  const quad = ringR / GAUGE_R;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  // Soft themes blur the outer half of glow motes, so draw them slightly bigger there while keeping flat marks crisp.
  const softLift = 1 + 0.5 * fx.look.edge;

  // Keep the afterglow inside DURATION with a full stepped-theme frame of quiet margin at the end.
  const remain = Math.max(0.34, DURATION - fillTime - 0.08);
  const closeDur = Math.min(0.36, remain * 0.58);
  const afterEmit = Math.min(0.09, remain * 0.16);
  const afterLifeMax = Math.max(0.22, remain - afterEmit);
  const afterLifeMin = afterLifeMax * 0.7;

  // Clockwise orbit angular speed (negative = clockwise to match the filling gauge).
  const omega = 2.75 * swirl;
  const drain = (u: number): number => u ** 1.4;
  const moteSizeOver = pix
    ? keys([0, 0.5], [0.14, 1], [0.78, 0.85], [1, 0])
    : keys([0, 0.3], [0.14, 1], [0.78, 0.85], [1, 0]);
  const moteAlphaOver = pix ? 1 : fade(0.08, 0.22);
  const layerGlow = flat ? 0 : 1;

  // ---- 1. Backing gauge track around the chest: crisp from the opening moment, swells and thins away after closure.
  const trackW = (0.068 + 0.032 * (chunk - 1)) * Math.sqrt(widthScale);
  const trackTickLen = (0.125 + 0.035 * (chunk - 1)) * Math.sqrt(widthScale);
  const trackTotal = fillTime + closeDur * 0.88;
  const trackFillEnd = fillTime / trackTotal;
  fx.shape(manaTrack, {
    name: 'track', at: 0, dur: trackTotal, pos: [0, 0, -0.09 * ringR], facing: 'upright', size: quad, color: 'secondary', color2: 'primary', color3: 'core',
    glow: flat ? 0 : 0.45,
    alpha: flat ? 1 : keys([0, 0.45], [0.05, 0.88], [trackFillEnd, 0.92], [1, 0]),
    p: {
      radius: (u) => (u <= trackFillEnd ? GAUGE_R : GAUGE_R * (1 + 0.14 * ease.out((u - trackFillEnd) / (1 - trackFillEnd)))),
      width: (u) => {
        if (u < 0.04) return trackW * (0.45 + 0.55 * ease.out(u / 0.04));
        if (u <= trackFillEnd) return trackW;
        return trackW * (1 - ease.in((u - trackFillEnd) / (1 - trackFillEnd)));
      },
      ticks,
      tickLen: (u) => {
        if (u < 0.04) return trackTickLen * (0.45 + 0.55 * ease.out(u / 0.04));
        if (u <= trackFillEnd) return trackTickLen;
        return trackTickLen * (1 - ease.in((u - trackFillEnd) / (1 - trackFillEnd)));
      },
      bloom: soft ? 1 : 0,
    },
  });

  // ---- 2. Inward spiralling motes in the accent role: two staggered waves so more arrive faster as fillTime nears.
  const moteCount = fx.p.motes * n;
  const earlyEmit = fillTime * 0.52;
  const earlyLifeMax = Math.max(0.26, fillTime * 0.64);
  const earlyLifeMin = earlyLifeMax * 0.72;
  const spiralDepth = (p: { readonly r: readonly number[]; readonly u: number }) =>
    0.04 * ringR + (p.r[3]! - 0.5) * gatherR * 1.1 * (1 - p.u * 0.85);
  fx.sprites({
    name: 'spiral', at: 0, sprite: 'mote', count: moteCount * 0.42, emit: earlyEmit, life: [earlyLifeMin, earlyLifeMax],
    from: { shape: 'ring', r: gatherR }, depthOffset: spiralDepth, speed: [-0.25, 0.25], drag: 0.35,
    orbit: calm ? 0 : [-omega * 0.8, -omega * 1.2], pull: { to: [0, 0], over: drain },
    size: [0.08 * softLift, 0.14 * softLift], sizeOver: moteSizeOver, alphaOver: moteAlphaOver,
    color: ['secondary', 'accent', 'accent', 'core'], glow: layerGlow,
  });

  // Second wave: denser, faster inward spiral sweeping directly into the chest as the gauge approaches 100%.
  const rushAt = fillTime * 0.24;
  const rushSpan = Math.max(0.2, fillTime - rushAt);
  const rushEmit = rushSpan * 0.62;
  const rushLifeMax = Math.max(0.18, rushSpan - rushEmit + 0.06);
  const rushLifeMin = rushLifeMax * 0.62;
  fx.sprites({
    name: 'spiral', at: rushAt, sprite: 'mote', count: moteCount * 0.58, emit: rushEmit, life: [rushLifeMin, rushLifeMax],
    from: { shape: 'ring', r: gatherR * 0.92 }, depthOffset: spiralDepth, speed: [-0.3, 0.2], drag: 0.2,
    orbit: calm ? 0 : [-omega * 1.25, -omega * 1.85], pull: { to: [0, 0], over: (u) => u ** 1.3 },
    size: [0.085 * softLift, 0.145 * softLift], sizeOver: moteSizeOver, alphaOver: moteAlphaOver,
    color: ['accent', 'accent', 'core'], glow: layerGlow,
  });

  // Fine streaking sparks spiralling with the rush so the inward motion reads quickly even in small thumbnails.
  if (moteCount > 0) {
    fx.sprites({
      name: 'spiral', at: rushAt * 0.65, sprite: 'spark', count: Math.max(5, moteCount * 0.34), emit: rushSpan * 0.65,
      life: [rushLifeMin * 0.9, rushLifeMax], from: { shape: 'ring', r: gatherR * 0.88 }, depthOffset: spiralDepth, speed: 0,
      orbit: calm ? 0 : [-omega * 1.4, -omega * 2.0], pull: { to: [0, 0], over: (u) => u ** 1.35 }, rot: 'velocity',
      size: [0.045, 0.072], aspect: [2.4, 3.8], sizeOver: moteSizeOver, alphaOver: moteAlphaOver,
      color: ['secondary', 'primary', 'accent'], glow: layerGlow,
    });
  }

  // ---- 3. Clockwise-filling gauge ring around the chest, bright at its leading head, locking shut with a pulse.
  const arcW = (0.125 + 0.032 * (chunk - 1)) * widthScale;
  const headR = (0.1 + 0.022 * (chunk - 1)) * Math.sqrt(widthScale);
  const gaugeTotal = fillTime + closeDur;
  const fillEnd = fillTime / gaugeTotal;
  fx.shape(manaGauge, {
    name: 'gauge', at: 0, dur: gaugeTotal, pos: [0, 0, 0.04 * ringR], facing: 'upright', size: quad, color: 'accent', color2: 'primary', color3: 'core',
    glow: flat ? 0 : 0.85,
    alpha: flat ? 1 : keys([0, 1], [fillEnd + (1 - fillEnd) * 0.5, 1], [1, 0]),
    p: {
      radius: (u) => {
        if (u <= fillEnd) return GAUGE_R;
        const c = (u - fillEnd) / (1 - fillEnd);
        return GAUGE_R * (1 + 0.18 * ease.outCubic(c));
      },
      width: (u) => {
        if (u <= fillEnd) return arcW * (0.75 + 0.25 * ease.out(u / Math.max(fillEnd, 1e-4)));
        const c = (u - fillEnd) / (1 - fillEnd);
        if (c < 0.16) return arcW * (1 + 0.32 * ease.out(c / 0.16));
        return arcW * 1.32 * (1 - ease.in((c - 0.16) / 0.84));
      },
      fill: (u) => {
        if (u >= fillEnd) return 1;
        const t = u / Math.max(fillEnd, 1e-4);
        // Accelerates gently into completion as more motes pour into the chest.
        return 0.65 * t + 0.35 * t * t;
      },
      head: (u) => {
        if (u <= fillEnd) {
          const t = u / Math.max(fillEnd, 1e-4);
          return headR * (0.6 + 0.5 * ease.out(t));
        }
        const c = (u - fillEnd) / (1 - fillEnd);
        return headR * 1.1 * Math.max(0, 1 - c / 0.32);
      },
      pulse: (u) => {
        if (u <= fillEnd) return 0;
        const c = (u - fillEnd) / (1 - fillEnd);
        return c < 0.16 ? ease.out(c / 0.16) : Math.max(0, 1 - (c - 0.16) / 0.45);
      },
      bloom: soft ? 1 : 0,
    },
  });

  // ---- 4. Soft completion flash & lock-in chime ring when the gauge closes at fillTime.
  const flashAt = Math.max(0, fillTime - 0.02);
  if (soft) {
    fx.shape(glow, {
      name: 'flash', at: flashAt, dur: closeDur * 0.9, pos: [0, 0, 0.02 * ringR], size: ramp(ringR * 0.65, ringR * 1.45, ease.outCubic),
      color: 'accent', color2: 'core', glow: 1,
      alpha: keys([0, 0], [0.14, 0.62], [0.5, 0.22], [1, 0]),
      p: { radius: 1, power: 2.1 },
    });
    fx.shape(ring, {
      name: 'flash', at: fillTime, dur: closeDur, pos: [0, 0, 0.09 * ringR], facing: 'upright', size: ringR * 1.65, color: 'primary', color2: 'core', glow: 0.85,
      alpha: keys([0, 0.85], [0.42, 0.42], [1, 0]),
      p: { radius: ramp(0.52, 0.94, ease.outCubic), width: ramp(0.1, 0.018, ease.out), bloom: 0.75 },
    });
  } else {
    fx.shape(burst, {
      name: 'flash', at: flashAt, dur: closeDur * 0.75, pos: [0, 0, 0.02 * ringR],
      size: keys([0, ringR * 0.22], [0.22, ringR * 0.88], [0.6, ringR * 0.55], [1, 0]),
      color: 'primary', color2: 'core', glow: 0, alpha: 1,
      p: { radius: 0.88, spikes: 8, sharp: 2.2, inner: 0.3, jitter: 0.18 },
    });
    fx.shape(solidRing, {
      name: 'flash', at: fillTime, dur: closeDur * 0.9, pos: [0, 0, 0.09 * ringR], facing: 'upright', size: ringR * 1.55, color: 'primary', color2: 'core', glow: 0,
      p: { radius: ramp(0.52, 0.94, ease.outCubic), width: ramp(0.14, 0) },
    });
  }

  // ---- 5. Afterglow motes floating clearly up and away above the chest on real buoyant (negative) gravity.
  const overflowCount = fx.p.overflow * n;
  const risingDepth = (p: { readonly r: readonly number[]; readonly u: number }) =>
    0.04 * ringR + (p.r[3]! - 0.5) * ringR * 1.15 * (0.4 + 0.8 * p.u);
  if (overflowCount > 0) {
    fx.sprites({
      name: 'rising', at: fillTime, sprite: 'mote', count: overflowCount, emit: afterEmit,
      life: [afterLifeMin, afterLifeMax], from: { shape: 'box', w: ringR * 1.4, h: ringR * 0.4, at: [0, ringR * 0.35] },
      depthOffset: risingDepth, dir: UP, spread: 0.72, speed: [1.3, 1.95], gravity: -4.8, drag: 0.25,
      wobble: { amp: calm ? 0.04 : 0.18, freq: 2.0 },
      size: [0.08 * softLift, 0.14 * softLift],
      sizeOver: pix ? keys([0, 0.55], [0.15, 1], [0.76, 0.85], [1, 0]) : keys([0, 0.35], [0.15, 1], [0.76, 0.8], [1, 0]),
      alphaOver: pix ? 1 : fade(0.08, 0.28),
      color: ['accent', 'accent', 'primary'], glow: layerGlow,
    });
    fx.sprites({
      name: 'rising', at: fillTime + 0.02, sprite: 'flare', count: Math.max(3, overflowCount * 0.4), emit: afterEmit,
      life: [afterLifeMin * 0.88, afterLifeMax * 0.95], from: { shape: 'ring', r: ringR * 0.82, at: [0, ringR * 0.2] },
      depthOffset: risingDepth, dir: UP, spread: 0.82, speed: [1.15, 1.7], gravity: -4.0, drag: 0.3,
      size: [0.09, 0.15],
      sizeOver: pix ? keys([0, 0.55], [0.18, 1], [0.74, 0.8], [1, 0]) : keys([0, 0.3], [0.18, 1], [0.74, 0.75], [1, 0]),
      alphaOver: pix ? 1 : fade(0.08, 0.3),
      color: ['core', 'secondary', 'accent'], glow: layerGlow,
    });
  }

  // ---- 6. Light, camera feel and chimes.
  fx.light({
    name: 'light', at: 0, dur: fillTime, color: 'accent',
    intensity: ramp(0.15, 0.85, ease.inOut), radius: ringR * 3.8 + 0.8,
  });
  fx.light({
    name: 'light', at: fillTime, dur: closeDur, color: 'primary',
    intensity: keys([0, 1.35], [0.22, 0.75], [1, 0]), radius: ringR * 4.5 + 1,
  });

  if (!calm) {
    fx.feel({ at: fillTime, zoom: 0.025 });
  }
  fx.sound('rise', { at: 0, volume: 0.45, pitch: 0.92 });
  fx.sound('sparkle', { at: fillTime, volume: 0.8, pitch: 1.08 });
  fx.sound('heal', { at: fillTime, volume: 0.45, pitch: 1.15 });
}

export default defineEffect({
  id: 'heal.mana-restore',
  title: 'Mana restore',
  category: 'heal',
  use: 'Magic power or energy refills on a character. Play it centred on their chest when a mana potion, orb or spell tops up their gauge.',
  find: {
    en: ['mana restore', 'mana refill', 'mp restore', 'magic refill', 'energy gauge', 'mana potion', 'spirit recharge', 'arcane refill'],
    zh: ['回蓝', '法力恢复', '魔力回复', '蓝药', '能量回满', '魔力充能'],
  },
  events: ['pickup.powerup', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  center: [0, 0.2],
  extentMax: 3.9,
  elemental: true,
  params: {
    motes: { default: 28, min: 8, max: 64, about: 'Motes spiralling inward into the chest while the mana gauge fills.' },
    fillTime: { default: 0.8, min: 0.4, max: 1.1, about: 'Seconds the chest ring takes to fill clockwise before the completion flash and chime.' },
    gatherRadius: { default: 2.0, min: 1.2, max: 3.0, about: 'Distance around the chest the inward motes begin spiralling from, in units.' },
    ringRadius: { default: 0.78, min: 0.45, max: 1.25, about: 'Radius of the clockwise gauge ring around the chest, in units.' },
    ringWidth: { default: 1.0, min: 0.5, max: 1.8, about: 'Thickness of the filling gauge arc, as a share of the default width.' },
    swirl: { default: 1.0, min: 0, max: 2.2, about: 'How tightly the incoming motes spiral clockwise as they sink in; 0 draws them straight in.' },
    ticks: { default: 4, min: 0, max: 12, about: 'Gauge tick marks spaced around the backing track; 0 for none. Rounded to a whole number.' },
    overflow: { default: 10, min: 0, max: 24, about: 'Buoyant motes that float up and away after the gauge finishes filling; 0 for none.' },
  },
  variants: {
    elixir: {
      about: 'A royal sapphire potion refill: deep azure-violet spiral motes, a wider gauge ring with eight ticks and rich rising motes.',
      colors: ['#38a8ff', '#4b2cff', '#9ef5ff'],
      params: { motes: 44, ringRadius: 1.0, ringWidth: 1.35, ticks: 8, overflow: 16 },
    },
    quickSip: {
      about: 'A fast mana top-up: a compact ring that fills in nearly half the time with brisk motes and no backing track.',
      params: { fillTime: 0.45, ringRadius: 0.58, gatherRadius: 1.4, motes: 16, overflow: 6 },
      parts: { track: { off: true } },
    },
    arcaneSurge: {
      about: 'An emerald ley-line surge: a wide, vigorous spiral pulling dense emerald-gold motes into a broad glowing gauge.',
      colors: ['#2ee88a', '#0c7c66', '#ffe96b'],
      params: { motes: 52, gatherRadius: 2.6, swirl: 2.0, ringRadius: 1.05, ringWidth: 1.5, overflow: 18 },
    },
    bloodPact: {
      about: 'Forbidden crimson mana drawn straight in without a swirl: a slow-filling ruby gauge with twelve fine ticks and no rising overflow.',
      colors: ['#ff3b5c', '#7a0b2e', '#ffb347'],
      params: { swirl: 0, fillTime: 1.05, ringWidth: 1.3, ticks: 12, overflow: 0 },
    },
    soulWell: {
      about: 'A serene golden-white wellspring: gentle pace, a fine tickless ring and abundant buoyant motes rising afterwards.',
      colors: ['#ffd95c', '#d46a1c', '#fff4b8'],
      speed: 0.85,
      params: { fillTime: 0.98, ringWidth: 0.65, swirl: 0.65, ticks: 0, overflow: 20 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
