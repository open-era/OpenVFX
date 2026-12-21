import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { crossRain, rainGlass } from '../../shapes/rain-cube.ts';

type Controls = 'size' | 'depth' | 'count' | 'speed' | 'length' | 'thickness' | 'slant' | 'rim' | 'splash';
type Point = [number, number, number];

function build(fx: Fx<Controls>): void {
  const { size, depth, count, speed, length, thickness, slant, rim, splash } = fx.p as Record<Controls, number>;
  const calm = fx.reduced;
  const flat = fx.look.solid > 0;
  // Pixel-art themes snap every line to the art-pixel grid, which a ribbon cannot do: there the pane shader
  // keeps its own drawn seams, exactly as they always looked. In every other theme the seams are solid bars.
  const paintedSeams = (fx.look.theme.pixel ?? 0) > 0;
  const softHalo = fx.look.edge > 0.2;
  const closeSize = keys([0, 1], [0.12, 1.025], [0.56, 0.36], [0.82, 0]);
  const close = { size: closeSize };
  // The glass cube stands in space as a skewed chamber: the back pane sits away from the viewer and the front
  // pane toward it, each pane's painted frame sheared along depth exactly as the drawing's oblique view. The
  // four seams between the faces are solid bars in space; the pane shader takes over their drawn look only
  // during the release, when the shrinking panes carry them with them.
  const sep = size * 0.55;
  const pane = {
    size,
    close: paintedSeams ? close : { size: closeSize, p: { bare: keys([0, 0.99], [0.01, 0]) } },
    glow: 0.16,
  };
  const glass = { depth, rim: rim * (flat ? 1.48 : 1.18) };
  // Seam corners in the sheared frame coordinates: (sx * 0.58, sy * 0.60 - sx * 0.0812).
  const corners: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const seam = (corner: [number, number], front: boolean, name: string, color: Role | readonly Role[], halo: Role): void => {
    const [sx, sy] = corner;
    const x = sx * 0.58;
    const y = sy * 0.60 - sx * 0.0812;
    const a: Point = [(x - depth) * size, (y - 0.74 * depth) * size, sep];
    const b: Point = [(x + depth) * size, (y + 0.74 * depth) * size, -sep];
    const path = (s: number): Point => [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s];
    const width = glass.rim * (front ? 1 : 0.62) * size;
    const seamClose = { size: closeSize, alpha: keys([0, 1], [0.01, 0]) };
    // The soft bloom the pane shader spreads around a seam in soft themes.
    if (softHalo) {
      fx.ribbon({
        name, segments: 2, taper: () => 1, path, width: width * 2.76, color: halo, glow: 0.16, alpha: 0.25, close: seamClose,
      });
    }
    fx.ribbon({ name, segments: 2, taper: () => 1, path, width, color, glow: 0.16, close: seamClose });
  };

  // The back pane with its one seam sits behind the rain; the front pane and its three seams sit in front.
  if (!paintedSeams) seam(corners[0]!, false, 'backPane', 'primary', 'secondary');
  fx.shape(rainGlass, {
    ...pane, name: 'backPane', color: 'secondary', color2: 'primary', color3: 'secondary',
    pos: [0, 0, -sep], facing: 'upright',
    p: { ...glass, front: 0, bare: paintedSeams ? 0 : 1 },
  });

  // Project three slices of the same volume, with fast, broad drops nearest the viewer.
  // Whole crossings per period keep even the little rebounds continuous at the seam.
  const fall = Math.max(-0.24, Math.min(0.24, slant * fx.look.gravity - fx.look.lift * 0.009));
  const pace = Math.max(2, Math.min(12, speed + fx.look.wind * 0.1));
  for (let i = 0; i < 3; i++) {
    const near = i === 2;
    const rows = Math.round(count * Math.sqrt(fx.intensity) * (calm ? 0.58 : 1) * (1.2 - i * 0.2));
    fx.shape(crossRain, {
      size, close, name: near ? 'drops' : 'farRain', glow: near ? 0.34 : 0.14,
      pos: [0, 0, -(i - 1) * 0.84 * sep], facing: 'upright',
      color: near ? 'primary' : 'secondary', color2: i === 1 ? 'accent' : 'primary', color3: near ? 'core' : 'accent',
      p: {
        depth: (i - 1) * depth * 0.84, rows, phase: fx.rand.next(), cycles: calm ? 1 : Math.round(pace) + i - 1,
        length: length * (0.86 + 0.22 * i), width: thickness * (0.92 + 0.34 * i), fall, splash,
      },
    });
  }
  if (!paintedSeams) {
    seam(corners[1]!, true, 'frontPane', ['core', 'accent'], 'primary');
    seam(corners[2]!, true, 'frontPane', 'core', 'primary');
    seam(corners[3]!, true, 'frontPane', ['core', 'accent'], 'primary');
  }
  fx.shape(rainGlass, {
    ...pane, name: 'frontPane', color: 'accent', color2: 'core', color3: 'primary',
    pos: [0, 0, sep], facing: 'upright',
    p: { ...glass, front: 1, bare: paintedSeams ? 0 : 1, shine: 0.9 + fx.rand.next() * 0.35 },
  });
  fx.sound('rain', { loop: true, volume: 0.18 + count * 0.016 });
}

