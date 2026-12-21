import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/types.ts';
import { sunCatch, sunCube } from '../../shapes/sunlit-cube-circle.ts';

type Control = 'count' | 'radius' | 'size' | 'scatter' | 'incline' | 'sway' | 'glint' | 'dust';

function build(fx: Fx<Control>) {
  const { count, radius, size, scatter, incline, sway, glint, dust } = fx.p as Record<Control, number>;
  const calm = fx.reduced ? 0.14 : 1;
  const n = Math.round(count);
  const step = TAU / n;
  const phase = fx.rand.angle();
  const k = Math.sqrt(fx.intensity);
  const span = radius * k;
  const close = { size: keys([0, 1], [0.12, 1.04], [0.6, 0.2], [0.78, 0]) };
  const drift = (u: number) => sway * calm * Math.sin(TAU * u);

  // Tilt the hoop away from the viewer, then project each point through a
  // long lens. Near blocks loom larger; the light stays high to the left.
  const blocks = Array.from({ length: n }, (_, i) => {
    const angle = phase + step * (i + scatter * fx.rand.range(-0.14, 0.14));
    const orbit = span * (1 + scatter * fx.rand.range(-0.15, 0.15));
    const offset = fx.rand.angle();
    const yaw0 = fx.rand.range(0.54, 0.98);
    const tilt0 = fx.rand.range(0.45, 0.69);
    const block = k * size * fx.rand.range(0.81, 1.12);
    const turn = (u: number) => TAU * u + offset;
    const theta = (u: number) => angle + drift(u);
    const depth = (u: number) => orbit * Math.sin(theta(u)) * Math.sin(incline);
    const lens = (u: number) => 1 / (1 + depth(u) / (span * 5));
    const pos = (u: number): Vec2 => [
      orbit * Math.cos(theta(u)) * lens(u),
      (orbit * Math.sin(theta(u)) * Math.cos(incline) + calm * block * 0.16 * Math.sin(turn(u))) * lens(u),
    ];
    return { pos, angle, turn, block, lens, yaw0, tilt0 };
  });
  for (let i = 0; i < n; i++) {
    const { pos, angle, turn, block, lens, yaw0, tilt0 } = blocks[i]!;
    const half = (u: number) => {
      // Use the actual neighbours, including their seeded offsets and bob.
      const [x, y] = pos(u);
      const [ax, ay] = blocks[(i + n - 1) % n]!.pos(u);
      const [bx, by] = blocks[(i + 1) % n]!.pos(u);
      const gap = Math.min(Math.hypot(x - ax, y - ay), Math.hypot(x - bx, y - by));
      return Math.min(block * lens(u), gap * (0.34 + 0.21 * size));
    };
    const yaw = (u: number) => yaw0 + 0.19 * calm * Math.sin(turn(u));
    const elevation = (u: number) => tilt0 + 0.08 * calm * Math.cos(turn(u));
    const gleam = (u: number) => 0.5 + calm * 0.5 * Math.cos(TAU * u - angle);
    fx.shape(sunCube, {
      name: 'cubes', pos, size: half, close,
      color: fx.recoloured('cubes') ? 'primary' : 'gold', color2: 'secondary',
      color3: fx.recoloured('cubes') ? 'accent' : 'core',
      p: { yaw, elevation, gleam },
    });
    // Only alternate corners catch a sharp reflection; the rest stay matte.
    if (i % 2 === 0) fx.shape(sunCatch, {
      name: 'glints', color: 'core', color2: 'primary', glow: 0.42,
      close: { size: keys([0, 1], [0.16, 0]) },
      pos: u => {
        const [x, y] = pos(u);
        const a = yaw(u), h = elevation(u), r = half(u) * 0.55;
        return [x - r * (Math.cos(a) + Math.sin(a)), y + r * (Math.cos(h) + Math.sin(h) * (Math.cos(a) - Math.sin(a)))];
      },
      size: u => half(u) * glint * (0.1 + calm * Math.pow(gleam(u), 10)),
      rot: u => 0.22 + 0.16 * Math.sin(turn(u)),
    });
  }
  fx.sprites({
    name: 'dust', sprite: 'mote', rate: dust * fx.intensity, life: [0.62, 1],
    from: { shape: 'ring', r: span }, flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: span } },
    speed: [0.02, 0.12], drag: 1.2, gravity: -0.09 * calm, size: [0.022 * k, 0.046 * k],
    sizeOver: keys([0, 0], [0.3, 1], [0.68, 0.75], [1, 0]), color: ['accent', 'gold', 'primary'],
    glow: 0.35, close: { size: keys([0, 1], [0.34, 0]) },
  });
  fx.sound('hit', { volume: 0.07, pitch: 1.6 });
}

export default defineEffect({
  id: 'ambient.sunlit-cube-circle', category: 'ambient', title: 'Sunlit cubes in a loose circle',
  use: 'Place the open centre over a puzzle socket or a lucky pickup to surround it with hovering sunlit blocks.',
  find: {
    en: ['sunlit cubes in loose circle', 'ring of floating golden blocks', 'cubes catching sunlight', 'loose cube orbit'],
    zh: ['阳光下松散围成一圈的立方体', '悬浮方块环', '日光照亮的方块', '金色方块光环'],
  },
  kind: 'orbit', objects: [], events: ['buff.luck'], elemental: true,
  timing: 'loop', duration: 4, release: 0.65, extent: 2.35, extentMax: 3.25,
  params: {
    count: { default: 8, min: 5, max: 10, about: 'Number of separate cubes on the hoop.' },
    radius: { default: 1.52, min: 1.28, max: 1.98, about: 'Mean radius of the circle in scene units.' },
    size: { default: 0.41, min: 0.28, max: 0.52, about: 'Size of each block before perspective and variation.' },
    scatter: { default: 0.8, min: 0.12, max: 1.15, about: 'Unevenness of radial and angular spacing.' },
    incline: { default: 0.54, min: 0.12, max: 0.86, about: 'Tilt of the circle away from the viewer in radians.' },
    sway: { default: 0.27, min: 0.06, max: 0.58, about: 'Angular travel to either side of the resting position.' },
    glint: { default: 0.56, min: 0.24, max: 0.86, about: 'Length of the reflected sun rays at an upper corner.' },
    dust: { default: 12, min: 4, max: 26, about: 'Sunlit dust motes released per second.' },
  },
  variants: {
    sundial: { about: 'Five large blocks hang almost still in a precise circle.', params: { count: 5, size: 0.52, scatter: 0.12, incline: 0.14, sway: 0.07 }, speed: 0.65 },
    iceChips: { about: 'A broad halo of small blue ice cubes sparkles in winter light.', colors: ['#68c9ff', '#244597', '#e4ffff'], params: { count: 10, size: 0.3, radius: 1.94, glint: 0.85 } },
    sunset: { about: 'Low amber light rakes a tilted ring through a thick drift of dust.', colors: ['#ff973b', '#923557', '#fff1a4'], params: { incline: 0.84, sway: 0.52, dust: 25, scatter: 1.08 } },
  },
  build, reduced: build,
});
