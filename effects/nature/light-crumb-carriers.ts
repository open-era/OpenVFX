import { defineEffect } from '../../core/index.ts';
import type { Vec2 } from '../../core/types.ts';
import { crumbBeetle, lightCrumb } from '../../shapes/crumb-beetle.ts';

const tau = 2 * Math.PI;
const close = { size: (u: number) => Math.max(0, 1 - u * 1.6) ** 2 };

export default defineEffect({
  id: 'nature.light-crumb-carriers',
  title: 'Tiny bugs carrying light crumbs',
  category: 'nature',
  use: 'Place at the centre of a woodland clearing to send a file of beetles around it with glowing crumbs in their jaws.',
  find: {
    en: ['tiny bugs carrying light crumbs', 'beetles hauling glowing grains', 'ants carrying sparks', 'insect lantern procession'],
    zh: ['小虫搬运光屑', '甲虫衔着发光碎粒', '蚂蚁搬运光点', '提灯虫群'],
  },
  events: ['ambient.fireflies'],
  kind: 'flock', objects: ['beetles'], elemental: true,
  timing: 'loop', duration: 6, release: 0.56,
  extent: 1.98, extentMax: 2.6,
  params: {
    count: { default: 6, min: 3, max: 7, about: 'Number of beetles in the procession.' },
    radius: { default: 1.32, min: 1.15, max: 1.78, about: 'Half-width of the foraging circuit.' },
    depth: { default: 0.76, min: 0.61, max: 1, about: 'Depth of the route relative to its width.' },
    size: { default: 0.53, min: 0.34, max: 0.62, about: 'Size of a beetle including its feelers and load.' },
    crumb: { default: 0.225, min: 0.15, max: 0.28, about: 'Radius of the grain relative to its carrier.' },
    steps: { default: 19, min: 10, max: 27, about: 'Alternating leg strokes over a lap.' },
    wander: { default: 0.14, min: 0.03, max: 0.23, about: 'How far the track bends around the clearing.' },
    dust: { default: 5, min: 2, max: 10, about: 'Glowing flecks released each second at each bend.' },
  },
  variants: {
    treasure: { about: 'Three large beetles haul chunky golden grains at a measured pace.', speed: 0.72,
      colors: ['#35a997', '#293663', '#ffb528', '#fff8bc'], params: { count: 3, size: 0.57, crumb: 0.28, depth: 0.65 } },
    busyTrail: { about: 'A quick, dense file of little ants scurries along a narrow winding path.', speed: 1.25,
      params: { count: 7, size: 0.35, depth: 0.62, steps: 26, dust: 9 } },
    moonGarden: { about: 'Five violet beetles follow a wide round route with icy blue lanterns.',
      colors: ['#b893ff', '#5f49b3', '#30ddff', '#ecffff'], params: { radius: 1.61, depth: 1, count: 5, wander: 0.05 } },
  },
  build(fx) {
    const { count, radius, depth, size, crumb, steps, wander, dust } = fx.p as
      Record<'count' | 'radius' | 'depth' | 'size' | 'crumb' | 'steps' | 'wander' | 'dust', number>;
    const k = Math.sqrt(fx.intensity);
    const start = fx.rand.angle();
    const bend = fx.rand.angle();
    const calm = fx.reduced;
    const n = Math.round(count);
    // The circuit runs across the floor. Its second coordinate is distance into the scene.
    const route = (a: number, lane: number): Vec2 => {
      const r = radius + lane + wander * Math.sin(3 * a + bend);
      return [k * r * Math.cos(a), k * depth * r * Math.sin(a)];
    };
    for (let i = 0; i < n; i++) {
      const offset = start + tau * (i + fx.rand.range(-0.085, 0.085)) / n;
      const lane = fx.rand.range(-0.095, 0.095);
      const phase = fx.rand.angle();
      const scale = k * Math.min(size, 2.1 * radius / n + 0.12) * fx.rand.range(0.91, 1.08);
      const grain = crumb * fx.rand.range(0.88, 1.04);
      const angle = (u: number) => offset + (calm ? 0.045 * Math.sin(tau * u) : tau * u);
      const gait = (u: number) => phase + tau * u * (calm ? 2 : Math.round(steps));
      const pos = (u: number) => route(angle(u), lane);
      const rot = (u: number) => {
        const a = angle(u);
        const [x, y] = route(a - 0.01, lane);
        const [x1, y1] = route(a + 0.01, lane);
        return Math.atan2(y1 - y, x1 - x) + (calm ? 0 : 0.055 * Math.sin(gait(u)));
      };
      // One transform for the jaws and the grain, including during the closing shrink.
      const pose = { space: 'ground' as const, pos, rot, size: scale, close, dur: fx.duration };
      fx.shape(crumbBeetle, { ...pose, name: 'beetles', color: 'primary', color2: 'secondary', color3: 'core',
        p: { step: u => Math.sin(gait(u)) * (calm ? 0.2 : 1), feeler: u => Math.cos(phase + 4 * tau * u) } });
      fx.shape(lightCrumb, { ...pose, name: 'crumbs', color: 'accent', color2: 'primary', color3: 'core', glow: 0.84,
        p: { radius: grain, twist: u => phase + 0.16 * Math.cos(gait(u)), shine: u => 0.5 + 0.5 * Math.sin(phase + 3 * tau * u) } });
    }
    for (let j = 0; j < 3; j++) {
      const [x, y] = route((tau * j - bend + Math.PI / 2) / 3, 0);
      fx.sprites({ name: 'flecks', space: 'ground', sprite: 'mote', rate: dust * fx.intensity,
        from: { shape: 'disc', at: [x, y], r: 0.14 * k },
        flight: { from3d: { shape: 'sphere', at: [x, y, 0.08 * k], r: 0.14 * k }, tilt: 0.45, dragZ: 1.2 },
        life: [0.55, 1], speed: [0.09 * k, 0.32 * k], drag: 1.2,
        size: [0.052 * k, 0.089 * k], sizeOver: u => Math.sin(Math.PI * u), close,
        color: ['core', 'accent', 'primary'], glow: 0.72 });
    }
    fx.sound('sparkle', { volume: 0.17, pitch: 1.23 });
  },
});
