import { defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { dashChargeGate, rhythmStripeTrack } from '../../shapes/dash-rhythm-dash-stripe-charge.ts';

type Params =
  | 'stripeCount'
  | 'flashWidth'
  | 'beatHold'
  | 'trackWidth'
  | 'trackLength'
  | 'chargeSize'
  | 'sparkRate'
  | 'speedLines';

const PERIOD = 2;
const ATTACK = 0.2;
const RELEASE = 0.6;
// Two crisp downbeats per 2 s period (1 Hz, well inside flash safety) placed at u = 0.25 and u = 0.75 so u = 0 and u = 1 wrap seamlessly.
const BEATS = 2;

/** Seamless beat shutter envelope over u in 0..1: snaps bright at each downbeat, holds & decays over beatHold. */
function beatEnvelope(u: number, hold: number, calm: boolean): number {
  const b = (u * BEATS + 0.5) % 1;
  if (calm) return 0.35 + 0.45 * (0.5 - 0.5 * Math.cos(b * TAU));
  const attackFrac = 0.06;
  if (b < attackFrac) return ease.out(b / attackFrac);
  const decaySpan = Math.max(0.14, Math.min(0.88, hold));
  if (b < attackFrac + decaySpan) {
    const x = (b - attackFrac) / decaySpan;
    return Math.pow(1 - x, 1.65);
  }
  return 0;
}

/** Smooth charge build ramp leading up to each downbeat, seamless over u in 0..1. */
function chargeRamp(u: number, calm: boolean): number {
  if (calm) return 0.6;
  const b = (u * BEATS + 0.5) % 1;
  return 0.25 + 0.75 * ease.smooth(b);
}

function closeOut(e: number): number {
  if (e >= 0.8) return 0;
  return 1 - ease.in(e / 0.8);
}

function closeFast(e: number): number {
  if (e >= 0.68) return 0;
  return 1 - ease.in(e / 0.68);
}

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const stripes = Math.round(fx.p.stripeCount);
  const flashW = fx.p.flashWidth;
  const hold = fx.p.beatHold;
  const trackW = fx.p.trackWidth * (0.9 + 0.1 * k);
  const trackL = fx.p.trackLength * (0.92 + 0.08 * k);
  const chargeR = fx.p.chargeSize * (0.88 + 0.12 * k);
  const sparkRate = fx.p.sparkRate * fx.intensity;
  const lineRate = fx.p.speedLines * fx.intensity;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const gateX = trackL * 0.61;
  const crest = chargeR * 0.18;
  const railPhase = fx.rand.angle();

  // 1. Rhythm dash track corridor, guardrails, scrolling stripe rungs & downbeat shutter bar
  fx.shape(rhythmStripeTrack, {
    name: 'stripeTrack',
    loop: true,
    dur: PERIOD,
    space: 'ground',
    pos: [-0.14 * trackL, 0, 0.012 * trackW],
    size: [trackL, trackW],
    color: 'secondary',
    color2: hot('stripeTrack'),
    color3: 'accent',
    alpha: 1,
    glow: 0.45,
    close: flat ? { size: closeOut } : { size: closeOut, alpha: closeOut },
    p: {
      stripes,
      flashWidth: flashW,
      beatEnv: (u) => beatEnvelope(u, hold, calm),
      phase: (u) => (calm ? 0.15 : (u * BEATS) % 1),
      scale: 1,
    },
  });

  // 2. Twin symmetrical speed-charge slipstream ribbons racing along upper & lower rails into the dash gate
  const mainRibCols: readonly Role[] = own('speedRibbons') ? ['primary', 'secondary'] : ['primary', hot('speedRibbons')];
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'speedRibbons', space: 'ground',
      loop: true,
      dur: PERIOD,
      segments: calm ? 12 : 22,
      color: mainRibCols,
      glow: 0.68,
      alpha: flat ? 1 : (u) => Math.min(0.9, 0.45 + 0.42 * beatEnvelope(u, hold, calm)),
      width: (u) => {
        const env = beatEnvelope(u, hold, calm);
        return (0.065 + 0.12 * flashW) * (0.75 + 0.45 * env) * (0.88 + 0.12 * k);
      },
      taper: (s) => Math.pow(s, 0.7) * Math.sin(s * Math.PI * 0.92 + 0.12),
      close: { size: closeFast, alpha: closeFast },
      path: (s, u) => {
        const x0 = -trackL * 0.92;
        const x = x0 + (gateX + 0.06 - x0) * s;
        const yRail = side * trackW * 0.68;
        const pinch = 1 - 0.34 * Math.pow(s, 2.4);
        const wave = calm ? 0 : Math.sin(s * Math.PI * 3 - u * TAU * BEATS) * 0.055 * trackW * (1 - s * 0.5);
        const ripple = side * Math.sin(railPhase + TAU * (s - (calm ? 0 : u * BEATS)));
        const lift = crest * (1 + 0.6 * beatEnvelope(u, hold, calm));
        return [x, yRail * pinch + wave, lift * (0.4 + 0.6 * s + 0.36 * ripple * Math.sin(Math.PI * s))];
      },
    });
  }

  // 3. Forward-pointing rhythm dash chevron crest & gathering charge core at the head of the track
  fx.shape(dashChargeGate, {
    name: 'chargeCore',
    loop: true,
    dur: PERIOD,
    space: 'ground',
    pos: (u) => {
      const surge = calm ? 0 : beatEnvelope(u, hold, calm) * 0.12;
      return [gateX + surge, 0, crest * (1 + 0.6 * beatEnvelope(u, hold, calm))];
    },
    size: chargeR,
    color: 'primary',
    color2: hot('chargeCore'),
    color3: 'accent',
    alpha: 1,
    glow: 0.58,
    close: flat ? { size: closeOut } : { size: closeOut, alpha: closeOut },
    p: {
      charge: (u) => chargeRamp(u, calm),
      beatEnv: (u) => beatEnvelope(u, hold, calm),
      scale: 1,
    },
  });

  // 4. Beat-charged speed sparks streaming off the dash gate (real positive gravity for forces & floor)
  if (sparkRate > 0) {
    const sparkCols: readonly Role[] = own('beatSparks') ? ['primary', 'secondary'] : ['core', 'accent', 'primary'];
    fx.sprites({
      name: 'beatSparks', space: 'ground',
      depthOffset: p => crest + chargeR * (0.15 + 0.65 * p.r[3]) * Math.sin(Math.PI * p.u),
      loop: true,
      dur: PERIOD,
      sprite: 'spark',
      rate: sparkRate,
      from: { shape: 'line', from: [gateX, -trackW * 0.55], to: [gateX, trackW * 0.55] },
      life: [0.22, 0.46],
      dir: Math.PI,
      spread: 1.15,
      speed: [2.6, 5.4],
      drag: 1.3,
      gravity: calm ? 3.8 : 6.8,
      rot: 'velocity',
      size: [0.055 * (0.8 + 0.25 * chargeR), 0.112 * (0.8 + 0.25 * chargeR)],
      aspect: [2.8, 5.8],
      sizeOver: keys([0, 0.72], [0.18, 1], [0.78, 0.65], [1, 0]),
      alpha: 1,
      alphaOver: flat ? 1 : fall(0.28, ease.out),
      color: sparkCols,
      glow: 0.92,
    });

    // Final dash-release spark burst when stop() is called
    fx.sprites({
      name: 'beatSparks', space: 'ground',
      depthOffset: p => crest + chargeR * (0.15 + 0.65 * p.r[3]) * Math.sin(Math.PI * p.u),
      when: 'stop',
      at: 0,
      sprite: 'spark',
      count: Math.max(8, Math.round(sparkRate * 0.35)),
      from: { shape: 'disc', r: chargeR * 0.35, at: [gateX, 0] },
      life: [0.18, 0.4],
      dir: Math.PI,
      spread: 1.5,
      speed: [2.2, 4.8],
      drag: 1.5,
      gravity: calm ? 3.8 : 6.8,
      rot: 'velocity',
      size: [0.06, 0.115],
      aspect: [2.4, 4.8],
      sizeOver: fall(0.2, ease.out),
      alpha: 1,
      alphaOver: flat ? 1 : fall(0.24, ease.out),
      color: sparkCols,
      glow: 0.92,
    });
  }

  // 5. Rushing horizontal speed streaks & buoyant rhythm charge motes along the dash corridor
  if (lineRate > 0) {
    const streakCols: readonly Role[] = own('speedLines') ? ['primary', 'secondary'] : ['primary', 'secondary'];
    fx.sprites({
      name: 'speedLines', space: 'ground',
      depthOffset: p => crest * (0.4 + p.r[3] * (0.8 + p.u)),
      loop: true,
      dur: PERIOD,
      sprite: 'streak',
      rate: Math.max(2, lineRate * 0.62),
      from: { shape: 'box', w: trackL * 0.45, h: trackW * 1.65, at: [trackL * 0.46, 0] },
      life: [0.2, 0.42],
      dir: Math.PI,
      spread: 0.12,
      speed: [3.6, 6.2],
      drag: 0.6,
      gravity: 0,
      rot: 'velocity',
      size: [0.05, 0.095],
      aspect: [4.5, 8.5],
      sizeOver: keys([0, 0.35], [0.22, 1], [0.78, 0.72], [1, 0]),
      alpha: flat ? 1 : 0.85,
      alphaOver: flat ? 1 : fade(0.16, 0.35),
      color: streakCols,
      glow: 0.82,
    });

    const moteCols: readonly Role[] = own('speedLines') ? ['primary', 'secondary'] : ['accent', 'core'];
    fx.sprites({
      name: 'speedLines', space: 'ground',
      depthOffset: p => crest * (0.4 + p.r[3] * (0.8 + p.u)),
      loop: true,
      dur: PERIOD,
      sprite: 'mote',
      rate: Math.max(2, lineRate * 0.38),
      from: { shape: 'box', w: trackL * 1.2, h: trackW * 0.9, at: [-0.08 * trackL, 0] },
      life: [0.22, 0.46],
      dir: Math.PI,
      spread: 0.65,
      speed: [0.8, 2.2],
      drag: 2.2,
      gravity: calm ? -0.4 : -1.35,
      size: [0.045, 0.095],
      sizeOver: keys([0, 0.3], [0.24, 1], [0.78, 0.6], [1, 0]),
      alpha: 1,
      alphaOver: flat ? 1 : fade(0.18, 0.4),
      color: moteCols,
      glow: 0.85,
    });
  }

  // 6. Downbeat light pulse sweeping across the dash track
  fx.light({
    name: 'beatLight',
    loop: true,
    dur: PERIOD,
    pos: [gateX * 0.35, 0],
    radius: trackL * 1.15 + chargeR * 0.5,
    color: 'primary',
    intensity: (u) => (0.45 + 0.85 * beatEnvelope(u, hold, calm)) * fx.intensity,
    close: { size: closeOut, alpha: closeOut },
  });

  // Rhythmic downbeat audio & launch feel (all sounds preserved in reduced motion)
  fx.sound('charge', { loop: true, pitch: 0.95 + 0.25 * flashW, volume: 0.42 });
  fx.sound('zap', { at: 0.5, pitch: 1.12, volume: 0.52 });
  fx.sound('whoosh', { when: 'stop', at: 0, pitch: 1.22, volume: 0.6 });
  if (!calm) {
    fx.feel({ at: 0.5, shake: 0.06 * fx.intensity });
    fx.feel({ when: 'stop', at: 0, shake: 0.1 * fx.intensity, zoom: 0.015 });
  }
}

