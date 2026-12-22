import { defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { boxGlimmer, boxPool, roundHatbox } from '../../shapes/bobbing-round-boxes.ts';

type Controls = 'count' | 'radius' | 'spread' | 'height' | 'lid' | 'bob' | 'cycles' | 'band' | 'glint';

function build(fx: Fx<Controls>) {
  const { count, radius, spread, height, lid, bob, cycles, band, glint } = fx.p as Record<Controls, number>;
  const n = Math.round(count);
  const k = radius * Math.sqrt(fx.intensity);
  const phase = fx.rand.next() * TAU;
  const motion = fx.reduced ? 0.16 : 1;
  const close = { size: (u: number) => 1 - ease.smooth(Math.min(1, u * 1.25)) };

  // The rear pair sit on a higher plane; paint the nearest box last.
  for (let i = 0; i < n; i++) {
    const rear = n === 3 && i < 2;
    const side = n === 1 || (n === 3 && !rear) ? 0 : i === 0 ? -1 : 1;
    const r = k * (rear ? 0.78 : 1);
    const x = side * k * spread * (rear ? 1.23 : 1);
    const base = k * (rear ? 0.86 : n === 3 ? -0.53 : 0.2);
    const offset = phase + TAU * i / n + 0.23 * fx.rand.next();
    const angle = (u: number) => offset + TAU * u * (fx.reduced ? 1 : Math.round(cycles));
    const wave = (u: number) => motion * Math.sin(angle(u));
    const y = (u: number) => base + r * bob * wave(u);
    const reach = (u: number) => r * (0.82 - 0.13 * wave(u));
    // The rear pair stand well behind the front box in depth; their 2D positions stay where they were.
    const z = rear ? -1.15 * k : 0;
    fx.shape(boxPool, {
      name: 'hoverRings', pos: [x, base - r * (height + bob + 0.54), z], facing: 'floor',
      size: [reach, u => reach(u) * 0.48], color: 'primary', color2: 'secondary',
      glow: 0.34, close, p: { band },
    });
    // A cylinder narrows away from its widest plane: shaded rear slices of shrinking width give the case real depth.
    for (const [d, s] of [[0.62, 0.67], [0.3, 0.93]] as const) {
      fx.shape(roundHatbox, {
        name: 'boxes', pos: u => [x, y(u), z - d * r], facing: 'upright', size: [r * s, r], rot: u => 0.065 * motion * Math.cos(angle(u)),
        color: 'secondary', color2: 'secondary', color3: 'secondary', glow: 0, alpha: 0.9, close,
        p: { height, lid, gleam: -0.4 },
      });
    }
    fx.shape(roundHatbox, {
      name: 'boxes', pos: u => [x, y(u), z], facing: 'upright', size: r, rot: u => 0.065 * motion * Math.cos(angle(u)),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, close,
      p: { height, lid, gleam: u => -0.4 + 0.18 * motion * Math.cos(angle(u)) },
    });
    fx.shape(boxGlimmer, {
      name: 'glints', pos: u => [x, y(u), z + 0.03], facing: 'upright', size: r, rot: u => 0.065 * motion * Math.cos(angle(u)),
      p: { height, glint: u => glint * (0.67 + 0.33 * motion * Math.cos(angle(u) - 1.2)) },
      color: 'accent', color2: 'core', glow: 0.66, close,
    });
  }
  fx.sound('pickup', { when: 'stop' });
}

export default defineEffect({
  id: 'pickup.bobbing-round-boxes',
  title: 'Bobbing round boxes',
  category: 'pickup',
  use: 'Place at the centre of a group of floating round reward boxes and stop on collection.',
  find: {
    en: ['floating round boxes bobbing', 'hovering hatboxes', 'round loot boxes', 'bobbing cylindrical gift boxes', 'levitating lidded tins'],
    zh: ['上下浮动的圆盒', '悬浮圆形礼盒', '漂浮的帽盒', '圆筒宝箱', '带盖浮空盒子'],
  },
  events: ['pickup.item'],
  timing: 'loop', duration: 3, release: 0.48,
  extent: 2.15, extentMax: 3.05, elemental: true,
  kind: 'rings', objects: ['boxes'],
  params: {
    count: { default: 3, min: 1, max: 3, about: 'Number of boxes floating above their own rings.' },
    radius: { default: 1, min: 0.72, max: 1.22, about: 'Size of the front box and its surrounding group in units.' },
    spread: { default: 1.08, min: 0.94, max: 1.36, about: 'Sideways spacing in box radii.' },
    height: { default: 0.41, min: 0.32, max: 0.56, about: 'Half height of the cylindrical case relative to its size.' },
    lid: { default: 0.21, min: 0.12, max: 0.31, about: 'Depth of the projecting lid band.' },
    bob: { default: 0.24, min: 0.08, max: 0.36, about: 'Vertical travel each side of the resting height in box radii.' },
    cycles: { default: 2, min: 1, max: 3, about: 'Whole bobs in each three-second loop.' },
    band: { default: 0.16, min: 0.09, max: 0.28, about: 'Width of each elliptical pool of light beneath a box.' },
    glint: { default: 0.23, min: 0.13, max: 0.34, about: 'Peak size of the reflection on each lid.' },
  },
  variants: {
    keepsake: { about: 'A single tall plum case bobs slowly over a broad light.', colors: ['#a551bd', '#452057', '#ffd281'], params: { count: 1, height: 0.55, cycles: 1, radius: 1.22, band: 0.26 } },
    twins: { about: 'Two flat mint tins take turns rising and dipping.', colors: ['#30d6ac', '#215478', '#ddffae'], params: { count: 2, height: 0.33, lid: 0.14, bob: 0.34 } },
    festive: { about: 'Small red gift boxes with deep gold lids bounce in quick succession.', colors: ['#e94949', '#952349', '#ffca50'], params: { radius: 0.83, lid: 0.3, cycles: 3, glint: 0.33 } },
  },
  build, reduced: build,
});
