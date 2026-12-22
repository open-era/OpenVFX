import { defineEffect, keys, type Fx, type Vec3 } from '../../core/index.ts';
import { cityPlate, cityLines, cityTower } from '../../shapes/tech-city-grid-outage.ts';

type Controls = 'radius' | 'blocks' | 'height' | 'roadWidth' | 'outage' | 'delay' | 'hover';

function city(fx: Fx<Controls>, calm: boolean) {
  const { radius, blocks, height, roadWidth, outage, delay, hover } = fx.p;
  const n = Math.round(blocks);
  const r = radius * Math.sqrt(fx.intensity);
  const open = keys([0, 0], [0.075, 0.92], [0.14, 1], [0.74, 1], [0.87, 0.32], [0.93, 0]);
  const wave = (u: number) => (u - delay) / 0.37;
  const scale = (u: number) => r * open(u);
  const lift = (u: number) => hover * (calm ? 0.65 : 0.65 - 0.35 * Math.cos(8 * u)) - 0.14;
  const size = (u: number) => scale(u) * 1.08;
  const dur = 2.5;
  const platePos = (u: number): Vec3 => [0, lift(u) * scale(u), -0.065 * scale(u)];
  const gridPos = (u: number): Vec3 => [0, lift(u) * scale(u), -0.04 * scale(u)];

  fx.shape(cityPlate, {
    name: 'foundation', dur, pos: platePos, size, facing: 'upright', color: 'secondary', color2: 'primary', color3: 'accent',
  });
  fx.shape(cityLines, {
    name: 'powerGrid', dur, pos: gridPos, size, facing: 'upright', color: 'primary', color2: 'accent', color3: 'core', glow: 0.45,
    p: { blocks: n, width: roadWidth, wave, outage },
  });

  // Back to front so the front buildings hide windows behind them, stepped in real Z for 3D parallax.
  for (let row = 0; row < n * 2 - 1; row++) {
    const y = (n - 1 - row) * 0.51 / n;
    const count = n - Math.abs(row - n + 1);
    const top = height * (0.055 + 0.51 * (1 - Math.abs(y) * 1.8) + 0.2 * (1 - Math.abs(y) * 1.8) ** 5);
    const half = top / 2 + 0.4 / n;
    const zRow = -0.02 + (row / Math.max(1, 2 * (n - 1))) * 0.085;
    fx.shape(cityTower, {
      name: 'towers', dur, pos: u => [0, (lift(u) + y + top / 2) * scale(u), zRow * scale(u)],
      size: [u => scale(u) * count / n, u => scale(u) * half], facing: 'upright',
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: { height, top, count, blocks: n, rowY: y, wave, outage, slope: calm ? 5 : 16, phase: fx.rand.next() },
    });
  }
  fx.sound(outage > 0 ? 'zap' : 'rise', { at: delay * dur });
}

export default defineEffect({
  id: 'tech.city-grid-outage',
  title: 'City grid outage',
  category: 'tech',
  use: 'Place over a map district as a power failure cuts street lights and building windows from west to east.',
  find: {
    en: ['dark city grid power outage', 'rolling blackout', 'city lights going out', 'electrical grid failure'],
    zh: ['城市电网停电', '大面积断电', '城市灯光熄灭'],
  },
  events: [],
  timing: 'once',
  duration: 2.5,
  extent: 3.1,
  extentMax: 4.8,
  kind: 'lamprow',
  objects: ['foundation', 'towers'],
  params: {
    radius: { default: 2.5, min: 1.7, max: 3.4, about: 'Half the width of the district.' },
    blocks: { default: 5, min: 3, max: 7, about: 'Number of city blocks along either avenue.' },
    height: { default: 1, min: 0.45, max: 1.35, about: 'Height of the high rises above the streets.' },
    roadWidth: { default: 0.045, min: 0.018, max: 0.09, about: 'Width of the lit grid lines in blocks.' },
    outage: { default: 1, min: 0, max: 1, about: 'Fraction of light lost behind the wave. Zero keeps the city lit.' },
    delay: { default: 0.22, min: 0.09, max: 0.39, about: 'Fraction of the play before the first block loses power.' },
    hover: { default: 0.03, min: 0, max: 0.23, about: 'Vertical float above the map. Zero holds the district still.' },
  },
  variants: {
    floating: {
      about: 'A floating cyan city projection with all power lines and windows glowing.',
      params: { hover: 0.23, outage: 0, roadWidth: 0.08, height: 1.18 },
      colors: ['#29dbff', '#3856b6', '#77ffdb', '#dbfffe'],
    },
    brownout: {
      about: 'A dense amber district keeps partial power after the voltage drops.',
      params: { outage: 0.53, blocks: 7, height: 0.65 },
      colors: ['#e69a36', '#723949', '#ffc551'],
    },
    shutdown: {
      about: 'A rapid shutdown of nine tall towers on a small red grid.',
      params: { blocks: 3, height: 1.32, delay: 0.11, radius: 1.95 },
      colors: ['#e94358', '#603268', '#ffa261'], speed: 1.4,
    },
  },
  build(fx) { city(fx, false); },
  reduced(fx) { city(fx, true); },
});
