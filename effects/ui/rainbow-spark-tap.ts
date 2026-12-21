import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { rainbowBand } from '../../shapes/rainbow-band.ts';

type Params = 'sparks' | 'speed' | 'fan' | 'sparkSize' | 'twinkles' | 'twinkleSize' | 'rippleSize' | 'rippleWidth';

const DURATION = 1.42;
const GROUPS = 6;

/**
 * The six rainbow wedges, ordered from red round to magenta in the usual palettes. Each group's sparks take one
 * role, so the rain of sparks fans out in bands of colour and a game's recolour or colour list lands on all of them.
 */
const RAINBOW: readonly Role[] = ['bad', 'gold', 'good', 'primary', 'secondary', 'accent'];

/** Builds both the normal play and the calm reduced-motion version so they cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const onDark = fx.look.backdrop !== 'light';
  const lit = flat ? 0 : (onDark ? 0.9 : 0);
  const ringLit = flat ? 0 : (onDark ? 0.5 : 0.12);
  const p = fx.p;
  const speed = p.speed * k * (calm ? 0.78 : 1);
  const fan = p.fan;
  const baseDir = Math.PI / 2;
  const wedge = fan / GROUPS;

  // ---- 1. The tap itself: a tiny crisp starburst at the press point.
  fx.shape(burst, {
    name: 'press',
    at: 0,
    dur: 0.17,
    size: ramp(0.28 * k, 0.68 * k, ease.outCubic),
    rot: fx.rand.angle(),
    color: 'primary',
    color2: 'core',
    glow: flat ? 0 : (onDark ? 0.85 : 0.2),
    alpha: keys([0, 1], [0.5, 0.8], [1, 0]),
    p: { radius: 0.94, spikes: 9, sharp: 2.15, inner: 0.18, jitter: 0.42 },
  });

  // ---- 2. A rainbow ripple opening from the button: a spectral ring that expands and thins as it clears.
  const R = 0.95 * k * p.rippleSize;
  const W = 0.19 * k * p.rippleWidth;
  const soft = 0.16 * k;
  const Q = (R + W * 0.5 + soft * 1.4) * 1.04;
  const rOut = ramp(0.32, 0.96, ease.outCubic);
  const wOut = ramp(1, flat ? 0 : 0.14, flat ? ease.in : ease.out);
  fx.shape(rainbowBand, {
    name: 'ripple',
    space: 'ground',
    at: 0,
    dur: 0.42,
    size: Q,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: ringLit,
    alpha: flat ? 1 : keys([0, 0], [0.08, 1], [0.58, 0.88], [1, 0]),
    p: {
      radius: (u: number) => (R * rOut(u)) / Q,
      width: (u: number) => (W * wOut(u)) / Q,
      span: 1,
      softness: soft / Q,
      polish: 0.42,
      drift: 0.08,
      spacing: 0,
      layer: 1,
      palette: fx.recoloured('ripple') ? 1 : 0,
      phase: calm ? 0 : (u: number) => 0.3 * u,
    },
  });

  // ---- 3. The rainbow spark shower: one fan band per colour, all arcing up and raining down around the tap.
  const sparkTotal = Math.max(GROUPS, Math.round(p.sparks * fx.intensity));
  const sparkBase = Math.floor(sparkTotal / GROUPS);
  const sparkRem = sparkTotal % GROUPS;
  for (let i = 0; i < GROUPS; i += 1) {
    const count = sparkBase + (i < sparkRem ? 1 : 0);
    if (count > 0) {
      const role = RAINBOW[i] as Role;
      const center = baseDir + ((i + 0.5) / GROUPS - 0.5) * fan;
      fx.sprites({
        name: 'sparks',
        at: 0.02,
        sprite: 'spark',
        count,
        emit: 0.1,
        life: [0.72, 1.25],
        from: { shape: 'point' },
        dir: center,
        spread: wedge * 0.86,
        // Sweep the crest away from the viewer, leaving the lower wings nearer the tap.
        flight: {
          from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.055 * k },
          tilt: -0.32 * Math.cos(2 * (center - baseDir)),
          dragZ: 2.4,
        },
        speed: [speed * 0.66, speed],
        drag: 2.4,
        gravity: 8.2,
        size: [0.085 * k * p.sparkSize, 0.145 * k * p.sparkSize],
        aspect: [2.1, 3.6],
        sizeOver: keys([0, 0.7], [0.14, 1.05], [0.82, 0.85], [1, 0]),
        alphaOver: flat ? fade(0.04, 0.06) : keys([0, 0], [0.05, 1], [0.8, 0.95], [1, 0]),
        color: [role, role],
        glow: lit,
      });
    }
  }

  // ---- 4. Twinkling rainbow stars drifting out with the fan, giving the shower its glitter.
  const twinkleTotal = Math.max(GROUPS, Math.round(p.twinkles * fx.intensity));
  const twinkleBase = Math.floor(twinkleTotal / GROUPS);
  const twinkleRem = twinkleTotal % GROUPS;
  for (let i = 0; i < GROUPS; i += 1) {
    const count = twinkleBase + (i < twinkleRem ? 1 : 0);
    if (count > 0) {
      const role = RAINBOW[i] as Role;
      const center = baseDir + ((i + 0.5) / GROUPS - 0.5) * fan;
      fx.sprites({
        name: 'twinkles',
        at: 0.045,
        sprite: 'flare',
        count,
        emit: 0.12,
        life: [0.5, 0.9],
        from: { shape: 'point' },
        dir: center,
        spread: wedge * 1.08,
        flight: {
          from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.08 * k },
          tilt: 0.27 * Math.cos(2 * (center - baseDir)),
          dragZ: 2.2,
        },
        speed: [speed * 0.28, speed * 0.55],
        drag: 2.2,
        gravity: 5,
        size: [0.14 * k * p.twinkleSize, 0.23 * k * p.twinkleSize],
        sizeOver: keys([0, 0], [0.22, 1.12], [0.64, 0.86], [1, 0]),
        alphaOver: flat ? fade(0.05, 0.08) : keys([0, 0], [0.12, 1], [0.74, 0.95], [1, 0]),
        rot: [0, TAU],
        spin: calm ? 0 : [-2.4, 2.4],
        color: ['core', role, role],
        glow: lit,
      });
    }
  }

  // ---- 5. A short press light and the snappy pop + sparkle of a button.
  fx.light({
    name: 'light',
    dur: 0.26,
    color: 'primary',
    radius: 3.1 * k,
    intensity: keys([0, 1], [0.24, 1.15], [1, 0]),
  });

  fx.sound('pop', { at: 0, pitch: 1.35, volume: 0.5 });
  fx.sound('sparkle', { at: 0.05, pitch: 1.45, volume: 0.5 });
}

export default defineEffect({
  id: 'ui.rainbow-spark-tap',
  title: 'Rainbow Spark Tap',
  category: 'ui',
  use: 'A confirm button, reward tile or cheerful menu choice is pressed: a crisp starburst and rainbow ripple open at the tap while a full fan of rainbow sparks showers down around it. Play it at the finger or cursor.',
  find: {
    en: ['button press rainbow spark shower', 'rainbow spark shower', 'rainbow tap', 'rainbow button press', 'colorful click', 'spectrum sparks', 'confirm sparkle', 'rainbow burst tap'],
    zh: ['按钮彩虹火花', '彩虹火花雨', '七彩点击', '按钮点击彩星', '彩色火花喷洒', '确认按钮彩虹'],
  },
  events: ['ui.confirm', 'ui.select'],
  timing: 'once',
  duration: DURATION,
  extent: 2.9,
  extentMax: 3.4,
  elemental: true,
  kind: 'spray',
  objects: [],
  params: {
    sparks: { default: 48, min: 18, max: 84, about: 'Number of rainbow sparks in the shower.' },
    speed: { default: 7.2, min: 4.6, max: 8.5, about: 'Launch speed of the sparks in units per second; faster sparks fly further.' },
    fan: { default: 2.3, min: 1.3, max: 3.4, about: 'Width of the shower fan in radians, centred upward; 3.4 wraps past the sides.' },
    sparkSize: { default: 1, min: 0.6, max: 1.6, about: 'Size of the rainbow sparks relative to their usual slender streaks.' },
    twinkles: { default: 14, min: 6, max: 24, about: 'Number of twinkling rainbow stars riding the shower.' },
    twinkleSize: { default: 1, min: 0.6, max: 1.8, about: 'Size of the twinkling rainbow stars.' },
    rippleSize: { default: 1, min: 0.5, max: 1.7, about: 'How far the rainbow ripple ring expands from the tap.' },
    rippleWidth: { default: 1, min: 0.5, max: 2, about: 'Thickness of the rainbow ripple ring.' },
  },
  variants: {
    pastel: {
      about: 'A gentle pastel-toned tap with slower, smaller sparks and extra twinkling stars for quiet menus.',
      saturation: 0.55,
      brightness: 1.1,
      params: { sparks: 36, speed: 5.8, fan: 2.1, sparkSize: 0.9, twinkles: 18, twinkleSize: 1.25, rippleSize: 1.18, rippleWidth: 1.15 },
    },
    golden: {
      about: 'A rich golden spark shower for coin, score and reward taps.',
      colors: ['#ffd447', '#ff8a1f', '#fff3b0'],
      params: { sparkSize: 1.15, twinkles: 16, twinkleSize: 1.15, rippleWidth: 1.3 },
      pitch: 1.15,
    },
    fountain: {
      about: 'A tall, narrow fountain jet of rainbow sparks shooting straight up from the tap.',
      params: { sparks: 42, speed: 8.4, fan: 1.3, sparkSize: 0.88, twinkles: 8, twinkleSize: 0.9, rippleSize: 0.78, rippleWidth: 0.8 },
    },
    firework: {
      about: 'A big all-round rainbow burst with bold sparks, a wide ring and plenty of twinkling stars for a major reward.',
      params: { sparks: 84, speed: 8.5, fan: 3.4, sparkSize: 1.35, twinkles: 24, twinkleSize: 1.35, rippleSize: 1.7, rippleWidth: 1.5 },
      pitch: 1.2,
      volume: 1.1,
    },
    mini: {
      about: 'A small quick tap with a tight little shower for dense menus and frequent presses.',
      scale: 0.88,
      params: { sparks: 32, speed: 5, fan: 1.6, sparkSize: 1.1, twinkles: 10, twinkleSize: 1.1, rippleSize: 0.72, rippleWidth: 1.15 },
      volume: 0.7,
    },
  },
  build(fx: Fx<Params>) {
    make(fx, false);
  },
  reduced(fx: Fx<Params>) {
    make(fx, true);
  },
});
