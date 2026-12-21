import { defineEffect } from '../../core/index.ts';
import { hillside, pastureLamb, pastureSun } from '../../shapes/sunlit-lambs.ts';

export default defineEffect({
  id: 'ambient.sunlit-lambs',
  title: 'Sunlit lambs resting on rocks',
  category: 'ambient',
  use: 'Place at the lip of a rocky pasture to show two sleepy lambs breathing in the sun.',
  find: {
    en: ['sunlit lambs resting rocks', 'sleeping sheep on stones', 'lambs basking in sunlight', 'pastoral napping flock', 'sunny hillside animals'],
    zh: ['小羊在岩石上晒太阳', '趴在石头上休息的羊羔', '阳光下熟睡的绵羊', '山坡牧场'],
  },
  events: ['spawn'],
  timing: 'loop', duration: 4, release: 0.56,
  extent: 2.5, extentMax: 2.8,
  kind: 'figure', objects: ['ledge', 'lambs'],
  params: {
    lambSize: { default: 0.404, min: 0.325, max: 0.43, about: 'Width of each curled lamb against its stone.' },
    height: { default: 0.14, min: 0.055, max: 0.23, about: 'Rise of the upper shelf and the lamb lying on it.' },
    depth: { default: 0.43, min: 0.29, max: 0.58, about: 'Depth of the cut stone faces below the flock.' },
    radius: { default: 0.244, min: 0.155, max: 0.285, about: 'Radius of the sun behind the upper ledge.' },
    rays: { default: 11, min: 6, max: 16, about: 'Number of tapered shafts of sunlight around the disc.' },
    breaths: { default: 2, min: 1, max: 3, about: 'Breaths per cycle, with the second lamb nodding out of time.' },
    reach: { default: 0.159, min: 0.09, max: 0.206, about: 'Length of the rays beyond the rim of the sun.' },
  },
  variants: {
    goldenHour: { about: 'A large amber sunset on tall, violet rock faces for a late afternoon pasture.', colors: { primary: '#cf8557', secondary: '#554465', accent: '#ffc451', core: '#fff1cb' }, params: { radius: 0.282, rays: 8, depth: 0.55 } },
    springMorning: { about: 'A small high sun lights mint stone and two lambs on nearly level shelves.', colors: { primary: '#76c3a2', secondary: '#42596e', accent: '#ffe572', core: '#fffbed' }, params: { height: 0.06, radius: 0.18, rays: 16, reach: 0.19 } },
    sleepyTwins: { about: 'Two plump lambs take long breaths on a shallow ledge with short sunbeams.', params: { breaths: 1, lambSize: 0.43, depth: 0.3, height: 0.21, reach: 0.095 }, speed: 0.72 },
  },
  build(fx) {
    const { lambSize, height, depth, radius, rays, breaths, reach } = fx.p as Record<'lambSize' | 'height' | 'depth' | 'radius' | 'rays' | 'breaths' | 'reach', number>;
    const phase = fx.rand.range(0, 2 * Math.PI);
    const sunX = fx.rand.range(0.105, 0.315);
    const tau = 2 * Math.PI;
    const size = 2.5 * Math.sqrt(fx.intensity);
    const close = { size: (u: number) => Math.max(0, 1 - u * 1.14) ** 2 };
    fx.shape(pastureSun, {
      name: 'sunlight', size, close, color: 'accent', color2: 'primary', color3: 'core', glow: 0.28,
      pos: [0, 0, -0.88], facing: 'upright',
      p: { x: sunX, y: 0.482, radius, rays: Math.round(rays),
        reach: u => reach * (0.92 + 0.08 * Math.sin(tau * 2 * u + phase)),
        spin: u => 0.145 * Math.sin(tau * u + phase) },
    });
    fx.shape(hillside, {
      name: 'ledge', size, close, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      // The rock shelves lean back a little in space, so the flock rests on a shelf and not a plate.
      pos: [0, 0, -0.40], facing: [0, 0.16, 0.987],
      p: { span: 0.91, depth, stepUp: height, split: fx.rand.range(-0.09, 0.12) },
    });
    for (const side of [1, -1]) {
      const left = side === 1;
      const beat = (u: number) => Math.sin(tau * Math.round(breaths) * u + phase + side * 1.14);
      // The back lamb rests on the upper shelf, the front lamb on the lower shelf nearer the viewer.
      const z = left ? -0.22 : 0.22;
      // Each lamb card turns a little toward the middle of the flock, so the pair stands in space.
      const turn = left ? 0.22 : -0.22;
      const face = [Math.sin(turn), 0, Math.cos(turn)] as const;
      fx.shape(pastureLamb, {
        name: 'lambs', size, close, color: 'core', color2: 'secondary', color3: 'accent', glow: 0,
        pos: (u: number): [number, number, number] => [0, 0, z + 0.03 * beat(u)], facing: [face[0], face[1], face[2]],
        p: { x: left ? -0.445 : 0.428, y: -0.175 + (left ? height : 0), span: lambSize * (left ? 1 : 0.93), facing: side,
          rise: u => 0.048 * beat(u), nod: u => 0.037 * beat(u) - 0.023,
          ear: u => 0.32 * Math.pow(0.5 + 0.5 * Math.sin(tau * u + phase + side), 14) },
      });
    }
    fx.sound('hit', { volume: 0.045 });
  },
});
