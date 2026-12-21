import { defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { cocoaMug, cocoaPuff, cocoaSurface } from '../../shapes/liquid-cocoa-marshmallows.ts';

function build(fx: Fx) {
  const { count, radius, height, size, flight, spread, splash, bob } = fx.p as Record<
    'count' | 'radius' | 'height' | 'size' | 'flight' | 'spread' | 'splash' | 'bob', number>;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced ? 0.5 : 1;
  const n = Math.max(1, Math.min(6, Math.round(count * k)));
  const width = radius * k;
  const phase = fx.rand.angle();
  const appear = keys([0, 0.24], [0.09, 1], [0.81, 1], [0.88, 0.79], [0.96, 0.08], [0.98, 0]);
  const cup = (u: number) => width * appear(u);
  fx.shape(cocoaMug, {
    name: 'mug', dur: fx.duration, pos: u => [0, -0.38 * cup(u)],
    size: [u => 1.55 * cup(u), u => 1.28 * cup(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { weave: phase },
  });
  fx.shape(cocoaSurface, {
    name: 'cocoa', space: 'ground', dur: fx.duration, size: [cup, u => 0.365 * cup(u)],
    color: fx.recoloured('cocoa') ? 'primary' : 'gold', color2: 'secondary', color3: 'core', glow: 0,
    p: { phase: u => phase + 2.6 * calm * u, toast: fx.recoloured('cocoa') ? 0 : 1 },
  });

  // Alternate the front and back of the drink. A miss never makes a phantom splash.
  const lanes = [-0.36, 0.34, -0.02, 0.63, -0.63, 0.15];
  const side = fx.rand.sign();
  for (let i = 0; i < n; i++) {
    const at = 0.025 + (n > 1 ? 0.82 * i / (n - 1) : 0.22);
    const r = k * size * fx.rand.range(0.9, 1.07);
    const lane = n === 1 ? -0.15 : lanes[i]!;
    const room = Math.min(width * spread, (0.88 * width - 0.84 * r) / 0.66);
    const x = room * side * (lane + fx.rand.range(-0.028, 0.028));
    const z = width * ((i === 1 || i === 4 || i === 5 ? -0.107 : 0.083) + fx.rand.range(-0.025, 0.025));
    const h = height * k * calm * fx.rand.range(0.86, 1);
    const travel = flight * fx.rand.range(0.93, 1.03);
    const g = fx.look.gravity;
    const cross = g > 0 ? travel / Math.sqrt(g) : Infinity;
    const air = Math.min(0.72, cross);
    const drift = fx.look.wind * air * air * 0.5;
    const endX = x + drift;
    const hit = at + air;
    const lands = cross <= air && Math.abs(endX) < 0.81 * width;
    const dur = lands ? fx.duration * 0.94 - at : air;
    const tilt = fx.rand.range(-0.35, 0.35);
    const turn = fx.rand.range(-1.3, 1.3) * calm;
    const age = (u: number) => Math.max(0, u * dur - air);
    const arc = (u: number) => Math.min(1, u * dur / air);
    const shrink = (u: number) => lands ? appear((at + u * dur) / fx.duration) : Math.min(1, (1 - u) * 5);
    const bounce = (u: number) => bob * calm * Math.exp(-6 * age(u)) * Math.sin(age(u) * 23);
    const body = (u: number) => r * Math.min(1, dur * u * 10) * shrink(u) * Math.max(0, Math.min(1, (1 - u) * dur * 5));
    if (lands) {
      fx.sound('pop', { at: hit, volume: 0.32, pitch: 0.85 + 0.15 * i });
      const reach = Math.min(width * 0.92 - Math.abs(endX), r * 2.5);
      const wave = (u: number) => 1.25 * reach * (0.28 + 0.72 * ease.outCubic(u));
      fx.shape(ring, {
        name: 'ripples', space: 'ground', at: hit, dur: 0.44, pos: [endX, z],
        size: [wave, u => 0.35 * wave(u)], color: 'accent', color2: 'core', glow: 0,
        p: { radius: 0.688, width: u => 0.168 * (1 - u * u), bloom: 0 }, alpha: u => 1 - u ** 3,
      });
      for (const bank of [-1, 1]) {
        fx.field({
          name: 'droplets', at: hit, sprite: 'drop', count: Math.ceil(5 * fx.intensity),
          from3d: { shape: 'sphere', at: [endX + bank * r * 0.66, z, -z], r: r * 0.21 },
          dir: Math.PI / 2 - bank * 0.55, spread: 0.84, tilt: fx.rand.range(-0.4, 0.4),
          speed: [1.65 * splash * k * calm, 3.3 * splash * k * calm], gravity: 15 * k,
          life: [0.19, 0.38], size: [0.2 * r, 0.36 * r], sizeOver: u => 1 - u * u,
          color: fx.recoloured('droplets') ? ['secondary', 'primary', 'accent'] : ['gold', 'core', 'gold'], glow: 0,
        });
      }
    }
    fx.shape(cocoaPuff, {
      name: 'marshmallows', at, dur, glow: 0,
      pos: u => [(x + drift * arc(u) ** 2) * shrink(u),
        h * (1 - g * (arc(u) * air / travel) ** 2) + (z + r * (0.5 - bounce(u) - 0.27 * Math.min(1, 11 * age(u)))) * shrink(u)],
      size: [u => body(u) * (1 + 0.26 * bounce(u)), u => body(u) * (1 - 0.31 * bounce(u))],
      rot: u => tilt + turn * (1 - arc(u)) + 0.21 * bounce(u),
      color: fx.recoloured('marshmallows', true) ? 'primary' : 'core', color2: 'accent', color3: 'secondary',
      p: { sugar: fx.recoloured('marshmallows') ? 0 : 1,
        dip: u => Math.min(1, 16 * age(u)) * (0.67 + 0.5 * bounce(u)), roll: u => Math.sin(phase + turn * arc(u)) },
    });
  }
}

export default defineEffect({
  id: 'liquid.cocoa-marshmallows', title: 'Marshmallows falling into cocoa', category: 'liquid',
  use: 'Play at the surface of a hot drink as a handful of marshmallows splashes down and floats.',
  find: {
    en: ['white puffs falling into cocoa', 'marshmallows dropping into hot chocolate', 'floating marshmallows', 'hot cocoa mug splash'],
    zh: ['白色棉花糖落入热可可', '热巧克力杯', '漂浮的棉花糖', '可可溅起水花'],
  },
  events: ['water.splash'], timing: 'once', duration: 2.45, extent: 2.18, extentMax: 2.85, center: [0, 0.22],
  kind: 'drops', objects: ['mug', 'cocoa'],
  params: {
    count: { default: 3, min: 1, max: 5, about: 'Number of marshmallows in the handful.' },
    radius: { default: 1.32, min: 1.1, max: 1.62, about: 'Radius of the mug at its rim.' },
    height: { default: 1.81, min: 0.85, max: 2.38, about: 'Release height over the drink.' },
    size: { default: 0.32, min: 0.19, max: 0.41, about: 'Size of each sugar pillow.' },
    flight: { default: 0.56, min: 0.32, max: 0.68, about: 'Seconds to reach the surface at normal gravity.' },
    spread: { default: 1, min: 0.57, max: 1.14, about: 'Spacing of the landing points across the mug.' },
    splash: { default: 1, min: 0.5, max: 1.45, about: 'Launch speed of the displaced drops.' },
    bob: { default: 0.68, min: 0.18, max: 1.05, about: 'Depth of the first dip before bobbing upright.' },
  },
  variants: {
    classic: { about: 'A red glazed mug of dark chocolate with ivory marshmallows.', colors: ['#ca4137', '#58261c', '#ffcf87', '#fff8ed'], parts: { cocoa: { colors: ['#9c502c', '#482013', '#ffc891'] } } },
    minis: { about: 'Five little puffs in quick succession with a fine spray.', params: { count: 5, size: 0.19, flight: 0.38, splash: 0.67 }, speed: 1.22 },
    jumbo: { about: 'One oversized marshmallow plunges deep into a small cup.', params: { count: 1, size: 0.41, bob: 1.05, radius: 1.1, splash: 1.45 }, speed: 0.85 },
  },
  build, reduced: build,
});
