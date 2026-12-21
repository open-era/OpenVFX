import { defineEffect, keys, TAU } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { lanternShaft, slottedLantern } from '../../shapes/swinging-lantern-split-beams.ts';

export default defineEffect({
  id: 'light.swinging-lantern-split-beams',
  title: 'Swinging lantern split beams',
  category: 'light',
  use: 'Place on the floor below a hanging lantern to sweep separate shafts of light across a passage.',
  find: {
    en: ['swinging lantern split beams', 'swaying lamp casting separate shafts', 'pendulum light fan', 'hanging lantern rays sweep the floor'],
    zh: ['摇摆提灯的分束光', '吊灯晃动投下多道光柱', '摇曳的灯笼光束', '扫过地面的扇形灯光'],
  },
  events: ['ambient.dust'], kind: 'lightcast', objects: ['lantern'], elemental: true,
  timing: 'loop', duration: 3, release: 0.48,
  center: [0, 1.9], extent: 2.86, extentMax: 3.95,
  params: {
    beams: { default: 3, min: 2, max: 5, about: 'Number of open slots in the foot of the lantern.' },
    spread: { default: 1.18, min: 0.82, max: 1.52, about: 'Distance from the centre to the outer light pools at rest.' },
    width: { default: 0.57, min: 0.32, max: 0.74, about: 'Share of the spacing filled by each shaft at the floor.' },
    swing: { default: 0.39, min: 0.13, max: 0.53, about: 'Maximum angle of the chain from vertical in radians.' },
    height: { default: 2.42, min: 1.92, max: 2.92, about: 'Height of the glass above the floor when the chain hangs straight.' },
    size: { default: 0.61, min: 0.46, max: 0.76, about: 'Scale of the lantern housing and the light inside it.' },
    pause: { default: 0.21, min: 0.04, max: 0.46, about: 'How long the lamp lingers near each end of its swing.' },
    dust: { default: 26, min: 8, max: 54, about: 'Number of motes drifting through the light per second.' },
  },
  variants: {
    watchLight: { about: 'Twin amber shafts make a slow, wide patrol across the floor.', speed: 0.74, colors: ['#ffac36', '#96432c', '#ffdf80'], params: { beams: 2, swing: 0.52, spread: 0.86, width: 0.43, pause: 0.41 } },
    cutGlass: { about: 'A tall blue glass lamp splits its light into five fine rays.', colors: ['#51dafe', '#4849be', '#c8fcfa'], params: { height: 2.86, beams: 5, spread: 1.46, swing: 0.23, width: 0.41, dust: 41 } },
    nightLight: { about: 'A low lamp rocks gently over a close group of soft pools.', params: { height: 1.96, size: 0.47, spread: 0.83, swing: 0.14, width: 0.72, dust: 11 }, speed: 0.59 },
  },
  build(fx) {
    const { beams, spread, width, swing, height, size, pause, dust } = fx.p as Record<
      'beams' | 'spread' | 'width' | 'swing' | 'height' | 'size' | 'pause' | 'dust', number>;
    const n = Math.round(beams);
    const flat = fx.look.solid > 0;
    const start = fx.rand.angle();
    const twinkle = fx.rand.angle();
    const arm = 1.42;
    const k = Math.sqrt(fx.intensity);
    const angle = (u: number) => {
      const s = Math.sin(TAU * u + start);
      return swing * (fx.reduced ? 0.13 : 1) * s * (1 + pause * (1 - s * s));
    };
    const tilt = (u: number) => 0.75 * angle(u) - (fx.reduced ? 0 : 0.06 * Math.cos(TAU * u + start));
    const x = (u: number) => arm * Math.sin(angle(u));
    const y = (u: number) => height + arm * (1 - Math.cos(angle(u)));
    const lamp = (u: number) => [x(u), y(u)] as const;
    const close = { size: keys([0, 1], [0.24, 0.94], [0.85, 0]) };
    const shut = keys([0, 1], [0.58, 0]);
    const radius = Math.min(0.55, spread * width / (n - 1));

    // Each slit aims from its own place in the shoe to a distinct point on the floor.
    for (let i = 0; i < n; i++) {
      const lane = 2 * i / (n - 1) - 1;
      const root = (u: number) => x(u) + size * (0.57 * Math.sin(tilt(u)) + 0.28 * lane);
      const drop = (u: number) => y(u) - size * (0.57 * Math.cos(tilt(u)) - 0.28 * lane * Math.sin(tilt(u)));
      const hit = (u: number) => x(u) + y(u) * Math.sin(tilt(u)) + lane * spread;
      const half = (u: number) => 0.5 * Math.abs(hit(u) - root(u)) + radius * 1.16;
      const tone = i % 2 ? 'accent' : 'primary';
      fx.shape(disc, { name: 'pools', space: 'ground', pos: u => [hit(u), 0],
        size: [radius * 1.29, radius * 0.67], p: { radius: 0.86, hole: -0.1, bloom: 0.38 },
        color: tone, color2: 'secondary', glow: 0.39, alpha: flat ? 1 : 0.78, close: { size: shut } });
      fx.shape(lanternShaft, {
        name: 'shafts', pos: u => [(root(u) + hit(u)) / 2, drop(u) / 2],
        size: [half, u => 0.54 * drop(u)], color: tone, color2: 'secondary', color3: 'core', glow: 0.44,
        p: { lean: u => (hit(u) - root(u)) / (2 * half(u)), aperture: u => radius / half(u),
          slot: u => (size * 0.15 / (n - 1)) / half(u), flat: flat ? 1 : 0 },
        close: { p: { slot: shut, aperture: shut }, alpha: flat ? keys([0, 1], [0.56, 1], [0.58, 0]) : shut },
      });
    }
    fx.field({ name: 'dust', sprite: 'mote', rate: dust * fx.intensity, life: [0.54, 1],
      from3d: { shape: 'box', at: [0, height * 0.46, 0], w: 2.28 * spread, h: height * 0.76, d: radius * 2.7 },
      speed: [0.03, 0.18], gravity: 0.17, drag: 0.6, size: [0.026, 0.052],
      sizeOver: keys([0, 0], [0.33, 1], [0.55, 0.86], [1, 0]), color: ['accent', 'core', 'primary'], glow: 0.75,
      close: { size: keys([0, 1], [0.32, 0]) } });
    fx.ribbon({ name: 'lantern', path: (s, u) => [s * (x(u) - size * 0.87 * Math.sin(tilt(u))),
      height + arm + s * (y(u) + size * 0.87 * Math.cos(tilt(u)) - height - arm)],
      color: ['primary', 'secondary', 'primary'], width: 0.15 * size, segments: 16, head: 1, tail: 0,
      taper: s => 0.86 + 0.19 * Math.cos(16 * Math.PI * s), close: { size: shut, alpha: shut } });
    fx.shape(glow, { name: 'radiance', pos: lamp, size: u => size * (1.6 + 0.07 * Math.sin(2 * TAU * u + twinkle)) * k,
      color: 'primary', alpha: flat ? 0.25 : 0.57, glow: 0.94, close });
    fx.shape(slottedLantern, { name: 'lantern', pos: lamp, size, rot: tilt, color: 'secondary', color2: 'accent',
      color3: 'core', glow: 0.08, p: { gleam: u => 0.36 * Math.sin(angle(u)) }, close });
    fx.sound('sweep', { volume: 0.19, pitch: 0.72 });
  },
});
