import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { whirlpoolRipples, whirlpoolShadow } from '../../shapes/whirlpool-shadow.ts';

type Controls = 'radius' | 'arms' | 'twist' | 'spin' | 'eye' | 'drift' | 'tear' | 'ripples' | 'spray' | 'mist';

// Four seconds: a whole number of drawings in toon (60 at 15 fps) and pixel (48 at 12 fps), so the loop steps cleanly.
const PERIOD = 4;
// Release time on stop(): the swirl slows, the spray falls away and the shadow shrinks shut.
const RELEASE = 0.85;
// Fraction of the shadow quad occupied by the dark body, leaving room for the torn rim and frayed wisps.
const DISC = 0.80;

/**
 * Shared builder for the full-motion drift and its calm reduced-motion counterpart.
 * On the water floor (`space: 'ground'`), a dark whirlpool shadow with a torn rim, a soft penumbra and a
 * dense umbra drifts along a slow closed meander while its spiral arms turn into a sinking eye; broken bright
 * water ripple crests spiral inward around it; droplets leap off the surface behind orbit, pull and gravity;
 * and low mist puffs curl inward over the water. On stop() every standing part shrinks shut cleanly.
 */
function make(fx: Fx<Controls>, calm: boolean): void {
  const { radius, arms, twist, eye, drift, tear, ripples, spray, mist } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const quad = R / DISC;
  // Whole turns per loop so the spiral closes; reduced motion holds the currents steady.
  const spin = calm ? 0 : Math.round(fx.p.spin);
  const omega = (TAU * spin) / PERIOD;
  const phase = fx.rand.next();
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const light = fx.look.backdrop === 'light';
  // Over a light backdrop the shadow keeps a deeper tint and fuller hue so it still reads dark and recolourable.
  const penTint = light ? (flat ? 0.66 : 0.6) : flat ? 0.46 : 0.44;
  const umbTint = light ? 0.5 : 0.28;
  const penChroma = light ? 0.9 : flat ? 0.82 : 0.78;
  const umbChroma = light ? 0.9 : flat ? 0.82 : 0.78;
  const motion = calm ? 0.18 : 1;
  const driftAmp = drift * k * motion;
  // The whole shadow drifts along a slow meandering loop that closes each period.
  const cx = (u: number): number => driftAmp * Math.cos(TAU * u + 0.7);
  const cy = (u: number): number => driftAmp * 0.4 * Math.sin(TAU * u + 0.7);
  const center = (u: number): [number, number] => [cx(u), cy(u)];
  const yaw = (u: number): number => 0.14 * Math.sin(TAU * u + 1.8);
  // On stop() the standing parts shrink shut cleanly, leaving nothing behind in the flat themes.
  const closeSize = (e: number): number => Math.max(0, 1 - 1.1 * e) ** 1.7;
  const marks = Math.max(2, Math.round(arms));

  // ---- 1. Penumbra: the wider, softer veil of the drifting dark whirlpool shadow.
  fx.shape(whirlpoolShadow, {
    name: 'shadow', space: 'ground',
    pos: center, rot: yaw, size: quad * 1.16,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: {
      radius: DISC, arms: marks, twist, spin, turn: 1, phase, eye, tear, bank: 0,
      density: flat ? 1 : 0.55, tint: penTint, chroma: penChroma,
    },
    close: { size: closeSize },
  });

  // ---- 2. Umbra: the dense dark spiral body and its sinking funnel eye.
  fx.shape(whirlpoolShadow, {
    name: 'shadow', space: 'ground',
    pos: center, rot: yaw, size: quad * 0.94,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: {
      radius: DISC, arms: marks, twist, spin, turn: 1, phase, eye, tear, bank: 1,
      density: 1, tint: umbTint, chroma: umbChroma,
    },
    close: { size: closeSize },
  });

  // ---- 3. Ripples: broken bright water crests spiralling inward around the eye, drifting with the shadow.
  if (ripples > 0) {
    fx.shape(whirlpoolRipples, {
      name: 'ripples', space: 'ground',
      pos: center, rot: yaw, size: quad * 1.02,
      color: 'accent', color2: 'core', color3: 'primary',
      glow: soft ? 0.34 : 0, alpha: 1,
      p: {
        radius: DISC, arms: marks, twist, spin, turn: 1, phase, eye,
        width: 0.11 + 0.1 * ripples, breakup: 0.82, density: soft ? 0.62 + 0.3 * ripples : 1,
      },
      close: { size: closeSize },
    });
  }

  // ---- 4. Spray: droplets lifted off the surface in 3D, spiralling inward and falling back under gravity.
  if (spray > 0) {
    fx.field({
      name: 'spray', sprite: 'mote', space: 'ground',
      rate: spray * fx.intensity * (calm ? 0.5 : 1), life: [4 / 6, 1],
      from3d: { shape: 'box', at: [0, 0, 0.05], w: 1.7 * R, h: 1.7 * R, d: 0.08 },
      tilt: 1.18, spread: 0.85, speed: [1.2 * k, 2.7 * k],
      gravityZ: -3.6, drag: 0.45, dragZ: 0.4,
      orbit: calm ? [0.2, 0.4] : [omega * 0.85, omega * 1.3],
      pull: { to: [0, 0], over: (u) => u ** 1.5 },
      rot: 'velocity', aspect: [1.3, 2.1],
      size: [0.062 * k, 0.125 * k],
      sizeOver: keys([0, 0.2], [0.55, 1], [0.72, 0.85], [1, 0]),
      alphaOver: fade(0.08, 0.3),
      color: ['primary', 'core', 'accent'],
      glow: soft ? 0.8 : 0,
      close: { size: keys([0, 1], [0.3, 0]) },
    });
  }

  // ---- 5. Mist: low puffs of spray-mist born over the water, curling inward and lifting gently.
  if (mist > 0) {
    fx.field({
      name: 'mist', sprite: 'puff', space: 'ground',
      rate: mist * (flat ? 1.6 : 4.2) * fx.intensity * (calm ? 0.5 : 1), life: [2, 4],
      from3d: { shape: 'box', at: [0, 0, 0.16], w: 1.85 * R, h: 1.85 * R, d: 0.36 },
      tilt: 0.3, spread: 0.7, speed: [0.07 * k, 0.24 * k],
      gravityZ: 0.1, drag: 0.32, dragZ: 0.45,
      orbit: calm ? [0.14, 0.3] : [omega * 0.7, omega * 1.05],
      pull: { to: [0, 0], over: (u) => u ** 1.2 },
      size: flat ? [0.1 * k, 0.22 * k] : [0.22 * k, 0.5 * k],
      sizeOver: keys([0, 0.16], [0.32, 0.88], [0.7, 0.86], [1, 0]),
      alphaOver: keys([0, 0], [0.16, 0.85], [0.66, 0.65], [1, 0]),
      alpha: soft ? 0.46 : 1,
      flow: { strength: 0.2 * mist * (calm ? 0.25 : 1), scale: 0.85, scroll: 0.5, z: 0.05 },
      color: ['secondary', 'primary', 'accent'],
      glow: soft ? 0.12 : 0,
      close: { size: keys([0, 1], [0.3, 0]) },
    });
  }

  fx.sound('water', { loop: true, volume: 0.32, pitch: 0.68 });
  fx.sound('sweep', { volume: 0.16, pitch: 0.58 });
}

