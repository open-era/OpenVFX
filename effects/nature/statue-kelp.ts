import { clamp01, defineEffect, ease, TAU, type Fx, type Vec2 } from '../../core/index.ts';
import { tideIdol } from '../../shapes/nature-statue-kelp.ts';

type Controls = 'radius' | 'climb' | 'width' | 'blades' | 'length' | 'sway' | 'growTime' | 'bubbles' | 'crown';
const duration = 3.6;
const smooth = (t: number) => ease.smooth(clamp01(t));

function entwine(calm: boolean) {
  return (fx: Fx<Controls>) => {
    const { radius, climb, width, blades, length, sway, growTime, bubbles, crown } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, TAU);
    const hand = fx.rand.next() < 0.5 ? -1 : 1;
    const current = (calm ? 0.16 : 1) * sway;
    const scale = (u: number) => k * smooth(u / 0.115) * smooth((0.976 - u) / 0.176);
    const progress = (u: number) => {
      const t = clamp01((u * duration - 0.19) / growTime);
      return (calm ? 0.7 + 0.3 * t : t * (1.42 - 0.42 * t)) * (1 - smooth((u - 0.782) / 0.16));
    };
    // Five half-turns. The back passes are occluded by the bust, not by a painted mask.
    const stem = (t: number, u: number): Vec2 => {
      const a = t * 5 * Math.PI;
      const wave = Math.sin(phase + t * 28 - u * 11);
      const r = radius * (1 - 0.31 * smooth((t - 0.58) / 0.27) + 0.045 * wave * current);
      const z = scale(u);
      const ripple = 0.04 * Math.sin(36 * t + phase) + 0.03 * current * wave;
      return [-hand * Math.cos(a) * r * z, (-1.04 + climb * t - 0.085 * Math.sin(a) + ripple) * z];
    };
    const coil = fx.recoloured('coil') ? 'primary' : 'good';
    const blade = fx.recoloured('fronds') ? 'primary' : 'good';
    const roots = Array.from({ length: Math.round(blades) }, (_, i) => {
      const knot = i % 6;
      const tier = Math.floor(i / 6);
      const offset = (tier === 0 ? -0.09 : tier === 1 ? 0.085 : -0.21) + fx.rand.range(-0.036, 0.036);
      const t = clamp01((knot + offset) / 5) * 0.995;
      return { knot, tier, t: Math.min(0.965, t) };
    });
    const visible = (u: number) => smooth(progress(u) * 18);
    for (const back of [true, false]) {
      if (!back) {
        fx.shape(tideIdol, {
          name: 'statue', size: u => 1.54 * scale(u), glow: 0,
          color: 'primary', color2: 'secondary', color3: fx.recoloured('statue') ? 'accent' : 'core',
          p: { stone: fx.recoloured('statue') ? 0 : 0.84, grain: fx.rand.range(0, 20), crown },
        });
      }
      for (let turn = back ? 1 : 0; turn < 5; turn += 2) {
        const head = (u: number) => clamp01(progress(u) * 5 - turn);
        const path = (s: number, u: number) => stem((turn + s) / 5, u);
        const taper = (s: number) => (0.73 + 0.37 * Math.sin(Math.PI * s) + 0.11 * Math.sin(13 * s + phase))
          * (turn === 4 ? 1 - smooth((s - 0.63) / 0.37) : 1);
        const thickness = (u: number) => width * scale(u) * smooth(head(u) * 6);
        fx.ribbon({ name: 'coil', path, segments: 18, head, taper, width: thickness, alpha: visible,
          color: back ? ['secondary', coil, 'secondary'] : ['secondary', coil, coil, coil, 'secondary'], glow: 0 });
        if (!back) fx.ribbon({ name: 'coil', path: (s, u) => {
          const [x, y] = path(s, u);
          return [x, y + 0.22 * taper(s) * thickness(u) * Math.sin(Math.PI * s)];
        }, head, taper, width: u => thickness(u) * 0.18, segments: 14, alpha: visible, color: [coil, 'core', coil], glow: 0.05 });
      }
      // Blades branch near the silhouette. Each unfurls from a point on the same moving stipe.
      for (const { knot, tier, t } of roots.filter(root => (Math.floor(root.t * 5) % 2 === 1) === back)) {
        const side = (knot % 2 ? 1 : -1) * hand;
        const lean = (tier === 0 ? 0.65 : tier === 1 ? 0.22 : 0.93) + fx.rand.range(-0.13, 0.13);
        const reach = length * fx.rand.range(0.7, 1.11) * (tier === 2 ? 0.72 : 1);
        const flutter = fx.rand.range(0, TAU);
        const grow = (u: number) => smooth((progress(u) - t) / Math.min(0.067, 1 - t));
        const path = (s: number, u: number): Vec2 => {
          const [x, y] = stem(t, u);
          const a = s * 6.8 + flutter - u * 12;
          const h = reach * scale(u) * grow(u) * s;
          return [x + side * h * (lean + 0.22 * Math.sin(s * 4.6) + 0.17 * current * Math.sin(a)),
            y + h * (1.03 - 0.59 * lean + 0.09 * current * Math.cos(a))];
        };
        const taper = (s: number) => Math.sin(Math.PI * s) ** 0.7 * (0.9 + 0.23 * Math.sin(s * 15 + flutter));
        const thick = (u: number) => (width * 0.72 + reach * 0.24) * grow(u) * scale(u);
        fx.ribbon({ name: 'fronds', path, segments: 12, taper, width: thick, alpha: grow,
          color: ['secondary', blade, blade, 'accent'], glow: 0 });
        fx.ribbon({ name: 'fronds', path, segments: 9, taper, width: u => thick(u) * 0.18, alpha: grow,
          color: [blade, 'core', blade], glow: 0 });
      }
    }
    for (const side of [-1, 1]) {
      fx.sprites({ name: 'bubbles', sprite: 'ring', at: 0.27 + (side === hand ? 0.2 : 0), emit: 1.57,
        count: Math.round(bubbles * fx.intensity * 0.5), life: [0.71, 1.18], gravity: -2.45, drag: 0.47,
        from: { shape: 'box', at: [side * radius * k, -0.53 * k], w: 0.59 * k, h: 1.06 * k },
        size: [0.041, 0.091], sizeOver: u => smooth(u / 0.19) * smooth((1 - u) / 0.29),
        color: ['secondary', 'accent', 'core'], glow: 0.12 });
    }
    fx.sound('bubble', { at: 0.32, volume: 0.35, pitch: 0.76 });
    fx.sound('bubble', { at: growTime * 0.82, volume: 0.23, pitch: 1.17 });
  };
}

