import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { castWallShadow, dirtPatch } from '../../shapes/sliding-wall-shadow.ts';

type Controls = 'radius' | 'span' | 'boards' | 'reach' | 'slant' | 'softness' | 'shade' | 'dust' | 'grain';

/** Shadow of the picket wall foot line inside the dirt quad (uv.y). The mesh stands at this same ground line. */
const WALL_LINE = 0.54;

function make(fx: Fx<Controls>, calm: boolean): void {
  const { radius, span, boards, reach, slant, softness, shade, dust, grain } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(3, Math.min(12, Math.round(boards)));
  const seed = fx.rand.range(0.1, 8.9);
  const lim = (t: number) => Math.max(0, Math.min(1, t));
  // Grow in and settle out together, so every layer closes at the ends of the play.
  const grow = (u: number) => ease.outCubic(lim(u / 0.1)) * ease.smooth(lim((0.97 - u) / 0.2));
  const motion = calm ? 0.3 : 1;
  // The light swings across: the shadow leans from one side to the other and the stripes slide over the dirt.
  const sweep = (u: number) => motion * (2 * ease.smooth(lim((u - 0.06) / 0.86)) - 1);

  const R = radius * k;
  const away = WALL_LINE * R;

  // The dirt yard, lying on the ground.
  fx.shape(dirtPatch, {
    name: 'dirt', space: 'ground', dur: fx.duration, pos: [0, 0, 0],
    size: (u) => R * grow(u),
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { seed, grain }, glow: 0,
  });

  // The cast shadows sliding across the dirt.
  fx.shape(castWallShadow, {
    name: 'shadow', space: 'ground', dur: fx.duration, pos: [0, 0, 0],
    size: (u) => R * grow(u),
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: {
      seed, grain, shade, soft: softness, boards: n, half: (span / 2) / radius, length: reach / radius,
      lean: (u) => slant * sweep(u),
    },
    glow: 0,
  });

  // The picket wall itself, standing upright at the back of the dirt.
  const L = span * k;
  const halfW = L / 2;
  const H = 0.4 * radius * k;
  const rail = 0.36 * H;
  const step = L / n;
  const pw = step * 0.56;
  const outline: [number, number][] = [[-halfW, 0], [halfW, 0], [halfW, rail]];
  for (let i = n - 1; i >= 0; i--) {
    const c = -halfW + step * (i + 0.5);
    outline.push([c + pw / 2, rail], [c + pw / 2, H], [c - pw / 2, H], [c - pw / 2, rail]);
  }
  outline.push([-halfW, rail]);
  fx.mesh({
    name: 'wall', geometry: { kind: 'extrude', outline, depth: 0.085 * k, bevel: 0.012 * k },
    size: (u) => grow(u), pos: (u) => [0, away * grow(u), 0],
    color: 'accent', color2: 'secondary', color3: 'primary',
    rim: 0.35, emissive: 0.08, variation: 0, fallback: 'none',
  });

  // Fine dust lifted across the sunlit dirt as the shadows pass.
  fx.field({
    name: 'dust', sprite: 'mote', space: 'ground',
    rate: dust * fx.intensity, dur: Math.max(0.5, fx.duration - 1.3),
    life: [0.6, 1.2],
    from3d: { shape: 'box', w: 1.5 * R, h: 1.05 * R, d: 0.16 * R, at: [0, -0.08 * R, 0.09 * R] },
    dir: 0.1, spread: 0.55, speed: [0.12 * k, 0.5 * k], drag: 1.4, gravityZ: -0.05,
    size: [0.055, 0.1],
    sizeOver: keys([0, 0.2], [0.25, 1], [1, 0.1]),
    alphaOver: keys([0, 0], [0.16, 1], [0.72, 0.85], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.65,
  });

  fx.sound('wind', { volume: 0.16, pitch: 0.8 });
}

export default defineEffect({
  id: 'shadow.sliding-wall-shadows-on-dirt',
  title: 'Sliding wall shadows on dirt',
  category: 'shadow',
  use: 'Place on a dirt yard as the sun swings past a picket wall, long shadows sliding across the ground.',
  find: {
    en: ['sliding wall shadows on dirt', 'picket fence shadows sliding', 'wall shadow sweeping dirt', 'sun moving past fence shadow', 'long fence shadows on ground'],
    zh: ['墙影在泥地上滑动', '栅栏影子扫过泥地', '泥地上的移动墙影', '日影滑过泥地'],
  },
  events: ['checkpoint'],
  timing: 'once',
  duration: 4,
  extent: 2.5,
  extentMax: 3.2,
  kind: 'shadow',
  objects: ['dirt', 'wall'],
  params: {
    radius: { default: 2.4, min: 1.8, max: 3.0, about: 'Radius of the dirt patch in units.' },
    span: { default: 2.7, min: 1.8, max: 3.8, about: 'Full length of the picket wall standing at the back of the dirt.' },
    boards: { default: 6, min: 3, max: 9, about: 'Number of pickets in the wall and shadow stripes it casts.' },
    reach: { default: 2.2, min: 1.1, max: 3.0, about: 'How far the picket stripes reach across the dirt in units.' },
    slant: { default: 0.78, min: 0.25, max: 1.05, about: 'How far the shadow tips lean sideways as the light sweeps.' },
    softness: { default: 0.5, min: 0.15, max: 1, about: 'How soft the penumbra edges of the shadows are.' },
    shade: { default: 0.8, min: 0.5, max: 0.95, about: 'Darkness of the shadows on the dirt.' },
    dust: { default: 10, min: 0, max: 24, about: 'Dust motes drifting across the dirt per second; 0 for none.' },
    grain: { default: 0.6, min: 0.2, max: 1, about: 'Roughness of the clods and grit in the dirt.' },
  },
  variants: {
    dusk: { about: 'Long amber evening shadows sweep far across the dirt as the low sun swings.', colors: ['#f08a3c', '#5a2f4a', '#ffd27a'], speed: 0.85, params: { reach: 2.9, slant: 1.0, softness: 0.7 } },
    noon: { about: 'Short, nearly straight midday shadows from a tidy fence in shrinking sun.', params: { reach: 1.2, slant: 0.28, boards: 7, dust: 6 }, scale: 0.86, speed: 1.15 },
    gust: { about: 'A soft-edged slide through a haze of blowing dust and grit.', params: { softness: 1, dust: 24, slant: 0.8 }, speed: 1.2 },
    palisade: { about: 'A wide, dense palisade throwing many long stripes over a bigger yard.', params: { boards: 9, span: 3.6, radius: 2.8, reach: 2.4 } },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
