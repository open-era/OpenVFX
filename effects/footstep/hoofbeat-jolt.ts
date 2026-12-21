import { defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import { billow } from '../../shapes/matter.ts';

type Param = 'radius' | 'weight' | 'count' | 'speed' | 'spread' | 'size' | 'hang' | 'grit';

export default defineEffect({
  id: 'footstep.hoofbeat-jolt', title: 'Hoofbeat camera jolt with dust', category: 'footstep',
  use: 'Play at each hoof contact to kick the camera and throw two low fans of dirt away from a fresh shoe print.',
  find: {
    en: ['hoofbeat camera jolt with dust', 'horse hoof impact camera shake', 'dusty hoof strike', 'gallop screen bump', 'horseshoe print dust kick'],
    zh: ['马蹄落地扬尘镜头震动', '马蹄踏地', '马蹄印扬尘', '奔马镜头抖动'],
  },
  kind: 'spray', objects: [], events: ['footstep', 'land.heavy'], elemental: true,
  timing: 'once', duration: 0.72, extent: 1.65, extentMax: 2.25, center: [0, 0.18],
  params: {
    radius: { default: 0.35, min: 0.24, max: 0.48, about: 'Half width of the hoof impression in ground units.' },
    weight: { default: 0.95, min: 0.5, max: 1.45, about: 'Pressure of the step, deepening the print and driving the camera kick.' },
    count: { default: 18, min: 8, max: 32, about: 'Number of rolling dust puffs split between the heels.' },
    speed: { default: 5.1, min: 3.2, max: 6.6, about: 'Fastest sideways throw of the dust in units per second.' },
    spread: { default: 0.82, min: 0.38, max: 1.35, about: 'Opening angle of each fan of powder in radians.' },
    size: { default: 0.21, min: 0.13, max: 0.29, about: 'Radius of the largest clumps of powder.' },
    hang: { default: 0.56, min: 0.39, max: 0.63, about: 'Seconds the last curls of dust hang in the air.' },
    grit: { default: 12, min: 4, max: 24, about: 'Number of coarse grains knocked loose by the shoe.' },
  },
  variants: {
    trot: {
      about: 'A small clipped step with a shallow print and a restrained camera tap.',
      params: { weight: 0.55, radius: 0.27, count: 10, speed: 3.6, hang: 0.4, grit: 6 }, speed: 1.25, pitch: 1.2,
    },
    stampede: {
      about: 'A hard landing that jolts the view and flings dense banks of ochre dirt wide.',
      colors: ['#dda358', '#78452e', '#f4cb8c', '#ffedbb'],
      params: { weight: 1.4, radius: 0.45, speed: 6.5, count: 30, size: 0.26, grit: 22 }, pitch: 0.8,
    },
    powderSnow: {
      about: 'Slow pale fans lift from a deep print in fresh snow without throwing stones.',
      colors: ['#baddff', '#6685bb', '#e8faff', '#ffffff'], parts: { grit: { off: true } },
      params: { spread: 1.25, size: 0.28, speed: 4.2, hang: 0.63, count: 26 }, shake: 0.5, speed: 0.84,
    },
  },
  build(fx) {
    const { radius, weight, count, speed, spread, size, hang, grit } = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const lean = fx.rand.range(-0.18, 0.18);
    const throwSpeed = speed * k * (fx.reduced ? 0.48 : 1);
    const depth = r * weight;
    fx.feel({ shake: Math.min(0.8, 0.38 * weight * k), zoom: 0.029 * weight * k });
    fx.sound('hit', { pitch: fx.rand.range(0.65, 0.74), volume: 0.74 });
    fx.sound('hit', { at: 0.043, pitch: 1.24, volume: 0.23 });

    // The shoe beds into the soil as one piece. The heel ends wear away first.
    const wear = fall(0.57, ease.smooth);
    // A tapered frog presses into the centre between the two heel bars.
    fx.ribbon({
      name: 'print', space: 'ground', dur: 0.52, segments: 12,
      path: s => {
        const h = r * (s * 0.97 - 0.65);
        return [-lean * h, h];
      },
      width: u => depth * 0.72 * wear(u), taper: s => (1 - s) ** 0.8,
      color: ['secondary', 'accent'], glow: 0,
    });
    for (const lip of [false, true]) {
      fx.ribbon({
        name: 'print', space: 'ground', dur: 0.58, segments: 36,
        path: (s, u) => {
          const a = (s - 0.5) * 4.82;
          const b = r * (1 + (lip ? 0.14 : 0) + 0.09 * (1 - u) ** 5);
          const x = b * Math.sin(a) * (0.96 + 0.08 * Math.cos(a));
          const y = b * (1.04 * Math.cos(a) - 0.09 * Math.cos(2 * a) - 0.1);
          return [x - lean * y, y + lean * x];
        },
        head: u => 0.5 + 0.5 * wear(u), tail: u => 0.5 - 0.5 * wear(u),
        width: u => depth * (lip ? 0.12 : 0.42) * wear(u), taper: s => 0.7 + 0.3 * Math.sin(Math.PI * s),
        color: lip ? ['primary', 'accent', 'primary'] : 'secondary', glow: 0,
      });
    }

    // Split the spray at the two heels, leaving the pressed toe readable between them.
    for (const side of [-1, 1]) {
      const x = side * 0.83 * r;
      const y = -0.52 * r + lean * x;
      const delay = side === 1 ? 0.015 : 0;
      const angle = fx.rand.range(0.08, 0.25) + (side === -1 ? 0.35 : 0);
      const dir = side === 1 ? angle : Math.PI - angle;
      const speedOut = throwSpeed * fx.rand.range(0.92, 1) * (side === 1 ? 0.78 : 1);
      const puffSize = size * k * (fx.look.solid > 0 ? 0.86 : 1.14);
      const swell = keys([0, 0.19], [0.24, 0.88], [0.56, 1.12], [0.8, 0.86], [1, 0]);
      fx.shape(billow, {
        name: 'dustBank', at: delay, dur: hang, color: 'secondary', color2: 'primary', color3: 'accent',
        pos: u => [x + side * speedOut * 0.15 * ease.outCubic(u), y + Math.sin(angle) * speedOut * 0.15 * ease.out(u)],
        size: [u => 2.34 * size * k * swell(u), u => 1.62 * size * k * swell(u)], rot: side * angle * 0.6,
        p: { age: u => u, light: u => 0.48 * (1 - u) }, alpha: fade(0.08, 0.62), glow: 0,
      });
      fx.sprites({
        name: 'dust', at: delay, sprite: 'puff', count: count * fx.intensity * 0.5, emit: 0.045,
        from: { shape: 'disc', at: [x, y], r: 0.29 * r }, dir, spread, speed: [0.48 * speedOut, speedOut],
        drag: 4.2, gravity: -0.86, life: [0.64 * hang, hang], size: [0.53 * puffSize, puffSize],
        sizeOver: keys([0, 0.25], [0.18, 0.9], [0.48, 1.16], [0.76, 0.83], [1, 0]),
        aspect: [1, 1.44], rot: [-0.36, 0.36], spin: -side * 1.6, alpha: 0.82, alphaOver: fade(0.06, 0.64),
        material: 'earth', color: ['primary', 'accent', 'secondary'], glow: 0,
      });
      fx.sprites({
        name: 'powder', at: delay + 0.036, sprite: 'mote', count: 0.7 * count * fx.intensity, emit: 0.035,
        from: { shape: 'disc', at: [x, y], r: 0.36 * r }, dir: dir + side * 0.29, spread: spread * 1.2,
        speed: [0.54 * speedOut, 1.13 * speedOut], drag: 4.4, gravity: -1.4, life: [0.54 * hang, hang],
        size: [0.12 * size * k, 0.31 * size * k], sizeOver: fall(0.44), alphaOver: fade(0.08, 0.52),
        color: ['accent', 'primary'], glow: 0,
      });
      fx.sprites({
        name: 'grit', sprite: 'shard', at: delay, count: grit * 0.5 * fx.intensity,
        from: { shape: 'disc', at: [x, y], r: 0.18 * r }, life: [0.21, 0.39],
        dir: dir + side * 0.58, spread: 0.8 * spread, speed: [0.49 * speedOut, 0.94 * speedOut],
        gravity: 13 * k, drag: 1.6, spin: [-8, 8], size: [0.029 * k, 0.069 * k], aspect: [1, 1.6],
        sizeOver: fall(0.5), color: ['primary', 'accent', 'secondary'], material: 'earth', glow: 0,
      });
    }
  },
});