export default defineEffect({
  id: 'nature.statue-kelp', title: 'Seaweed coiling around a statue', category: 'nature',
  use: 'Play at the centre of a submerged shrine as green kelp winds up a carved idol and releases bubbles.',
  find: {
    en: ['green seaweed coiling around statue', 'kelp wrapping a stone idol', 'underwater statue overgrown with seaweed', 'fronds entwining a sunken bust'],
    zh: ['绿色海藻缠绕雕像', '海带盘绕石像', '水下神像长出海草', '海草缠住沉没的胸像'],
  },
  events: ['spell.cast'], timing: 'once', duration, extent: 1.85, extentMax: 2.35,
  kind: 'growth', objects: ['statue'],
  params: {
    radius: { default: 0.93, min: 0.82, max: 1.13, about: 'Horizontal reach of each turn around the plinth.' },
    climb: { default: 1.41, min: 1.19, max: 1.61, about: 'Height gained from the first turn to the last.' },
    width: { default: 0.145, min: 0.085, max: 0.204, about: 'Width of the kelp stipe and its folds.' },
    blades: { default: 13, min: 6, max: 15, about: 'Number of long fronds unfolding along the coil.' },
    length: { default: 0.8, min: 0.42, max: 0.91, about: 'Length of the streaming kelp blades.' },
    sway: { default: 0.9, min: 0.15, max: 1.45, about: 'Bending of the seaweed in the current.' },
    growTime: { default: 1.88, min: 1.22, max: 2.38, about: 'Seconds for the coil to wind up the carving.' },
    bubbles: { default: 28, min: 8, max: 52, about: 'Number of air bubbles shed by the growing kelp.' },
    crown: { default: 1, min: 0.58, max: 1.22, about: 'Height of the scallop headdress on the statue.' },
  },
  variants: {
    kelpForest: { about: 'Dense broad blades fan out around a shrine in a strong current.', params: { blades: 15, width: 0.2, length: 0.9, sway: 1.4, climb: 1.6 } },
    redAlgae: { about: 'Short crimson weeds grip a low, weathered idol.', colors: ['#dc3656', '#601a47', '#ffad60'], params: { blades: 8, length: 0.46, crown: 0.65, climb: 1.23 } },
    looseSpiral: { about: 'A sparse, slow coil floats around an existing piece of underwater scenery.', objects: false, params: { radius: 1.11, growTime: 2.34, width: 0.098, blades: 7, bubbles: 14 } },
    ropeDulse: { about: 'Red dulse seaweed winds tightly up a bare rope or post with no stone idol.', objects: false, colors: ['#ff3030', '#9c1a2c', '#ffb07a'], params: { radius: 0.82, climb: 1.61, width: 0.128, blades: 15, length: 0.6, sway: 0.72, growTime: 1.5, bubbles: 8 } },
  },
  build: entwine(false), reduced: entwine(true),
});
