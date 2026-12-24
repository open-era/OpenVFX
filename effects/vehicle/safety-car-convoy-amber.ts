import { defineEffect, ease, fade, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { beaconDome, beaconSweep } from '../../shapes/vehicle-safety-car-convoy-amber.ts';

type Params =
  | 'beaconSpeed'
  | 'domeGlow'
  | 'beamWidth'
  | 'beamReach'
  | 'domeSize'
  | 'beamCount'
  | 'rainGlints'
  | 'tarmacSparks';

// Two seconds: an exact whole number of frames at both 15 fps (toon) and 12 fps (pixel) so the rotation never stutters.
const PERIOD = 2;
// Seconds the beacon takes to switch on and fan open to full sweep.
const OPEN = 0.25;
// Seconds the close takes after stop().
const RELEASE = 0.55;
// Fraction of the release at which the dome and sweep finish shutting off.
const GONE = 0.82;

/** Smooth switch-off shrink for the standing beacon layers over the release (0 at stop, 1 at end). */
function closeScale(e: number): number {
  if (e < 0.14) return 1 + 0.06 * ease.out(e / 0.14);
  const t = Math.min(1, (e - 0.14) / (GONE - 0.14));
  return 1.06 * (1 - ease.in(t));
}

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const beams = Math.round(fx.p.beamCount);
  // Whole turns per 2 s period so the beam angle at u = 0 matches u = 1 with zero jump.
  const spin = calm ? 0 : Math.round(fx.p.beaconSpeed);
  const glowAmt = fx.p.domeGlow;
  const beamW = fx.p.beamWidth;
  const reach = fx.p.beamReach * (0.92 + 0.08 * k);
  const domeR = fx.p.domeSize * (0.92 + 0.08 * k);
  const phase = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const lightBg = fx.look.backdrop === 'light';
  const hot: Role = lightBg ? 'accent' : 'core';

  // Flat themes cut cleanly to 0 before shrinking into stray ink specks or pixel dots.
  const shut = flat ? (e: number): number => {
    const s = closeScale(e);
    return s < 0.28 ? 0 : s;
  } : closeScale;

  // Intro turn matches the loop's exact starting angle (phase) and angular velocity at u = 1 (t = OPEN).
  const introTurn = (u: number): number => phase + spin * (u - 1) * (OPEN / PERIOD);
  const introSweepSize = (u: number): number => reach * (0.18 + 0.82 * ease.outCubic(u));
  const introDomeSize = (u: number): number => domeR * (0.28 + 0.72 * ease.outBack(u));
  const introAlpha = flat ? (u: number): number => (u < 1 ? 1 : 0) : (u: number): number => (u < 1 ? Math.min(1, u / 0.25) : 0);

  // ---- Opening: the lamp ignites inside its quartz dome and fans its hard light bands out across the tarmac ----
  fx.shape(beaconSweep, {
    name: 'sweepBeam', loop: false, dur: OPEN, size: introSweepSize,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.78, alpha: introAlpha,
    p: { turn: introTurn, spin: 0, beams, width: beamW, glow: glowAmt, wet: 0.85 },
  });
  fx.shape(beaconDome, {
    name: 'dome', loop: false, dur: OPEN, size: introDomeSize,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.85, alpha: introAlpha,
    p: { turn: introTurn, spin: 0, beams, glow: glowAmt, width: beamW },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'dome', loop: false, dur: 0.22, size: domeR * 1.65,
      color: 'accent', color2: hot, glow: 1, alpha: ramp(0.75, 0, ease.out),
    });
  }

  // ---- Standing loop: rotating hard light bands across wet tarmac + quartz dome on roof collar ----
  const breathe = pulse(1);
  fx.shape(beaconSweep, {
    name: 'sweepBeam', at: OPEN, size: reach,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.78,
    alpha: flat ? 1 : (u) => 0.92 + 0.08 * breathe(u),
    p: { turn: phase, spin, beams, width: beamW, glow: glowAmt, wet: 0.85 },
    close: { size: shut },
  });

  // Curved specular glare arcs skimming across the wet tarmac / convoy car roofs inside the outer sweep rim.
  const arcR = reach * 0.76;
  const arcStart = -Math.min(beamW * 0.95, (TAU / beams) * 0.26);
  const arcEnd = Math.min(beamW * 0.48, (TAU / beams) * 0.16);
  const arcW = Math.max(0.064 * fx.look.chunk, 0.06 + 0.04 * beamW);
  const arcClose = {
    size: keys([0, 1], [0.38, 0]),
    alpha: flat ? keys([0, 1], [0.39, 1], [0.40, 0]) : keys([0, 1], [0.38, 0]),
  };
  for (let i = 0; i < beams; i++) {
    const offset = (i * TAU) / beams;
    fx.ribbon({
      name: 'convoyArc', at: OPEN, segments: 14,
      path: (s, u) => {
        const a = (phase + spin * u) * TAU + offset + arcStart + (arcEnd - arcStart) * s;
        return [Math.cos(a) * arcR, Math.sin(a) * arcR];
      },
      width: arcW * (0.82 + 0.18 * glowAmt),
      taper: (s) => (s ** 0.7) * (Math.sin(s * Math.PI) ** 0.35),
      color: i % 2 === 0 ? ['secondary', 'accent', hot] : ['accent', 'primary', hot],
      alpha: flat ? 1 : 0.84,
      glow: 0.92,
      close: arcClose,
    });
  }

  // Quartz dome on its roof mounting collar drawn over the tarmac sweep.
  fx.shape(beaconDome, {
    name: 'dome', at: OPEN, size: domeR,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.88,
    alpha: 1,
    p: { turn: phase, spin, beams, glow: glowAmt, width: beamW },
    close: { size: shut },
  });

  // ---- Wet tarmac rain glints & road specular flares (longest life 0.5 s divides PERIOD = 2 s cleanly) ----
  const shrinkOut = { size: keys([0, 1], [0.34, 0]) };
  const rainRate = fx.p.rainGlints * fx.intensity * (calm ? 0.45 : 1);
  if (rainRate > 0) {
    fx.sprites({
      name: 'rainGlints', sprite: 'spark', rate: rainRate, life: [0.32, 0.5],
      from: { shape: 'box', w: reach * 1.42, h: reach * 1.0, at: [0, reach * 0.14] },
      dir: -Math.PI / 2 - 0.12, spread: 0.18, speed: [0.45, 0.95], gravity: 3.6, drag: 0.3,
      rot: 'velocity', size: [0.045, 0.082], aspect: [2.4, 4.2],
      sizeOver: pix ? keys([0, 0.4], [0.18, 1], [0.75, 0.85], [1, 0]) : keys([0, 0.25], [0.18, 1], [1, 0.2]),
      alphaOver: flat ? undefined : fade(0.12, 0.28),
      color: [hot, 'accent', 'primary', 'secondary'], glow: 0.95, close: shrinkOut,
    });
  }

  const sparkRate = fx.p.tarmacSparks * fx.intensity * (calm ? 0.45 : 1);
  if (sparkRate > 0) {
    fx.sprites({
      name: 'tarmacSparks', sprite: 'flare', rate: sparkRate, life: [0.28, 0.5],
      from: { shape: 'ring', r: reach * 0.72 },
      speed: [0.12, 0.35], gravity: 0.85, drag: 1.6,
      size: [0.085, 0.155],
      sizeOver: pix ? keys([0, 0.35], [0.22, 1], [0.72, 0.8], [1, 0]) : keys([0, 0.2], [0.25, 1], [1, 0]),
      alphaOver: flat ? undefined : fade(0.14, 0.36),
      color: ['accent', 'secondary', 'primary', hot], glow: 1, close: shrinkOut,
    });
  }

  // Sweeping beacon light pulsing once per beam pass.
  const pulseFreq = Math.max(1, beams * Math.max(1, spin));
  fx.light({
    name: 'light', at: OPEN, color: 'primary', radius: reach * 2.6,
    intensity: (u) => (0.65 + 0.35 * glowAmt) * (0.76 + 0.24 * Math.cos(u * TAU * pulseFreq)),
    close: { alpha: keys([0, 1], [GONE, 0]) },
  });

  // Switch-on and spin-down feedback.
  fx.feel({ shake: 0.05 * k, at: 0 });
  fx.sound('pop', { at: 0, volume: 0.35 });
  fx.sound('charge', { loop: true, volume: 0.22 });
  fx.sound('whoosh', { when: 'stop', volume: 0.4 });
}

