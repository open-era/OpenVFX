import { defineEffect, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { reefPool, sunShaft, waveLens } from '../../shapes/underwater-sunbeam.ts';

// The beam stands in space: the fan of rays is a fixed upright plane turned slightly into depth, the
// refracting ripple lens leans back over the water surface behind the top of the shaft, and the caustic
// pool tilts forward near the seabed in front of its base. A plane's normal in the floor view's
// (right, up, depth) axes from its yaw about the vertical and its lean back from upright.
function plane(yaw: number, lean: number): Vec3 {
  const c = Math.cos(lean);
  return [Math.sin(yaw) * c, Math.sin(lean), Math.cos(yaw) * c];
}

function cast(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { sway, span, fan, reach, flecks, ripple, shadow } = fx.p as Record<'sway' | 'span' | 'fan' | 'reach' | 'flecks' | 'ripple' | 'shadow', number>;
  const size = reach * Math.sqrt(fx.intensity);
  const start = Math.PI * 0.25;
  const motion = calm ? 0.16 : 1;
  const phase = (u: number) => start + Math.PI * 2 * u;
  const drift = (u: number) => -0.15 + motion * sway * Math.sin(phase(u));
  const close = { size: keys([0, 1], [0.2, 0.89], [0.78, 0]) };
  const flat = fx.look.solid > 0;
  // 2D hosts ignore z and facing, so the flat drawing keeps its exact place, size, colour and release.
  fx.shape(sunShaft, {
    name: 'rays', dur: 6, size, color: 'primary', color2: 'accent', color3: 'secondary',
    glow: flat ? 0 : 0.56, pos: [0, 0, 0] as Vec3, facing: plane(-0.30, 0.16),
    p: { phase, drift, width: span, fan, motion }, close,
  });
  fx.shape(reefPool, {
    name: 'caustics', dur: 6, size, color: 'primary', color2: 'secondary', color3: 'accent',
    glow: flat ? 0 : 0.32, pos: [0, 0, 0.06] as Vec3, facing: plane(0.34, 0.30),
    p: { phase, drift, width: span, motion, shadow }, close,
  });
  fx.shape(waveLens, {
    name: 'ripples', dur: 6, size, color: 'accent', color2: 'core', color3: 'primary',
    glow: flat ? 0 : 0.68, pos: [0, 0, 0.26] as Vec3, facing: plane(-0.30, 0.52),
    p: { phase, motion, width: ripple }, close,
  });
  fx.sprites({
    name: 'plankton', sprite: 'mote', rate: flecks * fx.intensity, life: [1.1, 2],
    gravity: -0.058 * size * motion,
    speed: [0.18 * size * motion, 0.46 * size * motion], drag: 0.42, size: [size * 0.015, size * 0.033],
    // The motes hang through the depth of the beam, spreading a little wider as each drifts.
    depthOffset: (p) => (p.r[3] - 0.5) * size * (0.34 + 0.22 * p.u),
    sizeOver: keys([0, 0], [0.18, 0], [0.48, 1], [0.72, 0.76], [1, 0]),
    color: ['secondary', 'accent', 'core'], glow: 0.6, close: { size: keys([0, 1], [0.32, 0]) },
  });
  fx.sound('hum' as Parameters<typeof fx.sound>[0], { loop: true, volume: 0.12, pitch: 0.75 });
}

export default defineEffect({
  id: 'light.underwater-sunbeam',
  title: 'Swaying underwater sunbeam',
  category: 'light',
  use: 'Place the centre of the shaft halfway between a rippling water surface and the sunlit seabed.',
  find: {
    en: ['underwater sunbeam swaying', 'sun shafts underwater', 'ocean light rays', 'dappled light on the seabed', 'submerged god rays'],
    zh: ['水下摇曳的阳光', '海底光束', '水下丁达尔光', '海面折射光斑'],
  },
  events: [],
  timing: 'loop', duration: 6, release: 0.72,
  extent: 3.2, extentMax: 4.4, kind: 'lightcast', objects: [],
  params: {
    sway: { default: 0.24, min: 0.06, max: 0.33, about: 'Sideways travel of the light at the seabed.' },
    span: { default: 0.92, min: 0.48, max: 1.12, about: 'Width of the shaft and its pool of light.' },
    fan: { default: 0.92, min: 0.48, max: 1.18, about: 'How much the rays diverge below the surface.' },
    reach: { default: 3.2, min: 2, max: 4.4, about: 'Half the illuminated depth in world units.' },
    flecks: { default: 17, min: 6, max: 32, about: 'Suspended plankton lit per second.' },
    ripple: { default: 0.94, min: 0.5, max: 1.36, about: 'Breadth of the refracting wave crests.' },
    shadow: { default: 0, min: 0, max: 1, about: 'Strength of branching coral shadows in the light pool, 0 for none.' },
  },
  variants: {
    coralShadows: {
      about: 'A wide shallow patch of turquoise light reveals swaying coral shadows on the sand.',
      colors: ['#40dfcf', '#107995', '#c5ffda'], params: { shadow: 1, span: 1.12, fan: 1.13, sway: 0.19 },
      stretch: [1.14, 0.94],
    },
    blueHole: {
      about: 'A narrow blue shaft penetrates deep, still water with no visible bottom.',
      colors: ['#439bed', '#3558b7', '#84ddff'], params: { span: 0.58, fan: 0.54, ripple: 0.61, sway: 0.09 },
      parts: { caustics: { off: true } }, speed: 0.67,
    },
    sunset: {
      about: 'A broad golden fan catches a dense cloud of plankton in choppy shallows.',
      colors: ['#ffbe57', '#ee735b', '#fff4ad'], params: { flecks: 31, ripple: 1.32, sway: 0.32, fan: 1.16 }, speed: 1.28,
    },
    thermocline: {
      about: 'Sun shafts cross a broad shimmering layer deep below the surface, bending at the cold thermocline.',
      colors: ['#ffe5a3', '#123a7a', '#3fe0e8'],
      params: { span: 0.82, fan: 0.8, sway: 0.16, ripple: 1.36, flecks: 12 },
      parts: {
        ripples: { size: 0.62, stretch: [1.4, 0.86], colors: ['#d9fdff', '#5ae9f2', '#ffffff'], glow: 1.75, brightness: 1.18 },
        caustics: { colors: ['#2a8fd6', '#0d3765', '#9ff0ff'] },
      },
      speed: 0.8,
    },
    streetlampPillar: {
      about: 'A tall column of warm amber lamp light sways above a streetlamp, wrapped in drifting mist motes.',
      colors: ['#ffd27a', '#ff9b3d', '#fff3cf'],
      params: { span: 0.68, fan: 0.58, sway: 0.29, flecks: 28, ripple: 0.9 },
      parts: {
        caustics: { off: true },
        ripples: { off: true },
        rays: { glow: 1.25 },
        plankton: { size: 1.5, opacity: 0.92, glow: 1.35, colors: ['#fff1c9', '#ffc570', '#ffe6b0'] },
      },
      speed: 0.82,
    },
  },
  build(fx) { cast(fx, false); },
  reduced(fx) { cast(fx, true); },
});
