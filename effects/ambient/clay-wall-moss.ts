import { defineEffect, ease } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/index.ts';
import { clayWallMoss } from '../../shapes/clay-wall-moss.ts';

const smooth = (t: number) => ease.smooth(Math.max(0, Math.min(1, t)));

export default defineEffect({
  id: 'ambient.clay-wall-moss',
  title: 'Moss growing up a clay wall',
  category: 'ambient',
  use: 'Place at the centre of an adobe wall to show damp moss reclaiming the clay after rain or a growth spell.',
  find: {
    en: ['moss growing up clay wall', 'moss creeping up adobe bricks', 'damp wall overgrowth', 'moss spreading along mortar', 'green moss time lapse', 'overgrown earthen masonry'],
    zh: ['青苔爬上土墙', '泥砖墙长满苔藓', '墙缝青苔蔓延', '苔藓生长', '潮湿的土坯墙'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 3.6,
  extent: 2.15, extentMax: 2.75,
  kind: 'creep', objects: ['clay'],
  params: {
    width: { default: 2.1, min: 1.55, max: 2.7, about: 'Half width of the wall and the carpet growing across it.' },
    height: { default: 2, min: 1.45, max: 2.55, about: 'Half height of the growth area.' },
    courses: { default: 5, min: 3, max: 8, about: 'Number of adobe courses that catch the damp.' },
    climb: { default: 2.1, min: 1.2, max: 2.55, about: 'Seconds for the moss to reach its highest course.' },
    reach: { default: 0.99, min: 0.48, max: 1.21, about: 'How far the fastest channels climb as a fraction of wall height.' },
    spread: { default: 0.41, min: 0.22, max: 0.62, about: 'Difference in height between damp channels and dry clay.' },
    grain: { default: 8, min: 5, max: 13, about: 'Moss cushions per half width of the wall.' },
    sprouts: { default: 6, min: 3, max: 9, about: 'Number of spore stalks per half row.' },
    stem: { default: 0.13, min: 0.075, max: 0.18, about: 'Length of the tallest stalk as a fraction of half height.' },
  },
  variants: {
    waterline: { about: 'A low, thick green band marks the former water level on a wide canal wall.',
      params: { reach: 0.49, spread: 0.22, width: 2.6, height: 1.48, grain: 5, sprouts: 3 },
      colors: ['#749534', '#204536', '#d3e554'], parts: { clay: { colors: ['#ce8860', '#5e382e', '#ffd499'] } } },
    ruin: { about: 'Fine silver moss races over narrow courses in an abandoned tower.',
      params: { reach: 1.2, climb: 1.3, courses: 8, width: 1.6, height: 2.5, grain: 12 },
      colors: ['#91cabc', '#305057', '#edffd9'], parts: { stalks: { off: true } } },
    rustBloom: { about: 'Tall amber capsules flower on deep patches of rust moss.',
      params: { sprouts: 9, stem: 0.18, spread: 0.59, courses: 3, climb: 2.5 },
      colors: ['#d46429', '#652138', '#ffe677'], parts: { clay: { colors: ['#957572', '#39283b', '#ead0b8'] } } },
  },
  build(fx) {
    const { width, height, courses, climb, reach, spread, grain, sprouts, stem } = fx.p as
      Record<'width' | 'height' | 'courses' | 'climb' | 'reach' | 'spread' | 'grain' | 'sprouts' | 'stem', number>;
    const phase = fx.rand.range(0.2, 6.25);
    const k = Math.sqrt(fx.intensity);
    const envelope = (u: number) => k * smooth(u / 0.082) * smooth((0.977 - u) / 0.16);
    const w = (u: number) => width * envelope(u);
    const h = (u: number) => height * envelope(u);
    const front = (u: number) => -1.06 + (0.39 + 1.7 * reach) * smooth((u * fx.duration - 0.12) / climb);
    const surface = { phase, courses: Math.round(courses), spread, grain, front, sprouts: Math.round(sprouts), stem };
    const clayPaint = fx.recoloured('clay', true);
    const clayColor = clayPaint ? 'primary' : fx.recoloured('clay') ? 'secondary' : 'gold';
    const clayColor2 = clayPaint || !fx.recoloured('clay') ? 'secondary' : 'primary';
    // Extrude a solid running-bond adobe wall centred on the origin so oblique views show real masonry thickness.
    const rows = Math.round(courses);
    const wallH = 1.7 * height;
    const halfH = wallH / 2;
    const rowH = wallH / rows;
    const hw = 0.855 * width;
    const step = 0.035 * width;
    const outline: Vec2[] = [];
    for (let i = 0; i < rows; i++) {
      const y0 = (i === 0 ? 0 : i * rowH + 0.1 * rowH) - halfH;
      const y1 = (i === rows - 1 ? wallH : (i + 1) * rowH - 0.1 * rowH) - halfH;
      const x = hw - (i % 2 === 0 ? 0 : step);
      outline.push([x, y0], [x, y1]);
    }
    for (let i = rows - 1; i >= 0; i--) {
      const y0 = (i === 0 ? 0 : i * rowH + 0.1 * rowH) - halfH;
      const y1 = (i === rows - 1 ? wallH : (i + 1) * rowH - 0.1 * rowH) - halfH;
      const x = -hw + (i % 2 === 0 ? step : 0);
      outline.push([x, y1], [x, y0]);
    }
    fx.mesh({
      name: 'clay',
      geometry: { kind: 'extrude', outline, depth: 0.44, bevel: 0.015 },
      pos: [0, 0, 0],
      size: envelope,
      variation: 0,
      rim: 0.35,
      emissive: 0.08,
      color: clayColor,
      color2: clayColor2,
      color3: 'accent',
      fallback: 'none',
    });
    const wallLayer = (zOff: number) => (u: number): Vec3 => [0, 0, zOff * envelope(u)];
    fx.shape(clayWallMoss, {
      name: 'clay', facing: 'upright', pos: wallLayer(0.23), size: [w, h], glow: 0,
      color: clayColor, color2: clayColor2, color3: 'accent',
      p: { ...surface, pass: 0 },
    });
    fx.shape(clayWallMoss, {
      name: 'moss', facing: 'upright', pos: wallLayer(0.255), size: [w, h], glow: 0,
      color: fx.recoloured('moss') ? 'primary' : 'good', color2: 'secondary', color3: 'accent',
      p: { ...surface, pass: 1 },
    });
    fx.shape(clayWallMoss, {
      name: 'moss', facing: 'upright', pos: wallLayer(0.295), size: [w, h], glow: 0,
      color: fx.recoloured('moss') ? 'primary' : 'good', color2: 'secondary', color3: 'accent',
      p: { ...surface, pass: 1 },
    });
    fx.shape(clayWallMoss, {
      name: 'stalks', facing: 'upright', pos: wallLayer(0.34), size: [w, h], glow: 0,
      color: fx.recoloured('stalks', true) ? 'primary' : 'accent',
      color2: 'accent', color3: 'core', p: { ...surface, pass: 2 },
    });
    fx.sound('hit', { at: 0.17, volume: 0.16, pitch: 0.6 });
  },
});
