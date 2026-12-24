import { bump, clamp01, defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import {
  approachLampBars,
  approachLampPools,
  approachSaltpan,
} from '../../shapes/light-approach-light-bar-rush.ts';

type Param = 'barCount' | 'sweepPeriod' | 'lampGlow' | 'stripWidth' | 'corridorDepth' | 'barWidth' | 'motes';

// Three-second loop: 45 frames at 15 fps (toon), 36 frames at 12 fps (pixel) — clean integer sweeps with zero jump.
const PERIOD = 3;
const OPEN = 0.24;
const RELEASE = 0.54;

/**
 * Shared builder for the approach lamp ladder sweep. `calm` is the reduced-motion version: the seven lamp bars stay
 * softly lit in a gentle standing perspective gradient without rapid rushing motion, keeping sounds and clarity.
 */
function buildApproachLadder(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const { barCount, sweepPeriod, lampGlow, stripWidth, corridorDepth, barWidth, motes } = fx.p;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const bars = Math.max(4, Math.min(10, Math.round(barCount)));
  // Snap sweepPeriod into whole sweeps per 3 s period (0.75s -> 4, 1.0s -> 3, 1.5s -> 2, 3.0s -> 1) so the loop closes seamlessly.
  const sweepsRaw = Math.max(1, Math.min(4, Math.round(PERIOD / Math.max(0.5, sweepPeriod))));
  const sweeps = calm ? 0 : sweepsRaw;
  const phase = calm ? 0.55 : fx.rand.next();

  // Quad framing: saltpan corridor spans [-0.78, +0.78] horizontally and [-0.68, +0.66] vertically inside the quad.
  const quadW = (stripWidth * 0.5 * k) / 0.78;
  const quadH = (corridorDepth * 0.5 * k) / 0.68;

  // Sequenced release: ribbons and pools close cleanly by e = 0.28 before the saltpan & bars shrink shut by e = 0.60.
  const closeScale = keys([0, 1], [0.24, 1], [0.60, 0], [1, 0]);
  const closeAlpha = flat ? 1 : keys([0, 1], [0.36, 1], [0.62, 0], [1, 0]);
  const introPhase = (u: number): number => phase + sweeps * (u - 1) * (OPEN / PERIOD);
  const introOpen = (u: number): number => 0.28 + 0.72 * ease.outCubic(u);

  // 1. Converging perspective dark saltpan strip with shoulder curbs and rolling ground-spill glow.
  fx.shape(approachSaltpan, {
    name: 'saltpan',
    loop: false,
    dur: OPEN,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: own('saltpan') ? 'primary' : 'accent',
    alpha: 1,
    glow: soft ? 0.38 : 0,
    p: { sweeps: 0, phase: introPhase, glow: lampGlow, open: introOpen },
    close: { size: closeScale, alpha: closeAlpha },
  });
  fx.shape(approachSaltpan, {
    name: 'saltpan',
    at: OPEN,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: own('saltpan') ? 'primary' : 'accent',
    alpha: 1,
    glow: soft ? 0.38 : 0,
    p: { sweeps, phase, glow: lampGlow, open: 1 },
    close: { size: closeScale, alpha: closeAlpha },
  });

  // 2. Ground light reflection pools spilling onto the saltpan beneath each illuminated bar.
  fx.shape(approachLampPools, {
    name: 'lampPools',
    loop: false,
    dur: OPEN,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: own('lampPools') ? 'primary' : 'accent',
    alpha: 1,
    glow: soft ? 0.85 : 0,
    p: { bars, sweeps: 0, phase: introPhase, glow: lampGlow, barW: barWidth, open: introOpen },
    close: { size: closeScale, alpha: closeAlpha, p: { glow: keys([0, 1], [0.32, 0]) } },
  });
  fx.shape(approachLampPools, {
    name: 'lampPools',
    at: OPEN,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: own('lampPools') ? 'primary' : 'accent',
    alpha: 1,
    glow: soft ? 0.85 : 0,
    p: { bars, sweeps, phase, glow: lampGlow, barW: barWidth, open: 1 },
    close: { size: closeScale, alpha: closeAlpha, p: { glow: keys([0, 1], [0.32, 0]) } },
  });

  fx.light({
    name: 'lampPools',
    color: 'accent',
    intensity: (u) => (0.75 + 0.35 * Math.cos((u * sweeps + phase) * TAU)) * Math.min(1.5, 0.55 + 0.55 * lampGlow),
    radius: (1.8 + quadW * 1.1) * k,
    close: { alpha: keys([0, 1], [0.66, 0]) },
  });

  // 3. Perspective edge guide rail ribbons tracking the calm sweep down both shoulders of the saltpan.
  const railW = (flat ? 0.044 : 0.032) * (0.7 + 0.3 * lampGlow) * k;
  const segSpan = 0.34;
  for (const side of [-1, 1]) {
    const railPath = (s: number, u: number): [number, number] => {
      const sweepPos = ((u * sweeps + phase) % 1 + 1) % 1;
      const yFrac = clamp01(sweepPos - (1 - s) * segSpan);
      const halfX = lerp(0.20, 0.78, yFrac) * quadW;
      const y = lerp(0.65, -0.66, yFrac) * quadH;
      return [side * halfX, y];
    };
    fx.ribbon({
      name: 'guideRails',
      at: OPEN,
      path: railPath,
      width: (u) => {
        const sweepPos = ((u * sweeps + phase) % 1 + 1) % 1;
        const edgeFade = Math.min(clamp01(sweepPos / 0.1), clamp01((1 - sweepPos) / 0.1));
        return railW * (calm ? 0.85 : edgeFade);
      },
      taper: (s) => Math.sin(s * Math.PI),
      color: own('guideRails') ? ['secondary', 'primary', 'primary'] : ['secondary', 'primary', 'accent'],
      alpha: flat ? 1 : 0.88,
      glow: soft ? 0.82 : 0.25,
      segments: 16,
      close: { size: keys([0, 1], [0.30, 0]), alpha: keys([0, 1], [0.30, 1], [0.32, 0], [1, 0]) },
    });
  }

  // 4. Calm central approach runner line connecting the bars into one unified repeating line toward the camera.
  const beamW = (flat ? 0.048 : 0.038) * (0.65 + 0.35 * lampGlow) * k;
  const centerPath = (s: number, u: number): [number, number] => {
    const sweepPos = ((u * sweeps + phase) % 1 + 1) % 1;
    const yFrac = clamp01(sweepPos - (1 - s) * 0.44);
    return [0, lerp(0.60, -0.62, yFrac) * quadH];
  };
  fx.ribbon({
    name: 'centerBeam',
    at: OPEN,
    path: centerPath,
    width: (u) => {
      const sweepPos = ((u * sweeps + phase) % 1 + 1) % 1;
      const edgeFade = Math.min(clamp01(sweepPos / 0.12), clamp01((1 - sweepPos) / 0.12));
      return beamW * (calm ? 0.75 : edgeFade);
    },
    taper: (s) => Math.sin(s * Math.PI),
    color: own('centerBeam') ? ['secondary', 'primary', 'primary'] : ['primary', 'accent', 'core'],
    alpha: flat ? 1 : 0.85,
    glow: soft ? 0.88 : 0.25,
    segments: 16,
    close: { size: keys([0, 1], [0.28, 0]), alpha: keys([0, 1], [0.28, 1], [0.30, 0], [1, 0]) },
  });

  // 5. Rising perspective ladder of horizontal frosted approach lamp bars brightening in sequence toward the camera.
  fx.shape(approachLampBars, {
    name: 'lampBars',
    loop: false,
    dur: OPEN,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: hot('lampBars'),
    alpha: 1,
    glow: soft ? 0.92 : 0,
    p: { bars, sweeps: 0, phase: introPhase, glow: lampGlow, barW: barWidth, open: introOpen },
    close: { size: closeScale, alpha: closeAlpha },
  });
  fx.shape(approachLampBars, {
    name: 'lampBars',
    at: OPEN,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: hot('lampBars'),
    alpha: 1,
    glow: soft ? 0.92 : 0,
    p: { bars, sweeps, phase, glow: lampGlow, barW: barWidth, open: 1 },
    close: { size: closeScale, alpha: closeAlpha },
  });

  // 6. Quiet nocturnal marsh/saltpan motes lifting gently through the lamp pools under real buoyant negative gravity.
  // Longest life (1.0 s) divides PERIOD (3 s) cleanly so the particle stream wraps seamlessly.
  if (motes >= 1) {
    fx.sprites({
      name: 'nightMotes',
      sprite: 'mote',
      rate: motes * (calm ? 0.55 : 1) * fx.intensity,
      life: [0.5, 1.0],
      from: { shape: 'box', w: quadW * 1.15, h: quadH * 1.15 },
      dir: Math.PI * 0.5,
      spread: 0.95,
      speed: [0.16 * k, 0.52 * k],
      drag: 2.3,
      // Real negative buoyant gravity lifts mist specks upward through the lit approach corridor; gravity: 0 alters drift.
      gravity: -2.2 * k,
      wobble: { amp: 0.045 * k, freq: 1.7 },
      size: [0.046 * k, 0.08 * k],
      sizeOver: keys([0, 0.25], [0.22, 1], [0.76, 0.85], [1, 0]),
      alphaOver: flat ? 1 : bump(0.35),
      color: own('nightMotes') ? ['primary', 'secondary'] : [hot('nightMotes'), 'accent', 'primary'],
      glow: soft ? 0.88 : 0,
      close: { size: keys([0, 1], [0.30, 0]) },
    });
  }

  // Calm night-strip hum and rhythmic approach sweep cue.
  fx.sound('charge', { loop: true, pitch: 0.82 + 0.12 * sweepsRaw, volume: 0.34 });
  fx.sound('sweep', { at: 0.04, pitch: 0.92 + 0.1 * sweepsRaw, volume: 0.42 });
  fx.sound('sparkle', { when: 'stop', pitch: 0.9, volume: 0.38 });
  if (!calm) {
    fx.feel({ at: 0.02, shake: 0.02 });
  }
}

export default defineEffect({
  id: 'light.approach-light-bar-rush',
  title: 'Approach Light Bar Rush',
  category: 'light',
  kind: 'lamprow',
  objects: ['saltpan', 'guideRails'],
  use: 'A rising perspective ladder of horizontal approach lamp bars brightens calmly in turn across a dark saltpan toward the camera and repeats cleanly.',
  find: {
    en: ['approach light bar rush', 'runway approach lights', 'lamp ladder', 'saltpan strip', 'landing lights', 'corridor sweep', 'beacon bars'],
    zh: ['进近灯条阵列', '跑道进近灯', '灯条光梯', '盐碱跑道灯', '着陆引导灯', '跑道扫光'],
  },
  events: ['objective', 'ui.target', 'teleport.gate'],
  timing: 'loop',
  duration: PERIOD,
  attack: 0.24,
  release: RELEASE,
  extent: 2.15,
  // At stripWidth 3.7 and corridorDepth 3.5, quad half-size is ~2.57 units and motes stay inside 3.0 units.
  extentMax: 3.1,
  elemental: true,
  source: 'approach-light-bar-rush/corrimar-sweep-lamp-ladder',
  params: {
    barCount: { default: 7, min: 4, max: 10, about: 'Number of horizontal approach lamp bars standing in perspective along the strip; rounded to a whole number.' },
    sweepPeriod: { default: 1.5, min: 0.75, max: 3.0, about: 'Seconds per horizon-to-threshold sweep (snapped to clean fractions of the 3 s loop so the cadence repeats seamlessly).' },
    lampGlow: { default: 1, min: 0.35, max: 1.9, about: 'Brightness, bloom halo and saltpan reflection pool strength of each lit lamp bar.' },
    stripWidth: { default: 2.55, min: 1.65, max: 3.7, about: 'Foreground width of the perspective saltpan approach corridor in units.' },
    corridorDepth: { default: 2.45, min: 1.7, max: 3.5, about: 'Vertical perspective depth from the near threshold bar to the distant horizon in units.' },
    barWidth: { default: 1, min: 0.55, max: 1.5, about: 'Relative horizontal span of the lamp bars across the approach corridor.' },
    motes: { default: 10, min: 0, max: 28, about: 'Rate of nocturnal marsh motes lifting gently through the approach lamp pools per second; 0 for none.' },
  },
  variants: {
    saltpanNight: {
      about: 'Seven cool-white halide lamp bars sweeping smoothly across a midnight-blue saltpan with crisp ground pools.',
      colors: ['#cfe8ff', '#1e3557', '#8ce8ff', '#ffffff'],
      params: { barCount: 7, sweepPeriod: 1.0, lampGlow: 1.42, motes: 12 },
    },
    amberFog: {
      about: 'Warm sodium-amber approach bars rolling slowly through a misty saltpan with broad halos and dense motes.',
      colors: ['#ffb042', '#5e2e0f', '#ffe38a', '#fff8db'],
      params: { barCount: 6, sweepPeriod: 3.0, lampGlow: 1.75, barWidth: 1.35, motes: 24 },
    },
    rapidRunway: {
      about: 'Ten closely spaced emerald-cyan instrument bars sweeping briskly down a wide corridor with zero stray motes.',
      colors: ['#3fe0b5', '#104a4f', '#a6ffea', '#f0fffb'],
      params: { barCount: 10, sweepPeriod: 0.75, stripWidth: 3.35, corridorDepth: 3.2, motes: 0 },
    },
    quietStrip: {
      about: 'A compact four-bar bush airstrip with narrow lamps, a gentle sweep and no centre runner beam.',
      params: { barCount: 4, stripWidth: 1.85, corridorDepth: 1.9, barWidth: 0.72, lampGlow: 0.7, motes: 6 },
      parts: { centerBeam: { off: true } },
    },
  },
  build(fx) {
    buildApproachLadder(fx, false);
  },
  reduced(fx) {
    buildApproachLadder(fx, true);
  },
});
