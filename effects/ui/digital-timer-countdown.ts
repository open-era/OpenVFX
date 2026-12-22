import { clamp01, defineEffect, ease, fade, fall, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import {
  timerBezel,
  timerDigits,
  timerProgressBar,
  timerPulseFrame,
} from '../../shapes/ui-digital-timer-countdown.ts';

type Params =
  | 'startCount'
  | 'blinkRate'
  | 'timerScale'
  | 'digitGlow'
  | 'barSegments'
  | 'pulseReach'
  | 'frameWidth'
  | 'sparkCount';

const DURATION = 3.0;
const BODY_DUR = 2.86;
/** Normalised layer time inside BODY_DUR when the countdown hits 0:00 and triggers the zero alarm. */
const ZERO_U = 0.72;
const UP = Math.PI / 2;

/** Open-hold-shrink envelope over BODY_DUR so flat themes snap cleanly to 0 with no translucent ghost. */
function openEnvelope(u: number): number {
  if (u < 0.06) return 0.5 + 0.5 * ease.outBack(u / 0.06);
  if (u < 0.88) return 1;
  if (u < 0.96) return Math.max(0, 1 - ease.inCubic((u - 0.88) / 0.08));
  return 0;
}

/** Shared builder for both normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const startSec = Math.max(3, Math.min(59, Math.round(fx.p.startCount)));
  const blinkRate = fx.p.blinkRate;
  const S = fx.p.timerScale;
  const glowAmt = fx.p.digitGlow;
  const barSegs = Math.max(4, Math.min(14, Math.round(fx.p.barSegments)));
  const reach = fx.p.pulseReach;
  const fw = fx.p.frameWidth;
  const sparkCount = fx.p.sparkCount;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = Math.sqrt(fx.look.chunk);

  // Seed-varied trace sweep direction so distinct seeds read cleanly on every play.
  const traceDir = fx.rand.next() > 0.5 ? 1 : -1;

  // Keep per-part single-colour recolours true to the chosen colour (never washed out by near-white core).
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');
  // Inside the dark recessed bezel on light backdrops, use bright accent instead of darkened light-bg core.
  const digitCore: Role = own('digits') ? 'primary' : fx.look.backdrop === 'light' ? 'accent' : 'core';

  // Blink cycles across BODY_DUR (1.8 to 4.4 cycles over 2.86 s => 0.63..1.54 Hz, safely below 3 Hz).
  const blinkCycles = 1.8 + 2.6 * ((blinkRate - 0.5) / 1.3);
  const zeroAt = BODY_DUR * ZERO_U;

  // Signal for games to trigger an explosion, alarm or round end right when the timer hits 0:00.
  fx.signal('zero', zeroAt);

  // Remaining whole seconds at layer time u in [0, 1] inside BODY_DUR: counts startSec -> 0 by ZERO_U.
  const remainingAt = (u: number): number => {
    if (u >= ZERO_U) return 0;
    const prog = clamp01((u - 0.03) / (ZERO_U - 0.03));
    return Math.max(0, Math.min(startSec, Math.ceil(startSec * (1 - prog) - 1e-4)));
  };

  // Zero-alarm emphasis envelope peaking smoothly right after 0:00 and clearing before shrink-shut.
  const alarmAt = (u: number): number => {
    if (u < ZERO_U || u > 0.90) return 0;
    const t = (u - ZERO_U) / (0.90 - ZERO_U);
    if (calm) return 0.65 * Math.sin(t * Math.PI);
    return t < 0.22 ? ease.outCubic(t / 0.22) : Math.max(0, 1 - ease.smooth((t - 0.22) / 0.78));
  };

  // Digit blink brightness (always >= 0.42 so numbers never vanish mid-countdown, flaring to 1.0 on each beat).
  const blinkAt = (u: number): number => {
    if (calm) return 0.72 + 0.16 * Math.sin(u * TAU);
    const wave = 0.5 + 0.5 * Math.cos(u * blinkCycles * TAU);
    const pulse = 0.42 + 0.58 * ease.smooth(wave);
    return Math.max(pulse, alarmAt(u));
  };

  // Digital colon blinks distinctly on and off in sync with the countdown rhythm.
  const colonAt = (u: number): number => {
    if (calm) return 0.78 + 0.14 * Math.sin(u * TAU);
    if (u >= ZERO_U) return Math.max(0.2, alarmAt(u));
    const wave = 0.5 + 0.5 * Math.cos(u * blinkCycles * TAU);
    return ease.smooth(wave);
  };

  // Remaining fraction for the segmented LED bar (drains 1 -> 0 across 0.04..ZERO_U).
  const remainFracAt = (u: number): number => {
    if (u >= ZERO_U) return 0;
    return 1 - clamp01((u - 0.04) / (ZERO_U - 0.04));
  };

  // Subtle scale punch on zero hit (calm version stays still).
  const punchScale = (u: number): number => {
    if (calm || u < ZERO_U || u > 0.88) return 1;
    const t = (u - ZERO_U) / (0.88 - ZERO_U);
    return 1 + 0.055 * Math.sin(t * Math.PI);
  };

  // 1. Beveled digital timer casing (declared in `objects` so `objects: false` leaves the bare floating HUD readout).
  fx.shape(timerBezel, {
    name: 'bezel',
    dur: BODY_DUR,
    size: [(u) => 1.55 * S * punchScale(u), (u) => 0.98 * S * punchScale(u)],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.16 : 0,
    p: {
      blink: blinkAt,
      alarm: alarmAt,
      open: openEnvelope,
      solid: flat ? 1 : 0,
      line: chunk,
    },
  });

  // 2. Soft-theme backing LED glow behind the bezel when hitting zero (shares 'pulseFrame' part name).
  if (soft) {
    fx.shape(glow, {
      name: 'pulseFrame',
      at: zeroAt,
      dur: 0.60,
      pos: [0, 0.02 * S],
      size: [1.72 * S * (0.85 + 0.25 * reach), 1.16 * S * (0.85 + 0.25 * reach)],
      color: 'primary',
      color2: hot('pulseFrame'),
      glow: 0.85,
      alpha: (u) => Math.min(0.46, 0.34 * glowAmt * keys([0, 0], [0.16, 1], [1, 0])(u)),
      p: { power: 2.2 },
    });
  }

  // 3. Analytical three-digit 7-segment LED countdown readout (0:05 .. 0:00) with blinking colon.
  fx.shape(timerDigits, {
    name: 'digits',
    dur: BODY_DUR,
    pos: (u) => [0, 0.08 * S * openEnvelope(u) * punchScale(u)],
    size: [(u) => 1.22 * S * punchScale(u), (u) => 0.54 * S * punchScale(u)],
    color: 'primary',
    color2: 'accent',
    color3: digitCore,
    glow: soft ? Math.min(0.84, 0.48 * glowAmt) : 0,
    p: {
      mins: (u) => Math.floor(remainingAt(u) / 60),
      tens: (u) => Math.floor((remainingAt(u) % 60) / 10),
      ones: (u) => remainingAt(u) % 10,
      blink: blinkAt,
      colon: colonAt,
      glowAmt,
      open: openEnvelope,
      solid: flat ? 1 : 0,
      line: chunk,
    },
  });

  // 4. Segmented horizontal LED countdown progress bar below the digits.
  fx.shape(timerProgressBar, {
    name: 'progressBar',
    dur: BODY_DUR,
    pos: (u) => [0, -0.54 * S * openEnvelope(u) * punchScale(u)],
    size: [(u) => 1.14 * S * punchScale(u), (u) => 0.20 * S * punchScale(u)],
    color: 'accent',
    color2: 'primary',
    color3: 'secondary',
    glow: soft ? Math.min(0.78, 0.44 * glowAmt) : 0,
    p: {
      remain: remainFracAt,
      segments: barSegs,
      blink: blinkAt,
      alarm: alarmAt,
      open: openEnvelope,
      solid: flat ? 1 : 0,
    },
  });

  // 5. Expanding rounded-rectangle alert frame pulsing outward on each blink cycle and flaring at 0:00.
  const pulseScale = 0.78 + 0.34 * reach;
  const pulseW = 1.55 * S * pulseScale;
  const pulseH = 1.02 * S * pulseScale;
  const pulseDur = 2.66;
  const pulseZeroU = zeroAt / pulseDur;
  fx.shape(timerPulseFrame, {
    name: 'pulseFrame',
    at: 0.08,
    dur: pulseDur,
    size: [pulseW, pulseH],
    color: 'primary',
    color2: 'accent',
    color3: hot('pulseFrame'),
    glow: soft ? Math.min(0.88, 0.55 * glowAmt) : 0.12,
    p: {
      expand: (u) => {
        if (calm) return 0.28 + 0.24 * Math.sin(u * Math.PI);
        if (u >= pulseZeroU) {
          return ease.outCubic(clamp01((u - pulseZeroU) / (1 - pulseZeroU)));
        }
        const phase = (u / pulseZeroU) * Math.max(1, Math.round(blinkCycles * 0.75));
        return ease.outCubic(phase - Math.floor(phase));
      },
      width: (u) => {
        if (u > 0.92) return 0;
        if (calm) return 0.62 * fw * Math.sin(clamp01(u / 0.92) * Math.PI);
        if (u >= pulseZeroU) {
          const z = clamp01((u - pulseZeroU) / (0.92 - pulseZeroU));
          return Math.min(1, 0.95 * fw * Math.sin(z * Math.PI));
        }
        const phase = (u / pulseZeroU) * Math.max(1, Math.round(blinkCycles * 0.75));
        const b = phase - Math.floor(phase);
        return Math.min(1, 0.78 * fw * Math.sin(b * Math.PI));
      },
      alarm: (u) => (u >= pulseZeroU ? Math.sin(clamp01((u - pulseZeroU) / (1 - pulseZeroU)) * Math.PI) : 0),
      solid: flat ? 1 : 0,
      line: chunk,
    },
  });

  // 6. Crisp electronic scan-trace ribbons sweeping across the top and bottom timer edges on ticks and zero.
  const traceW = 0.068 * fw * (flat ? Math.max(1.12, chunk) : 1);
  const traceWins = [
    { at: 0.22, dur: 0.72, ySign: 1, dir: traceDir },
    { at: 1.10, dur: 0.72, ySign: -1, dir: -traceDir },
    { at: zeroAt, dur: 0.56, ySign: 1, dir: -traceDir },
    { at: zeroAt, dur: 0.56, ySign: -1, dir: traceDir },
  ];
  for (const tw of traceWins) {
    fx.ribbon({
      name: 'scanTraces',
      at: tw.at,
      dur: tw.dur,
      path: (s) => {
        const x = (s - 0.5) * 2.55 * S * tw.dir;
        const y = tw.ySign * 0.82 * S;
        return [x, y];
      },
      head: calm ? ramp(0.15, 0.85, ease.smooth) : ramp(0, 1, ease.outCubic),
      tail: calm ? ramp(0.15, 0.85, ease.inOut) : ramp(0, 1, ease.inCubic),
      width: keys([0, traceW * 0.3], [0.22, traceW], [0.72, traceW * 0.82], [1, 0]),
      taper: (s) => Math.sin(s * Math.PI) ** 0.55,
      color: own('scanTraces') ? ['primary', 'secondary'] : ['accent', hot('scanTraces'), 'primary'],
      alpha: flat ? 1 : 0.92,
      glow: soft ? 0.85 : 0.12,
      segments: 16,
    });
  }

  // 7. Alarm sparks & buoyant LED motes popping off the timer bezel on countdown beats and zero (real gravity!).
  if (sparkCount > 0) {
    // Mid-countdown tick sparks off the top-right status jewel.
    fx.sprites({
      name: 'sparks',
      at: BODY_DUR * 0.36,
      sprite: 'spark',
      count: Math.max(3, Math.round(sparkCount * 0.38)) * k,
      emit: 0.06,
      life: [0.22, 0.36],
      from: { shape: 'disc', r: 0.14 * S, at: [0.96 * S, 0.62 * S] },
      dir: UP * 0.8,
      spread: 1.5,
      speed: calm ? [0.45 * S, 0.85 * S] : [0.95 * S, 1.75 * S],
      gravity: 4.6,
      drag: 3.6,
      size: pix ? [0.055, 0.085] : [0.055, 0.09],
      aspect: pix ? [1, 1.25] : [1.8, 3.0],
      rot: 'velocity',
      sizeOver: pix ? keys([0, 0.55], [0.2, 1], [0.78, 0.72], [1, 0]) : fall(0.32),
      alphaOver: pix ? undefined : fade(0.05, 0.38),
      color: own('sparks') ? ['primary', 'secondary'] : [hot('sparks'), 'accent', 'primary'],
      glow: soft ? 0.9 : 0.15,
    });

    // Zero-alarm burst sparks radiating cleanly from the outer timer bezel rim so the 0:00 digits stay unobstructed.
    fx.sprites({
      name: 'sparks',
      at: zeroAt,
      sprite: 'spark',
      count: sparkCount * k,
      emit: 0.07,
      life: [0.26, 0.44],
      from: { shape: 'ring', r: 1.18 * S },
      speed: calm ? [0.55 * S, 1.05 * S] : [1.35 * S, 2.45 * S],
      gravity: 4.8,
      drag: 3.9,
      size: pix ? [0.06, 0.095] : [0.06, 0.10],
      aspect: pix ? [1, 1.35] : [2.0, 3.4],
      rot: 'velocity',
      sizeOver: pix ? keys([0, 0.55], [0.2, 1], [0.76, 0.72], [1, 0]) : fall(0.3),
      alphaOver: pix ? undefined : fade(0.05, 0.4),
      color: own('sparks') ? ['primary', 'secondary'] : [hot('sparks'), 'primary', 'accent'],
      glow: soft ? 0.95 : 0.15,
    });

    // Buoyant warm LED motes drifting upward off the top bezel edge on zero flash.
    fx.sprites({
      name: 'sparks',
      at: zeroAt + 0.02,
      sprite: 'mote',
      count: Math.max(4, Math.round(sparkCount * 0.45)) * k,
      emit: 0.09,
      life: [0.24, 0.40],
      from: { shape: 'line', from: [-1.15 * S, 0.72 * S], to: [1.15 * S, 0.72 * S] },
      dir: UP,
      spread: 0.9,
      speed: calm ? [0.25 * S, 0.55 * S] : [0.5 * S, 1.05 * S],
      gravity: -1.8,
      drag: 2.4,
      size: [0.055, 0.09],
      sizeOver: pix ? keys([0, 0.5], [0.22, 1], [0.78, 0.65], [1, 0]) : fall(0.35),
      alphaOver: pix ? undefined : fade(0.08, 0.4),
      color: own('sparks') ? ['primary', 'secondary'] : ['accent', hot('sparks'), 'primary'],
      glow: soft ? 0.85 : 0.15,
    });
  }

  // 8. Dynamic timer light pulsing with the blinking readout and flaring at 0:00.
  fx.light({
    name: 'light',
    dur: BODY_DUR,
    color: 'primary',
    intensity: (u) => {
      if (u > 0.94) return 0;
      return (0.45 + 0.75 * blinkAt(u) + 0.9 * alarmAt(u)) * glowAmt * clamp01((0.94 - u) / 0.14);
    },
    radius: (2.2 + 0.8 * reach) * S,
  });

  // Rhythmic digital beep ticks counting down and an urgent zero-alarm chime.
  const tickCount = Math.min(4, Math.max(2, Math.round(blinkCycles)));
  for (let i = 0; i < tickCount; i += 1) {
    const tAt = lerp(0.12, zeroAt - 0.34, tickCount > 1 ? i / (tickCount - 1) : 0);
    fx.sound('pop', { at: tAt, pitch: 1.05 + i * 0.12, volume: 0.48 });
  }
  fx.sound('zap', { at: zeroAt, pitch: 1.2, volume: 0.62 });
  fx.sound('sparkle', { at: zeroAt + 0.04, pitch: 1.38, volume: 0.52 });

  if (!calm) {
    fx.feel({ at: zeroAt, shake: 0.09, zoom: 0.025 });
  }
}

export default defineEffect({
  id: 'ui.digital-timer-countdown',
  title: 'Digital timer countdown',
  category: 'ui',
  kind: 'hud',
  objects: ['bezel'],
  use: 'A blinking seven-segment digital timer counts down to 0:00 with a pulsing colon, draining LED bar and zero-alarm flash; place on a timed bomb, puzzle console, mission HUD or round clock and listen for the "zero" signal.',
  find: {
    en: [
      'blinking digital timer counting down',
      'digital timer',
      'digital countdown',
      'blinking timer',
      'countdown clock',
      'seven segment timer',
      'led countdown',
      'bomb timer',
      'hud timer',
      'time limit',
    ],
    zh: ['闪烁数字倒计时', '数字计时器', '电子倒计时', '数码管倒计时', '炸弹计时器', '发光计时器'],
  },
  events: ['attack.warning', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 2.1,
  // At timerScale 1.45, pulseReach 1.65, frameWidth 1.8 and sparkCount 32, pulseFrame reaches ~3.01 units.
  extentMax: 3.35,
  elemental: true,
  params: {
    startCount: {
      default: 5,
      min: 3,
      max: 59,
      about: 'Starting seconds shown on the digital timer before counting down to 0:00; rounded to a whole number.',
    },
    blinkRate: {
      default: 1.0,
      min: 0.5,
      max: 1.8,
      about: 'Pulse speed of the blinking digits, colon and alert frame during the countdown.',
    },
    timerScale: {
      default: 1.0,
      min: 0.65,
      max: 1.45,
      about: 'Overall size of the digital timer casing, seven-segment digits and progress bar in units.',
    },
    digitGlow: {
      default: 1.0,
      min: 0.4,
      max: 1.85,
      about: 'Segment weight and luminous LED halo bleed around the seven-segment digits and blinking colon.',
    },
    barSegments: {
      default: 8,
      min: 4,
      max: 14,
      about: 'Number of discrete LED blocks in the horizontal countdown progress bar; rounded to a whole number.',
    },
    pulseReach: {
      default: 1.15,
      min: 0.75,
      max: 1.65,
      about: 'Outward reach of the blinking rounded-rectangle alert frame pulsing off the timer casing.',
    },
    frameWidth: {
      default: 1.0,
      min: 0.55,
      max: 1.8,
      about: 'Stroke weight of the pulsing alert frame and horizontal edge scan traces.',
    },
    sparkCount: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Alarm sparks and LED motes bursting off the timer on countdown ticks and zero; 0 for none.',
    },
  },
  variants: {
    bombRed: {
      about: 'Urgent crimson countdown timer blinking fast from ten with heavy alert frames and lively alarm sparks.',
      colors: ['#ff2b3a', '#3a1b24', '#ffbe3b', '#fff0e6'],
      params: { startCount: 10, blinkRate: 1.65, digitGlow: 1.45, pulseReach: 1.45, frameWidth: 1.4, sparkCount: 28 },
      shake: 1.4,
      pitch: 1.15,
    },
    amberRetro: {
      about: 'Warm vintage amber LED desk timer ticking down deliberately from five with chunky bar blocks and soft glow.',
      colors: ['#ffaa2b', '#4d3524', '#ffe97d', '#fff8e0'],
      params: { startCount: 5, blinkRate: 0.75, digitGlow: 1.25, barSegments: 6, pulseReach: 0.95, sparkCount: 8 },
      pitch: 0.9,
    },
    cyberMint: {
      about: 'Crisp phosphor-cyan tactical timer counting down from thirty with fine bar ticks and sleek thin traces.',
      colors: ['#32f5c8', '#1b3d4a', '#9eff6b', '#e8fff9'],
      params: { startCount: 30, blinkRate: 1.25, barSegments: 14, frameWidth: 0.7, pulseReach: 1.3, sparkCount: 16 },
    },
    hudMinimal: {
      about: 'Compact frameless floating HUD readout counting down from three with no casing bezel or alarm sparks.',
      params: { startCount: 3, timerScale: 0.78, pulseReach: 0.8, sparkCount: 0 },
      parts: { bezel: { off: true }, sparks: { off: true } },
      volume: 0.65,
      shake: 0,
    },
    fadingNine: {
      about: 'Floating blue digits fade down and brighten again as the timer counts from 0:09 to 0:00.',
      colors: ['#608af5', '#233465', '#9fd5ff', '#edf8ff'],
      speed: 0.5,
      params: { startCount: 9, blinkRate: 1.38, timerScale: 1.32, digitGlow: 1.2, sparkCount: 3 },
      parts: {
        sparks: { size: 0.6 },
        bezel: { off: true },
        progressBar: { off: true },
        pulseFrame: { off: true },
        scanTraces: { off: true },
      },
      shake: 0,
      zoom: 0,
      volume: 0,
    },
    finalWarning: {
      about: 'Oversized magenta-and-gold overtime warning timer with bold strokes, fast blinks and an intense zero flare.',
      colors: ['#ff2e97', '#2c1942', '#ffe047', '#fff2fa'],
      params: { startCount: 15, timerScale: 1.32, blinkRate: 1.5, digitGlow: 1.65, frameWidth: 1.65, pulseReach: 1.5, sparkCount: 24 },
      zoom: 1.3,
      pitch: 1.25,
    },
    lapSparks: {
      about: 'Race lap timer whose glowing seconds digit flares up and sheds hot orange sparks as it counts down.',
      colors: ['#ff6a2b', '#2b1712', '#ffd166', '#fff6e8'],
      params: { startCount: 12, blinkRate: 1.65, digitGlow: 1.85, sparkCount: 32 },
      parts: {
        bezel: { off: true },
        progressBar: { off: true },
        pulseFrame: { off: true },
        scanTraces: { off: true },
        sparks: { colors: '#ffb347', offset: [-0.62, -0.54], size: 1.15 },
      },
      pitch: 1.1,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
