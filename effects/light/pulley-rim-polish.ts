import { defineEffect } from '../../core/index.ts';
import { burnishedTrack, laidRope, pulleyBodyMesh, pulleyHubMesh, woodenSheave } from '../../shapes/pulley-rim-polish.ts';

const WHEEL_HEIGHT = 1.52;
const WHEEL_INSET = WHEEL_HEIGHT * (2 - Math.sqrt(3));

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'light.pulley-rim-polish',
  title: 'Rope polishes a wooden pulley',
  category: 'light',
  use: 'Place at the axle as a taut hauling rope rubs a glossy track into the wooden rim.',
  find: {
    en: ['rope polishes wooden pulley rim', 'burnished wood sheave', 'hoist rope friction shine', 'tackle wheel wear', 'glossy rubbed groove'],
    zh: ['绳索磨亮木滑轮边缘', '木轮绳槽抛光', '滑轮摩擦反光', '吊索磨痕'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 2, extent: 1.77, center: [0, WHEEL_HEIGHT], extentMax: 2.25,
  kind: 'sweep', objects: ['wheel', 'rope'],
  params: {
    radius: { default: 1.2, min: 0.85, max: 1.55, about: 'Outer radius of the wooden wheel in units.' },
    cord: { default: 0.071, min: 0.047, max: 0.103, about: 'Thickness of the hauling rope relative to the wheel.' },
    twists: { default: 22, min: 14, max: 30, about: 'Number of turns in a full circumference of laid rope.' },
    hub: { default: 0.158, min: 0.11, max: 0.217, about: 'Radius of the slotted axle cap in wheel coordinates.' },
    pull: { default: 2.4, min: 1.2, max: 3.8, about: 'Radians of wheel travel during the pull.' },
    width: { default: 0.043, min: 0.025, max: 0.054, about: 'Half width of the glossy ribbon worn into the rim.' },
    polish: { default: 1.05, min: 0.5, max: 1.55, about: 'Strength of the reflection on the worn wood.' },
  },
  variants: {
    oak: { about: 'A broad amber oak wheel with a coarse hemp line for a heavy hoist.',
      colors: ['#cc8140', '#652c19', '#edbf77', '#fff8da'], params: { radius: 1.47, twists: 15, cord: 0.099, hub: 0.21 }, speed: 0.8 },
    spindle: { about: 'A small fast spindle with a thin cord and a fine polished edge.',
      params: { radius: 0.87, cord: 0.05, hub: 0.117, width: 0.028, pull: 3.7 }, speed: 1.25 },
    lacquer: { about: 'A bright wide streak on dark red lacquer under a tightly wound line.',
      colors: ['#ab3625', '#40182a', '#f2a545', '#fff7c9'], params: { width: 0.054, polish: 1.55, twists: 28, pull: 1.55 } },
  },
  build(fx) {
    const { radius, cord, twists, hub, pull, width, polish } = fx.p as Record<'radius' | 'cord' | 'twists' | 'hub' | 'pull' | 'width' | 'polish', number>;
    const phase = fx.rand.angle();
    const start = fx.rand.range(-0.53, 0.53);
    const scale = radius / 0.702 * Math.sqrt(fx.intensity);
    const size = (u: number) => scale * smooth(u / 0.13) * smooth((0.94 - u) / 0.18);
    const slide = (u: number) => smooth((u - 0.09) / 0.65);
    const move = (u: number) => pull * slide(u) * (fx.reduced ? 0.16 : 1);
    const front = (u: number) => (2.92 + 0.34 * pull) * slide(u);
    const flat = fx.look.solid > 0;
    const frontZ = (u: number) => 0.14 * size(u) - WHEEL_INSET;
    const backZ = (u: number) => -0.14 * size(u) - WHEEL_INSET;
    // Grooved 3D wooden sheave body and raised axle hub behind/through the front grain face.
    fx.mesh({
      name: 'wheel', pos: [0, WHEEL_INSET, WHEEL_HEIGHT], rot: 0, tilt: 0, variation: 0,
      size, color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.45, emissive: flat ? 0.04 : 0.12,
      geometry: pulleyBodyMesh, fallback: 'none',
    });
    fx.mesh({
      name: 'wheel', pos: [0, WHEEL_INSET, WHEEL_HEIGHT], rot: 0, tilt: 0, variation: 0,
      size: u => size(u) * hub, color: 'accent', color2: 'secondary', color3: 'core', rim: 0.55, emissive: flat ? 0.04 : 0.14,
      geometry: pulleyHubMesh, fallback: 'none',
    });
    fx.shape(woodenSheave, { name: 'wheel', pos: u => [0, WHEEL_HEIGHT, backZ(u)], facing: 'upright', size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { turn: u => start + move(u), phase, hub } });
    fx.shape(woodenSheave, { name: 'wheel', pos: u => [0, WHEEL_HEIGHT, frontZ(u)], facing: 'upright', size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { turn: u => start + move(u), phase, hub } });
    // Laid rope runs inside the grooved wheel channel on two close depth planes for thickness from 45°.
    for (const off of [-0.025, 0.025]) {
      fx.shape(laidRope, { name: 'rope', pos: u => [0, WHEEL_HEIGHT, off * size(u) - WHEEL_INSET], facing: 'upright', size, color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
        p: { travel: u => (0.674 + 0.55 * cord) * (move(u) * 1.18 + start), radius: cord, lays: twists } });
    }
    fx.shape(burnishedTrack, { name: 'polish', pos: u => [0, WHEEL_HEIGHT, 0.15 * size(u) - WHEEL_INSET], facing: 'upright', size, color: 'core', color2: 'primary', color3: 'accent', glow: 0.22,
      p: { front, width, shine: polish } });
    // A reflection crosses the freshly rubbed edge, then leaves the polished track behind.
    const shineSize = (u: number) => size(0.21 + 0.59 * u) * smooth(u / 0.29) * smooth((1 - u) / 0.27);
    for (const axis of [0.28, 0.28 + Math.PI / 2]) {
      fx.ribbon({ name: 'glint', at: 0.42, dur: 1.18, color: ['primary', 'core', 'core', 'primary'], glow: 0.38,
        path: (s, u) => {
          const t = 0.21 + 0.59 * u;
          const a = front(t) - 1.56;
          const ray = (2 * s - 1) * (axis < 1 ? 0.2 : 0.26) * shineSize(u);
          return [size(t) * 0.593 * Math.sin(a) + ray * Math.cos(axis), WHEEL_HEIGHT + size(t) * 0.593 * Math.cos(a) + ray * Math.sin(axis), 0.165 * size(t) - WHEEL_INSET];
        },
        width: u => shineSize(u) * (0.051 + width * 1.6),
        taper: s => (1 - Math.abs(2 * s - 1)) ** 1.55,
      });
    }
    fx.sound('hit', { at: 0.23, pitch: 0.72, volume: 0.21 });
  },
});
