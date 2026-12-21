import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { doorSill, stripeDoor } from '../../shapes/striped-door.ts';

type Params = 'doorWidth' | 'doorHeight' | 'stripes' | 'gaps' | 'arch' | 'pulse' | 'beats' | 'sill' | 'motes' | 'drift';

/** Two seconds: a whole number of drawings at 15 fps (toon) and 12 fps (pixel). */
const PERIOD = 2;
/** Opening seconds: the bars grow up from the threshold and widen into the full doorway. */
const OPEN = 0.4;
/** Closing seconds after stop(): the bars sink back into the threshold and the sill closes. */
const RELEASE = 0.65;
/** Padding around the doorway inside its shape quad for the soft glow, in units. */
const PAD = 0.16;
/** Extra horizontal room around the sill quad for its glow, in units. */
const SILL_PAD = 0.24;
/** Extra vertical room around the sill quad for its glow, in units. */
const SILL_V = 0.16;

function make(fx: Fx<Params>, calm: boolean): void {
  const dW = fx.p.doorWidth;
  const dH = fx.p.doorHeight;
  const dw = dW * 0.5;
  const gaps = fx.p.gaps;
  const arch = fx.p.arch;
  const depth = fx.p.pulse * (calm ? 0.3 : 1);
  const beats = Math.max(1, Math.round(fx.p.beats));
  const sillT = 0.045 * fx.p.sill;
  const drift = fx.p.drift;
  const soft = fx.look.edge > 0.2;
  // One seed-driven shift of the shared pulse, so two plays of the doorway never breathe in the exact same phase.
  const shift = fx.rand.next();
  const phase0 = beats * (OPEN / PERIOD) + shift;

  // The pulse value for each layer's own time u, aligned at the handover (OPEN) and seamless at the loop boundary.
  const breathOpen = (u: number): number => 0.5 - 0.5 * Math.cos(TAU * (phase0 - beats * OPEN / PERIOD * (1 - u)));
  const breathHeld = (u: number): number => 0.5 - 0.5 * Math.cos(TAU * (phase0 + beats * u));
  const introOpen = (u: number): number => ease.outCubic(clamp01(u));
  // Closing: open drops to exactly 0 at 72% of the release, so the bars vanish before the release ends in flat themes.
  const closeOpen = (e: number): number => 1 - ease.in(clamp01(e / 0.72));
  const closeAlpha = keys([0, 1], [0.5, 1], [0.86, 0], [1, 0]);

  const stripeSize = [dw + PAD, dH * 0.5 + PAD] as const;
  const stripePos = [0, dH * 0.5] as const;
  const stripeLook = {
    color: 'primary' as const, color2: 'core' as const, color3: 'secondary' as const, glow: soft ? 0.85 : 0,
  };
  const stripeBase = { halfW: dw, height: dH, stripes: fx.p.stripes, gaps, arch, pulse: depth, bloom: 1, pad: PAD };

  // ---- 1. The doorway of separate stripes: opens from the threshold, then holds and pulses in unison.
  fx.shape(stripeDoor, {
    name: 'stripes', loop: false, dur: OPEN, size: stripeSize, pos: stripePos, ...stripeLook,
    p: { ...stripeBase, open: introOpen, breath: breathOpen },
  });
  fx.shape(stripeDoor, {
    name: 'stripes', at: OPEN, size: stripeSize, pos: stripePos, ...stripeLook,
    p: { ...stripeBase, open: 1, breath: breathHeld },
    close: { alpha: closeAlpha, p: { open: closeOpen } },
  });

  // ---- 2. The threshold sill at the foot of the doorway, stretching and pulsing with the bars.
  const sillSize = [dw + SILL_PAD, sillT + SILL_V] as const;
  const sillLook = {
    color: 'primary' as const, color2: 'core' as const, color3: 'secondary' as const, glow: soft ? 0.8 : 0,
  };
  const sillBase = { halfW: dw, thick: sillT, pulse: depth, bloom: 1, padX: SILL_PAD, padY: SILL_V };
  fx.shape(doorSill, {
    name: 'sill', loop: false, dur: OPEN, size: sillSize, pos: [0, 0], ...sillLook,
    p: { ...sillBase, open: introOpen, breath: breathOpen },
  });
  fx.shape(doorSill, {
    name: 'sill', at: OPEN, size: sillSize, pos: [0, 0], ...sillLook,
    p: { ...sillBase, open: 1, breath: breathHeld },
    close: { alpha: closeAlpha, p: { open: closeOpen } },
  });

  // ---- 3. Motes drifting up through the doorway, carried by the doorway's own glow.
  if (fx.p.motes > 0) {
    fx.sprites({
      name: 'motes', sprite: 'mote', rate: fx.p.motes * fx.intensity, life: [0.5, 1],
      from: { shape: 'box', w: dW * 0.72, h: dH * 0.68, at: [0, dH * 0.44] },
      dir: Math.PI / 2, spread: 0.75, speed: [0.16 * drift, 0.5 * drift], drag: 0.7, gravity: -0.4,
      size: [0.022, 0.048], sizeOver: keys([0, 0], [0.18, 1], [0.78, 1], [1, 0]),
      alphaOver: fade(0.12, 0.45),
      wobble: calm ? { amp: 0.02, freq: 0.9 } : { amp: 0.06, freq: 1.5 },
      color: ['primary', 'core', 'secondary'], glow: 0.9,
      close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  // ---- 4. Sound: a low portal hum while open, and a short rise as the bars open.
  fx.sound('portal', { loop: true, volume: 0.5, pitch: 1.15 });
  fx.sound('rise', { loop: false, at: 0, volume: 0.4, pitch: 1.25 });
}

export default defineEffect({
  id: 'portal.striped-doorway',
  title: 'Pulsing striped doorway',
  category: 'portal',
  use: 'A tall doorway of separate glowing stripes that pulse together in unison: play it where a portal or exit stands and stop it when the doorway closes.',
  find: {
    en: ['striped doorway', 'doorway stripes', 'pulsing stripes', 'pulsing doorway', 'blue doorway', 'stripe portal', 'light bar door', 'vertical light bars', 'pulsing door', 'striped gate'],
    zh: ['条纹门', '竖条纹门', '脉冲门', '脉冲条纹', '条纹传送门', '光条门', '蓝色条纹门'],
  },
  events: ['portal.open', 'teleport.gate'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 1.55,
  // The doorway stands on the floor line (y = 0), so its square sits above the origin.
  center: [0, 1.15],
  extentMax: 2.2,
  kind: 'lamprow',
  objects: [],
  params: {
    doorWidth: { default: 1.25, min: 0.65, max: 1.95, about: 'Full width of the doorway in units.' },
    doorHeight: { default: 2.25, min: 1.35, max: 3.1, about: 'Height of the doorway in units.' },
    stripes: { default: 5, min: 2, max: 7, about: 'Number of separate glowing stripes across the doorway; rounded to a whole number.' },
    gaps: { default: 0.4, min: 0.16, max: 0.58, about: 'Share of each stripe pitch left dark between the stripes; higher keeps the bars further apart.' },
    arch: { default: 0.55, min: 0, max: 1, about: 'Depth of the rounded top arch of the doorway; 0 for a flat-topped door.' },
    pulse: { default: 1, min: 0, max: 1.6, about: 'How strongly all stripes widen and brighten together on each pulse; 0 holds them steady.' },
    beats: { default: 1, min: 1, max: 3, about: 'Shared pulses per 2-second loop; rounded to a whole number.' },
    sill: { default: 1, min: 0.35, max: 2, about: 'Thickness of the bright threshold bar at the foot of the doorway.' },
    motes: { default: 8, min: 0, max: 20, about: 'Motes drifting up through the doorway per second; 0 for none.' },
    drift: { default: 1, min: 0.4, max: 1.8, about: 'How quickly and far the motes rise out of the doorway.' },
  },
  variants: {
    narrowArch: {
      about: 'A tall, narrow archway: a slim single-door portal with a full round top and a slow, deep pulse.',
      params: { doorWidth: 0.8, doorHeight: 2.7, stripes: 4, gaps: 0.45, arch: 1, pulse: 1.1, beats: 1, sill: 0.8 },
    },
    iceBlue: {
      about: 'An icy blue gate: cool blue-white stripes breathing two quicker pulses per loop.',
      colors: ['#55dfff', '#3b5bff', '#eaffff'],
      params: { beats: 2, pulse: 1.3, stripes: 6, gaps: 0.36 },
    },
    emberWarm: {
      about: 'A warm amber furnace door: three wide stripes pulsing fast in orange and gold.',
      colors: ['#ff9a2e', '#d0451a', '#fff0c2'],
      params: { stripes: 3, gaps: 0.44, pulse: 1.5, beats: 3, doorHeight: 2.5, sill: 1.4 },
    },
    violetArch: {
      about: 'A wide deep violet gateway: a broad rounded arch pulsing gently in dusk colours.',
      colors: ['#b06bff', '#4b2aa8', '#f4e6ff'],
      params: { doorWidth: 1.6, arch: 0.9, pulse: 0.8, gaps: 0.3, stripes: 7, sill: 1.2 },
    },
    stillBars: {
      about: 'Steady bright bars with no pulsing, for a constant doorway glow with plenty of rising motes.',
      params: { pulse: 0, gaps: 0.55, stripes: 4, arch: 0.3, motes: 18, drift: 1.4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