export default defineEffect({
  id: 'weather.rain-cube', category: 'weather', title: 'Sideways rain in a glass cube',
  use: 'Place at the centre of a transparent cube to trap a sideways rainstorm between its panes.',
  find: {
    en: ['sideways rain inside transparent cube', 'glass rain box', 'horizontal downpour', 'storm trapped in a cube', 'wind tunnel rain'],
    zh: ['透明立方体中的横雨', '玻璃方盒里的暴雨', '横向雨丝', '封在方块中的风雨'],
  },
  events: ['weather.rain', 'weather.storm'], timing: 'loop', duration: 2, release: 0.6,
  extent: 2.25, extentMax: 3.25, elemental: true, kind: 'drops', objects: ['backPane', 'frontPane'],
  params: {
    size: { default: 2.25, min: 1.4, max: 3.25, about: 'Half size of the chamber and its rain in effect units.' },
    depth: { default: 0.26, min: 0.15, max: 0.34, about: 'Perspective offset between the front and back panes.' },
    count: { default: 15, min: 8, max: 22, about: 'Rain lanes across the middle of the cube.' },
    speed: { default: 5, min: 3, max: 9, about: 'Crossings of the middle pane per two-second loop, rounded to whole trips.' },
    length: { default: 0.27, min: 0.14, max: 0.45, about: 'Length of the water trails relative to the chamber.' },
    thickness: { default: 0.018, min: 0.013, max: 0.024, about: 'Width of the travelling drop heads.' },
    slant: { default: 0.075, min: 0, max: 0.22, about: 'Downward drift across the pane, with 0 for level flight along the seam.' },
    rim: { default: 0.025, min: 0.015, max: 0.045, about: 'Thickness of the polished glass edges.' },
    splash: { default: 1, min: 0.35, max: 1.8, about: 'How far the split droplets recoil from the inner wall.' },
  },
  variants: {
    drizzle: { about: 'A few fine, slow drops for a quiet display case.', params: { count: 8, speed: 3, thickness: 0.013, length: 0.15 }, colors: ['#36a6df', '#316ea5', '#9be5f8'] },
    gale: { about: 'A dense blast of long streaks that ricochet off the glass.', params: { count: 21, speed: 9, length: 0.42, slant: 0.025, splash: 1.7 } },
    pocketStorm: { about: 'A small, thick-walled storm charm with bright, heavy drops.', scale: 0.72, params: { rim: 0.044, depth: 0.31, count: 9, thickness: 0.024, slant: 0.2 }, colors: ['#36cdda', '#4860c8', '#b4ffe5'] },
  },
  build, reduced: build,
});
