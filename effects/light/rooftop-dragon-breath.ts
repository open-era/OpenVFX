import { defineEffect, keys } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';
import { ridgeDragon, ridgeTiles } from '../../shapes/rooftop-dragon-breath.ts';

export default defineEffect({
  id: 'light.rooftop-dragon-breath', title: 'Rooftop dragons exhaling light', category: 'light',
  use: 'Play at the centre of a shrine roof when its two guardian dragons awaken and breathe a star into being.',
  find: {
    en: ['glowing rooftop dragons exhale light', 'twin dragon breath', 'shrine roof guardians', 'dragons breathing radiant beams'],
    zh: ['屋顶双龙吐光', '发光的屋脊龙', '神龙吐息', '双龙戏珠'],
  },
  events: ['spell.cast'], elemental: true, timing: 'once', duration: 2.4,
  extent: 3.15, extentMax: 3.75, center: [0, 1.28], kind: 'glow', objects: ['roof', 'dragons'],
  params: {
    span: { default: 3, min: 2.65, max: 3.6, about: 'Half the roof span, moving the two perches apart.' },
    size: { default: 1.25, min: 1, max: 1.4, about: 'Size of each guardian from foot to horn.' },
    wings: { default: 1, min: 0.66, max: 1.25, about: 'Height of the unfolding wing sails.' },
    rise: { default: 1.32, min: 0.72, max: 1.75, about: 'Height above the jaws where the two streams meet.' },
    width: { default: 0.24, min: 0.13, max: 0.38, about: 'Thickness of the light blown from each mouth.' },
    count: { default: 42, min: 15, max: 84, about: 'Number of loose sparks carried by each breath.' },
    radius: { default: 0.6, min: 0.33, max: 0.85, about: 'Radius of the star kindled by the two jets.' },
    charge: { default: 0.48, min: 0.32, max: 0.7, about: 'Seconds the dragons spend opening their jaws before the exhale.' },
  },
  variants: {
    solstice: { about: 'Golden guardians raise a large sun on wide fans of light.', colors: ['#ffc930','#c34212','#fff79f'], params: { width: 0.36, radius: 0.83, count: 74 } },
    frost: { about: 'Long, thin icy rays meet in a small star high above the roof.', colors: ['#6fdaff','#4945bf','#c4fff0'], params: { rise: 1.72, width: 0.14, radius: 0.35, charge: 0.65 } },
    hatchlings: { about: 'Two small dragons flutter low wings and puff a short, quick greeting.', speed: 1.3, params: { size: 1, wings: 0.72, rise: 0.76, span: 2.7, count: 22, charge: 0.34 } },
  },
  build(fx) {
    const { span, size, wings, rise, width, count, radius, charge } = fx.p as Record<
      'span' | 'size' | 'wings' | 'rise' | 'width' | 'count' | 'radius' | 'charge', number>;
    const phase = fx.rand.angle();
    const calm = fx.reduced;
    const power = Math.sqrt(fx.intensity);
    const perch = span * 0.52;
    const mouthX = perch - 0.61 * size;
    const mouthY = 0.35 + 0.96 * size;
    const peak = mouthY + rise;
    const length = Math.hypot(mouthX, rise);
    const beat = charge / fx.duration;
    const unfold = keys([0, 0], [beat * 0.78, 1], [0.72, 1], [0.9, 0]);
    const roof = keys([0, 0], [beat * 0.65, 1], [0.76, 1], [0.93, 0]);
    const gape = keys([0, 0], [beat * 0.56, 0], [beat, 1], [0.61, 1], [0.73, 0]);
    const breathe = 1.72 - charge;
    const starTime = charge + 0.24;
    const star = keys([0, 0], [0.17, 1], [0.34, 0.72], [0.68, 0.93], [0.98, 0]);

    fx.shape(disc, { name: 'reflection', space: 'ground', color: 'secondary', color2: 'primary',
      size: [u => span * 0.77 * roof(u), u => 0.76 * roof(u)], p: { hole: -0.1 }, glow: 0.24 });
    fx.shape(ridgeTiles, { name: 'roof', size: [u => span * roof(u), u => 0.98 * roof(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.06 });
    for (const side of [-1, 1]) {
      fx.shape(ridgeDragon, {
        name: 'dragons', size: u => 1.21 * size * unfold(u),
        pos: u => [side * perch * roof(u), 0.35 * roof(u) + size * 0.66 * unfold(u)],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.26,
        p: { facing: -side, gape, sail: u => wings * (calm ? 0.93 : 0.78 + 0.22 * gape(u)) },
      });
      const x = side * mouthX;
      const angle = Math.atan2(rise, -x);
      const wave = (u: number) => calm ? phase : phase - 10 * u;
      for (const strand of [-1, 0, 1]) {
        const bright = strand === 0;
        fx.ribbon({
          name: 'breath', at: charge, dur: breathe, segments: 26,
          path: (s, u) => {
            const arc = Math.sin(Math.PI * s);
            const offset = arc * width * (0.88 * strand + 0.25 * Math.sin(8*s + wave(u) + strand));
            return [x * (1-s) + side * offset * rise / length, mouthY + s * rise - 0.12 * arc + offset * mouthX / length];
          },
          head: u => Math.min(1, u * breathe / 0.24), tail: u => Math.max(0, (u - 0.76) / 0.24),
          width: u => width * (bright ? 1.1 : 0.39) * power * Math.min(1, u * 12, (1-u)*6),
          taper: s => 0.3 + 0.94 * Math.sin(s * 2.5),
          color: bright ? ['accent', 'core', 'primary'] : ['primary', 'secondary', 'accent'], glow: bright ? 0.7 : 0.35,
        });
      }
      fx.field({
        name: 'sparks', at: charge, emit: breathe * 0.73, count: count * fx.intensity,
        from3d: { shape: 'cone', at: [x, mouthY, 0], h: length * 0.33, r: width * 0.98 },
        dir: angle, spread: 0.64, speed: [length * 1.35, length * 2.25], gravity: -0.28,
        drag: 0.85, flow: { strength: 0.26, scale: 0.36, z: 0.52 },
        life: [0.3, 0.57], size: [0.055, 0.105], sprite: 'spark', aspect: [1.1, 2.1],
        sizeOver: keys([0, 0.24], [0.34, 1], [1, 0]), color: ['core', 'accent', 'primary'], glow: 0.86,
      });
    }
    const pos = [0, peak] as const;
    const dur = 2.27 - starTime;
    if (fx.look.edge > 0.2) fx.shape(glow, { name: 'radiance', pos, at: starTime, dur,
      size: u => 1.62 * radius * star(u), color: 'primary', color2: 'accent', glow: 1 });
    fx.shape(burst, { name: 'radiance', pos, at: starTime, dur, size: u => radius * star(u) * 1.24,
      color: 'accent', color2: 'core', rot: u => phase + (calm ? 0 : u * 0.78),
      p: { spikes: 6, sharp: 2, inner: 0.33, jitter: 0.12 }, glow: 0.52 });
    fx.shape(disc, { name: 'pearl', pos, at: starTime, dur, size: u => 0.45 * radius * star(u),
      color: 'primary', color2: 'core', p: { hole: -0.1 }, glow: 0.53 });
    fx.sound('hit', { at: starTime, volume: 0.38, pitch: 1.55 });
  },
});
