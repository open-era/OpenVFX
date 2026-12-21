import { defineEffect, keys } from '../../core/index.ts';
import { runeMasonry, wallInscription, runeGuides } from '../../shapes/wall-runes.ts';

import type { Fx } from '../../core/index.ts';

function inscribe(fx: Fx, calm: boolean) {
  const { count, height, spacing, wake, weight, reach, jewel } = fx.p as Record<'count' | 'height' | 'spacing' | 'wake' | 'weight' | 'reach' | 'jewel', number>;
  const stones = Math.round(count);
  const size = (stones * 0.5 + 0.2) * spacing * Math.sqrt(fx.intensity);
  const common = {
    count: stones, height, wake, calm: calm ? 1 : 0,
    strength: Math.sqrt(fx.intensity), wave: (u: number) => u * stones,
  };
  const close = { size: keys([0, 1], [0.13, 0.92], [0.53, 0.18], [0.69, 0]) };
  fx.shape(runeMasonry, {
    name: 'wall', dur: 3, size, color: 'secondary', color2: 'primary', color3: 'accent',
    p: common, close, glow: 0,
  });
  fx.shape(wallInscription, {
    name: 'runes', dur: 3, size, color: 'accent', color2: 'primary', color3: 'core',
    p: { ...common, weight, reach }, close, glow: 0.16,
  });
  fx.shape(runeGuides, {
    name: 'inlays', dur: 3, size, color: 'secondary', color2: 'accent', color3: 'core',
    p: { ...common, jewel }, close, glow: 0.18,
  });
  fx.sound('charge', { loop: true, volume: 0.19, pitch: 0.68 });
}

export default defineEffect({
  id: 'arcane.wall-runes',
  title: 'Wall runes pulsing in sequence',
  category: 'arcane',
  use: 'Centre this row of glowing carvings on a sealed doorway or dungeon wall to show the order of a puzzle.',
  find: {
    en: ['wall runes pulsing in sequence', 'runes lighting up one by one', 'enchanted stone inscription', 'glowing glyphs on a dungeon wall', 'rune puzzle sequence'],
    zh: ['墙上符文依次发光', '石墙符文逐个点亮', '魔法铭文脉动', '遗迹符文解谜'],
  },
  events: [],
  timing: 'loop', duration: 3, release: 0.5,
  extent: 2.7, extentMax: 4.44,
  kind: 'glyph', objects: ['wall'], elemental: true,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of stones to light in a complete sequence.' },
    spacing: { default: 1, min: 0.72, max: 1.2, about: 'Width of each inscribed block in world units.' },
    height: { default: 1.08, min: 0.85, max: 1.42, about: 'Height of the masonry and its carved letters.' },
    wake: { default: 1.05, min: 0.72, max: 1.5, about: 'How many beats each glow lasts before it fades.' },
    weight: { default: 0.052, min: 0.037, max: 0.074, about: 'Thickness of each luminous cut in the stone.' },
    reach: { default: 1, min: 0.72, max: 1.13, about: 'How far the carved staves extend toward the edges of each stone.' },
    jewel: { default: 1, min: 0.6, max: 1.3, about: 'Size of the paired diamond inlays framing each rune.' },
  },
  variants: {
    bluePulse: {
      about: 'A slow blue pulse washes across the wall for a moonlit vault.',
      colors: ['#278bff', '#132983', '#3b69ef', '#b1edff'], speed: 0.8,
      params: { wake: 1.42, weight: 0.065, height: 1.25 },
    },
    emberLock: {
      about: 'Three heavy ember runes light in quick succession for a trapped door.',
      colors: ['#ff842b', '#932b16', '#ff4623', '#fff2ac'], speed: 1.27,
      params: { count: 3, weight: 0.072, wake: 0.8, jewel: 1.26 },
    },
    longCipher: {
      about: 'A long, fine line of green script cycles across a hidden passage.',
      colors: ['#69ffb6', '#154c59', '#29bb9e', '#f2ffcd'],
      params: { count: 7, height: 0.89, spacing: 0.8, weight: 0.042, jewel: 0.7 },
    },
    roseAmber: {
      about: 'The bare rose masonry itself pulses with amber light along the wall for a warm stone hall.',
      colors: ['#6a1d3f', '#dc4f78', '#ffb437', '#fff0c0'],
      speed: 0.82, intensity: 1.55,
      params: { height: 1.32, spacing: 1.06, wake: 1.35 },
      parts: { runes: { off: true }, inlays: { off: true } },
    },
    pillarDescent: {
      about: 'The runes stand upright as a tall carved pillar and light from top to bottom for a descending seal.',
      colors: ['#a06bff', '#3a1d78', '#7d4dff', '#eedcff'],
      speed: 1.1,
      params: { count: 5, height: 0.85, spacing: 0.9, wake: 1.05 },
      parts: {
        wall: { rotation: -Math.PI / 2 },
        runes: { rotation: -Math.PI / 2 },
        inlays: { rotation: -Math.PI / 2 },
      },
    },
  },
  build(fx) { inscribe(fx, false); },
  reduced(fx) { inscribe(fx, true); },
});
