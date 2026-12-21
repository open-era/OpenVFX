import { defineEffect, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { cloudShelf, dippingSpoon } from '../../shapes/spoon-cloud-floor.ts';

function smooth(t: number) {
  const u = Math.max(0, Math.min(t, 1));
  return u * u * (3 - 2 * u);
}

export default defineEffect({
  id: 'smoke.spoon-cloud-floor', category: 'smoke',
  title: 'Spoon sinking into clouds',
  use: 'Place at the surface of a cloud floor when it swallows a spoon bowl first.',
  find: {
    en: ['spoon vanishes into cloud floor', 'spoon sinking through clouds', 'silverware disappears in mist', 'cloud bank swallows a spoon'],
    zh: ['勺子沉入云层', '汤匙消失在云海里', '云雾吞没勺子'],
  },
  events: ['teleport.out'], timing: 'once', duration: 2, elemental: true,
  extent: 2.48, extentMax: 3.05, center: [0, 0.94], kind: 'vapour', objects: ['spoon'],
  params: {
    length: { default: 1.64, min: 1.18, max: 1.96, about: 'Half-length of the window the spoon sinks through.' },
    bowl: { default: 1, min: 0.76, max: 1.32, about: 'Width of the spoon bowl relative to its handle.' },
    lean: { default: 0.48, min: -0.7, max: 0.78, about: 'Initial tilt of the handle to the right in radians.' },
    sink: { default: 0.98, min: 0.68, max: 1.12, about: 'Seconds the clouds take to swallow the spoon.' },
    span: { default: 2.25, min: 1.6, max: 2.85, about: 'Half-width of the cloud bank.' },
    depth: { default: 0.59, min: 0.42, max: 0.78, about: 'Front to back reach of the cloud crests.' },
    puffs: { default: 24, min: 9, max: 46, about: 'Number of tufts kicked up through the opening.' },
    billow: { default: 0.27, min: 0.16, max: 0.41, about: 'Radius of the rising curls of mist.' },
  },
  variants: {
    teaspoon: { about: 'A little teaspoon slips quickly into a narrow cloud.', params: { length: 1.2, span: 1.63, lean: -0.53, sink: 0.7, puffs: 13 }, speed: 1.16 },
    ladle: { about: 'An upright serving spoon sinks slowly into a thick bank.', params: { length: 1.91, bowl: 1.31, lean: 0.06, depth: 0.76, sink: 1.12 }, speed: 0.8 },
    storm: { about: 'A tilted spoon stirs up a wide bank of storm clouds.', colors: ['#639bda', '#35396e', '#9894ef', '#dbf5ff'], params: { lean: 0.76, span: 2.77, puffs: 44, billow: 0.39, sink: 0.82 } },
  },
  build(fx) {
    const { length, bowl, lean, sink, span, depth, puffs, billow } = fx.p as Record<
      'length' | 'bowl' | 'lean' | 'sink' | 'span' | 'depth' | 'puffs' | 'billow', number>;
    const calm = fx.reduced;
    const phase = fx.rand.range(0, 6.28);
    const start = 0.38;
    const end = start + sink;
    const swell = (u: number) => smooth(u / 0.09) * (1 - smooth((u - 0.73) / 0.2));
    const plunge = (u: number) => smooth((u * end - start) / sink);
    const roll = calm ? 0 : fx.rand.range(0.08, 0.19);
    const spread = Math.sqrt(fx.intensity) * (1 - 0.27 * fx.look.solid);

    // The deck and the depression are on the ground; wisps have height and depth.
    fx.shape(cloudShelf, {
      name: 'clouds', space: 'ground', dur: 2, pos: u => [0, depth * 0.18 * swell(u)],
      size: [u => span * swell(u), u => depth * swell(u)],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { phase: u => phase + u * (calm ? 0.3 : 1.7), parting: u => Math.sin(Math.PI * smooth((2*u-start)/sink)) },
    });
    fx.shape(disc, {
      name: 'hollow', space: 'ground', at: 0.12, dur: end, color: 'primary', color2: 'secondary', glow: 0,
      size: [length * 0.82, depth * 0.72],
      p: { radius: u => 0.66 * Math.sin(Math.PI * u), hole: -0.1, bloom: 0 },
    });
    fx.shape(dippingSpoon, {
      name: 'spoon', dur: end, size: length, pos: [0, 0.91 * length],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: {
        height: u => 0.08 - 1.84 * plunge(u), bowl,
        lean: u => lean * (1 - 0.84 * plunge(u)) + roll * Math.sin(2 * Math.PI * u),
        gleam: u => -0.43 + 1.38 * smooth(u / 0.7),
      },
    });
    fx.shape(cloudShelf, {
      name: 'clouds', space: 'ground', dur: 2, pos: u => [0, -depth * 0.31 * swell(u)],
      size: [u => span * 0.86 * swell(u), u => depth * 0.64 * swell(u)],
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { phase: u => phase + 3.1 - u * (calm ? 0.4 : 2.1), parting: 0.25 },
    });
    for (const side of [-1, 1]) {
      fx.field({
        name: 'mist', sprite: 'puff', at: start + 0.12, emit: sink * 0.68, life: [0.42, 0.66],
        from3d: { shape: 'box', at: [side * length * 0.16, depth * 0.32, 0.12], w: 0.5, h: 0.16, d: depth },
        count: puffs * fx.intensity * 0.5, speed: calm ? 0.25 : [1.25, 2.45], dir: side > 0 ? 0.88 : Math.PI - 0.88,
        tilt: 0.32, spread: 0.75, drag: 1.45, gravity: -0.85, size: [billow * 0.6 * spread, billow * 1.22 * spread],
        sizeOver: keys([0, 0], [0.19, 1], [0.51, 0.87], [1, 0]),
        color: ['core', 'primary', 'accent'], glow: 0.08,
      });
    }
    fx.sound('whoosh', { at: start, pitch: 0.86, volume: 0.34 });
    fx.sound('pop', { at: end - 0.12, pitch: 0.75, volume: 0.26 });
  },
});
