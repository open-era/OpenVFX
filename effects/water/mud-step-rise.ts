import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { mudTerrace } from '../../shapes/mud-terrace.ts';

const smooth = (t: number) => {
  const f = Math.max(0, Math.min(1, t));
  return f * f * (3 - 2 * f);
};

export default defineEffect({
  id: 'water.mud-step-rise', category: 'water', title: 'Water climbing mud steps',
  use: 'Place at the base level beneath the middle of a muddy stairway when a surge runs uphill over the ledges.',
  find: {
    en: ['water climbing mud steps', 'flood surging up earthen stairs', 'uphill wave on a terraced bank', 'reverse cascade over clay ledges'],
    zh: ['水流爬上泥阶', '洪水漫上土台阶', '逆流而上的水浪', '泥坡阶梯涌水'],
  },
  events: ['water.splash'], timing: 'once', duration: 2.4, extent: 2.35, extentMax: 2.95, center: [0, 1],
  kind: 'liquid', objects: ['bank', 'clods'], elemental: true,
  params: {
    tread: { default: 0.78, min: 0.59, max: 0.96, about: 'Horizontal run of each muddy tread.' },
    rise: { default: 0.5, min: 0.33, max: 0.64, about: 'Height from one tread to the next.' },
    width: { default: 0.28, min: 0.16, max: 0.4, about: 'Depth of the moving sheet of water.' },
    climb: { default: 1.45, min: 1.04, max: 1.69, about: 'Seconds the front takes to clear the bank.' },
    grit: { default: 1, min: 0.25, max: 1.85, about: 'Roughness of the cut clay and its rolled edges.' },
    spray: { default: 14, min: 4, max: 32, about: 'Drops kicked out above each ledge.' },
    lift: { default: 1.85, min: 1.1, max: 2.6, about: 'Launch speed of the spray at each lip.' },
  },
  variants: {
    seep: { about: 'A narrow seep creeps up gently sloping mud steps.', params: { rise: 0.34, width: 0.16, climb: 1.69, lift: 1.1, spray: 5 } },
    torrent: { about: 'A broad frothing rush overtops short steep ledges.', params: { tread: 0.64, rise: 0.61, climb: 1.08, spray: 30, width: 0.39, lift: 2.5 } },
    redClay: { about: 'Clear blue runoff rolls over long rusty clay shelves.', parts: { bank: { colors: ['#cb763f', '#6e3329', '#8a4e30'] }, clods: { colors: '#8a4e30' } }, colors: ['#24bcda', '#16528f', '#76e3d7', '#e3ffff'], params: { tread: 0.94, rise: 0.42, grit: 1.7 } },
  },
  build(fx) {
    const { tread, rise, width, climb, grit, spray, lift } = fx.p as Record<'tread' | 'rise' | 'width' | 'climb' | 'grit' | 'spray' | 'lift', number>;
    const calm = fx.reduced;
    const phase = fx.rand.angle();
    const depth = width * Math.pow(fx.intensity, 0.24);
    const length = fx.duration;
    const front = (u: number) => Math.min(1, Math.max(0, (length * u - 0.04) / climb));
    const drain = (u: number) => smooth((length * u - climb - 0.07) / (2.015 - climb));
    const pool = keys([0, 0.12], [0.09, 1], [0.48, 0.9], [0.84, 0]);
    fx.shape(disc, { name: 'pool', space: 'ground', pos: [-2 * tread, 0], size: [u => tread * pool(u), u => depth * 1.42 * pool(u)],
      color: 'secondary', color2: 'primary', p: { radius: 0.74, hole: -0.1, bloom: 0 } });
    fx.shape(ring, { name: 'pool', space: 'ground', pos: [-2 * tread, 0], dur: climb * 0.64,
      size: [tread, depth * 1.65], color: 'accent', color2: 'core', p: { radius: ramp(0.25, 0.91, ease.out), width: ramp(0.14, 0), bloom: 0 }, alpha: fall(0.45) });

    // Each row ends at the same cut face; the base is the widest shelf.
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * tread;
      const y = (i + 1) * rise;
      const half = (2.5 * tread - x) / 2;
      const h = rise * 0.69;
      const at = 0.04 + climb * (i + 0.91) / 5;
      const show = (u: number) => smooth((u + 0.025) / 0.09) * (1 - smooth((u - 0.84) / 0.105));
      fx.shape(mudTerrace, { name: 'bank', pos: u => [2.5 * tread - half * show(u), (y - rise * 0.52) * show(u)],
        size: [u => (half + 0.26 * h) * show(u), u => h * show(u)], color: 'accent', color2: 'secondary', color3: 'primary',
        p: { span: half / h + 0.26, grit, wet: u => smooth((u * length - at) / 0.22) } });
      if (i === 0 || i === 3) fx.mesh({ name: 'clods', geometry: 'chunks', count: 5, pos: [x + 0.14 * tread, 0, y],
        size: u => 0.17 * rise * smooth((u - 0.08) / 0.055) * (1 - smooth((u - 0.69) / 0.07)), radius: 0.18 * tread, variation: 0.64,
        speed: 0, gravity: 0, lift: 0, spin: 0, color: 'accent', color2: 'secondary', color3: 'primary', fallback: 'none' });
    }

    // Treads and risers overlap briefly, rounding each turn rather than stopping at the corner.
    const stream = (s: number, u: number, offset: number): [number, number] => {
      const t = Math.min(4.999, 5 * s);
      const i = Math.floor(t);
      const f = t - i;
      const step = i < 4 ? smooth((f - 0.62) / 0.38) : 0;
      const wall = i < 4 ? Math.sin(Math.PI * step) : 0;
      const wave = Math.sin(36 * s - u * (calm ? 3 : 18) + phase) * (calm ? 0.018 : 0.073);
      const shift = (offset + wave) * depth;
      const x = (i - 2.5 + smooth(f / (i < 4 ? 0.91 : 1))) * tread;
      return [x - (0.24 * depth + shift) * wall, (i + step) * rise + depth * 0.38 + shift * (1 - wall)];
    };
    const level = (u: number) => smooth(u / 0.07) * (1 - smooth((u - 0.77) / 0.16));
    const ends = (s: number) => 0.38 + 0.62 * Math.sin(Math.PI * s) ** 0.45;
    fx.ribbon({ name: 'surge', segments: 120, head: front, tail: drain, path: (s, u) => stream(s, u, 0),
      width: u => depth * level(u), taper: ends, color: ['secondary', 'primary', 'secondary', 'primary', 'accent'] });
    fx.ribbon({ name: 'current', segments: 120, head: front, tail: drain, path: (s, u) => stream(s, u, 0.17),
      width: u => depth * 0.48 * level(u), taper: ends, color: ['primary', 'accent', 'primary', 'accent', 'primary'] });
    fx.ribbon({ name: 'foam', segments: 120, head: front, tail: drain, path: (s, u) => stream(s, u, 0.36),
      width: u => depth * 0.16 * level(u), taper: s => ends(s) * (0.75 + 0.24 * Math.sin(52 * s + phase)), color: ['accent', 'core', 'core', 'accent', 'core'] });
    const crest = (u: number) => depth * level(u) * (1 - smooth((u * length - climb) / 0.27));
    for (let j = 0; j < 3; j++) {
      const radius = 0.59 - j * 0.105;
      const bump = fx.rand.range(0.14, 0.43);
      fx.shape(disc, { name: 'foam', pos: u => stream(Math.max(0, front(u) - j * 0.016), u, bump),
        size: [u => crest(u) * radius * 1.1, u => crest(u) * radius * 0.87],
        color: 'core', color2: j % 2 ? 'core' : 'primary', p: { radius: 0.72, hole: -0.1, bloom: 0 } });
    }
    for (let i = 0; i < 4; i++) {
      const at = 0.04 + climb * (i + 0.91) / 5;
      const x = (i - 1.5) * tread;
      const y = (i + 1) * rise + depth * 0.48;
      const speed = lift * (calm ? 0.43 : 1);
      fx.field({ name: 'spray', at, count: Math.round(spray * fx.intensity), emit: 0.095, sprite: 'mote',
        from3d: { shape: 'box', at: [x, y, 0], w: tread * 0.21, h: depth * 0.32, d: depth * 1.65 },
        dir: 1.35, spread: 2.28, tilt: fx.rand.range(-0.32, 0.32), speed: [0.45 * speed, speed], gravity: 6.7, drag: 1.2,
        life: [0.21, 0.42], size: [0.035, 0.078], sizeOver: fall(0.26, ease.in), color: ['core', 'accent', 'primary'] });
      fx.sound('splash', { at, pitch: 0.8 + 0.12 * i, volume: 0.23 });
    }
  },
});