export default defineEffect({
  id: 'dash.rhythm-dash-stripe-charge',
  title: 'Rhythm Dash Stripe Charge',
  category: 'dash',
  kind: 'sweep',
  source: 'rhythm-dash-stripe-charge/downbeat-stripe-shutter',
  use: 'Play along a dash lane while charging on the beat, calling stop() when the runner launches into the dash.',
  find: {
    en: ['rhythm dash', 'beat stripes', 'downbeat shutter', 'dash charge', 'speed lane', 'music beat', 'chevron track'],
    zh: ['节奏冲刺', '节拍条纹', '重拍快门', '冲刺蓄力', '速度轨道', '音乐节拍', '箭头跑道'],
  },
  events: ['buff.speed', 'charge.gather', 'slide'],
  timing: 'loop',
  duration: PERIOD,
  attack: ATTACK,
  release: RELEASE,
  extent: 2.35,
  extentMax: 4.1,
  params: {
    stripeCount: {
      default: 5,
      min: 2,
      max: 8,
      about: 'Number of beat stripe bars arrayed along the dash track.',
    },
    flashWidth: {
      default: 0.28,
      min: 0.1,
      max: 0.55,
      about: 'Thickness of the downbeat shutter light bar snapping across the track.',
    },
    beatHold: {
      default: 0.42,
      min: 0.15,
      max: 0.85,
      about: 'How long each downbeat stripe flash holds bright before fading dark.',
    },
    trackWidth: {
      default: 0.92,
      min: 0.52,
      max: 1.45,
      about: 'Half-height width of the rhythm dash track corridor and guardrails.',
    },
    trackLength: {
      default: 2.0,
      min: 1.25,
      max: 2.85,
      about: 'Half-length of the dash stripe corridor along the direction of travel.',
    },
    chargeSize: {
      default: 0.72,
      min: 0.36,
      max: 1.2,
      about: 'Scale of the forward rhythm dash chevron crest and gathering charge core.',
    },
    sparkRate: {
      default: 36,
      min: 0,
      max: 80,
      about: 'Beat-charged speed sparks streaming off the dash gate per second; 0 for none.',
    },
    speedLines: {
      default: 26,
      min: 0,
      max: 60,
      about: 'Rushing horizontal speed streaks and charge motes per second; 0 for none.',
    },
  },
  variants: {
    synthPulse: {
      about: 'Arcade cyan-magenta rhythm track with bold downbeat shutter and dense spark stream.',
      colors: ['#00f5d4', '#3b82f6', '#f72585', '#ffffff'],
      params: { stripeCount: 6, flashWidth: 0.4, beatHold: 0.55, sparkRate: 56 },
    },
    staccatoSnap: {
      about: 'Razor-thin rapid beat shutters with short crisp hold and fast tempo.',
      speed: 1.4,
      colors: ['#facc15', '#f97316', '#ef4444', '#fffbeb'],
      params: { stripeCount: 8, flashWidth: 0.14, beatHold: 0.18, trackWidth: 0.68 },
    },
    longCharge: {
      about: 'Wide slow-tempo heavy dash charge with thick lingering hold and oversized chevron crest.',
      speed: 0.75,
      colors: ['#38bdf8', '#818cf8', '#c084fc', '#f0f9ff'],
      params: { stripeCount: 3, flashWidth: 0.5, beatHold: 0.8, chargeSize: 1.12, trackWidth: 1.3 },
    },
    cleanTrack: {
      about: 'Minimalist rhythmic stripe shutter track and chevron crest with sparks and speed lines off.',
      colors: ['#22c55e', '#0ea5e9', '#a3e635', '#f0fdf4'],
      params: { sparkRate: 0, speedLines: 0, stripeCount: 5, flashWidth: 0.34 },
    },
    hyperLane: {
      about: 'Overclocked violet-coral speed tunnel with stretched corridor and intense rushing streaks.',
      intensity: 1.25,
      colors: ['#fb7185', '#a855f7', '#38bdf8', '#ffffff'],
      params: { trackLength: 2.65, speedLines: 56, sparkRate: 72, chargeSize: 0.95 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
