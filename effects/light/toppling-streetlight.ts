import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { streetlightCone, streetlightPool } from '../../shapes/toppling-streetlight.ts';

export default defineEffect({
  id: 'light.toppling-streetlight',
  title: 'Toppling streetlight',
  category: 'light',
  use: 'Place at a streetlight base when a collision tips the pole to the right and sweeps its beam across the pavement.',
  find: {
    en: ['toppling streetlight beam sweeps pavement', 'falling lamp post', 'knocked down street lamp', 'swinging light on asphalt'],
    zh: ['路灯倒下光束扫过路面', '撞倒灯杆', '街灯倾倒', '灯光扫过人行道'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 2, center: [2, 1.85], extent: 2.85, extentMax: 3.85,
  kind: 'sweep', objects: ['pole', 'hood'],
  params: {
    height: { default: 4, min: 3, max: 4.8, about: 'Height of the upright lamp above the pavement.' },
    arm: { default: 1, min: 0.72, max: 1.35, about: 'Reach of the curved bracket from the pole.' },
    width: { default: 0.2, min: 0.145, max: 0.28, about: 'Width of the pole at its foot.' },
    spread: { default: 1.08, min: 0.62, max: 1.48, about: 'Radius of the light pool under the upright lamp.' },
    aim: { default: 0.12, min: -0.08, max: 0.32, about: 'Outward slope of the light before the bracket swings down.' },
    fallTime: { default: 1.22, min: 0.94, max: 1.38, about: 'Seconds until the hood strikes the road.' },
    sparks: { default: 19, min: 6, max: 38, about: 'Sparks thrown from the bulb on contact.' },
  },
  variants: {
    boulevard: { about: 'A tall amber lamp drops slowly over a broad avenue.', colors: ['#ffb035', '#934737', '#ffe989'],
      params: { height: 4.7, width: 0.22, arm: 1.3, spread: 1.4, fallTime: 1.36 }, speed: 0.8 },
    alley: { about: 'A narrow blue light cuts quickly across a back street.', colors: ['#66cbff', '#39479e', '#a6ffff'],
      params: { height: 3.15, arm: 0.77, width: 0.15, spread: 0.66, sparks: 8, fallTime: 0.98 } },
    shortCircuit: { about: 'A red emergency lamp hits hard and scatters a shower of sparks.', colors: ['#ff512d', '#872952', '#ffcf42'],
      params: { aim: 0.3, fallTime: 1.06, sparks: 38, width: 0.2 }, speed: 1.22 },
  },
  build(fx) {
    const { height, arm, width, spread, aim, fallTime, sparks } = fx.p as Record<
      'height' | 'arm' | 'width' | 'spread' | 'aim' | 'fallTime' | 'sparks', number>;
    const calm = !!fx.reduced;
    const hit = fallTime / fx.duration;
    const lean = fx.rand.range(0.005, 0.046);
    const rake = aim + fx.rand.range(-0.024, 0.024);
    const power = Math.sqrt(fx.intensity);
    const reach = Math.hypot(height, arm);
    const end = Math.atan2(height, arm) - Math.asin(0.32 / reach);
    const solid = keys([0, 0.76], [0.065, 1], [0.77, 1], [0.865, 0.58], [0.92, 0]);
    const beam = keys([0, 0.68], [0.06, 1], [hit - 0.055, 1], [hit, 0.7], [hit + 0.065, 0]);
    const angle = (u: number) => {
      const t = clamp01(u / hit);
      if (calm) return end * (0.54 + 0.46 * t * t * (3 - 2 * t));
      const bounce = clamp01((u - hit) / 0.12);
      return lean + (end - lean) * (0.14 * t + 0.86 * t * t) - 0.072 * Math.sin(Math.PI * bounce);
    };
    // Rigid rotation in the vertical plane through the hinge; the ground lies at y = 0.
    const pivot = (x: number, y: number, u: number): Vec2 => {
      const a = angle(u);
      return [x * Math.cos(a) + y * Math.sin(a), y * Math.cos(a) - x * Math.sin(a)];
    };
    const lamp = (u: number) => pivot(arm, height - 0.1, u);
    const offset = (u: number) => lamp(u)[1] * (rake - 0.43 * Math.sin(angle(u)));
    const centre = (u: number) => lamp(u)[0] + offset(u);
    const radius = (u: number) => spread * (0.23 + 0.77 * lamp(u)[1] / height) * beam(u) * power;
    const depth = (u: number) => radius(u) * 0.34;
    fx.shape(streetlightPool, {
      name: 'pool', space: 'ground', pos: u => [centre(u), 0], size: [radius, depth],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.38,
      p: { travel: centre, radius, depth },
    });
    const half = (u: number) => 0.5 * Math.abs(offset(u)) + radius(u) + 0.16 * beam(u);
    fx.shape(streetlightCone, {
      name: 'beam', pos: u => [lamp(u)[0] + offset(u) * 0.5, lamp(u)[1] * 0.5],
      size: [u => half(u) * 1.2, u => lamp(u)[1] * 0.6], color: 'primary', color2: 'secondary', color3: 'core', glow: 0.63,
      p: { offset: u => offset(u) * 0.5 / Math.max(0.001, half(u)),
        spread: u => radius(u) / Math.max(0.001, half(u)), aperture: u => 0.13 * beam(u) / Math.max(0.001, half(u)) },
    });
    fx.shape(disc, { name: 'pole', space: 'ground', size: [u => width * 2.1 * solid(u), u => width * solid(u)],
      color: 'secondary', color2: 'accent', p: { hole: -0.2, radius: 0.68, bloom: 0 } });
    // A straight shaft rolls into a quarter-circle elbow and a short horizontal arm.
    const shaft = (s: number, u: number, inset: number): Vec2 => {
      const bend = 0.45 * arm;
      if (s < 0.72) return pivot(inset, (height - bend) * s / 0.72, u);
      const a = clamp01((s - 0.72) / 0.16) * Math.PI * 0.5;
      return pivot(bend - (bend - inset) * Math.cos(a) + Math.max(0, s - 0.88) / 0.12 * (arm - bend),
        height - bend + (bend - inset) * Math.sin(a), u);
    };
    fx.ribbon({ name: 'pole', alpha: solid, path: (s, u) => shaft(s, u, 0), segments: 25, width: u => width * solid(u),
      taper: s => 1 - 0.26 * s, color: ['secondary', 'secondary', 'primary'], glow: 0 });
    fx.ribbon({ name: 'pole', alpha: solid, path: (s, u) => shaft(s, u, width * 0.16), segments: 25,
      width: u => width * 0.39 * solid(u), taper: () => 1, color: 'accent', glow: 0.1 });
    fx.ribbon({ name: 'pole', alpha: solid, path: (s, u) => pivot(0, s * 0.46, u), width: u => 1.72 * width * solid(u),
      taper: s => 1 - 0.2 * s, color: ['secondary', 'primary', 'secondary'], segments: 5 });
    fx.shape(disc, { name: 'hood', pos: u => pivot(arm, height, u), rot: u => -angle(u),
      size: [u => 0.44 * solid(u), u => 0.2 * solid(u)], p: { hole: -0.2, radius: 0.68, bloom: 0 }, color: 'secondary', color2: 'primary' });
    fx.shape(disc, { name: 'bulb', pos: lamp, rot: u => -angle(u),
      size: [u => 0.45 * beam(u), u => 0.15 * beam(u)], p: { hole: -0.2, radius: 0.59, bloom: 0.32 }, color: 'accent', color2: 'core', glow: 0.7 });
    const [x, y] = lamp(hit);
    fx.sprites({ name: 'sparks', at: fallTime, count: sparks * fx.intensity, sprite: 'spark',
      from: { shape: 'point', at: [x, y] }, flight: { from3d: { shape: 'sphere', at: [x, y, 0], r: 0.085 }, tilt: 0.27 },
      dir: 1.92, spread: 2.38, speed: calm ? [0.75, 1.7] : [2.2, 5.2], gravity: 10, drag: 2.4,
      life: [0.2, 0.47], size: [0.05, 0.085], aspect: [1.6, 3.6], sizeOver: u => 1 - u * u,
      color: ['core', 'accent', 'primary'], glow: 0.85 });
    fx.signal('impact', fallTime);
    fx.sound('hit', { at: fallTime, volume: 0.7 });
    fx.feel({ at: fallTime, shake: 0.2 });
  },
});
