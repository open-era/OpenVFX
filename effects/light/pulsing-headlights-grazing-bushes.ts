import { clamp01, defineEffect, ease, fade, keys, pulse, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { beamHaze, headlampLens, headlightPools, hedgeBush, leafDapple } from '../../shapes/headlights-grazing-bushes.ts';

type Params = 'reach' | 'spread' | 'lampGap' | 'grazing' | 'pulses' | 'pulseDepth' | 'bushHeight' | 'bushCount' | 'motes' | 'dapple' | 'lampSize';

/** Height of the headlamps above the road, in effect units. */
const LAMP_Z = 0.55;
/** Middle of the hedge row ahead of the lamps, in effect units along the beam. */
const HEDGE_X = 2;
/** How far the hedge row slants away along the beam from its near to its far end, in effect units. */
const HEDGE_SLANT = 0.42;
/** Half-length of the hedge row across the beams, in effect units. */
const HEDGE_SPAN = 1.5;

/**
 * Shared builder for normal and reduced-motion plays. In `calm` (reduced motion) the sideways graze holds nearly
 * still and the dust drifts slowly, while the pulsing beams, hedge, lamps and hum stay.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { reach, spread, lampGap, grazing, pulses, pulseDepth, bushHeight, bushCount, motes, dapple, lampSize } = fx.p;
  const gain = fx.intensity;
  const half = lampGap * 0.5;
  const graze = grazing * (calm ? 0.16 : 1);
  const phase = fx.rand.range(-Math.PI, Math.PI);
  const cycles = Math.max(1, Math.round(pulses));
  const wave = pulse(cycles);
  // A rounded, more distinct throb than a bare cosine: bright peaks, softer troughs.
  const throb = (u: number): number => Math.pow(wave(u), 1.35);
  // The headlight power at u: 1 at the pulse peak, 1 - pulseDepth in the trough.
  const level = (u: number): number => 1 - pulseDepth * (1 - throb(u));
  const aim = (u: number): number => graze * Math.sin(u * TAU + phase);

  // Shared quad layout. The pool quad starts on the lamp line (x = 0) and reaches a little past `reach`.
  const H = half + graze + spread + 0.34;
  const poolW = (reach + 0.75) * 0.5;
  const hazeW = (reach + 0.7) * 0.5;
  const hazeH = 0.62;
  // Shrink to nothing well before the 0.5 s release ends, with alpha held at 1 so flat themes draw no ghost.
  const shut = keys([0, 1], [0.22, 0.94], [0.58, 0]);

  // Same twin-cone equation as the pool shader, used to know how much light reaches each bush.
  const coneE = (y: number, x: number, u: number): number => {
    const p = level(u);
    const R = Math.max(0.2, reach * (0.86 + 0.14 * p));
    const S = Math.max(0.06, spread * (0.82 + 0.18 * p));
    const a = Math.min(1.2, x / R);
    const r = 0.085 + S * a;
    const tip = Math.max(a - 1.0, 0) / 0.26;
    const sw = aim(u);
    let best = 10;
    for (const side of [-1, 1]) {
      const yc = side * half + sw * Math.pow(Math.min(a, 1.2), 1.15);
      const dy = (y - yc) / r;
      best = Math.min(best, Math.sqrt(dy * dy + tip * tip));
    }
    return best;
  };
  const bushLight = (y: number, x: number, u: number): number => {
    const lit = 1 - ease.smooth(clamp01((coneE(y, x, u) - 0.12) / 0.88));
    return clamp01(lit * (0.52 + 0.48 * level(u)));
  };

  // 1. Twin headlight pools spread over the road and the foot of the hedge.
  fx.shape(headlightPools, {
    name: 'pools', space: 'ground', pos: [poolW, 0, 0.012], size: [poolW, H],
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.42, alpha: 1,
    p: { reach, gap: half, spread, aim, pulse: level, throat: 0.085 },
    close: { size: shut },
  });

  // 2. Leaf dapple thrown across the lit ground.
  fx.shape(leafDapple, {
    name: 'dapple', space: 'ground', pos: [poolW, 0, 0.024], size: [poolW, H],
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.55, alpha: 1,
    p: { reach, gap: half, spread, aim, pulse: level, throat: 0.085, dapple },
    close: { size: shut },
  });

  // 3. The hedge row: upright bushes standing on the ground, each lighting up as a beam grazes past it.
  const count = Math.max(1, Math.round(bushCount));
  for (let i = 0; i < count; i += 1) {
    const t = count > 1 ? i / (count - 1) : 0.5;
    const side = t * 2 - 1;
    const y = side * HEDGE_SPAN * 0.92 + fx.rand.range(-0.09, 0.09);
    const x = HEDGE_X + side * HEDGE_SLANT + fx.rand.range(-0.18, 0.18);
    const h = bushHeight * fx.rand.range(0.84, 1.12);
    const halfH = h * 0.5;
    const halfW = halfH * fx.rand.range(1.12, 1.34);
    const leafPhase = fx.rand.next();
    fx.shape(hedgeBush, {
      name: 'bushes', space: 'ground', facing: 'upright', pos: [x, y, halfH * 0.72],
      size: [halfW, halfH], color: 'secondary', color2: 'primary', color3: 'core',
      glow: 0.1, alpha: 1,
      p: { lit: u => bushLight(y, x, u), phase: leafPhase, leaf: 0.35 + 0.65 * dapple },
      close: { size: shut },
    });
  }

  // 4. Twin beams through hazy night air above the road.
  fx.shape(beamHaze, {
    name: 'beams', space: 'ground', facing: 'upright', pos: [hazeW, LAMP_Z, hazeH], size: [hazeW, hazeH],
    color: 'primary', color2: 'core', color3: 'accent', glow: 0.45, alpha: 1,
    p: { reach, lampZ: LAMP_Z, spread, pulse: level },
    close: { size: shut },
  });

  // 5. The headlamps themselves: two lenses low on the front, plus a light that warms the road.
  const lens = 0.58 * lampSize;
  for (const side of [-1, 1]) {
    fx.shape(headlampLens, {
      name: 'lamps', space: 'ground', facing: 'upright', pos: [0.04, side * half, LAMP_Z], size: lens,
      color: 'accent', color2: 'core', color3: 'primary', glow: 0.92, alpha: 1,
      p: { pulse: level, flare: 1 },
      close: { size: shut },
    });
  }
  fx.light({
    name: 'lamps', pos: [0.5 * reach, 0.6, 0], color: 'primary', radius: reach * 1.15,
    intensity: u => (0.9 + 0.6 * level(u)) * Math.sqrt(gain),
    close: { alpha: keys([0, 1], [0.3, 0.95], [0.8, 0]) },
  });

  // 6. Dust drifting through the beams. Lives (0.5..1 s) divide the 2 s period so the stream loops cleanly.
  const speedScale = calm ? 0.45 : 1;
  fx.field({
    name: 'motes', sprite: 'mote', space: 'ground',
    rate: motes * gain * (calm ? 0.5 : 1),
    life: [0.5, 1],
    from3d: {
      shape: 'box', w: reach * 0.86, h: (half + graze + spread) * 1.85, d: 0.95,
      at: [reach * 0.48, 0, LAMP_Z + 0.06],
    },
    speed: [0.14 * speedScale, 0.46 * speedScale],
    tilt: 0.22,
    gravityZ: -0.16,
    drag: 0.45,
    size: [0.032, 0.065],
    sizeOver: fade(0.25, 0.35),
    color: ['core', 'accent', 'primary'],
    alphaOver: fade(0.22, 0.4),
    glow: 0.85,
    flow: { strength: 0.1 * speedScale, scale: 0.9, scroll: 0.6 },
    close: { size: keys([0, 1], [0.34, 0]) },
  });

  fx.sound('hum', { loop: true, volume: 0.28 });
}

export default defineEffect({
  id: 'light.pulsing-headlights-grazing-bushes',
  title: 'Pulsing headlights grazing bushes',
  category: 'light',
  use: 'Place between a vehicle’s twin headlights when its pulsing beams sweep across a roadside hedge or bush row at night.',
  find: {
    en: ['pulsing headlights grazing bushes', 'headlight beams sweeping a hedge', 'car lights raking bushes', 'pulsing headlamps over a bush row', 'night road hedge lit by headlights'],
    zh: ['闪烁车灯扫过灌木', '车头灯掠过树篱', '脉冲前灯照亮灌木丛', '夜间车灯扫过灌木', '车灯在灌木上闪烁'],
  },
  events: ['weather.fog', 'ambient.dust'],
  timing: 'loop', duration: 2, attack: 0.2, release: 0.5,
  extent: 2.6, extentMax: 3.7, center: [1.6, 0],
  kind: 'lightcast', objects: ['bushes'],
  params: {
    reach: { default: 3, min: 2.2, max: 3.8, about: 'Distance the beams reach along the ground and into the hedge, in units.' },
    spread: { default: 0.72, min: 0.5, max: 1.1, about: 'Half-width of each beam pool at its far end, in units.' },
    lampGap: { default: 0.9, min: 0.5, max: 1.4, about: 'Distance between the two headlamps, in units.' },
    grazing: { default: 1, min: 0.15, max: 1.5, about: 'How far the beams swing sideways across the hedge, in units.' },
    pulses: { default: 3, min: 1, max: 5, about: 'Brightness pulses per cycle, rounded to a whole number: 1 is a slow throb, 5 a fast flicker.' },
    pulseDepth: { default: 0.65, min: 0.15, max: 1, about: 'How deeply each pulse dips toward darkness: 0.15 nearly steady, 1 a deep throb.' },
    bushHeight: { default: 0.68, min: 0.45, max: 1, about: 'Height of the hedge bushes, in units.' },
    bushCount: { default: 5, min: 3, max: 8, about: 'Number of bushes in the hedge row, rounded to a whole number.' },
    motes: { default: 70, min: 20, max: 140, about: 'Dust motes drifting through the beams per second.' },
    dapple: { default: 0.75, min: 0.25, max: 1, about: 'Density of the leaf dapple on the ground and foliage: 0.25 sparse, 1 dense.' },
    lampSize: { default: 1, min: 0.7, max: 1.35, about: 'Size of the headlamp lenses and their glare.' },
  },
  variants: {
    highBeam: {
      about: 'A long, narrow, steady high beam reaching deep over the hedge with sparse dust.',
      colors: ['#9fd4ff', '#2c4a78', '#e8f6ff', '#ffffff'],
      params: { reach: 3.65, spread: 0.56, pulses: 1, pulseDepth: 0.35, motes: 40, lampSize: 1.1 },
    },
    overgrown: {
      about: 'A taller, denser hedge with wide leaf dapple and a slow, gentle throb.',
      params: { bushHeight: 0.95, bushCount: 7, dapple: 1, grazing: 0.7, pulses: 2, pulseDepth: 0.5, spread: 0.85 },
    },
    strobe: {
      about: 'Fast, deep flashing beams that rake quickly across the bushes with drifting dust.',
      params: { pulses: 5, pulseDepth: 0.95, grazing: 1.3, motes: 130, spread: 0.6, reach: 2.7 },
    },
    misty: {
      about: 'Soft wide beams in thick night haze with dense dust and a shallow swell.',
      params: { spread: 1.05, reach: 3.3, motes: 140, pulseDepth: 0.3, pulses: 2, dapple: 0.45 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
