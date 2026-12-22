import { defineEffect } from '../../core/index.ts';
import { climbingRime } from '../../shapes/climbing-white-front.ts';

export default defineEffect({
  id: 'ice.climbing-white-front',
  title: 'Climbing white ice front',
  category: 'ice',
  use: 'Place at the centre of a window or target as a white frost edge climbs from bottom to top, leaves branching ice and thaws from below.',
  find: {
    en: ['climbing white ice front', 'frost creeping up glass', 'freeze from bottom to top', 'rising rime line', 'ice crawling up a wall'],
    zh: ['白色冰霜向上蔓延', '玻璃结霜', '自下而上冻结', '冰花爬满窗户', '上升的冰霜前沿'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 2.2, elemental: true,
  extent: 2, extentMax: 2.65, kind: 'creep', objects: [],
  params: {
    radius: { default: 1.9, min: 1.2, max: 2.55, about: 'Half size of the surface the frost can coat.' },
    span: { default: 0.76, min: 0.42, max: 0.98, about: 'Width of the ice relative to its climbing distance.' },
    teeth: { default: 9, min: 5, max: 15, about: 'Number of crystal peaks across the rising edge.' },
    relief: { default: 0.15, min: 0.055, max: 0.22, about: 'Height difference between the leading points and the hollows.' },
    rim: { default: 0.18, min: 0.08, max: 0.32, about: 'Depth of the white rime at the fresh edge.' },
    climb: { default: 1.18, min: 0.75, max: 1.46, about: 'Seconds to freeze all the way up the surface.' },
    flakes: { default: 5, min: 2, max: 10, about: 'Glints scattered along the leading edge of the frost.' },
  },
  variants: {
    window: { about: 'A wide pane of delicate branching frost for a window freezing over.', params: { span: 0.98, teeth: 14, rim: 0.1, climb: 1.44 }, parts: { flecks: { off: true } } },
    snap: { about: 'A small fast freeze with a thick snowy crest for a sudden chill.', params: { radius: 1.35, climb: 0.78, teeth: 6, rim: 0.31 }, speed: 1.3 },
    midnight: { about: 'A narrow ridge of violet glacier ice climbs in deep jagged points.', colors: ['#8b97ff', '#31276f', '#69d9ff', '#f8faff'], params: { span: 0.51, relief: 0.22, teeth: 7, flakes: 9 } },
    honeyFrost: { about: 'An amber honey glaze creeps slowly upward as a cold white frost rime forms along its edge.', colors: ['#cf7a12', '#ffc24a', '#d6efff', '#ffffff'], speed: 0.5, params: { radius: 2.45, span: 0.96, teeth: 6, relief: 0.13, rim: 0.32, climb: 1.45, flakes: 9 } },
  },
  build(fx) {
    const { radius, span, teeth, relief, rim, climb, flakes } = fx.p;
    const size = radius * Math.sqrt(fx.intensity);
    const dur = 2.1;
    const level = (u: number) => {
      const t = Math.min(1, u * dur / climb);
      return -0.96 + 1.72 * t * (1.48 - 0.48 * t);
    };
    const melt = (u: number) => Math.max(0, (u * dur - 1.53) / (dur - 1.53));
    const p = { span, teeth, relief, lip: rim, level, melt };
    // Thick faceted ice wall pane built from closely stepped slices behind the relief ferns and frost crest.
    for (const zf of [-0.15, -0.1, -0.05, 0]) {
      fx.shape(climbingRime, {
        name: 'panes', facing: 'upright', pos: [0, 0, zf * size],
        dur, size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { ...p, coat: 0 },
      });
    }
    for (const [zf, glow] of [[0.025, 0], [0.055, 0.12]] as const) {
      fx.shape(climbingRime, {
        name: 'ferns', facing: 'upright', pos: [0, 0, zf * size],
        dur, size, color: 'core', color2: 'accent', glow,
        p: { ...p, coat: 2 },
      });
    }
    for (const [zf, glow] of [[0.03, 0], [0.07, 0.08], [0.11, 0.16]] as const) {
      fx.shape(climbingRime, {
        name: 'crest', facing: 'upright', pos: [0, 0, zf * size],
        dur, size, color: 'core', color2: 'primary', color3: 'accent', glow,
        p: { ...p, coat: 1 },
      });
    }
    for (const [zf, glow] of [[0.145, 0.2], [0.21, 0.45]] as const) {
      fx.shape(climbingRime, {
        name: 'flecks', facing: 'upright', pos: [0, 0, zf * size],
        dur, size, color: 'core', color2: 'primary', glow,
        p: { ...p, coat: 3, flakes },
      });
    }
    fx.sound('charge');
    fx.sound('sparkle', { at: climb });
  },
});