export default defineEffect({
  id: 'water.dark-whirlpool-shadow',
  title: 'Dark whirlpool shadow on water',
  category: 'water',
  kind: 'shadow',
  objects: [],
  use: 'Place on a water surface to show a dark whirlpool-shaped shadow drifting over the water, stirring ripples, spray and low mist.',
  find: {
    en: [
      'drifting dark whirlpool water shadow', 'dark whirlpool shadow on water', 'swirling shadow on the water surface',
      'drifting vortex shade over a pond', 'whirlpool silhouette shadow', 'dark eddy shadow on the sea',
    ],
    zh: ['漂移的深色水漩涡阴影', '水面漩涡暗影', '移动的漩涡水影', '池面涡流阴影', '水面暗漩涡'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.25,
  extent: 2.5,
  // At radius 2, the torn penumbra reaches about 2.55 units and the drift carries it nearly 1.15 further.
  extentMax: 4.1,
  elemental: true,
  params: {
    radius: { default: 1.3, min: 0.75, max: 2, about: 'Half-size of the dark whirlpool shadow on the water, in units.' },
    arms: { default: 4, min: 2, max: 7, about: 'Number of spiral arms winding into the shadow eye; rounded to a whole number.' },
    twist: { default: 5.5, min: 2.4, max: 9.5, about: 'How tightly the shadow arms and ripples wind inward: 2.4 is wide open, 9.5 is a tight coil.' },
    spin: { default: 1, min: -2, max: 2, about: 'Whole turns the outer swirl makes per loop; negative turns the other way, 0 holds it steady.' },
    eye: { default: 0.26, min: 0.12, max: 0.44, about: 'Width of the dark sinking funnel eye, as a share of the shadow radius.' },
    drift: { default: 0.7, min: 0.15, max: 1.15, about: 'Distance the shadow drifts to either side along its meander, in units.' },
    tear: { default: 0.62, min: 0.15, max: 1, about: 'How ragged and frayed the shadow rim and its wisps are.' },
    ripples: { default: 1, min: 0, max: 1.8, about: 'Thickness and weight of the bright spiral water crests around the eye; 0 for none.' },
    spray: { default: 18, min: 0, max: 36, about: 'Droplets of spray leaping off the swirl per second; 0 for none.' },
    mist: { default: 0.8, min: 0, max: 1.5, about: 'Weight of the low mist puffs curling over the water; 0 for none.' },
  },
  variants: {
    maelstrom: {
      about: 'A wide deep-sea maelstrom shadow with six tight arms, fast spin and heavy rim spray.',
      colors: ['#168aad', '#062c43', '#90f1ef'],
      speed: 1.2,
      params: { radius: 1.75, arms: 6, twist: 8.2, spin: 2, eye: 0.32, drift: 0.78, tear: 0.8, ripples: 1.5, spray: 30, mist: 1.2 },
    },
    shallow: {
      about: 'A small pale ring shadow drifting over shallow sunlit water with barely any spray.',
      colors: ['#38c6d9', '#145873', '#d0fbff'],
      speed: 0.85,
      params: { radius: 0.92, arms: 3, twist: 3.4, spin: 1, eye: 0.15, drift: 0.38, tear: 0.3, ripples: 0.7, spray: 6, mist: 0.25 },
    },
    inkWell: {
      about: 'A deep indigo ink-dark vortex shade rolling slowly with heavy curling mist.',
      colors: ['#8d7cff', '#3a2a8a', '#e2d6ff'],
      speed: 0.78,
      params: { radius: 1.45, arms: 5, twist: 7.4, spin: 1, eye: 0.38, drift: 0.32, tear: 0.88, ripples: 0.9, spray: 10, mist: 1.2 },
    },
    gale: {
      about: 'A fast wind-driven whirlpool shadow racing across the water, throwing up thick spray and broken crests.',
      speed: 1.45,
      params: { radius: 1.15, arms: 3, twist: 4.2, spin: 2, eye: 0.2, drift: 0.95, tear: 0.95, ripples: 1.65, spray: 34, mist: 0.5 },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
