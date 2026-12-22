import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Role, Vec2 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { beanHalf } from '../../shapes/nature-bean.ts';

/** Seconds the bean takes to swell, split and root: after that it stands, and the loop only breathes. */
const GROW = 3.6;
/** A standing period. 3 s is a whole number of frames at 12 fps (pixel) and 15 fps (toon), so stepped themes loop exactly. */
const PERIOD = 3;
const RELEASE = 0.6;
/** Seconds into the opening when the root first pushes through the seam. */
const ROOT0 = 1.1;
/** The longest the root takes to grow (at the slowest rootSpeed). */
const ROOT_LONGEST = GROW - ROOT0;

export default defineEffect({
  id: 'nature.gardening',
  title: 'Sprouting bean',
  category: 'nature',
  kind: 'growth',
  objects: ['bean'],
  use: 'A seed germinating in a glass of water: the bean swells, cracks along its seam and a pale root pushes out and bends down. Place it at the seed, leave it running as scenery and stop it when the scene changes.',
  find: {
    en: ['bean', 'seed', 'sprout', 'germination', 'root', 'gardening', 'plant growing', 'seedling', 'garden', 'grow'],
    zh: ['发芽', '种子', '豆子', '根', '园艺', '植物生长', '萌芽'],
  },
  events: ['buff.regen'],
  timing: 'sustained',
  duration: PERIOD,
  attack: GROW,
  release: RELEASE,
  extent: 2.6,
  center: [0.6, -0.5],
  extentMax: 4.2,
  params: {
    swell: { default: 1, min: 0.7, max: 1.6, about: 'Size of the bean once it has swollen, as a share of the usual size.' },
    splitWidth: { default: 0.26, min: 0.08, max: 0.5, about: 'How far the two halves of the shell part along the seam, in units.' },
    rootSpeed: { default: 1, min: 0.8, max: 2.5, about: 'How fast the root grows out: 0.8 a slow push, 2.5 shoots out almost at once.' },
    rootLength: { default: 1.7, min: 0.8, max: 3, about: 'How long the root is once grown, in units.' },
    bend: { default: 0.6, min: 0.25, max: 1.2, about: 'Radius of the root\'s turn toward the bottom of the glass, in units: 0.25 a sharp hook, 1.2 a wide curve.' },
    rootWidth: { default: 0.2, min: 0.12, max: 0.32, about: 'Thickness of the root where it leaves the bean, in units.' },
    rootlets: { default: 5, min: 0, max: 10, about: 'Fine root hairs along the root. 0 for none. Rounded to a whole number.' },
    sway: { default: 0.5, min: 0, max: 1, about: 'How much the grown root drifts in the water. 0 holds it still.' },
    bubbles: { default: 4, min: 0, max: 20, about: 'Bubbles per second rising from the bean and the root. 0 for none.' },
  },
  variants: {
    lima: {
      about: 'A big pale lima bean: a broad shell that gapes wide and lets a thick, slow root out.',
      colors: ['#e8e2a8', '#9bb86a', '#ffffff'], params: { swell: 1.5, splitWidth: 0.5, rootWidth: 0.26, rootSpeed: 0.8, bubbles: 3 },
    },
    sprout: {
      about: 'A fast green sprout: a small bean that shoots out a long, hairy root.',
      colors: ['#7cff6b', '#2fb54b', '#e6ffd9'], speed: 1.2, params: { swell: 0.8, rootSpeed: 2.5, rootLength: 2.8, rootlets: 10, bend: 1 },
    },
    soaked: {
      about: 'A bean in fizzing water: a stream of bubbles round a slim, swaying root.',
      colors: ['#4fb8ff', '#1b6fd6', '#eaf6ff'], params: { bubbles: 20, sway: 1, rootWidth: 0.12 },
    },
    dry: {
      about: 'A stubborn dry bean: barely swollen, a hairline crack and a short, still root with no bubbles.',
      params: { swell: 0.75, splitWidth: 0.08, rootLength: 0.9, sway: 0, bubbles: 0, rootlets: 1 },
    },
    whiteRoots: {
      about: 'A pale tray-grown sprout: a long white root curling sharply down with a comb of ten white root hairs and no bubbles.',
      colors: ['#eee9c2', '#a6c484', '#ffffff'],
      params: { rootLength: 2.8, bend: 0.25, rootWidth: 0.32, rootlets: 10, sway: 0.8, bubbles: 0, splitWidth: 0.34 },
    },
  },
  source: 'gardening/bean-shell-splits',
  build(fx) {
    const { splitWidth, rootWidth, bend, sway } = fx.p;
    const rootSpeed = fx.p.rootSpeed;
    const len = fx.p.rootLength;
    const hairs = Math.round(fx.p.rootlets);
    const W = 0.85 * fx.p.swell;
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const chunk = fx.look.chunk;
    const reveal = (2 / rootSpeed) / ROOT_LONGEST;

    const coat: Role = fx.recoloured('bean') ? 'primary' : 'gold';
    const flesh: Role = 'core';

    // ---- the bean: two halves of a shell. t is seconds into the opening; once grown it stands at GROW.
    const swollen = (t: number): number => W * (0.62 + 0.38 * ease.out(clamp01(t / 1.2)));
    const gapAt = (t: number): number => splitWidth * ease.outBack(clamp01((t - 1.0) / 0.6));
    // Half-width and half-height of a half's quad. Its dome reaches 1.55 quad half-heights and should be 0.5 of the
    // bean's half-length tall, and its seam edge sits at -0.75 of the quad.
    const halfW = (t: number): number => swollen(t) / 0.88;
    const halfH = (t: number): number => 0.32 * swollen(t);
    const half = (sign: 1 | -1, standing: boolean): void => {
      const clock = standing ? (): number => GROW : (u: number): number => u * GROW;
      fx.shape(beanHalf, {
        name: 'bean', ...(standing ? { at: GROW } : { loop: false, dur: GROW }),
        size: [(u) => halfW(clock(u)), (u) => halfH(clock(u))],
        pos: (u): Vec2 => [0, sign * (gapAt(clock(u)) / 2 + 0.75 * halfH(clock(u)))],
        rot: sign < 0 ? Math.PI : 0,
        color: coat, color2: 'secondary', color3: flesh, glow: 0.25, p: { base: -0.75, flesh: 0.16 },
        ...(standing ? { close: { size: keys([0, 1], [0.5, 0]) } } : {}),
      });
    };

    // ---- the root: out of the seam at the bean's end, straight, then bending down toward the bottom of the glass.
    const x0 = 0.6 * W;
    const rho = bend;
    const quarter = (rho * Math.PI) / 2;
    const rootAt = (s: number, u: number, drift: number): Vec2 => {
      const a = s * len;
      let x: number;
      let y: number;
      if (a <= quarter) {
        x = x0 + rho * Math.sin(a / rho);
        y = -rho * (1 - Math.cos(a / rho));
      } else {
        x = x0 + rho;
        y = -rho - (a - quarter);
      }
      x += drift * 0.1 * sway * Math.sin(2 * Math.PI * u) * Math.sin(Math.PI * s) * s;
      return [x, y];
    };
    const floorW = flat ? Math.max(rootWidth, 0.07 * chunk) : rootWidth;
    const rootPaint: readonly Role[] = ['core', 'accent', 'accent'];
    const rootEnd = { size: keys([0, 1], [0.45, 0]), alpha: keys([0, 1], [0.4, 1], [0.5, 0]) };
    const root = (standing: boolean): void => {
      fx.ribbon({
        name: 'root', ...(standing ? { at: GROW } : { loop: false, at: ROOT0, dur: GROW - ROOT0 }),
        path: (s, u) => rootAt(s, u, standing ? 1 : 0),
        head: standing ? 1 : (u) => ease.out(clamp01(u * reveal)), tail: 0,
        width: floorW, taper: (s) => 1 - 0.55 * s ** 1.5, color: rootPaint, alpha: 1, glow: 0.4, segments: 60,
        ...(standing ? { close: rootEnd } : {}),
      });
      for (let i = 0; i < hairs; i++) {
        const at = 0.22 + (0.72 * (i + 0.5)) / hairs;
        const side = i % 2 === 0 ? 1 : -1;
        const hair = (0.2 + 0.14 * ((i * 0.618) % 1)) * (1 + 0.5 * rootWidth);
        fx.ribbon({
          name: 'rootlets', ...(standing ? { at: GROW } : { loop: false, at: ROOT0, dur: GROW - ROOT0 }),
          path: (s, u) => {
            const d = 0.01;
            const b = rootAt(at, u, standing ? 1 : 0);
            const a = rootAt(Math.max(0, at - d), u, standing ? 1 : 0);
            const c = rootAt(Math.min(1, at + d), u, standing ? 1 : 0);
            const tx = c[0] - a[0];
            const ty = c[1] - a[1];
            const n = Math.hypot(tx, ty) || 1;
            // Out to the side along the normal, leaning on along the root.
            return [b[0] + (-ty / n) * side * hair * s + (tx / n) * hair * 0.5 * s * s, b[1] + (tx / n) * side * hair * s + (ty / n) * hair * 0.5 * s * s];
          },
          head: 1, tail: 0,
          width: standing ? Math.max(0.045, 0.3 * rootWidth, flat ? 0.06 * chunk : 0) : (u) => Math.max(0.045, 0.3 * rootWidth, flat ? 0.06 * chunk : 0) * clamp01((ease.out(clamp01(u * reveal)) - at) * 8),
          taper: (s) => 1 - 0.7 * s, color: ['accent', 'accent', 'core'], alpha: 1, glow: 0.3, segments: 8,
          ...(standing ? { close: rootEnd } : {}),
        });
      }
    };

    // ---- the water: a faint glow round the whole seed (soft themes only) and bubbles rising off the bean and root.
    // It fades in over the opening, then breathes once a period.
    if (soft) {
      for (const standing of [false, true]) {
        fx.shape(glow, {
          name: 'water', ...(standing ? { at: GROW } : { loop: false, dur: GROW }), pos: [0.45, -0.4], size: [2.1, 1.9], color: 'secondary', color2: 'core', glow: 1,
          alpha: standing ? (u) => 0.12 + 0.04 * Math.sin(2 * Math.PI * u) : (u) => 0.12 * ease.out(u), p: { power: 1.8 },
          ...(standing ? { close: { alpha: keys([0, 1], [1, 0]) } } : {}),
        });
      }
    }
    root(false);
    root(true);
    half(1, false);
    half(-1, false);
    half(1, true);
    half(-1, true);

    if (fx.p.bubbles > 0) {
      fx.sprites({
        name: 'bubbles', sprite: 'mote', rate: fx.p.bubbles * fx.intensity, life: [1.5, PERIOD],
        from: { shape: 'box', w: 1.6, h: 1.8, at: [0.5, -0.6] }, dir: Math.PI / 2, spread: 0.5, speed: [0.1, 0.4], gravity: -0.5, drag: 0.4,
        size: [0.04, 0.08], sizeOver: fade(0.1, 0.4), alphaOver: flat ? undefined : fade(0.1, 0.4), wobble: { amp: 0.08, freq: 1.2 },
        color: ['secondary', 'core', 'accent'], glow: 1, close: { size: keys([0, 1], [0.35, 0]) },
      });
    }

    fx.light({ name: 'light', loop: false, dur: GROW, pos: [0.4, -0.4], color: 'secondary', intensity: (u) => 0.4 * ease.out(u), radius: 3 });
    fx.light({ name: 'light', at: GROW, pos: [0.4, -0.4], color: 'secondary', intensity: (u) => 0.4 + 0.12 * Math.sin(2 * Math.PI * u), radius: 3 });
    fx.sound('pop', { at: 1.1, volume: 0.5, pitch: 0.7 });
    fx.sound('rise', { at: ROOT0 + 0.2, volume: 0.3 });
  },
});
