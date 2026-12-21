import { clamp01, defineEffect, fade, fall, keys, type Fx } from '../../core/index.ts';
import { vestHalo, vestPulses, vestShell } from '../../shapes/energy-vest-stripe-pulse.ts';

type Params = 'stripes' | 'breadth' | 'length' | 'arc' | 'travel' | 'stagger' | 'tail' | 'bead' | 'halo' | 'sparks';

const DURATION = 1.95;
/** Seconds after the effect starts before the first strip lights. */
const LAUNCH = 0.06;
/** Seconds a pulse lingers and flares after reaching the collar. Must match the pulse shader's linger. */
const LINGER = 0.32;
/** Half-width of one channel as a fraction of the torso half-width; shared with the shell and pulse shaders. */
const CHANNEL = 0.085;

/** One builder for normal and reduced motion, so the two cannot drift apart. */
function send(fx: Fx<Params>, calm: boolean): void {
  const { stripes, breadth, length, arc, travel, stagger, tail, bead, halo, sparks } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const N = Math.max(2, Math.round(stripes));
  const W = breadth * k;
  const H = length * k;
  const soft = fx.look.edge > 0.2;
  const gap = (N - 1) * stagger;
  const pulsesDur = travel + LINGER + gap;
  const lastArrive = LAUNCH + gap + travel;
  // The shell and its back glow hold while pulses climb, then close smoothly away before the end.
  const uHold = clamp01((lastArrive + LINGER * 0.55) / DURATION);
  const shellAlpha = keys([0, 0.35], [0.09, 1], [uHold, 1], [0.965, 0], [1, 0]);
  const haloAlpha = keys([0, 0.15], [0.10, 0.9], [uHold, 0.95], [0.965, 0], [1, 0]);
  const quad = [W * 1.04, H] as const;

  // 1. Glow behind the vest: soft aura in soft styles, outlined contour band in flat styles (matches S = 1.36).
  fx.shape(vestHalo, {
    name: 'glow', dur: DURATION, pos: [0, 0.02 * H],
    size: [W * 1.04 * 1.36, H * 1.36],
    color: 'gold', color2: 'secondary', color3: 'gold',
    alpha: haloAlpha, glow: soft ? 0.45 : 0.08,
    p: { band: 0.045, gain: halo },
  });

  // 2. The vest itself (object): sleeveless chest shell with parallel channels, wrapped on a cylinder.
  fx.shape(vestShell, {
    name: 'vest', dur: DURATION, size: quad,
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: shellAlpha, glow: soft ? 0.2 : 0.04,
    p: { stripes: N, arc, channel: CHANNEL },
  });

  // 3. Gold pulses climbing the channels: one bead with wake per strip, staggered left to right.
  fx.shape(vestPulses, {
    name: 'stripePulse', at: LAUNCH, dur: pulsesDur, size: quad,
    color: 'gold', color2: 'core', color3: 'secondary',
    glow: soft ? 0.55 : 0.12,
    p: { stripes: N, arc, channel: CHANNEL, stagger, travel, tail, bead, gain: halo, calm: calm ? 1 : 0 },
  });

  // 4. Gold sparks shed off the chest: a planar box across the vest in 2D and a 3D sphere volume around the
  // torso in space (flight), so the 2D view is the projection of the 3D spray.
  const count = Math.max(1, Math.round(sparks * fx.intensity * (calm ? 0.45 : 1)));
  const emit = gap + travel * 0.85;
  fx.sprites({
    name: 'sparks', sprite: 'spark', count,
    at: LAUNCH, emit, life: [0.35, 0.55],
    from: { shape: 'box', w: 1.5 * W, h: 1.36 * H, at: [0, 0.02 * H] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.02 * H, 0], r: 0.74 * W }, tilt: 0.62, dragZ: 1.7, flowZ: 0.24 },
    speed: calm ? [0.14, 0.45] : [0.34, 1],
    gravity: calm ? -0.12 : -0.34,
    drag: 1.5,
    size: [0.05 * k, 0.095 * k],
    sizeOver: fall(0.25),
    aspect: [1.4, 2.6],
    color: ['core', 'gold', 'primary', 'secondary'],
    alphaOver: fade(0.14, 0.68),
    glow: 0.9,
    spin: [-2, 2],
  });

  fx.sound('charge', { at: LAUNCH, volume: 0.3, pitch: 1.05 });
  fx.sound('chime', { at: lastArrive, volume: 0.42, pitch: 1.35 });
}

