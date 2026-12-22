import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { orbitBeacon, orbitCrescent, orbitNight } from '../../shapes/crescent-orbit.ts';

type Params = 'radius' | 'tilt' | 'planetSize' | 'phase' | 'trackWidth' | 'starSize' | 'inclination' | 'haze';

function draw(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const offset = fx.rand.range(-0.45, 0.45);
  const angle = (u: number) => offset + (calm ? 0.08 * Math.sin(TAU * u) : TAU * u);
  const c = Math.cos(p.inclination);
  const s = Math.sin(p.inclination);
  // Reserve room for both bodies even when a take pairs a large planet with a tight orbit.
  const radius = p.radius === 0 ? 0 : p.planetSize + 0.65 * p.starSize + p.radius;
  const depthSpan = Math.sqrt(Math.max(0.05, 1 - p.tilt * p.tilt));
  const point = (a: number): [number, number, number] => {
    const x = k * radius * Math.cos(a);
    const y = k * radius * p.tilt * Math.sin(a);
    const z = -k * radius * depthSpan * Math.sin(a);
    return [x * c - y * s, x * s + y * c, z];
  };
  const pos = (u: number) => point(angle(u));
  const close = { size: keys([0, 1], [0.18, 1.04], [0.76, 0], [1, 0]) };
  const depth = (u: number) => Math.sin(angle(u));
  const size = (u: number) => k * p.planetSize * (1 - 0.13 * depth(u)) / 0.68;
  const facing = (u: number) => p.radius === 0 ? p.inclination :
    p.inclination + Math.atan2(p.tilt * depth(u), Math.cos(angle(u)));

  if (p.radius > 0) {
    fx.ribbon({
      name: 'orbit', path: (t, u) => point(angle(u) + TAU * t), segments: 80,
      width: k * p.trackWidth, taper: t => 0.65 + 0.86 * t ** 4,
      color: ['secondary', 'primary', 'accent', 'core'], glow: 0.26,
      close: {
        size: keys([0, 1], [0.52, 0], [1, 0]),
        alpha: keys([0, 1], [0.32, 1], [0.52, 0], [1, 0]),
      },
    });
  }
  fx.shape(orbitBeacon, {
    name: 'star', facing: 'camera', size: u => k * p.starSize * (1 + (calm ? 0.035 : 0.14) * Math.sin(TAU * 2 * u)),
    color: 'accent', color2: 'core', rot: p.inclination * 0.5, glow: 0.62,
    close: { size: keys([0, 1], [0.4, 1.12], [0.86, 0], [1, 0]) },
  });
  fx.shape(orbitNight, {
    name: 'planet', facing: 'camera', pos, size, rot: -0.28, color: 'secondary', color2: 'primary', glow: 0,
    p: { turn: u => calm ? offset : offset + TAU * u }, close,
  });
  fx.shape(orbitCrescent, {
    name: 'crescent', facing: 'camera', pos, size, rot: facing, color: 'primary', color2: 'accent', color3: 'core',
    p: { phase: u => p.phase * (1 + 0.09 * depth(u)), haze: p.haze }, glow: 0.44, close,
  });
  fx.sound('sparkle', { volume: 0.32, pitch: 0.86 });
  fx.sound('charge', { loop: true, volume: 0.09, pitch: 0.64 });
  fx.sound('whoosh', { when: 'stop', volume: 0.21, pitch: 1.32 });
}

export default defineEffect({
  id: 'cosmic.crescent-orbit',
  title: 'Orbiting planet crescent glow',
  category: 'cosmic',
  use: 'Place the star at the centre of a sky map or magical focus to send a crescent planet around it.',
  find: {
    en: ['orbiting planet crescent glow', 'sunlit orbital planet', 'crescent moon orbit', 'glowing planetary limb', 'satellite around star'],
    zh: ['行星公转', '新月辉光', '环绕恒星', '行星弧光', '发光月牙'],
  },
  kind: 'orbit', objects: ['planet', 'star'], events: ['objective', 'charge.gather'],
  timing: 'loop', duration: 5, release: 0.64, elemental: true,
  extent: 2.35, extentMax: 3.15,
  params: {
    radius: { default: 0.56, min: 0, max: 0.82, about: 'Extra space between the two bodies along the long axis in units; 0 pins the crescent in place with no orbit line.' },
    tilt: { default: 0.59, min: 0.42, max: 0.92, about: 'Minor axis as a fraction of the long axis of the orbit.' },
    planetSize: { default: 0.59, min: 0.34, max: 0.82, about: 'Radius of the planet in units at the side of the orbit.' },
    phase: { default: 0.48, min: 0.25, max: 0.69, about: 'Width of the sunlit crescent as a share of the radius.' },
    trackWidth: { default: 0.085, min: 0.05, max: 0.14, about: 'Width of the orbit line before it tapers away.' },
    starSize: { default: 0.36, min: 0.21, max: 0.56, about: 'Reach of the guiding star’s rays in units.' },
    inclination: { default: 0.32, min: -0.78, max: 0.88, about: 'Angle of the orbital plane in radians, or of the stationary mark.' },
    haze: { default: 0.21, min: 0.09, max: 0.31, about: 'Reach of the soft light beyond the sunlit limb.' },
  },
  variants: {
    barkMark: {
      about: 'Place a tiny stationary amber crescent over tree bark to mark a hidden trail.',
      scale: 0.86, colors: { primary: '#c34b12', secondary: '#873213', accent: '#ff941e', core: '#ffbe39' },
      params: { radius: 0, planetSize: 0.82, inclination: -0.46, phase: 0.64, haze: 0.26 },
      parts: { star: { off: true }, planet: { off: true } },
    },
    iceMoon: {
      about: 'A small pale satellite traces a high, nearly circular blue orbit.',
      colors: ['#69dcff', '#304caa', '#b6fdff', '#f5ffff'], speed: 0.76,
      params: { tilt: 0.88, planetSize: 0.41, trackWidth: 0.083, phase: 0.36 },
    },
    emberGiant: {
      about: 'A broad copper giant sweeps low past a red star on a descending path.',
      colors: ['#ff7631', '#97234e', '#ffb72a', '#ffedbb'],
      params: { planetSize: 0.81, phase: 0.66, inclination: -0.52, tilt: 0.46, starSize: 0.46 },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
