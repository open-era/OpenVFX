import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { tongArm } from '../../shapes/water-kitchen-tong-spray.ts';

export default defineEffect({
  id: 'water.kitchen-tong-spray', title: 'Kitchen tongs shedding droplets', category: 'water',
  use: 'Place the origin between the closed tips when wet kitchen tongs spring open over a dish.',
  find: {
    en: ['kitchen tongs releasing fine droplets', 'wet serving tongs', 'salad tongs flicking water', 'dripping cooking utensil', 'barbecue tongs opening'],
    zh: ['厨房夹子甩出细小水滴', '食物夹滴水', '烧烤夹张开', '沙拉夹溅水'],
  },
  events: ['water.splash'], timing: 'once', duration: 1.12, kind: 'spray', objects: ['tongs'],
  center: [-0.28, 0.12], extent: 2.52, extentMax: 3.22,
  params: {
    opening: { default: 0.29, min: 0.15, max: 0.44, about: 'Angle in radians through which each arm springs out.' },
    jaw: { default: 1, min: 0.74, max: 1.28, about: 'Breadth of the scalloped spoons.' },
    tilt: { default: 1.04, min: 0.73, max: 1.4, about: 'Downward angle of the utensil in radians.' },
    release: { default: 0.22, min: 0.13, max: 0.34, about: 'Seconds the tips hold together before releasing the water.' },
    count: { default: 36, min: 14, max: 64, about: 'Number of fine droplets shaken from both jaws.' },
    radius: { default: 0.078, min: 0.054, max: 0.105, about: 'Typical half-width of a flying bead.' },
    speed: { default: 3.1, min: 1.6, max: 4.3, about: 'Launch speed of the outer spray in units per second.' },
    spread: { default: 1.4, min: 0.5, max: 2.25, about: 'Angular spread of the fans leaving the two tips.' },
  },
  variants: {
    rinse: { about: 'A brisk wide scatter of rinse water from fully opened tongs.', params: { count: 62, speed: 4.2, opening: 0.43, spread: 2.1, release: 0.14 } },
    dressing: { about: 'A few slow, heavy beads of amber dressing slide off a broad salad server.', params: { radius: 0.103, speed: 1.7, count: 14, release: 0.33, jaw: 1.26 }, parts: { spray: { colors: '#eea333' }, drops: { colors: '#ffc146' }, film: { colors: '#ffc146' } } },
    precision: { about: 'Narrow plating tongs let go almost vertically in a small, controlled flick.', params: { tilt: 1.39, jaw: 0.75, opening: 0.16, spread: 0.51, radius: 0.055 }, scale: 0.84 },
  },
  build(fx) {
    const { opening, jaw, tilt, release, count, radius, speed, spread } = fx.p as Record<
      'opening' | 'jaw' | 'tilt' | 'release' | 'count' | 'radius' | 'speed' | 'spread', number>;
    const calm = fx.reduced;
    const strength = Math.sqrt(fx.intensity);
    const bead = radius / Math.pow(Math.max(1, fx.look.chunk), 0.68);
    const angle = -tilt + fx.rand.range(-0.032, 0.032);
    const hx = -2.53 * Math.cos(angle), hy = -2.53 * Math.sin(angle);
    const dur = release + 0.64;
    const turn = (t: number, side: number) => {
      const phase = clamp01((t - release) / (calm ? 0.29 : 0.2));
      const out = calm ? 0.62 * ease.smooth(phase) : ease.outBack(phase);
      const squeeze = ease.smooth(clamp01(t / release));
      return angle + side * (0.064 * jaw + 0.048 * (1 - squeeze) + opening * out);
    };
    const scale = (u: number) => (0.84 + 0.16 * ease.outCubic(clamp01(u * dur / release)))
      * (1 - ease.smooth(clamp01((u * dur - release - 0.34) / 0.30)));
    const tip = (t: number, side: number, offset: number): [number, number] => {
      const a = turn(t, side);
      const length = scale(t / dur) * 2.54;
      return [hx + length * Math.cos(a) - offset * side * Math.sin(a), hy + length * Math.sin(a) + offset * side * Math.cos(a)];
    };
    for (const side of [-1, 1]) {
      const rot = (u: number) => turn(u * dur, side);
      fx.shape(tongArm, {
        name: 'tongs', dur, rot, pos: u => [hx + 1.35 * scale(u) * Math.cos(rot(u)), hy + 1.35 * scale(u) * Math.sin(rot(u))],
        size: [u => 1.55 * scale(u), u => 0.44 * scale(u)], color: 'primary', color2: 'secondary', color3: side < 0 ? 'accent' : 'core', glow: 0,
        p: { side, jaw, polish: u => Math.sin(Math.PI * u) },
      });
    }
    fx.shape(ring, { name: 'tongs', dur, pos: u => [hx - 0.23 * scale(u) * Math.cos(angle), hy - 0.23 * scale(u) * Math.sin(angle)],
      size: u => 0.19 * scale(u), p: { radius: 0.7, width: 0.29, bloom: 0 }, color: 'primary', color2: 'core', glow: 0 });
    fx.shape(disc, { name: 'tongs', dur, pos: [hx, hy], size: u => 0.267 * scale(u),
      color: 'secondary', color2: 'accent', glow: 0, p: { radius: 0.665, hole: -0.1, bloom: 0 } });
    fx.shape(disc, { name: 'tongs', dur, pos: [hx, hy], size: u => 0.132 * scale(u),
      color: 'primary', color2: 'core', glow: 0, p: { radius: 0.6, hole: -0.1, bloom: 0 } });

    // A neck of water clings to the opposing lips for the first part of the opening.
    const wet = release + 0.09;
    fx.ribbon({ name: 'film', dur: wet, segments: 18,
      path: (s, u) => {
        const [x, y] = tip(u * wet, -1, -0.065 * jaw);
        const [xx, yy] = tip(u * wet, 1, -0.065 * jaw);
        return [x + (xx - x) * s, y + (yy - y) * s - 0.12 * Math.sin(s * Math.PI) * u];
      },
      width: u => radius * 4.1 * (1 - ease.inCubic(u)), taper: s => 0.42 + 0.7 * (2 * s - 1) ** 2,
      color: ['accent', 'core', 'primary'], glow: 0.12,
    });
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const at = release + 0.018 + i * 0.049 + fx.rand.range(0, 0.014);
        const start = tip(at, side, -0.09 * jaw);
        const v = speed * (calm ? 0.39 : 1) * (1 - i * 0.17);
        fx.sprites({ name: 'spray', sprite: 'drop', at, emit: 0.036, count: count * fx.intensity / 6,
          from: { shape: 'disc', at: start, r: radius }, dir: -1.4 + side * (0.53 + 0.17 * i), spread,
          life: [0.31, 0.52], gravity: calm ? 2.8 : 6.7, drag: 1.9, speed: [0.41 * v, v],
          size: [bead * 0.78, bead * 1.27], rot: 'velocity', aspect: [1.12, 1.72],
          sizeOver: keys([0, 0.45], [0.16, 1], [0.66, 0.95], [1, 0]), color: ['primary', 'core', 'primary'], glow: 0.09,
        });
      }
      const last = release + 0.19;
      fx.sprites({ name: 'drops', sprite: 'drop', at: last, emit: 0.065, count: 3 * fx.intensity,
        from: { shape: 'point', at: tip(last, side, -0.045) }, dir: -1.56 + 0.19 * side, spread: 0.72,
        life: [0.39, 0.51], speed: [0.12, speed * 0.32], gravity: calm ? 3.4 : 8.4, drag: 0.52,
        rot: 'velocity', aspect: [1.15, 1.62], size: [1.1 * bead * strength, 1.84 * bead * strength],
        sizeOver: keys([0, 0.35], [0.21, 1], [0.62, 0.84], [1, 0]), color: ['primary', 'accent', 'secondary'], glow: 0.05,
      });
    }
    fx.sound('hit', { at: release, volume: 0.18, pitch: 1.63 });
    fx.sound('pop', { at: release + 0.083, volume: 0.24, pitch: 1.32 });
  },
});
