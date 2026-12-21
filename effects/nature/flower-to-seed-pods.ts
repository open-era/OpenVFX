import { defineEffect, ease } from '../../core/index.ts';
import { seedCapsule, seedHeart, seedPetal } from '../../shapes/flower-to-seed-pods.ts';

function phase(u: number, start: number, end: number) {
  return ease.smooth(Math.min(1, Math.max(0, (u - start) / (end - start))));
}

export default defineEffect({
  id: 'nature.flower-to-seed-pods',
  title: 'White flower fading into pods',
  category: 'nature',
  use: 'Place at the root of a plant when its white blossom gives way to ripe seed pods.',
  find: {
    en: ['white flower fading into pods', 'flower turning into seed pods', 'petals wilting as seeds ripen', 'blossom going to seed'],
    zh: ['白花凋谢结荚', '花瓣消退长出种荚', '开花结籽', '种荚成熟'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 3.2,
  extent: 1.58, extentMax: 1.98, center: [0, 1.32],
  kind: 'growth', objects: ['stem', 'leaves', 'shadow'],
  params: {
    petals: { default: 7, min: 5, max: 10, about: 'Number of petals in the cup.' },
    radius: { default: 1.08, min: 0.78, max: 1.32, about: 'Reach of the open blossom.' },
    height: { default: 1.38, min: 1.12, max: 1.62, about: 'Height of the flower above the root.' },
    leafSize: { default: 0.85, min: 0.52, max: 1.15, about: 'Length of each curved leaf.' },
    ripen: { default: 0.36, min: 0.24, max: 0.48, about: 'Fraction of the play before the pods begin to swell.' },
    podSize: { default: 1.08, min: 0.76, max: 1.32, about: 'Length of the central seed capsule.' },
    spread: { default: 0.91, min: 0.65, max: 1.24, about: 'Angle in radians between neighbouring seed pods.' },
    pollen: { default: 24, min: 8, max: 44, about: 'Number of grains shed as the petals fold.' },
  },
  variants: {
    buttercup: { about: 'A small five-petalled golden flower quickly sets seed.', scale: 0.76, speed: 1.32,
      colors: ['#83bb48', '#316949', '#ed8e25', '#fff098'], params: { petals: 5, ripen: 0.25, podSize: 0.8 } },
    harvest: { about: 'Three plump, wide-set pods ripen above bronze leaves.',
      colors: ['#efac45', '#924928', '#ffdf83', '#fff8dd'], params: { spread: 1.2, podSize: 1.31, pollen: 42, radius: 0.88 } },
    frost: { about: 'A slow, many-petalled winter blossom leaves a narrow silver crown.', speed: 0.77,
      colors: ['#79bce0', '#484f97', '#90edea', '#f9ffff'], params: { petals: 10, radius: 1.26, spread: 0.68, ripen: 0.46 } },
  },
  build(fx) {
    const { petals, radius, height, leafSize, ripen, podSize, spread, pollen } = fx.p as
      Record<'petals' | 'radius' | 'height' | 'leafSize' | 'ripen' | 'podSize' | 'spread' | 'pollen', number>;
    const k = Math.sqrt(fx.intensity);
    const dur = fx.duration;
    const lean = fx.rand.range(-0.14, 0.14);
    const bow = fx.rand.range(0.08, 0.17) * fx.rand.sign();
    const open = (u: number) => phase(u, 0, 0.12) * (1 - phase(u, 0.81, 0.975));
    const stalk = (s: number, u: number): [number, number] =>
      [k * open(u) * (lean*s + bow*Math.sin(Math.PI*s)), k * height * s * open(u)];
    const hub = (u: number) => stalk(1, u);
    fx.ribbon({ name: 'shadow', space: 'ground', dur, color: ['secondary', 'primary', 'secondary'],
      path: (s, u) => [(s-0.5)*0.82*k*open(u), 0], width: u => 0.25*k*open(u),
      taper: s => Math.sqrt(4*s*(1-s)), segments: 20, alpha: u => 0.45*open(u) });
    fx.ribbon({ alpha: u => 1-phase(u, 0.91, 0.975), name: 'stem', dur, path: stalk, width: u => 0.098*k*open(u), taper: s => 1 - 0.32*s,
      color: ['secondary', 'primary', 'primary'], segments: 18 });
    for (const side of [-1, 1]) {
      const node = side < 0 ? 0.24 : 0.39;
      const len = leafSize * k * fx.rand.range(0.88, 1.05);
      const leaf = (s: number, u: number): [number, number] => {
        const [x, y] = stalk(node, u);
        const l = len * open(u) * phase(u, 0.03, 0.18);
        return [x + side*s*l, y + l*(0.39*s + 0.17*Math.sin(Math.PI*s) - 0.14*s*phase(u, ripen, ripen+0.28))];
      };
      fx.ribbon({ alpha: u => 1-phase(u, 0.91, 0.975), name: 'leaves', dur, path: leaf, segments: 20, color: ['secondary', 'primary', 'accent'],
        width: u => 0.39*len*open(u)*phase(u, 0.03, 0.18), taper: s => Math.sin(Math.PI*s)**0.82 });
      fx.ribbon({ alpha: u => 1-phase(u, 0.91, 0.975), name: 'leaves', dur, path: leaf, segments: 16, color: 'secondary',
        width: u => 0.035*len*open(u)*phase(u, 0.03, 0.18), taper: s => 1-s });
    }

    // Project a tilted cup onto the host's two-coordinate shape plane, back petals first.
    const turn = fx.rand.range(-0.43, 0.43);
    const n = Math.round(petals);
    const whorl = Array.from({ length: n }, (_, i) => {
      const a = turn + 2*Math.PI*i/n + fx.rand.range(-0.055, 0.055);
      return { x: Math.cos(a), y: Math.sin(a), z: -0.48*Math.sin(a) };
    }).sort((a, b) => a.z-b.z);
    for (const { x, y, z } of whorl) {
      const tilt = 0.88*y + 0.09;
      const angle = -Math.atan2(x, tilt);
      const r = radius*k*fx.rand.range(0.95, 1.05)*Math.hypot(x, tilt);
      const start = ripen - 0.12 + fx.rand.range(-0.035, 0.04) + 0.06*z;
      const fold = (u: number) => phase(u, start, start+0.31);
      const length = (u: number) => r*phase(u, 0.025, 0.15)*(1-0.88*fold(u));
      const rot = (u: number) => angle - (fx.reduced ? 0 : 0.35*x*fold(u));
      fx.shape(seedPetal, { name: 'petals', dur, rot,
        pos: u => {
          const [cx, cy] = hub(u);
          const offset = 0.51*length(u);
          return [cx - Math.sin(rot(u))*offset, cy + Math.cos(rot(u))*offset];
        },
        size: [u => length(u)*(3.95/n)*(1+0.16*z), u => length(u)*0.742],
        color: fx.recoloured('petals', true) ? 'primary' : 'core', color2: 'primary', color3: 'secondary',
        p: { fold: u => 0.08*x + 0.24*x*fold(u) }, alpha: u => 1-fold(u), glow: 0.06 });
    }
    const heart = (u: number) => 0.24*radius*k*open(u)*(1-0.48*phase(u, ripen, ripen+0.23));
    fx.shape(seedHeart, { name: 'heart', pos: hub, dur, size: u => 1.15*heart(u), rot: turn,
      color: 'accent', color2: 'secondary', color3: 'core', p: { shed: u => phase(u, ripen, ripen+0.17) } });
    for (const side of [-1, 1, 0]) {
      const start = ripen - 0.075 + (side+1)*0.022;
      const grow = (u: number) => phase(u, start, start + 0.25);
      const angle = -side*spread + fx.rand.range(-0.055, 0.055);
      const rot = (u: number) => angle*(0.62+0.38*grow(u));
      const length = (u: number) => k*podSize*(side === 0 ? 1 : 0.85)*grow(u)*open(u);
      fx.shape(seedCapsule, { name: 'pods', dur, rot,
        pos: u => {
          const [cx, cy] = hub(u);
          const offset = 0.52*length(u);
          return [cx-Math.sin(rot(u))*offset, cy+Math.cos(rot(u))*offset];
        },
        size: [u => (0.145+0.157*grow(u))*length(u), u => 0.64*length(u)],
        color: 'primary', color2: 'secondary', color3: 'accent', p: { ripeness: u => phase(u, start+0.09, start+0.3) } });
    }
    fx.field({ name: 'pollen', sprite: 'mote', at: dur*(ripen-0.06), emit: 0.38, count: pollen*fx.intensity,
      from3d: { shape: 'sphere', at: [lean*k, height*k, 0], r: 0.21*k },
      speed: [0.72*k, 1.95*k], drag: 1.2, gravity: 1.45*k, life: [0.48, 0.91],
      size: [0.033*k, 0.063*k], sizeOver: u => (1-u*u), color: ['core', 'accent', 'primary'], glow: 0.42 });
    fx.sound('sparkle', { at: dur*0.1, volume: 0.22, pitch: 1.12 });
    fx.sound('hit', { at: dur*(ripen+0.21), volume: 0.12, pitch: 1.45 });
  },
});
