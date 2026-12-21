import { defineEffect, keys, TAU } from '../../core/index.ts';
import { pineMirror } from '../../shapes/pine-reflection.ts';

// Match pineMirror's hash21 at each trunk, including shader float precision.
function pineSeed(index: number, seed: number): number {
  const f = Math.fround;
  const x = f((index + 1) * f(123.34)) % 1;
  const y = f(f(f(seed) * 13) * f(456.21)) % 1;
  const dot = f(f(x * f(x + f(45.32))) + f(y * f(y + f(45.32))));
  return f(f(x + dot) * f(y + dot)) % 1;
}

export default defineEffect({
  id: 'water.pine-reflection',
  title: 'Rippling pine reflections',
  category: 'water',
  use: 'Place at the waterline of a forest lake to bend the reflected treetops in passing ripples.',
  find: {
    en: ['ripples bending reflected pine trees', 'forest lake reflection', 'evergreens mirrored in water', 'wavy upside down firs'],
    zh: ['水波扭曲松树倒影', '湖面森林倒影', '松林水中倒影', '涟漪摇动树影'],
  },
  events: ['weather.rain'],
  kind: 'reflect', objects: ['pines'], elemental: true,
  timing: 'loop', duration: 4, release: 0.55,
  extent: 3.2, extentMax: 4.4,
  params: {
    radius: { default: 3.2, min: 2, max: 4.4, about: 'Half span of the lakeside scene in units.' },
    trees: { default: 5, min: 3, max: 7, about: 'Number of pines along the shore.' },
    height: { default: 0.84, min: 0.58, max: 0.94, about: 'Height of the tallest pine relative to the radius.' },
    spread: { default: 0.86, min: 0.6, max: 0.98, about: 'Share of each tree spacing filled by the lowest boughs.' },
    depth: { default: 0.94, min: 0.58, max: 1.04, about: 'Vertical length of the reflection relative to the trees.' },
    bend: { default: 0.15, min: 0.05, max: 0.39, about: 'Sideways deflection in tree spacings at the nearest wave.' },
    waves: { default: 3.8, min: 2.5, max: 7, about: 'Wave crests between the bank and the foreground.' },
    speed: { default: 2, min: 1, max: 4, about: 'Whole wave lengths travelling out from shore per loop.' },
    glints: { default: 1, min: 0.45, max: 1.7, about: 'Breadth of the broken silver reflections along wave crests.' },
  },
  variants: {
    stillCove: { about: 'Three broad pines in a sheltered cove with a nearly still mirror.', params: { trees: 3, spread: 0.97, bend: 0.06, waves: 3, glints: 0.5, speed: 1 } },
    squall: { about: 'A gust breaks a dense forest reflection into choppy, short bands.', params: { trees: 7, depth: 0.73, bend: 0.38, waves: 7, speed: 4, glints: 1.55 } },
    dusk: { about: 'A low stand of violet pines reflected in a copper sunset.', colors: ['#ffab70', '#392453', '#da5272', '#ffe5ae'], params: { height: 0.64, trees: 4, depth: 1.03, spread: 0.72, waves: 4 } },
  },
  build(fx) {
    const { radius, trees, height, spread, depth, bend, waves, speed, glints } = fx.p as Record<
      'radius' | 'trees' | 'height' | 'spread' | 'depth' | 'bend' | 'waves' | 'speed' | 'glints', number>;
    // The lake and its two surface passes share a plane and a clock.
    const seed = fx.rand.next();
    const rate = fx.reduced ? 0 : Math.round(speed);
    const water = {
      trees: Math.round(trees), height, spread, depth, seed, waves, glints,
      bend: bend * (fx.reduced ? 0.23 : 1), phase: (u: number) => TAU * (seed + rate * u),
    };
    const calmFade = fx.reduced && !fx.look.solid ? { alpha: keys([0, 1], [1, 0]) } : undefined;
    const shrink = keys([0, 1], [0.2, 0.92], [0.64, 0.22], [0.85, 0]);
    const frame = {
      space: 'ground' as const, size: radius * Math.sqrt(fx.intensity), dur: 4, glow: 0,
      close: calmFade ?? { size: shrink },
    };
    fx.shape(pineMirror, { ...frame, name: 'lake', color: 'primary', color2: 'accent', color3: 'core', p: { ...water, plate: 0 } });
    const stride = 1.76 / water.trees;
    const grove = Array.from({ length: water.trees }, (_, i) => {
      const center = (i + 0.5 - 0.5 * water.trees) * stride;
      const x = frame.size * center;
      const noise = pineSeed(i, seed);
      const h = frame.size * height * (0.65 + 0.21 * noise + 0.14 * Math.cos(2.7 * i + 0.2)) * (1 - 0.16 * Math.abs(center));
      return { x, h, noise };
    });
    const width = frame.size * stride * spread * 0.5;
    // A whorl of boughs around each axis makes five overlapping, progressively narrower cones.
    // Keep the upright coordinates in flat views; in 3D the flight basis stands them on the bank.
    const layers = water.trees * 5;
    const release = 0.55;
    let scale = 1;
    for (const when of ['start', 'stop'] as const) {
      // A stopped emitter cannot refill across a loop seam, so draw the same grove on the release clock.
      const dur = when === 'start' ? frame.dur : release;
      fx.sprites({ name: 'pines', sprite: 'triangle', color: 'secondary', glow: 0,
        flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0 } },
        count: layers * 9, when, dur, life: dur, loop: when === 'start', alphaOver: 1, size: width,
        close: { size: 0 }, rot: Math.PI / 2, drag: 120,
        each(p) {
          const end = when === 'stop' ? p.u : 0;
          scale = calmFade ? 1 : shrink(end);
          const tree = grove[p.i % water.trees]!;
          const tier = Math.floor(p.i / water.trees) % 5;
          const side = Math.floor(p.i / layers);
          const sides = Math.max(1, Math.ceil(p.n / layers) - 1);
          const a = TAU * (tree.noise + (side - 1) / sides) + tier;
          const reach = width * (1 - 0.15 * tier);
          const r = side ? reach * 0.58 : 0;
          const w = side ? reach * 0.54 : reach;
          const rise = tree.h * (0.295 - tier * 0.004) * (side ? 0.56 : 1);
          // The triangle's base is 39.5% of its height below the mark centre.
          p.x += (tree.x + r * Math.cos(a)) * scale;
          p.y += (tree.h * (0.14 + tier * 0.145) + rise * 0.395) * scale;
          p.z += r * Math.sin(a) * scale;
          p.size = w * scale / 0.635;
          p.aspect = rise * 0.45 / w;
          if (calmFade) p.alpha *= 1 - end;
          if (side && Math.cos(a) < -0.65) {
            const tint = fx.look.rgb.accent;
            for (const c of [0, 1, 2] as const) p.rgb[c] = (p.rgb[c] + tint[c]) * 0.5;
          }
        },
      });
    }
    // Mesh origins are fixed; use signed radii along the bank for the live trunk positions.
    for (const { x, h } of grove) {
      fx.mesh({ name: 'pines', geometry: 'column', color: 'secondary', color2: 'primary', color3: 'accent',
        dur: frame.dur, close: frame.close, size: h * 0.21, radius: () => x * scale, rot: 0,
        rim: 0.14, emissive: 0, variation: 0, fallback: 'none' });
    }
    fx.shape(pineMirror, { ...frame, name: 'reflection', color: 'secondary', color2: 'primary', color3: 'accent', p: { ...water, plate: 2 } });
    fx.shape(pineMirror, { ...frame, name: 'ripples', color: 'core', color2: 'accent', color3: 'primary', p: { ...water, plate: 3 } });
    fx.sound('rain', { loop: true, volume: 0.12 + 0.23 * bend });
  },
});
