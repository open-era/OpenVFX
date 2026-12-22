import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { bookPile } from '../../shapes/tilting-stack.ts';

export default defineEffect({
  id: 'shadow.tilting-stack',
  title: 'Tilting stack casting a moving shadow',
  category: 'shadow',
  use: 'Place at the foot of a precarious pile of books to rock it from corner to corner and sweep its shadow across the floor.',
  find: {
    en: ['tilting stack casting moving shadow', 'wobbling book pile', 'rocking tower shadow', 'teetering stack of books'],
    zh: ['倾斜书堆投下移动的影子', '摇摇欲坠的书摞', '晃动的堆叠阴影', '书本投影摆动'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 2.8,
  extent: 2.95, center: [0.48, 0.35], extentMax: 4.7,
  kind: 'shadow', objects: ['books'],
  params: {
    count: { default: 6, min: 3, max: 8, about: 'Number of separate bindings in the pile.' },
    height: { default: 2.4, min: 1.8, max: 2.95, about: 'Height of the upright pile in world units.' },
    span: { default: 0.81, min: 0.55, max: 1.05, about: 'Half length of the book on the bottom.' },
    stagger: { default: 0.12, min: 0.02, max: 0.24, about: 'Sideways displacement of the uneven spines.' },
    tilt: { default: 0.39, min: 0.13, max: 0.56, about: 'Largest angle from vertical in radians.' },
    rocks: { default: 1.6, min: 0.8, max: 2.45, about: 'Number of rocking cycles before the stack settles.' },
    reach: { default: 0.55, min: 0.16, max: 0.88, about: 'Sideways shadow cast per unit of height.' },
    depth: { default: 0.68, min: 0.36, max: 0.94, about: 'Shadow length towards the viewer per unit of height.' },
  },
  variants: {
    folios: {
      about: 'Three broad red folios sway slowly in the late afternoon sun.',
      params: { count: 3, height: 1.8, span: 1.04, reach: 0.86, rocks: 0.88 },
      colors: ['#c84930', '#682737', '#ffcf77'], speed: 0.84,
    },
    highTower: {
      about: 'A narrow tower of eight blue volumes teeters through a deep angle.',
      params: { count: 8, height: 2.94, span: 0.59, tilt: 0.51, depth: 0.88, stagger: 0.18 },
      colors: ['#4699ca', '#384687', '#9cf5dd'],
    },
    shadowOnly: {
      about: 'A long swaying silhouette for a stack already drawn in the scene.',
      parts: { books: { off: true } }, params: { depth: 0.92, reach: 0.39, stagger: 0.21, rocks: 1.14 },
    },
    swingingCrate: {
      about: 'The floor shadow of a suspended crate swings in smaller arcs until it settles.',
      parts: { books: { off: true }, contact: { off: true } },
      params: { count: 3, height: 2.6, span: 0.98, stagger: 0.03, tilt: 0.56, rocks: 2.35, reach: 0.56, depth: 0.84 },
      colors: ['#f2c178', '#835532'], speed: 0.85,
    },
  },
  build(fx) {
    const { count, height, span, stagger, tilt, rocks, reach, depth } = fx.p as Record<
      'count' | 'height' | 'span' | 'stagger' | 'tilt' | 'rocks' | 'reach' | 'depth', number>;
    const phase = fx.rand.angle();
    const strength = Math.sqrt(fx.intensity);
    const scale = (u: number) => strength * ease.outCubic(clamp01(u / 0.14)) * ease.smooth(clamp01((0.975 - u) / 0.18));
    const angle = (u: number) => {
      const t = clamp01((u - 0.065) / 0.77);
      const amplitude = tilt * (fx.reduced ? 0.2 : 1) * (1 - ease.smooth(clamp01((t - 0.36) / 0.64)));
      return amplitude * Math.sin(TAU * (fx.reduced ? 0.6 : rocks) * t);
    };
    for (const cast of [1, 0]) {
      const k = cast ? reach : 0;
      const slope = cast ? -depth : 1;
      // Rock about the supporting corner. Shear the centre and the two basis vectors together.
      const centre = (u: number): [number, number] => {
        const a = angle(u), s = Math.sin(a), c = Math.cos(a);
        const x = Math.sign(s) * span * (1 - c) + s * height * 0.5;
        const y = Math.abs(s) * span + c * height * 0.5;
        return [(x + k * y) * scale(u), y * slope * scale(u)];
      };
      const halfWidth = (u: number) => {
        const a = angle(u), c = Math.cos(a), s = Math.sin(a);
        return scale(u) * (Math.abs(c - k*s) * (span + stagger) + Math.abs(s + k*c) * height * 0.5 + 0.09);
      };
      const halfHeight = (u: number) => {
        const a = angle(u);
        return scale(u) * (Math.abs(slope) * (Math.abs(Math.sin(a)) * (span + stagger) + Math.cos(a) * height * 0.5) + 0.09);
      };
      if (!cast) {
        fx.shape(disc, {
          name: 'contact', glow: 0, color: fx.recoloured('contact') ? 'primary' : 'dark', color2: 'dark',
          pos: u => [scale(u) * span * Math.tanh(6 * angle(u)) * 0.8, 0],
          size: [u => scale(u) * span * (1.1 - 1.45 * Math.abs(angle(u))), u => scale(u) * 0.13 * span],
          p: { radius: 0.95, hole: -0.1, bloom: 0 },
        });
      }
      fx.shape(bookPile, {
        name: cast ? 'shadow' : 'books', pos: centre, size: [halfWidth, halfHeight], glow: 0,
        color: cast ? 'secondary' : 'primary', color2: cast ? 'primary' : 'secondary', color3: 'accent',
        p: { cast, count: Math.round(count), span, height, tilt: angle, reach, depth, stagger, phase },
      });
    }
    fx.sound('hit', { at: 0.17, pitch: 0.64, volume: 0.31 });
    fx.sound('heavy', { at: 2.25, pitch: 0.8, volume: 0.18 });
  },
});
