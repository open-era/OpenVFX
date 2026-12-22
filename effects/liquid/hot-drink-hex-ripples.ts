import { defineEffect, ease, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { teacup, teacupSolid, infusion, infusionSolid, teaWave, teaWaveSolid, teaVapour } from '../../shapes/hot-drink-hex-ripples.ts';

type Params = 'radius' | 'depth' | 'tilt' | 'handle' | 'count' | 'slowing' | 'breadth' | 'angle' | 'height' | 'curl';

function buildCup(fx: Fx<Params>, calm: boolean): void {
  const { radius, depth, tilt, handle, count, slowing, breadth, angle, height, curl } = fx.p;
  const size = radius * Math.sqrt(fx.intensity);
  const close = { size: ramp(1, 0, ease.outCubic) };
  const phase = 0.24;
  const n = Math.round(count);
  const drinkZ = Math.max(0.18, depth - 0.085);
  const drinkSolid = infusionSolid(drinkZ);
  const cupSolid = teacupSolid(depth, handle);
  const waveSolid = teaWaveSolid(breadth * 2.4);

  fx.mesh({
    name: 'cup', geometry: cupSolid, size, close,
    color: 'primary', color2: 'secondary', color3: 'core', emissive: 0,
    fallback: { shape: teacup, spec: { name: 'cup', size, close, color: 'primary', color2: 'secondary', color3: 'core', glow: 0, p: { depth, tilt, handle } } },
  });
  fx.mesh({
    name: 'drink', geometry: drinkSolid, size, close,
    color: 'secondary', color2: 'accent', color3: 'core', emissive: 0,
    fallback: { shape: infusion, spec: { name: 'drink', size, close, color: 'secondary', color2: 'accent', color3: 'core', glow: 0, p: { tilt } } },
  });
  const rippleClose = { size: close.size, alpha: (e: number) => Math.max(0.006, (1 - e) ** 8) };
  for (let i = 0; i < n; i++) {
    const age = (u: number) => (u + (i + phase) / n) % 1;
    const r = (u: number) => calm ? 0.045 + (i + 0.54) * 0.45 / n : 0.025 + 0.429 * (1 - (1 - age(u)) ** slowing);
    const b = (u: number) => calm ? breadth : breadth * Math.min(1, age(u) * 8, (1 - age(u)) * 5);
    const waveAlpha = (u: number) => calm ? 1 : Math.min(1, age(u) * 8, (1 - age(u)) * 5);
    fx.mesh({
      name: 'ripples', geometry: waveSolid,
      size: u => size * r(u),
      pos: [0, 0, (drinkZ + 0.024 + i * 0.004) * size],
      rot: -angle,
      alpha: waveAlpha,
      close: rippleClose,
      color: 'accent', color2: 'secondary', color3: 'core', emissive: calm ? 0.12 : 0.18,
      fallback: {
        shape: teaWave,
        spec: {
          name: 'ripples', size, close, color: 'accent', color2: 'secondary', color3: 'core', glow: calm ? 0.12 : 0.18,
          p: { tilt, angle, radius: r, breadth: b },
        },
      },
    });
  }
  fx.shape(teaVapour, {
    name: 'steam', size, pos: [0, 0, -0.34 * size], facing: 'upright', close,
    color: 'core', color2: 'accent', glow: 0.12,
    p: { height, curl, tilt, phase: calm ? 0.7 : u => 2 * Math.PI * u },
  });
  fx.sound('hit', { volume: 0.12 });
}

export default defineEffect({
  id: 'liquid.hot-drink-hex-ripples',
  title: 'Hexagonal ripples on a hot drink',
  category: 'liquid',
  use: 'Place at the centre of a steaming drink to show six-sided waves spreading across the surface as something nearby vibrates.',
  find: {
    en: ['hexagonal ripples on hot drink', 'six sided waves in tea', 'coffee cup vibration', 'steaming mug ripple', 'honeycomb shockwaves in cocoa'],
    zh: ['热饮上的六边形涟漪', '茶杯水面波纹', '咖啡杯震动', '热气腾腾的杯子', '六角波纹'],
  },
  events: ['hit.heavy'],
  kind: 'rings',
  objects: ['cup', 'drink'],
  timing: 'loop',
  duration: 2,
  release: 0.44,
  extent: 2.45,
  extentMax: 3.1,
  params: {
    radius: { default: 2.4, min: 1.7, max: 3, about: 'Overall scale of the mug, liquid and steam together.' },
    depth: { default: 0.61, min: 0.5, max: 0.76, about: 'Depth of the bowl below the lip.' },
    tilt: { default: 0.68, min: 0.5, max: 0.8, about: 'How much of the drink is seen from above.' },
    handle: { default: 0.26, min: 0.19, max: 0.34, about: 'Width of the loop on the right of the cup.' },
    count: { default: 3, min: 2, max: 4, about: 'Number of wave fronts crossing the tea at a time.' },
    slowing: { default: 1.18, min: 0.92, max: 1.42, about: 'How quickly each wave loses speed as it approaches the rim.' },
    breadth: { default: 0.033, min: 0.021, max: 0.044, about: 'Thickness of each reflected crest.' },
    angle: { default: 0.13, min: -0.48, max: 0.48, about: 'Turn of the hexagon on the drink surface in radians.' },
    height: { default: 0.64, min: 0.43, max: 0.72, about: 'Height of the three wisps of steam.' },
    curl: { default: 0.07, min: 0.03, max: 0.115, about: 'Sideways bend of the steam.' },
  },
  variants: {
    espresso: { about: 'A little dark espresso with two slow, thick waves.', scale: 0.8, speed: 0.75, colors: ['#d98241', '#421d25', '#ffd683', '#fff5d8'], params: { count: 2, breadth: 0.042, depth: 0.54 } },
    matcha: { about: 'A shallow jade cup with fine ripples seen from high above.', colors: ['#8fd667', '#175c52', '#e1f49a', '#fffcea'], params: { tilt: 0.78, depth: 0.5, angle: 0.46, breadth: 0.025, height: 0.47 } },
    tremor: { about: 'A rapid train of tight waves and twisting steam for a heavy rumble.', speed: 1.45, colors: ['#ff6e58', '#76204f', '#ffb932', '#fff4ca'], params: { count: 4, curl: 0.11, depth: 0.72, angle: -0.32 } },
  },
  build: fx => buildCup(fx, false),
  reduced: fx => buildCup(fx, true),
});
