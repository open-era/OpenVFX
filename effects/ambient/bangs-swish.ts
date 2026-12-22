import { defineEffect } from '../../core/index.ts';
import { fringePortrait } from '../../shapes/fringe-portrait.ts';

function smooth(t: number): number {
  const v = Math.min(1, Math.max(0, t));
  return v * v * (3 - 2 * v);
}

// A little counter-motion before the flick, followed by a less pronounced rebound.
function sweep(t: number, calm: boolean): number {
  if (calm) return 0.21 + 0.29 * smooth((t - 0.1) / 0.46);
  return -0.12 * smooth(t / 0.13) + 1.12 * smooth((t - 0.13) / 0.21)
    - 0.54 * smooth((t - 0.34) / 0.18) + 0.14 * smooth((t - 0.52) / 0.16);
}

export default defineEffect({
  id: 'ambient.bangs-swish',
  title: 'Bangs swishing to one side',
  category: 'ambient',
  use: 'Place at the centre of a portrait when a quick turn sends the short fringe across the forehead.',
  find: {
    en: ['bangs swishing to one side', 'side swept bangs', 'wind through short hair', 'fringe flick', 'hair sweeping across forehead'],
    zh: ['刘海甩向一侧', '斜刘海', '风吹刘海', '额前短发飘动', '刘海拂过额头'],
  },
  events: ['dash'],
  timing: 'once', duration: 1.3, extent: 1.04, extentMax: 1.24,
  kind: 'strips', objects: ['portrait'],
  params: {
    locks: { default: 7, min: 5, max: 10, about: 'Number of overlapping locks cut into the fringe.' },
    length: { default: 0.79, min: 0.56, max: 0.94, about: 'Drop from the crown to the tips in face radii.' },
    sweep: { default: 0.54, min: 0.24, max: 0.78, about: 'Sideways travel of the middle lock.' },
    fullness: { default: 1, min: 0.72, max: 1.24, about: 'Breadth of each lock at the hairline.' },
    flick: { default: 1, min: 0.74, max: 1.26, about: 'Speed of the toss and its rebound.' },
    shine: { default: 0.28, min: 0.12, max: 0.52, about: 'Width of the broken highlights relative to each lock.' },
    curl: { default: 0.09, min: 0.02, max: 0.18, about: 'Bend of the loose ends away from the parting.' },
  },
  variants: {
    bob: { about: 'A cropped copper bob lifts in a gentle breeze.', colors: ['#d96838', '#67263d', '#ffa657', '#ffe2c7'], params: { locks: 5, length: 0.58, sweep: 0.29, fullness: 1.23 } },
    gust: { about: 'A sharp gust flips a long blue fringe to the left.', mirror: 'x', colors: ['#4855ac', '#191d4a', '#82c9ef', '#ffdabf'], params: { sweep: 0.75, flick: 1.22, length: 0.9 } },
    wispy: { about: 'Fine silver wisps curl slowly across the brow.', colors: ['#b2aec9', '#514761', '#e4efff', '#ffe4d7'], params: { locks: 10, fullness: 0.77, curl: 0.16, flick: 0.8, shine: 0.45 } },
  },
  build(fx) {
    const { locks, length, sweep: reach, fullness, flick, shine, curl } = fx.p as Record<
      'locks' | 'length' | 'sweep' | 'fullness' | 'flick' | 'shine' | 'curl', number>;
    const calm = !!fx.reduced;
    const count = Math.round(locks);
    const dur = fx.duration;
    const scale = (u: number) => smooth(u / 0.105) * (1 - smooth((u - 0.74) / 0.22));
    const alpha = (u: number) => 1 - smooth((u - 0.86) / 0.10);
    const power = Math.min(1.16, Math.sqrt(fx.intensity));
    // Stack tight upright portrait slices in Z so the head carries real 3D thickness behind the bangs.
    for (const z of [-0.12, -0.08, -0.04, 0]) {
      fx.shape(fringePortrait, {
        name: 'portrait', facing: 'upright', pos: u => [0, 0, z * scale(u)],
        dur, size: scale, color: 'core', color2: 'secondary', color3: 'accent', glow: 0,
        p: {
          blink: u => calm ? 0 : smooth((u * flick - 0.23) / 0.065) - smooth((u * flick - 0.31) / 0.08),
          glance: u => 0.038 * sweep(u * flick, calm),
        },
      });
    }
    // Lay the leeward locks down first. The anchored roots curve around the brow and tips lift forward in Z.
    for (let i = count - 1; i >= 0; i--) {
      const a = i / (count - 1);
      const side = 2 * a - 1;
      const rootX = side * 0.4 - 0.055;
      const rootY = 0.785 - 0.65 * rootX * rootX;
      const browZ = 0.04 + 0.095 * (1 - side * side);
      const drop = length * fx.rand.range(0.9, 1.07) * (1 - 0.09 * side * side);
      const span = (1.86 / count) * fullness * fx.rand.range(0.9, 1.12);
      const delay = a * 0.055 + fx.rand.range(-0.012, 0.012);
      const bend = curl * fx.rand.range(0.72, 1.27);
      const tilt = side * 0.22 + fx.rand.range(-0.046, 0.046);
      const stripe = fx.rand.range(0.19, 0.32);
      const point = (s: number, u: number, offset: number, zBias: number): [number, number, number] => {
        const wave = sweep(u * flick - delay - s * 0.078, calm);
        const drift = wave * reach * power * (0.94 - 0.28 * side * side);
        const x = rootX + tilt * s + drift * s * s + bend * s * (2.2 * s - 1.45) + offset;
        // Lift the shorter tips less so the silhouette fans out instead of folding back on itself.
        const lift = Math.min(0.54 * drift, drop * 0.44) * (1 - 0.26 * side);
        const y = rootY - drop * s + lift * s * s;
        const z = browZ + 0.055 * s + 0.085 * Math.abs(wave) * s * s + zBias;
        const k = scale(u);
        return [k * x, k * y, k * z];
      };
      const taper = (s: number) => Math.pow(Math.sin(Math.PI * s), 0.68) * (1.53 - 0.95 * s);
      fx.ribbon({ name: 'underlocks', dur, segments: 18, head: 1, tail: 0, alpha, glow: 0,
        path: (s, u) => point(s, u, -0.007 * s, -0.022), width: u => span * 1.07 * scale(u), taper, color: ['secondary', 'primary', 'secondary'] });
      fx.ribbon({ name: 'bangs', dur, segments: 18, head: 1, tail: 0, alpha, glow: 0,
        path: (s, u) => point(0.93 * s, u, 0, 0), width: u => span * scale(u), taper,
        color: ['secondary', 'primary', 'primary', 'accent'] });
      fx.ribbon({ name: 'sheen', dur, segments: 9, head: 1, tail: 0, alpha, glow: 0.1,
        path: (s, u) => point(stripe + 0.26 * s + 0.055 * sweep(u * flick - delay, calm), u, -span * 0.13, 0.018),
        width: u => span * shine * scale(u), taper: s => Math.sin(Math.PI * s), color: ['accent', 'core', 'accent'] });
    }
    fx.sound('whoosh', { at: dur * 0.2 / flick, volume: 0.24, pitch: 1.38 });
  },
});