export default defineEffect({
  id: 'vehicle.safety-car-convoy-amber',
  title: 'Safety Car Convoy Amber',
  category: 'vehicle',
  kind: 'sweep',
  objects: ['dome'],
  source: 'safety-car-convoy-amber/rotating-beacon-quartz-dome',
  use: 'A rotating quartz-dome safety car roof beacon sweeping hard amber light bands across wet tarmac and following convoy cars; attach to a lead vehicle roof and stop when the convoy clears.',
  find: {
    en: ['safety car', 'convoy beacon', 'amber beacon', 'rotating light', 'roof lamp', 'hazard light', 'quartz dome', 'emergency light', 'pace car'],
    zh: ['安全车', '警示灯', '旋转警灯', '琥珀色顶灯', '车队引航灯', '应急灯'],
  },
  events: ['objective', 'ui.target'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 1.9,
  extentMax: 2.8,
  elemental: true,
  params: {
    beaconSpeed: {
      default: 2, min: 1, max: 4,
      about: 'Full revolutions the roof beacon makes per 2 s loop; rounded to a whole number so the sweep loops cleanly.',
    },
    domeGlow: {
      default: 1, min: 0.4, max: 1.8,
      about: 'Brilliance of the quartz dome lamp and the wet-tarmac light sheen.',
    },
    beamWidth: {
      default: 0.48, min: 0.22, max: 0.85,
      about: 'Angular width of each hard sweeping light band, in radians.',
    },
    beamReach: {
      default: 1.55, min: 0.9, max: 2.3,
      about: 'Outer reach of the sweeping tarmac light band from the roof dome, in world units.',
    },
    domeSize: {
      default: 0.56, min: 0.3, max: 0.82,
      about: 'Radius of the quartz roof dome and its mounting collar, in world units.',
    },
    beamCount: {
      default: 2, min: 1, max: 3,
      about: 'Number of rotating light beams (1 single searchlight, 2 twin opposing beams, 3 tri-reflector); rounded to a whole number.',
    },
    rainGlints: {
      default: 16, min: 0, max: 38,
      about: 'Falling raindrop glints catching the sweeping beacon per second; 0 for none.',
    },
    tarmacSparks: {
      default: 10, min: 0, max: 26,
      about: 'Wet-tarmac specular reflection flares popping across the road per second; 0 for none.',
    },
  },
  variants: {
    convoyAmber: {
      about: 'Classic safety-car golden-amber twin beacon sweeping across rain-slicked tarmac.',
      colors: ['#ff9c1a', '#b84208', '#ffe66d'],
      params: { beaconSpeed: 2, beamWidth: 0.56, domeGlow: 1.35, rainGlints: 22 },
    },
    pitEmergency: {
      about: 'Rapid crimson-orange triple-beam pit-lane hazard strobe with dense road glare.',
      colors: ['#ff2e2e', '#8c1038', '#ffd166'],
      speed: 1.25,
      params: { beaconSpeed: 4, beamCount: 3, beamWidth: 0.34, tarmacSparks: 20 },
    },
    nightMarshall: {
      about: 'Slow wide single-beam marshall searchlight cutting through heavy night rain.',
      colors: ['#ff7b00', '#3d2c8d', '#ffda79'],
      speed: 0.8,
      params: { beaconSpeed: 1, beamCount: 1, beamReach: 2.15, beamWidth: 0.72, rainGlints: 32 },
    },
    escortBlue: {
      about: 'Crisp high-speed electric-blue escort twin beacon on dry tarmac with no rain.',
      colors: ['#1a9bff', '#1438a8', '#8cf4ff'],
      params: { beaconSpeed: 3, beamWidth: 0.32, domeSize: 0.66, rainGlints: 0, tarmacSparks: 16 },
      parts: { convoyArc: { size: 1.15 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