export default defineEffect({
  id: 'energy.vest-stripe-pulse',
  title: 'Vest stripe pulse',
  category: 'energy',
  use: 'Place on a character wearing a chest vest when its strips power up: a gold pulse climbs each parallel strip from hem to collar.',
  find: {
    en: [
      'gold pulse along vest stripes',
      'pulse running up vest strips',
      'gold light climbing vest channels',
      'glowing stripes on armored vest',
      'vest lighting pulse',
    ],
    zh: ['金色脉冲沿背心条纹', '背心条纹流光', '护甲背心发光脉冲', '背心条纹亮起'],
  },
  events: ['charge.release', 'spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 1.6,
  extentMax: 2.05,
  kind: 'pathpulse',
  objects: ['vest'],
  elemental: true,
  params: {
    stripes: { default: 5, min: 3, max: 7, about: 'Number of parallel strips across the vest.' },
    breadth: { default: 1, min: 0.8, max: 1.28, about: 'Half-width of the vest at the chest.' },
    length: { default: 1.15, min: 0.9, max: 1.4, about: 'Half-height of the vest from chest to hem and shoulder.' },
    arc: { default: 0.74, min: 0.45, max: 0.8, about: 'How far the strips wrap around the chest, in radians either side.' },
    travel: { default: 0.78, min: 0.45, max: 1, about: 'Seconds a pulse takes to climb its strip.' },
    stagger: { default: 0.055, min: 0, max: 0.075, about: 'Seconds between neighbouring strips lighting; 0 lights them all together.' },
    tail: { default: 0.45, min: 0.15, max: 0.8, about: 'Fraction of a strip lit behind each pulse head.' },
    bead: { default: 0.14, min: 0.08, max: 0.22, about: 'Radius of the gold bead at each pulse head.' },
    halo: { default: 1, min: 0.35, max: 1.5, about: 'Strength of the glow behind the vest.' },
    sparks: { default: 30, min: 8, max: 48, about: 'Gold sparks lifting off the chest.' },
  },
  variants: {
    overdrive: {
      about: 'An aggressive hot pulse rig: seven tight strips light in a fast wave with a strong glow and many sparks.',
      colors: ['#ff7a18', '#8f1d2c', '#ffe066'], speed: 1.25,
      params: { stripes: 7, travel: 0.52, stagger: 0.03, tail: 0.55, bead: 0.17, halo: 1.4, sparks: 44 },
    },
    cobalt: {
      about: 'A slow cool blue pulse crawls up three wide strips with a long wake and few sparks.',
      colors: ['#4fc3ff', '#23358f', '#b8ecff'], speed: 0.75,
      params: { stripes: 3, travel: 0.98, stagger: 0.075, tail: 0.74, bead: 0.15, halo: 0.85, sparks: 12 },
    },
    flash: {
      about: 'All strips fire at once in a brief bright jump, with a wide halo and large beads.',
      params: { stagger: 0, travel: 0.46, tail: 0.24, bead: 0.2, halo: 1.5, sparks: 36 }, speed: 1.1,
    },
    heavy: {
      about: 'A broad slow heavy vest with six thick strips and a long glowing wake.',
      params: { breadth: 1.28, length: 1.4, arc: 0.8, stripes: 6, travel: 0.95, tail: 0.64, bead: 0.16, halo: 1.2, sparks: 32 },
      speed: 0.85,
    },
  },
  build: fx => send(fx, false),
  reduced: fx => send(fx, true),
});
