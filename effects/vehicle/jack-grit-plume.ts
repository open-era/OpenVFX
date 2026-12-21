import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { scissorJack } from '../../shapes/scissor-jack.ts';

export default defineEffect({
  id: 'vehicle.jack-grit-plume',
  title: 'Car jack grit plume',
  category: 'vehicle',
  use: 'Place at the centre of the footplate when a car jack takes the load on loose dirt, hiding the jack if the game draws its own.',
  find: {
    en: ['grit plume around car jack', 'scissor jack dust kickup', 'roadside tire change', 'dust rising around jack base', 'car lift on gravel', 'pit stop jack dust'],
    zh: ['汽车千斤顶底座扬尘', '剪式千斤顶', '换轮胎扬起砂砾', '路边修车尘土', '举升汽车溅起碎石'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.22,
  extent: 1.78, extentMax: 2.38, center: [0, 0.65],
  kind: 'vapour', objects: ['jack'],
  params: {
    foot: { default: 0.51, min: 0.35, max: 0.7, about: 'Half the width of the plate that squeezes grit out of the ground.' },
    lift: { default: 0.43, min: 0.29, max: 0.53, about: 'Height gained by each tier of the open scissor arms above its pivot.' },
    count: { default: 14, min: 7, max: 23, about: 'Number of little rising dust clumps at each edge of the foot.' },
    radius: { default: 0.24, min: 0.15, max: 0.33, about: 'Radius of the largest dust curls.' },
    speed: { default: 3.8, min: 2.5, max: 5.1, about: 'Speed of the first upward gust in units per second.' },
    spread: { default: 0.32, min: 0.12, max: 0.55, about: 'Outward lean of the two plumes in radians.' },
    grit: { default: 18, min: 7, max: 32, about: 'Grains of gravel tossed up on each side.' },
    grain: { default: 0.055, min: 0.035, max: 0.079, about: 'Half width of the largest fragments.' },
  },
  variants: {
    roadside: {
      about: 'A narrow emergency jack stirs two short wisps on clean pavement.',
      params: { foot: 0.38, lift: 0.32, count: 8, radius: 0.16, grit: 9, speed: 2.6 }, speed: 1.25,
    },
    quarry: {
      about: 'A wide plate on rough shale throws chunky stones through ochre dust.',
      colors: ['#ca7642', '#563d39', '#ecb975', '#ffeed0'], params: { foot: 0.68, grain: 0.078, grit: 31, spread: 0.5, radius: 0.28 },
    },
    powder: {
      about: 'Fine pale powder drifts high and close against a fully extended jack.',
      colors: ['#98b3cd', '#445579', '#c5e7ed', '#fffaf1'], speed: 0.8,
      params: { lift: 0.52, speed: 5, spread: 0.14, count: 22, grain: 0.036, radius: 0.3 },
    },
  },
  build(fx) {
    const { foot, lift, count, radius, speed, spread, grit, grain } = fx.p as Record<
      'foot' | 'lift' | 'count' | 'radius' | 'speed' | 'spread' | 'grit' | 'grain', number>;
    const k = Math.sqrt(fx.intensity);
    const skew = (fx.rand.next() < 0.5 ? -1 : 1) * (0.08 + fx.rand.next() * 0.08);
    const r = radius * k * (1 + 1.04 * fx.look.edge) / Math.sqrt(fx.look.chunk);
    const chip = grain * (1 + 0.58 * fx.look.edge);
    const press = 0.085;
    const fold = fall(0.76, ease.inOut);
    const open = keys([0, 0.18], [0.08, 0.146], [0.28, lift * 0.88], [0.48, lift], [0.75, lift], [1, 0.16]);

    // The far edge vents first; leave the space under the screw open.
    for (const side of [-1, 1]) {
      const launch = press + (side * skew < 0 ? 0.064 : 0) + fx.rand.next() * 0.016;
      const jet = speed * (1 + side * skew);
      fx.sprites({
        name: 'plume', sprite: 'puff', at: launch, emit: 0.19, count: count * fx.intensity,
        from: { shape: 'point', at: [side * foot, 0.046] }, dir: Math.PI / 2 - side * spread, spread: 0.56,
        life: [0.56, 0.86], speed: [jet * 0.46, jet], gravity: -1.18, drag: 3.2,
        rot: [-3, 3], spin: [-3.2, 3.2], size: [0.55 * r, r], sizeOver: keys([0, 0.16], [0.31, 0.93], [0.54, 1.1], [1, 0]),
        color: ['secondary', 'primary', 'accent'], alphaOver: fall(0.36), glow: 0,
      });
    }
    fx.shape(scissorJack, {
      name: 'jack', dur: 1.06, pos: u => [0, 0.65 * fold(u) + 0.1 * Math.max(0, 1 - u * 12)],
      size: fold, color: 'primary', color2: 'secondary', color3: 'core', glow: 0, p: { rise: open, foot },
    });
    for (const side of [-1, 1]) {
      const x = side * foot;
      // A second, smaller roll escapes around the front lip as the arms open.
      fx.sprites({
        name: 'curls', sprite: 'puff', at: press + 0.055, emit: 0.36, count: count * 0.85 * fx.intensity,
        from: { shape: 'disc', at: [x * 0.69, 0.046], r: foot * 0.16 }, dir: Math.PI / 2 - side * (spread + 0.43), spread: 0.85,
        life: [0.36, 0.62], speed: [0.25 * speed, 0.62 * speed], drag: 4.6, gravity: -1.26,
        size: [r * 0.34, r * 0.71], spin: [-4, 4], sizeOver: keys([0, 0.33], [0.24, 1], [0.63, 0.85], [1, 0]),
        color: ['accent', 'primary', 'secondary'], alphaOver: fall(0.38), glow: 0,
      });
      fx.sprites({
        name: 'gravel', sprite: 'shard', at: press, emit: 0.112, count: grit * fx.intensity,
        from: { shape: 'point', at: [x, 0.025] }, dir: Math.PI / 2 - side * (spread * 0.72 + 0.16), spread: 0.78,
        life: [0.31, 0.48], speed: [3.9 * k, 5.65 * k], drag: 2.1, gravity: 12,
        size: [chip * 0.52, chip], aspect: [1, 1.45], spin: [-10, 10], sizeOver: fall(0.48),
        color: ['core', 'accent', 'secondary'], glow: 0,
      });
      fx.sprites({
        name: 'fines', sprite: 'mote', at: press + 0.036, emit: 0.16, count: grit * 1.55 * fx.intensity,
        from: { shape: 'point', at: [x, 0.04] }, dir: Math.PI / 2 - side * spread, spread: 0.88,
        speed: [speed * 0.66, speed * 1.29], drag: 2.9, gravity: 1.55, life: [0.46, 0.87],
        size: [chip * 0.35, chip * 0.68], sizeOver: fall(0.55), color: ['core', 'accent', 'primary'], glow: 0,
      });
    }
    fx.feel({ at: press, shake: 0.065 });
    fx.sound('hit', { at: press, volume: 0.43 });
  },
});
