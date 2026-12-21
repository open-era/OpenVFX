import { defineEffect, keys, ramp } from '../../core/index.ts';
import { burningSlip, sealGleam } from '../../shapes/paper-charm-burn.ts';

type Dial = 'radius' | 'span' | 'tilt' | 'burnTime' | 'heat' | 'count' | 'spread' | 'gleam';

export default defineEffect({
  id: 'arcane.paper-charm-burn', title: 'Paper charm burns into light', category: 'arcane',
  use: 'Centre on a ward as its spell is spent and the inscribed paper burns from the hem to the seal.',
  find: {
    en: ['paper charm burns into light', 'paper talisman burning away', 'ofuda dissolves into sparks', 'spell tag consumed by magical fire'],
    zh: ['纸符燃烧化光', '符纸烧成光点', '护身符燃尽', '灵符化作火花'],
  },
  events: ['spell.cast'], elemental: true, timing: 'once', duration: 2,
  extent: 2.16, extentMax: 2.94, center: [0, 0.28], kind: 'flame', objects: ['charm'],
  params: {
    radius: { default: 1.64, min: 1.22, max: 1.94, about: 'Half-height of the paper including room for its glowing edge.' },
    span: { default: 0.32, min: 0.22, max: 0.46, about: 'Half-width of the slip relative to its radius.' },
    tilt: { default: 0.16, min: -0.38, max: 0.42, about: 'Sideways lean of the upper seal relative to the hem.' },
    burnTime: { default: 1.4, min: 1.02, max: 1.52, about: 'Seconds for the flame to pass from below the hem through the seal.' },
    heat: { default: 0.115, min: 0.06, max: 0.19, about: 'Depth of the curling flame tips relative to the slip radius.' },
    count: { default: 5, min: 2, max: 9, about: 'Light flecks cast off by each strip of burning paper.' },
    spread: { default: 1.65, min: 0.74, max: 2.6, about: 'Outward speed of the flecks in units per second.' },
    gleam: { default: 0.96, min: 0.55, max: 1.34, about: 'Reach of the four rays released by the seal.' },
  },
  variants: {
    sunWard: { about: 'A broad vermilion ward flashes into a shower of gold.', colors: ['#e54818', '#76153a', '#ffce60', '#fff3cf'],
      params: { span: 0.44, burnTime: 1.08, count: 8, spread: 2.43, gleam: 1.3 } },
    spiritSlip: { about: 'A slender violet charm burns slowly with cool pale sparks.', colors: ['#8756ff', '#351663', '#83eaff', '#edfbff'],
      params: { span: 0.225, tilt: -0.29, heat: 0.067, burnTime: 1.52, count: 3, spread: 0.95 } },
    pocketSeal: { about: 'A small upright seal gives a rapid green flicker when a minor spell expires.',
      colors: ['#26ba79', '#113851', '#dafa80'], speed: 1.35, params: { radius: 1.23, tilt: 0.01, count: 3, gleam: 0.57, heat: 0.18 } },
  },
  build(fx) {
    const { radius, span, tilt, burnTime, heat, count, spread, gleam } = fx.p as Record<Dial, number>;
    const motion = fx.reduced ? 0.38 : 1;
    const lean = tilt + fx.rand.range(-0.048, 0.048);
    const bend = fx.rand.range(0.021, 0.061) * motion;
    const weight = Math.sqrt(fx.intensity);
    const shared = { span, tilt: lean, bend, heat, grain: fx.rand.range(0, 14), front: ramp(-1.37, 1.25) };
    fx.shape(burningSlip, { name: 'charm', size: radius * 1.32, dur: burnTime, glow: 0,
      color: 'primary', color2: 'secondary', color3: 'accent', p: shared });
    fx.shape(burningSlip, { name: 'flame', size: radius * 1.32, dur: burnTime, glow: 0.78,
      color: 'primary', color2: 'accent', color3: 'core', p: { ...shared, fire: 1 } });

    // Sample the same tilted centreline as the shader, before the sparks become free particles.
    const axis = (y: number) => radius * (bend * Math.sin(4 * y + 0.3) - lean * y);
    const ignition = (y: number) => burnTime * (y + 1.37) / 2.62;
    for (let i = 0; i < 10; i++) {
      const h = -0.8 + 0.17 * i;
      const x = axis(h), y = radius * h, w = span * radius * 0.94;
      const size = weight * (fx.look.edge > 0.2 ? 0.112 : 0.067);
      fx.sprites({ name: 'flecks', at: ignition(h), emit: burnTime * 0.055, count: count * fx.intensity,
        sprite: i % 3 === 0 ? 'flare' : 'diamond', from: { shape: 'line', from: [x - w, y], to: [x + w, y] },
        life: [0.3, 0.55], dir: -Math.PI / 2, spread: 4.7, speed: [0.35 * spread * motion, spread * motion],
        drag: 2, gravity: -2.85 * motion, spin: [-4 * motion, 4 * motion], size: [size * 0.52, size * 1.25],
        sizeOver: keys([0, 0.4], [0.18, 1], [0.52, 0.74], [1, 0]), alphaOver: u => 1 - u * u,
        color: ['core', 'accent', 'primary', 'secondary'], glow: 0.86 });
    }
    const at = ignition(0.65);
    const pos: [number, number] = [axis(0.73), radius * 0.73];
    const flash = gleam * weight * (fx.reduced ? 0.58 : 1);
    fx.sprites({ name: 'sealSparks', at: ignition(0.74), sprite: 'spark', count: count * 2 * fx.intensity,
      from: { shape: 'ring', at: pos, r: 0.16 * radius }, life: [0.32, 0.52],
      speed: [spread * 0.84 * motion, spread * 1.53 * motion], gravity: -0.64 * motion, drag: 3.3,
      size: [0.036 * weight, 0.072 * weight], aspect: [1.7, 3.5], sizeOver: u => 1 - u * u,
      color: ['core', 'accent', 'primary'], alphaOver: u => 1 - u, glow: 0.85 });
    fx.shape(sealGleam, { name: 'rays', pos, at, dur: 0.74, rot: lean * 0.46,
      size: keys([0, 0], [0.21, flash * 1.17], [0.49, flash * 0.79], [1, 0]), glow: 0.88,
      color: 'primary', color2: 'accent', color3: 'core', p: { waist: ramp(0.34, 0.13) } });
    fx.light({ name: 'rays', pos, at, dur: 0.55, color: 'accent', radius: gleam * 1.4,
      intensity: keys([0, 0], [0.22, flash], [1, 0]) });
    fx.sound('whoosh', { at: ignition(-0.82), volume: 0.42, pitch: 1.34 });
    fx.sound('hit', { at: ignition(0.74), volume: 0.18, pitch: 1.85 });
  },
});
