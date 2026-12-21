import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { foldingTimber } from '../../shapes/folding-timber.ts';

const duration = 1.85;
const eye = 0.51;
const start = 0.29;

export default defineEffect({
  id: 'ambient.wooden-frame-fold',
  title: 'Wooden frame folding flat',
  category: 'ambient',
  use: 'Place at the middle of the bottom rail when a hinged timber frame folds down onto the floor.',
  find: {
    en: ['wooden frame folding flat', 'hinged wood frame closing', 'timber rectangle folds down', 'collapse a wooden rack', 'wooden frame laid flat'],
    zh: ['木框折平', '木架向下折叠', '铰链木框放倒', '木制框架收起'],
  },
  timing: 'once', duration, events: ['ui.confirm', 'hit.light'],
  kind: 'deform', objects: ['timber', 'hinges'],
  extent: 2.35, extentMax: 3.15,
  params: {
    span: { default: 1.22, min: 0.86, max: 1.53, about: 'Half the distance between the two hinge pins.' },
    length: { default: 1.87, min: 1.28, max: 2.26, about: 'Length of each upright from pin to top rail.' },
    stock: { default: 0.255, min: 0.16, max: 0.36, about: 'Width of the planed timber.' },
    turn: { default: 0.34, min: 0.14, max: 0.53, about: 'Angle of the hinge line to the viewer in radians.' },
    grain: { default: 3.6, min: 1.5, max: 5.8, about: 'Number of growth lines across each board.' },
    stroke: { default: 0.79, min: 0.52, max: 0.98, about: 'Seconds between releasing the frame and floor contact.' },
    pins: { default: 0.73, min: 0.48, max: 0.96, about: 'Hinge cap radius relative to the timber width.' },
    chips: { default: 9, min: 3, max: 17, about: 'Flecks of sawdust kicked out at each landing corner.' },
  },
  variants: {
    oak: { about: 'Heavy beams with dark oak grain and brass pins take a slow swing.', colors: ['#c47b38', '#5a2d1d', '#ffda84'], params: { stock: 0.36, stroke: 0.97, pins: 0.88, chips: 16 } },
    lattice: { about: 'A slender whitewashed garden frame closes with a quick tap.', colors: ['#e4efcf', '#427973', '#96bf87'], params: { span: 0.89, stock: 0.17, length: 2.14, stroke: 0.55, chips: 3 } },
    lowRack: { about: 'A wide, low redwood rack folds down across the floor.', colors: ['#bf4f35', '#59273a', '#f8ac61'], params: { span: 1.51, length: 1.29, turn: 0.51, grain: 2 } },
  },
  build(fx) {
    const { span, length, stock, turn, grain, stroke, pins, chips } = fx.p as Record<
      'span' | 'length' | 'stock' | 'turn' | 'grain' | 'stroke' | 'pins' | 'chips', number>;
    const calm = fx.reduced;
    const scale = Math.sqrt(fx.intensity);
    const close = start + stroke;
    const s = Math.sin(turn), c = Math.cos(turn), se = Math.sin(eye);
    const reach = Math.max(length + stock + span * s * se, c * span + s * length + stock);
    const life = (u: number) => scale * ease.outCubic(clamp01(u / 0.12)) * (1 - ease.smooth(clamp01((u - 0.79) / 0.18)));
    const ribbonAlpha = (u: number) => ease.smooth(clamp01(life(u) / (0.4 * scale)));
    const pitch = (u: number) => {
      const t = (u * duration - start) / stroke;
      if (calm) return Math.PI * 0.5 * (0.43 + 0.57 * ease.smooth(clamp01(t)));
      if (t < 0) return -0.055 * Math.sin(Math.PI * clamp01(1 + t * stroke / start));
      const settle = clamp01((u * duration - close) / 0.19);
      return Math.PI * 0.5 * Math.pow(clamp01(t), 1.65) - 0.082 * Math.sin(Math.PI * settle) * (1 - settle);
    };

    // The hinge casts a short contact line in the ground plane, parallel to the sill.
    fx.ribbon({ name: 'footprint', space: 'ground', dur: duration, alpha: ribbonAlpha, segments: 4,
      path: (v, u) => [(2 * v - 1) * span * c * life(u), ((2 * v - 1) * span * s * se - stock * 0.43) * life(u)],
      color: 'secondary', width: u => life(u) * stock * 0.42, taper: () => 1, glow: 0 });
    fx.shape(foldingTimber, {
      name: 'timber', dur: duration, size: u => reach * life(u),
      color: fx.recoloured('timber') ? 'primary' : 'gold', color2: 'secondary', color3: 'accent', glow: 0,
      p: { span, length, stock, pitch, yaw: turn, eye, grain, knot: fx.rand.range(-0.57, 0.57), reach },
    });
    for (const side of [-1, 1]) {
      const x = side * span * c, y = side * span * s * se;
      const pos = (u: number): [number, number] => [x * life(u), y * life(u)];
      fx.shape(disc, { name: 'hinges', dur: duration, pos, size: u => stock * pins * life(u), color: 'secondary', color2: 'accent',
        p: { radius: 0.95, hole: -0.1, bloom: 0 }, glow: 0 });
      fx.shape(disc, { name: 'hinges', dur: duration, pos, size: u => stock * pins * 0.53 * life(u), color: 'primary', color2: 'core',
        p: { radius: 0.91, hole: -0.1, bloom: 0 }, glow: 0 });
      const slot = fx.rand.range(-0.7, 0.7);
      fx.ribbon({ name: 'hinges', dur: duration, alpha: ribbonAlpha, segments: 3, color: 'secondary', glow: 0,
        path: (v, u) => {
          const angle = slot + side * pitch(u), r = (v - 0.5) * stock * pins * 0.74;
          return [(x + r * Math.cos(angle)) * life(u), (y + r * Math.sin(angle)) * life(u)];
        }, width: u => stock * pins * 0.19 * life(u), taper: () => 1 });
      fx.field({ name: 'sawdust', at: close, count: Math.round(chips * fx.intensity), sprite: 'shard',
        from3d: { shape: 'box', at: [(x + s * length) * scale, (y - c * se * length) * scale, (c * length - side * s * span) * scale],
          w: stock * scale, h: stock * 0.3 * scale, d: stock * scale },
        life: [0.21, 0.36], dir: side > 0 ? 0.64 : 2.5, spread: 1.28, tilt: 0.18,
        speed: calm ? [0.4, 0.85] : [1.25, 2.35], drag: 3.5, gravity: 6.3, spin: [-6, 6],
        size: [0.055 * scale, 0.095 * scale], sizeOver: u => 1 - u * u, color: ['accent', 'primary', 'secondary'], glow: 0 });
    }
    fx.signal('flat', close);
    fx.sound('hit', { at: close, volume: 0.45 });
  },
});
