import { defineEffect, ease } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'light.dusk-approach',
  title: 'Approaching dusk light',
  category: 'light',
  use: 'Place at the waterline where a distant light is about to draw near across a twilight crossing.',
  find: {
    en: ['distant dusk light growing nearer', 'approaching light on the horizon', 'evening beacon coming closer', 'twilight gleam across water'],
    zh: ['暮色中由远及近的灯光', '远处逐渐靠近的光点', '傍晚水面灯影', '夜幕下驶近的灯光'],
  },
  events: ['checkpoint'],
  timing: 'once', duration: 3.6, extent: 1.95, extentMax: 2.7,
  kind: 'glow', objects: [], elemental: true,
  params: {
    radius: { default: 0.33, min: 0.22, max: 0.45, about: 'Radius of the glow around the light at its closest point.' },
    distance: { default: 6, min: 3, max: 9, about: 'Starting distance in multiples of the final viewing distance.' },
    arrival: { default: 0.79, min: 0.58, max: 0.84, about: 'Fraction of the crossing before the light reaches the near bank.' },
    height: { default: 0.71, min: 0.48, max: 0.96, about: 'Height of the approaching light above its reflection.' },
    glare: { default: 1.58, min: 0.8, max: 2.12, about: 'Reach of the long horizontal rays on either side.' },
    ripples: { default: 9, min: 5, max: 13, about: 'Number of broken glints reflected on the water.' },
    length: { default: 1.44, min: 0.84, max: 2, about: 'Length of the reflected path towards the viewer.' },
    drift: { default: 0.45, min: 0.08, max: 0.82, about: 'Sideways displacement of the distant light from its destination.' },
  },
  variants: {
    ferry: { about: 'A low amber running light draws a long copper path across the inlet.', colors: ['#ff9635', '#953e68', '#ffe67d'], params: { height: 0.48, length: 1.96, ripples: 13, drift: 0.72 } },
    willOWisp: { about: 'A high, wandering blue light hangs briefly over a short reflection.', colors: ['#57e8ff', '#5151bc', '#c4ffdc'], params: { height: 0.94, glare: 0.84, length: 0.86, radius: 0.24, arrival: 0.6 } },
    headlamp: { about: 'A broad, bright beam closes fast and shines almost straight ahead.', speed: 1.42, params: { distance: 8.5, drift: 0.1, radius: 0.44, glare: 2.1, ripples: 6 } },
  },
  build(fx) {
    const { radius, distance, arrival, height, glare, ripples, length, drift } = fx.p as Record<
      'radius' | 'distance' | 'arrival' | 'height' | 'glare' | 'ripples' | 'length' | 'drift', number>;
    const calm = fx.reduced;
    const side = (fx.rand.next() < 0.5 ? -1 : 1) * drift * (calm ? 0.2 : 1);
    const phase = 6.28 * fx.rand.next();
    const k = Math.sqrt(fx.intensity);
    const near = calm ? 2.3 : distance;
    // Distance contracts exponentially; both the apparent elevation and the reflection grow in perspective.
    const z = (u: number) => near ** (1 - ease.smooth(Math.min(1, u / arrival)));
    const size = (u: number) => 1 / z(u);
    const open = (u: number) => ease.smooth(Math.min(1, u / 0.08)) * ease.smooth(Math.max(0, Math.min(1, (0.98 - u) / 0.13)));
    const x = (u: number) => side * (1 - size(u)) * (1 + 0.18 * Math.sin(phase + u * 5));
    const y = (u: number) => 0.07 + height * size(u);
    const source = (u: number): [number, number] => [x(u), y(u)];
    const lens = (u: number) => k * radius * size(u) * open(u);
    const flat = fx.look.solid > 0;

    // Each ripple is a separate foreshortened strip on the ground, not a copy of the source.
    const n = Math.round(ripples);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const offset = fx.rand.next() * 2 - 1;
      const wave = fx.rand.next() * 6.28;
      const spread = (0.75 + fx.rand.next() * 0.78) * (1 - 0.55 * t);
      const shimmer = (u: number) => Math.sin(wave + u * (calm ? 1 : 12));
      fx.ribbon({ alpha: open, name: 'reflection', space: 'ground',
        path: (s, u) => [x(u) + lens(u) * (offset * 0.55 + 0.2 * shimmer(u) + (2 * s - 1) * spread),
          -length * (t + 0.012 * shimmer(u)) * size(u)],
        width: u => (0.68 + 0.16 * shimmer(u)) * length / n * size(u) * open(u) * k,
        taper: s => Math.sin(Math.PI * s) ** 0.58,
        color: ['secondary', i % 3 === 0 ? 'accent' : 'primary', t < 0.52 ? 'core' : 'accent', 'primary'], glow: 0.62,
      });
    }
    if (flat) {
      fx.shape(burst, { name: 'aureole', pos: source, size: [u => 2.72 * lens(u), u => 1.62 * lens(u)], color: 'secondary',
        color2: 'primary', p: { spikes: 4, sharp: 2.3, jitter: 0, inner: 0.45 } });
      fx.shape(burst, { name: 'aureole', pos: source, size: [u => 2.05 * lens(u), u => 1.38 * lens(u)], color: 'primary',
        color2: 'accent', p: { spikes: 4, sharp: 2, jitter: 0, inner: 0.49 } });
    } else {
      fx.shape(glow, { name: 'aureole', pos: source, size: u => lens(u) * 3.6,
        color: 'secondary', alpha: u => 0.68 * open(u), glow: 0.65, p: { radius: 0.82, power: 1.65 } });
      fx.shape(glow, { name: 'aureole', pos: source, size: u => lens(u) * 2.55,
        color: 'primary', alpha: open, glow: 0.8, p: { radius: 0.8, power: 1.2 } });
    }
    // Thin flare wings appear before the lamp itself resolves into a disc.
    for (const sign of [-1, 1]) {
      fx.ribbon({ alpha: open, name: 'rays', path: (s, u) => [x(u) + sign * s * glare * k * Math.sqrt(size(u)) * open(u), y(u)],
        width: u => 0.56 * lens(u), taper: s => (1 - s) ** 1.55,
        color: ['core', 'accent', 'primary', 'secondary'], glow: 0.84 });
      fx.ribbon({ alpha: open, name: 'rays', path: (s, u) => [x(u) + sign * s * 0.22 * lens(u), y(u) + sign * s * 2.1 * lens(u)],
        width: u => (flat ? 0.62 : 0.4) * lens(u), taper: s => (1 - s) ** 1.15, color: ['core', 'accent', 'primary'], glow: 0.9 });
    }
    fx.shape(disc, { name: 'beacon', pos: source, size: u => 1.52 * lens(u), color: 'accent', color2: 'primary',
      glow: 0.6, p: { hole: -0.1, radius: 0.56, bloom: 0 } });
    fx.shape(disc, { name: 'beacon', pos: source, size: u => 0.99 * lens(u), color: 'core', color2: 'accent',
      glow: 0.85, p: { hole: -0.1, radius: 0.56, bloom: 0 } });

    // Small airborne flecks catch the beam at successively nearer depths.
    for (let i = 0; i < 4; i++) {
      const u = arrival * (0.32 + 0.2 * i);
      const r = radius * Math.sqrt(size(u));
      fx.field({ name: 'dust', at: u * fx.duration, sprite: 'mote', count: 7 * fx.intensity,
        from3d: { shape: 'box', w: 5.4 * r, h: 2.6 * r, d: 1.4 * r, at: [x(u), y(u), 1 - z(u)] },
        speed: calm ? 0.02 : [0.05, 0.23], drag: 1, emit: 0.14, life: [0.36, 0.56],
        size: [0.034 * k, 0.065 * k], sizeOver: v => Math.sin(v * Math.PI), color: ['secondary', 'accent', 'primary'], glow: 0.7 });
    }
    fx.light({ name: 'beacon', radius: 4 * radius, color: 'primary', intensity: u => 1.35 * size(u) ** 2 * open(u) * k });
    fx.sound('shimmer', { at: 0.08, pitch: 0.78, volume: 0.18 });
    fx.sound('chime', { at: arrival * fx.duration, pitch: 0.91, volume: 0.28 });
  },
});
