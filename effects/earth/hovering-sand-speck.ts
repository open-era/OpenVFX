import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { landingGlow, sandSpeck, speckHalo } from '../../shapes/hovering-sand-speck.ts';

type Param =
  | 'hover'
  | 'hang'
  | 'fall'
  | 'speckSize'
  | 'sway'
  | 'motes'
  | 'glowRadius'
  | 'rippleReach'
  | 'sparks';

/** Total play length in seconds. Every layer finishes cleanly before this. */
const DURATION = 2.4;

export default defineEffect({
  id: 'earth.hovering-sand-speck',
  title: 'Hovering sand speck',
  category: 'earth',
  use: 'Play at the spot where a single glowing grain of sand hangs in the air, drifts down and lights the ground on contact.',
  find: {
    en: ['hovering sand speck', 'glowing grain lands', 'levitating speck drops', 'floating dust grain glows', 'hovering grit lands glowing'],
    zh: ['悬浮沙粒落并发光', '沙粒悬停下落', '发光沙粒落地', '悬浮微尘降落'],
  },
  events: ['land'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.72],
  extent: 1.55,
  extentMax: 2.55,
  kind: 'motes',
  objects: [],
  elemental: true,
  params: {
    hover: { default: 1.35, min: 0.75, max: 1.95, about: 'Height in units the grain hangs above the ground before it drops.' },
    hang: { default: 0.5, min: 0.2, max: 0.95, about: 'Seconds the grain hovers before it starts to descend.' },
    fall: { default: 0.5, min: 0.3, max: 0.8, about: 'Seconds the grain takes to reach the ground.' },
    speckSize: { default: 0.21, min: 0.14, max: 0.32, about: 'Half-width of the grain of sand in units.' },
    sway: { default: 0.22, min: 0.05, max: 0.5, about: 'Sideways swing of the grain while it hovers.' },
    motes: { default: 12, min: 3, max: 26, about: 'Number of small dust motes drifting around the hovering grain.' },
    glowRadius: { default: 0.85, min: 0.5, max: 1.4, about: 'Radius of the pool of light left where the grain lands.' },
    rippleReach: { default: 1.25, min: 0.7, max: 1.85, about: 'How far the ground ripple spreads from the landing point.' },
    sparks: { default: 8, min: 3, max: 20, about: 'Number of small grains kicked up by the landing.' },
  },
  variants: {
    ironGrit: {
      about: 'A coarse dark grain drops fast and heavy, throwing a wide ground ripple and many sparks, with no hovering dust.',
      colors: ['#93a4bd', '#39445c', '#e8f1ff'],
      params: { hover: 0.95, hang: 0.24, fall: 0.32, speckSize: 0.32, sway: 0.06, motes: 4, glowRadius: 0.6, rippleReach: 1.85, sparks: 20 },
      speed: 1.05,
      parts: { motes: { off: true } },
    },
    sunMote: {
      about: 'A big warm grain hangs high and slowly sinks into a broad golden pool of light.',
      colors: ['#ffb347', '#8a3a18', '#ffe9a8', '#fff6d8'],
      params: { hover: 1.9, hang: 0.9, fall: 0.75, speckSize: 0.25, sway: 0.46, motes: 24, glowRadius: 1.35, rippleReach: 0.9, sparks: 5 },
      speed: 0.8,
    },
    moonGlitter: {
      about: 'A tiny pale-blue grain shimmers high with many motes and rings out in a wide frosty ripple.',
      colors: ['#9fe8ff', '#2e5c8a', '#e6fbff', '#ffffff'],
      params: { hover: 1.65, hang: 0.85, fall: 0.4, speckSize: 0.15, sway: 0.44, motes: 26, glowRadius: 0.8, rippleReach: 1.7, sparks: 14 },
      speed: 1.15,
    },
  },
  build(fx) {
    const { hover, hang, fall, speckSize, sway, motes, glowRadius, rippleReach, sparks } = fx.p as Record<Param, number>;
    const calm = fx.reduced === true;
    const n = fx.intensity;
    const k = Math.sqrt(n);
    const D = fx.duration;
    const contact = hang + fall;
    const tail = Math.max(0.2, D - contact);
    const phase = TAU * fx.rand.next();
    const phase2 = TAU * fx.rand.next();
    const tilt = fx.rand.range(-0.35, 0.35);

    // ---- The grain hangs, sways, then drops straight onto the origin where the glow blooms.
    const swayAmp = sway * (calm ? 0.3 : 1);
    const bobAmp = 0.055 * hover * (calm ? 0.2 : 1);
    const hoverX = (t: number) => swayAmp * Math.sin(TAU * 0.42 * t + phase);
    const hoverY = (t: number) => hover + bobAmp * Math.sin(TAU * 0.62 * t + phase2);
    const approach = (t: number) => clamp01((t - hang) / fall);
    const x0 = hoverX(hang);
    const y0 = hoverY(hang);
    const speckPos = (t: number): [number, number] => {
      if (t <= hang) return [hoverX(t), hoverY(t)];
      const p = approach(t);
      const x = x0 * (1 - ease.smooth(p)) + (calm ? 0 : 0.04 * swayAmp * Math.sin(TAU * 1.4 * t + phase) * Math.sin(Math.PI * p));
      const y = Math.max(0, y0 * (1 - p ** 1.65));
      return [x, y];
    };
    const grainRadius = (t: number): number => {
      const appear = 0.55 + 0.45 * ease.outCubic(clamp01(t / 0.14));
      const pulse = calm ? 1 : 1 + 0.045 * Math.sin(TAU * 0.85 * t + phase);
      if (t < contact) return speckSize * k * appear * pulse;
      const since = t - contact;
      const swell = 1 + 0.3 * Math.exp(-since * 9) * (calm ? 0.4 : 1);
      const out = 1 - ease.inCubic(clamp01((t - (D - 0.26)) / 0.2));
      return speckSize * k * swell * pulse * out;
    };
    const speckRot = (t: number): number => {
      const tt = Math.min(t, contact);
      const p = approach(tt);
      return tilt + (calm ? 0 : tt * 0.55 + p * p * 0.7);
    };

    fx.shape(sandSpeck, {
      name: 'speck',
      dur: D,
      size: u => 2 * grainRadius(u * D),
      pos: u => speckPos(u * D),
      rot: u => speckRot(u * D),
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      glow: 0.55,
      p: { bloom: 0.8, glint: 0.55, twist: 0.5 },
    });

    // ---- Aura around the grain: breathes while it hangs, then flashes open and closes on contact.
    const haloBase = speckSize * 1.9 * k;
    const haloOut = Math.min(0.95, tail * 0.95);
    const haloSize = (t: number): number => {
      const appear = 0.55 + 0.45 * ease.outCubic(clamp01(t / 0.16));
      if (t < contact) {
        const breathe = calm ? 1 : 1 + 0.08 * Math.sin(TAU * 0.55 * t + phase2 + 1.1);
        const descend = 1 + 0.22 * approach(t);
        return haloBase * (calm ? 1 : appear) * breathe * descend;
      }
      const since = t - contact;
      const flash = 1 + 1.1 * Math.exp(-since * 7);
      const settle = 0.72 + 0.28 * Math.exp(-since * 3);
      const close = 1 - ease.inCubic(clamp01(since / haloOut));
      return haloBase * flash * settle * close;
    };
    fx.shape(speckHalo, {
      name: 'halo',
      dur: D,
      size: u => haloSize(u * D),
      pos: u => speckPos(u * D),
      color: 'accent',
      color2: 'primary',
      glow: 0.75,
      p: { radius: 0.84, power: 2 },
    });

    // ---- Loose dust motes hanging and drifting around the grain while it hovers.
    const moteCount = Math.max(2, Math.round(motes * n * (calm ? 0.5 : 1)));
    const moteR = Math.max(0.08, swayAmp * 0.55 + speckSize * 1.2) * k;
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      at: 0,
      emit: Math.max(0.12, hang * 0.82),
      count: moteCount,
      from: { shape: 'disc', r: moteR, at: [0, hover] },
      speed: [0.15 * k, 0.72 * k],
      drag: 2.7,
      gravity: 0.45,
      wobble: { amp: 0.085 * k, freq: 1.35 },
      life: [0.34, 0.62],
      rot: [0, TAU],
      spin: [-1.6, 1.6],
      size: [0.036 * k, 0.08 * k],
      sizeOver: keys([0, 0.55], [0.18, 1], [0.72, 0.86], [0.92, 0.35], [1, 0]),
      alphaOver: fade(0.1, 0.45),
      color: ['accent', 'primary', 'secondary'],
      glow: 0.5,
    });

    // ---- Contact: the pool of light, the flash, the ripple and the kicked-up grains.
    const glowDur = Math.min(tail, 0.95);
    const glowOpen = (p: number) => {
      const open = ease.outCubic(clamp01(p / 0.14));
      const close = 1 - ease.in(clamp01((p - 0.3) / 0.7));
      const swell = 1 + 0.12 * Math.sin(Math.PI * clamp01((p - 0.12) / 0.4));
      return open * close * swell;
    };
    const glowQuad = glowRadius * k / 0.86;
    fx.shape(landingGlow, {
      name: 'landingGlow',
      at: contact,
      dur: glowDur,
      space: 'ground',
      pos: [0, 0.02],
      size: [u => glowQuad * glowOpen(u), u => glowQuad * 0.64 * glowOpen(u)],
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      alpha: keys([0, 1], [0.32, 1], [1, 0]),
      glow: 0.6,
      p: { radius: 0.86, core: 0.5, power: 1.35 },
    });
    fx.shape(burst, {
      name: 'landingGlow',
      at: contact,
      dur: Math.min(tail, 0.26),
      pos: [0, 0.05],
      size: u => (0.3 + speckSize * 2.4) * k * keys([0, 0.45], [0.2, 1], [0.62, 0.8], [1, 0])(u),
      rot: fx.rand.angle(),
      color: 'accent',
      color2: 'core',
      glow: 0.95,
      p: { radius: 0.9, spikes: 7, sharp: 1.8, inner: 0.2, jitter: 0.5 },
    });
    fx.light({
      name: 'landingGlow',
      at: contact,
      dur: Math.min(tail, 0.95),
      pos: [0, 0.32],
      color: 'accent',
      radius: glowRadius * 2.4 * k,
      intensity: keys([0, 0], [0.1, 1.5], [0.45, 0.9], [1, 0]),
    });

    const rippleDur = Math.min(tail, 0.82);
    for (const echo of [0, 1]) {
      const delay = echo * 0.12;
      const reach = rippleReach * (echo ? 0.72 : 1) * k;
      fx.shape(ring, {
        name: 'ripple',
        at: contact + delay,
        dur: Math.max(0.22, rippleDur - delay),
        space: 'ground',
        pos: [0, 0.02],
        size: [reach, reach * 0.62],
        color: echo ? 'primary' : 'accent',
        color2: echo ? 'accent' : 'core',
        glow: 0.55,
        alpha: keys([0, 1], [0.62, 1], [0.86, 0], [1, 0]),
        p: {
          radius: ramp(0.08, 0.92, ease.outCubic),
          width: keys([0, 0.18], [0.22, 0.1], [0.66, 0.04], [0.84, 0], [1, 0]),
          bloom: 1,
        },
      });
    }

    const sparkCount = Math.max(2, Math.round(sparks * n));
    const sparkLife: [number, number] = [0.32, Math.min(0.62, Math.max(0.4, tail * 0.9))];
    fx.sprites({
      name: 'sparks',
      sprite: 'shard',
      at: contact,
      count: sparkCount,
      from: { shape: 'point', at: [0, 0.05] },
      dir: Math.PI / 2,
      spread: 1.15,
      speed: [1.3 * k, 3.2 * k],
      gravity: 7,
      drag: 2.2,
      life: sparkLife,
      size: [0.028 * k, 0.064 * k],
      sizeOver: keys([0, 0.6], [0.14, 1], [0.78, 0.8], [1, 0.08]),
      alphaOver: keys([0, 1], [0.5, 0.82], [1, 0]),
      rot: [0, TAU],
      spin: [-6, 6],
      color: ['core', 'accent', 'primary'],
      glow: 0.65,
    });

    fx.sound('shimmer', { at: 0.02, volume: 0.16, pitch: 1.1 });
    fx.sound('sparkle', { at: contact, volume: 0.42, pitch: 1.22 });
    fx.feel({ at: contact, shake: 0.045 });
  },
});
