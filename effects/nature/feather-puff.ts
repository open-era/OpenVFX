import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { looseDown, yieldingPillow } from '../../shapes/feather-puff.ts';

function puff(fx: Fx, calm: boolean) {
  const { p, rand, look } = fx;
  const k = Math.sqrt(fx.intensity);
  const drift = calm ? 0.55 : 1;
  const press = keys([0, 0], [0.08, 0.12], [0.17, 1], [0.36, 0.84], [0.63, 0.28], [1, 0]);
  const pillow = keys([0, 0], [0.06, 1], [0.68, 1], [0.92, 0]);
  fx.shape(yieldingPillow, {
    name: 'cushion', dur: 1.78, color: 'primary', color2: 'secondary', color3: 'core',
    pos: [0, -0.19 * k], glow: 0,
    size: [u => k * p.cushion! * pillow(u) * (1 + 0.08 * press(u)), u => k * p.cushion! * 0.54 * pillow(u)],
    p: { dip: u => press(u) * p.sink! * (calm ? 0.5 : 1) },
  });

  // Stagger the fan across two heights so even neighbouring quills drift apart.
  const n = Math.max(3, Math.round(p.count! * k * (calm ? 0.7 : 1)));
  for (let i = 0; i < n; i++) {
    const lane = (2 * i + 1 - n + rand.range(-0.36, 0.36)) / n;
    const side = lane > 0 ? 1 : -1;
    const small = i % 2 === 1;
    const phase = rand.angle();
    const at = 0.12 + rand.range(0, 0.13) + (small ? 0.07 : 0);
    const dur = p.hang! * rand.range(0.94, 1) * (small ? 0.84 : 1);
    const rise = rand.range(1.22, 1.67);
    const reach = lane * p.spread!;
    const high = p.loft! * (1 - 0.48 * lane * lane) * (small ? 0.62 : 1) * rand.range(0.87, 1.07);
    const radius = k * p.length! * rand.range(0.86, 1.12) * (small ? 0.68 : 1);
    const open = keys([0, 0], [0.11, 0.93], [0.19, 1], [0.66, 0.94], [0.84, 0.68], [0.99, 0]);
    const wave = (u: number) => Math.sin(phase + u * p.flutter! * 6.283) * drift;
    const tilt = rand.range(-0.4, 0.4);
    fx.shape(looseDown, {
      name: small ? 'tufts' : 'plumes', at, dur,
      color: small ? 'accent' : 'primary', color2: i % 3 === 0 ? 'secondary' : 'core', color3: 'core', glow: 0.05,
      pos: u => {
        const out = ease.outCubic(Math.min(1, u * 1.55));
        const time = u * dur;
        const x = reach * (0.13 + out * 0.87) + 0.15 * wave(u) * out;
        const y = high * ease.outCubic(Math.min(1, u * rise)) - look.gravity * 0.49 * time * time + 0.06 * wave(u) * out;
        const floor = look.floor?.y;
        const height = k * drift * y + look.lift * time * time * 0.5;
        return [k * drift * x + look.wind * time * time * 0.5, floor != null && floor <= 0 ? Math.max(floor, height) : height];
      },
      rot: u => (side < 0 ? Math.PI : 0) + side * (tilt + 0.98 * (1 - u) + wave(u) * 0.67),
      size: [u => radius * open(u), u => radius * open(u) * p.width! * (0.82 + 0.17 * wave(u))],
      p: { hand: side, bend: u => 0.38 + wave(u) * 0.15 },
    });
  }
  fx.sprites({
    name: 'fluff', at: 0.17, sprite: 'petal', count: p.fluff! * fx.intensity, emit: 0.2,
    dir: Math.PI / 2, spread: 2.55, speed: [1.4 * drift, 3.25 * drift], drag: 2.4, gravity: 1.65,
    life: [0.55, 1.21], size: [0.04 * k, 0.08 * k], aspect: [1.2, 1.9],
    sizeOver: keys([0, 0], [0.18, 1], [0.52, 0.86], [1, 0]), color: ['core', 'accent', 'secondary'], glow: 0.1,
  });
  fx.sound('whoosh', { at: 0.13, volume: 0.22, pitch: 1.32 });
}

export default defineEffect({
  id: 'nature.feather-puff',
  title: 'Soft feather puff',
  category: 'nature',
  use: 'Play at the point of a soft landing to lift a fan of down that rocks and floats back down.',
  find: {
    en: ['soft feathers puffing gently', 'puff of down', 'fluttering feathers', 'pillow fluff', 'soft landing'],
    zh: ['羽毛轻轻蓬起', '绒毛飞散', '羽绒飘落', '枕头羽毛', '轻轻落地'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 2.2,
  extent: 1.96, extentMax: 2.8, center: [0, 0.33],
  kind: 'motes', objects: ['cushion'],
  params: {
    count: { default: 9, min: 5, max: 14, about: 'How many feathers lift together.' },
    length: { default: 0.4, min: 0.29, max: 0.47, about: 'Half the length of a large feather.' },
    width: { default: 0.76, min: 0.58, max: 0.86, about: 'Breadth of each vane relative to its length.' },
    spread: { default: 1.49, min: 0.91, max: 2.12, about: 'How far the outside feathers drift sideways.' },
    loft: { default: 1.52, min: 1, max: 2.14, about: 'Height of the air puff at its centre.' },
    hang: { default: 1.78, min: 1.19, max: 1.85, about: 'Seconds the longest feather stays in the air.' },
    flutter: { default: 1.4, min: 0.65, max: 2.4, about: 'Number of rocking cycles during the glide.' },
    fluff: { default: 14, min: 0, max: 27, about: 'Tiny scraps of down around the quills, 0 for none.' },
    cushion: { default: 0.55, min: 0, max: 1.54, about: 'Half-width of the pillow under the puff, 0 for none.' },
    sink: { default: 0.66, min: 0.23, max: 1, about: 'Depth of the hollow pressed into the cushion.' },
  },
  variants: {
    sinkingCushion: {
      about: 'A broad upholstered cushion sinks deeply and squeezes out a spray of pale down.',
      colors: ['#fff1d2', '#db9890', '#f7c6a3'], parts: { cushion: { colors: ['#9577ca', '#523867', '#ffdcba'] } },
      params: { cushion: 1.47, sink: 1, count: 12, spread: 1.82, loft: 1.81 },
    },
    snowDown: {
      about: 'A few broad white and blue feathers float slowly away without a pillow.',
      colors: ['#c0e3ff', '#709bce', '#effdff'], speed: 0.76, objects: false,
      params: { count: 5, length: 0.46, width: 0.83, flutter: 0.83, fluff: 6 },
    },
    goldFinch: {
      about: 'Small golden feathers spring up in a quick narrow fan for a bird taking flight.',
      colors: ['#ffc338', '#bb691e', '#ffea84'], speed: 1.3, objects: false,
      params: { length: 0.3, spread: 1.02, count: 13, loft: 2.05, flutter: 2.13 },
    },
    gavelPuff: {
      about: 'A firm strike presses a burgundy velvet cushion and snaps a quick high burst of ivory down out of it.',
      colors: ['#f6ecd2', '#c9a46a', '#fff8e6'], speed: 1.24,
      parts: { cushion: { colors: ['#8e2f3c', '#45141d', '#d6a85a'] } },
      params: { cushion: 1.04, sink: 0.96, count: 11, spread: 1.56, loft: 1.96, hang: 1.52, flutter: 1.72, fluff: 18 },
    },
  },
  build: fx => puff(fx, false),
  reduced: fx => puff(fx, true),
});
