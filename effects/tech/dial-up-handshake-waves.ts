import { bump, clamp01, defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { modemDeskBox, quartzToneLadder } from '../../shapes/tech-dial-up-handshake-waves.ts';

// Depth planes of the 3D scene: the ladder plate stands behind, the carrier waves coil around its front,
// the modem faceplate sits forward of it and the lock ring and flare motes ride furthest forward.
const LADDER_Z = -0.10;
const WAVE_Z = LADDER_Z + 0.16;
const RING_Z = LADDER_Z + 0.26;
const MODEM_Z = 0.12;

type Params =
  | 'ladderRungs'
  | 'rungSpacing'
  | 'tonePitch'
  | 'ladderWidth'
  | 'waveAmp'
  | 'modemScale'
  | 'lockPulse'
  | 'crackleCount';

/** Shared builder for both full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const rungs = Math.round(fx.p.ladderRungs);
  const spacing = fx.p.rungSpacing;
  const pitch = fx.p.tonePitch;
  const halfW = fx.p.ladderWidth;
  const waveAmp = fx.p.waveAmp;
  const modemSc = fx.p.modemScale;
  const lockScale = fx.p.lockPulse;
  const crackles = fx.p.crackleCount;
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;

  // Vertical layout: desktop modem box sits at bottom (y = -0.82), tone ladder climbs boldly above it
  const modemY = -0.82;
  const modemW = 1.06 * modemSc;
  const modemH = 0.54 * modemSc;
  const ladderH = (0.58 + 0.105 * rungs) * spacing;
  const ladderCenterY = modemY + modemH * 0.85 + ladderH * 0.76 + 0.12;
  const bottomRungY = ladderCenterY - (0.74 / 1.2) * ladderH;
  const topRungY = ladderCenterY + (0.74 / 1.2) * ladderH;

  // ---- 1. Retro desktop modem box with blinking status LEDs (clears cleanly by 1.34 s)
  const modemEnv = (u: number): number => {
    if (u < 0.08) return 0.35 + 0.65 * ease.outCubic(u / 0.08);
    if (u < 0.84) return 1;
    if (u < 0.95) return 1 - ease.in((u - 0.84) / 0.11);
    return 0;
  };
  fx.shape(modemDeskBox, {
    name: 'modemBox',
    dur: 1.40,
    pos: [0, modemY, MODEM_Z],
    facing: 'upright',
    size: [(u) => modemW * modemEnv(u), (u) => modemH * modemEnv(u)],
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    alpha: flat ? 1 : keys([0, 0.85], [0.08, 1], [0.84, 1], [0.95, 0]),
    glow: flat ? 0 : 0.42,
    p: {
      progress: (u) => clamp01((u - 0.04) / 0.66),
      blink: (u) => (calm ? 0 : u * 9),
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Ascending dual-column quartz tone ladder trading outbound & answering rungs (clears by 1.30 s)
  const ladderEnv = (u: number): number => {
    if (u < 0.07) return 0.4 + 0.6 * ease.outCubic(u / 0.07);
    if (u < 0.82) return 1;
    if (u < 0.95) return 1 - ease.in((u - 0.82) / 0.13);
    return 0;
  };
  fx.shape(quartzToneLadder, {
    name: 'toneLadder',
    at: 0.03,
    dur: 1.32,
    pos: [0, ladderCenterY, LADDER_Z],
    facing: 'upright',
    size: [(u) => halfW * ladderEnv(u), (u) => ladderH * ladderEnv(u)],
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    alpha: flat ? 1 : keys([0, 0.85], [0.08, 1], [0.82, 1], [0.95, 0]),
    glow: flat ? 0 : 0.72,
    p: {
      rungs,
      progress: (u) => ease.inOut(clamp01(u / 0.68)),
      locked: (u) => keys([0, 0], [0.64, 0], [0.74, 1], [0.90, 0.8], [1, 0])(u),
      weight: (u) => keys([0, 0.6], [0.08, 1], [0.82, 1], [0.95, 0])(u),
      solid: flat ? 1 : 0,
    },
  });

  // ---- 3. Counter-travelling pure sine carrier wave ribbons climbing rung by rung and locking in phase
  if (waveAmp > 0) {
    const cycles = 2.2 + 2.8 * pitch;
    const waveHalfSpan = halfW * 0.78;
    const maxAmp = (0.075 + 0.08 * waveAmp) * (calm ? 0.5 : 1);
    const waveDefs: readonly { dir: number; delay: number; paint: readonly ('primary' | 'accent' | 'core')[] }[] = [
      { dir: 1, delay: 0.06, paint: ['primary', 'core', 'primary'] },
      { dir: -1, delay: 0.12, paint: ['accent', 'core', 'accent'] },
    ];
    for (const [idx, wd] of waveDefs.entries()) {
      fx.ribbon({
        name: 'carrierWave',
        at: wd.delay,
        dur: 1.16,
        segments: 24,
        path: (s, u) => {
          const climbU = ease.inOut(clamp01(u / 0.72));
          // Stepped climb snapping gently onto each rung height, then settling flat on top agreed rung
          const rungPos = Math.min(1, Math.floor(climbU * rungs) / Math.max(1, rungs - 1));
          const smoothY = bottomRungY + (topRungY - bottomRungY) * (0.45 * climbU + 0.55 * rungPos);
          const settle = 1 - clamp01((u - 0.74) / 0.16);
          const x = wd.dir * (-waveHalfSpan + 2 * waveHalfSpan * s);
          const phaseShift = calm ? idx * 0.5 : u * TAU * (2.5 + 1.5 * pitch) * wd.dir;
          const envS = Math.sin(s * Math.PI);
          const wave = s * TAU * cycles - phaseShift;
          const depth = maxAmp * 1.15 * envS * (0.2 + 0.8 * settle);
          const yOff = Math.sin(wave) * maxAmp * envS * (0.2 + 0.8 * settle);
          const zOff = WAVE_Z + Math.cos(wave) * depth;
          return [x, smoothY + yOff, zOff];
        },
        head: ramp(0.08, 1, ease.outCubic),
        tail: keys([0, 0], [0.78, 0], [0.95, 1], [1, 1]),
        width: (u) => {
          const wEnv = keys([0, 0.3], [0.10, 1], [0.76, 1], [0.92, 0])(u);
          return (0.065 + 0.045 * waveAmp) * wEnv * k;
        },
        taper: (s) => Math.sin(s * Math.PI) * 0.85 + 0.15,
        color: wd.paint,
        alpha: flat ? keys([0, 1], [0.86, 1], [0.96, 0]) : keys([0, 0.85], [0.1, 1], [0.78, 1], [0.96, 0]),
        glow: flat ? 0 : 0.82,
      });
    }
  }

  // ---- 4. Handshake agreement lock confirmation pulse at the top agreed rung
  if (lockScale > 0) {
    const pulseR = (0.48 + 0.44 * lockScale) * (halfW / 1.45) * k;
    if (flat) {
      fx.shape(solidRing, {
        name: 'syncLock',
        at: 0.94,
        dur: 0.38,
        pos: [0, topRungY, RING_Z],
        facing: 'upright',
        size: pulseR,
        color: 'accent',
        color2: 'core',
        glow: 0,
        p: {
          radius: ramp(0.18, 0.88, ease.outCubic),
          width: ramp(0.18, 0, ease.out),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'syncLock',
        at: 0.94,
        dur: 0.38,
        pos: [0, topRungY, RING_Z],
        facing: 'upright',
        size: pulseR,
        color: 'accent',
        color2: 'core',
        alpha: fall(0.25, ease.out),
        glow: 0.9,
        p: {
          radius: ramp(0.16, 0.86, ease.outCubic),
          width: ramp(0.16, 0.025, ease.out),
        },
      });
    }
  }
  fx.light({
    name: 'syncLock',
    at: 0.92,
    dur: 0.42,
    pos: [0, topRungY],
    color: 'primary',
    intensity: (u) => bump(0.28)(u) * (0.45 + 0.55 * lockScale) * k,
    radius: halfW * 1.4,
  });

  // ---- 5. Phone-line crackle sparks & quartz tone motes with real downward gravity (finish by 1.38 s)
  if (crackles > 0) {
    // Crackle sparks snapping off the climbing tone ladder
    fx.sprites({
      name: 'lineSparks',
      at: 0.14,
      emit: 0.78,
      sprite: 'spark',
      count: crackles * 0.55 * fx.intensity,
      life: [0.22, 0.40],
      from: { shape: 'box', w: halfW * 1.15, h: ladderH * 1.25, at: [0, ladderCenterY] },
      dir: Math.PI / 2,
      spread: 2.5,
      speed: [0.9, 2.2],
      drag: 3.2,
      gravity: 5.2,
      size: pixel ? [0.055, 0.08] : flat ? [0.044, 0.068] : [0.048, 0.075],
      aspect: flat ? [1.5, 2.2] : [2.4, 3.6],
      rot: 'velocity',
      sizeOver: fall(0.32, ease.out),
      color: ['core', 'primary', 'accent'],
      alpha: flat ? 1 : 0.92,
      alphaOver: fall(0.45),
      glow: flat ? 0 : 0.9,
      depthOffset: (p) => 0.02 + (p.r[3] - 0.5) * 0.9 * p.u,
    });
    // Handshake lock flare motes popping from the top agreed rung
    fx.sprites({
      name: 'lineSparks',
      at: 0.94,
      emit: 0.06,
      sprite: 'flare',
      count: crackles * 0.45 * fx.intensity,
      life: [0.22, 0.38],
      from: { shape: 'line', from: [-halfW * 0.55, topRungY], to: [halfW * 0.55, topRungY] },
      dir: Math.PI / 2,
      spread: 2.2,
      speed: [0.85, 2.1],
      drag: 3.0,
      gravity: 4.8,
      size: pixel ? [0.06, 0.088] : flat ? [0.048, 0.072] : [0.065, 0.10],
      sizeOver: keys([0, 0.45], [0.22, 1], [0.74, 0.7], [1, 0]),
      spin: calm ? 0 : [-4, 4],
      color: ['accent', 'secondary'],
      alpha: flat ? 1 : 0.95,
      alphaOver: fall(0.45),
      glow: flat ? 0 : 0.95,
      depthOffset: (p) => RING_Z + (p.r[3] - 0.5) * 0.5 * p.u,
    });
  }

  // ---- Rising handshake tone audio & subtle lock feel
  fx.sound('sparkle', { at: 0.14, volume: 0.48, pitch: 0.78 * pitch });
  fx.sound('sparkle', { at: 0.44, volume: 0.52, pitch: 0.96 * pitch });
  fx.sound('sparkle', { at: 0.72, volume: 0.55, pitch: 1.16 * pitch });
  fx.sound('coin', { at: 0.95, volume: 0.62, pitch: 1.25 * pitch });
  if (!calm) {
    fx.feel({ at: 0.95, zoom: 0.014 });
  }
}

export default defineEffect({
  id: 'tech.dial-up-handshake-waves',
  title: 'Dial-up handshake waves',
  category: 'tech',
  source: 'dial-up-handshake-waves/quartz-tone-ladder-rising',
  use: 'A retro desktop modem sends out an ascending ladder of pure handshake tones while the far end answers rung by rung until both sides agree and lock on the top step.',
  find: {
    en: ['dial up', 'modem', 'handshake', 'tone ladder', 'carrier wave', 'sine wave', 'retro tech', 'connection', '90s modem'],
    zh: ['拨号握手', '调制解调器', '音阶梯', '载波', '复古连接', '信号握手'],
  },
  events: ['ui.ready', 'ui.confirm'],
  elemental: true,
  timing: 'once',
  duration: 1.55,
  center: [0, 0.42],
  extent: 1.9,
  extentMax: 4.2,
  params: {
    ladderRungs: {
      default: 6,
      min: 3,
      max: 8,
      about: 'Number of ascending tone rungs traded between the local box and the far end of the wire; rounded to a whole number.',
    },
    rungSpacing: {
      default: 1,
      min: 0.65,
      max: 1.45,
      about: 'Vertical spacing between consecutive rungs of the climbing tone ladder.',
    },
    tonePitch: {
      default: 1,
      min: 0.6,
      max: 2,
      about: 'Frequency and wave tightness of the pure handshake carrier tones; also shifts the tone audio pitch.',
    },
    ladderWidth: {
      default: 1.45,
      min: 0.9,
      max: 2.05,
      about: 'Horizontal span of the tone ladder and counter-travelling carrier waves, in units.',
    },
    waveAmp: {
      default: 1,
      min: 0,
      max: 1.8,
      about: 'Amplitude and thickness of the counter-travelling pure sine carrier wave ribbons; 0 for none.',
    },
    modemScale: {
      default: 1,
      min: 0.65,
      max: 1.45,
      about: 'Scale of the retro desktop modem box sitting beneath the tone ladder.',
    },
    lockPulse: {
      default: 1,
      min: 0,
      max: 1.8,
      about: 'Size of the confirmation ring pulsing when both sides lock on the top agreed rung; 0 for none.',
    },
    crackleCount: {
      default: 18,
      min: 0,
      max: 40,
      about: 'Tiny phone-line crackle sparks and quartz motes shed while negotiating the ladder; 0 for none.',
    },
  },
  variants: {
    beigeModem: {
      about: 'Warm 1990s beige desktop modem trading soft amber-and-mint quartz tones over a quiet home phone line.',
      colors: ['#56e0c2', '#b89e7a', '#ffca59'],
      params: { ladderRungs: 6, tonePitch: 1, modemScale: 1.15, crackleCount: 14 },
    },
    highBaud: {
      about: 'A rapid high-frequency 8-rung electric cyan handshake climbing high with tight sine waves and bright line crackle.',
      colors: ['#36e2ff', '#2c4c7a', '#ffea66'],
      params: { ladderRungs: 8, rungSpacing: 1.3, tonePitch: 1.85, waveAmp: 1.55, crackleCount: 34 },
      glow: 1.3,
    },
    amberFax: {
      about: 'Retro amber-phosphor fax carrier trading wide low-pitched rungs with a bold lock pulse.',
      colors: ['#ffaa33', '#5c3d2e', '#ffe48a'],
      params: { ladderRungs: 4, tonePitch: 0.68, ladderWidth: 1.85, lockPulse: 1.65, waveAmp: 1.4 },
    },
    silentLine: {
      about: 'Clean minimal tone rungs with no carrier waves, lock ring or line crackle for understated UI connection cues.',
      colors: ['#7cb8ff', '#4b5a73', '#b8f0d8'],
      params: { ladderRungs: 5, waveAmp: 0, lockPulse: 0, crackleCount: 0, rungSpacing: 0.85 },
      volume: 0.45,
    },
    noisyTrunk: {
      about: 'Violet-and-magenta long-distance line handshake crackling with heavy sparks across a tall, wide tone ladder.',
      colors: ['#ff5ca8', '#482870', '#70ffea'],
      params: { ladderRungs: 7, rungSpacing: 1.35, ladderWidth: 1.95, tonePitch: 1.5, crackleCount: 38, lockPulse: 1.4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
