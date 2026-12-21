import { defineEffect } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { ageTree, yearSlice } from '../../shapes/tree-growth-timeline.ts';

function smooth(t: number) {
  const s = Math.min(1, Math.max(0, t));
  return s * s * (3 - 2 * s);
}

export default defineEffect({
  id: 'nature.tree-growth-timeline',
  title: 'Sliding tree growth timeline',
  category: 'nature',
  use: 'Play over the centre of a forestry progress panel to show a seedling growing into a mature tree.',
  find: {
    en: ['tree growth timeline sliding', 'sapling to mature tree', 'tree age slider', 'forest growth stages'],
    zh: ['树木生长时间轴滑动', '树苗长成大树', '树龄进度条', '树木生长阶段'],
  },
  events: ['levelup', 'achievement'],
  timing: 'once', duration: 3.6, extent: 2.95, extentMax: 3.6,
  kind: 'sweep', objects: ['trees'],
  params: {
    span: { default: 2, min: 1.82, max: 2.4, about: 'Half the distance between the youngest and oldest trees.' },
    height: { default: 1.4, min: 0.92, max: 1.75, about: 'Half the height of the full-grown tree.' },
    spread: { default: 1, min: 0.68, max: 1.14, about: 'Breadth of the leafy crowns and the forks beneath them.' },
    trunk: { default: 1.12, min: 0.7, max: 1.65, about: 'Thickness of the trunks and tapering branches.' },
    divisions: { default: 4, min: 2, max: 6, about: 'Minor time intervals between two growth stages.' },
    slide: { default: 0.64, min: 0.42, max: 0.72, about: 'Fraction of the play spent sliding through the years.' },
    marker: { default: 0.42, min: 0.28, max: 0.65, about: 'Radius of the wood slice used as the playhead.' },
    rings: { default: 3, min: 2, max: 8, about: 'Annual bands in the moving cross-section.' },
    travel: { default: 1, min: 0, max: 1, about: 'Travel of the playhead along the scale; 0 holds it at the centre for a wood study.' },
  },
  variants: {
    growthRings: {
      about: 'Isolate a cut trunk and light its uneven growth rings from the heartwood outwards.',
      colors: ['#ffbd47', '#672636', '#ff7735', '#fff3ac'],
      params: { travel: 0, marker: 0.65, rings: 7 },
      parts: { trees: { off: true }, rail: { off: true }, years: { off: true }, progress: { off: true },
        woodSlice: { size: 3.6, blend: 'normal' } },
    },
    orchard: {
      about: 'Show a quick orchard upgrade with squat fruit trees and a chunky slider.',
      colors: ['#52ac63', '#7d4235', '#ff9168', '#fff4b8'], speed: 1.32,
      params: { height: 1.03, spread: 1.13, marker: 0.55, divisions: 2, slide: 0.48 },
    },
    winter: {
      about: 'Trace a longer growing season with slender, frost-tipped trees and closely spaced ticks.',
      colors: ['#63bad9', '#5066ab', '#d8fff9', '#ffdf96'],
      params: { spread: 0.7, height: 1.68, divisions: 6, slide: 0.72, marker: 0.32 },
    },
  },
  build(fx) {
    const { span, height, spread, trunk, divisions, slide, marker, rings, travel } = fx.p as
      Record<'span' | 'height' | 'spread' | 'trunk' | 'divisions' | 'slide' | 'marker' | 'rings' | 'travel', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const rail = -1.04 * k * travel;
    const x = (s: number) => (span * (2 * s - 1) - 0.22) * k;
    // Built in 3D: the timeline is a track that arcs through depth, nearest the viewer at the sapling
    // and receding toward the mature tree. The four trees stand upright in space along that curve,
    // each at its own depth and turned a little about the vertical like a grove receding around the
    // bend; the playhead slice rides the same curve, and the ticks lean out into depth as pegs on
    // the rail. Flat hosts ignore z and facing and project the original drawing.
    const ARC = 0.92;
    const depth = (s: number) => ARC * Math.cos(Math.PI * Math.min(1, Math.max(0, s))) * k;
    // Track parameter of an x position along the rail.
    const along = (xp: number) => (xp / k + span + 0.22) / (2 * span);
    const close = (u: number) => 1 - smooth((u - 0.83) / 0.15);
    const show = (u: number) => smooth(u / 0.09) * close(u);
    const age = (u: number) => smooth((u - 0.08) / slide);
    const cursor = (u: number) => travel * x(calm ? 0.76 : age(u));
    const ticks = 3 * Math.round(divisions);
    fx.ribbon({ alpha: show, name: 'rail', segments: 14, taper: () => 1, path: s => [x(s), rail, depth(s)],
      width: u => 0.134 * k * show(u), color: 'secondary' });
    for (let i = 0; i <= ticks; i++) {
      const major = i % (ticks / 3) === 0;
      const h = (major ? 0.34 : 0.205) * k;
      const zt = depth(i / ticks);
      fx.ribbon({ alpha: show, name: 'years', segments: 3, taper: () => 1,
        path: (s, u) => [x(i / ticks), rail + (0.12 - s) * h * show(u), zt + (s - 0.12) * h * 0.6 * show(u)],
        width: u => (major ? 0.104 : 0.074) * k * show(u), color: major ? 'accent' : 'primary' });
    }
    fx.ribbon({ alpha: show, name: 'progress', segments: 10, path: (s, u) => {
        const xp = x(0) + s * (cursor(u) - x(0));
        return [xp, rail, depth(along(xp))];
      },
      width: u => 0.102 * k * show(u), color: ['primary', 'accent', 'core'], glow: 0.45 });

    for (let i = 0; i < 4; i++) {
      const stage = i / 3;
      const lean = (fx.rand.next() - 0.5) * 0.12;
      const high = height * (0.25 + 0.75 * stage) * k;
      const wide = Math.min(span * 0.48, 0.46 + 0.48 * stage) * k;
      // Keep every root planted. The next tree opens just ahead of the marker.
      const grow = (u: number) => calm ? 0.94 : 0.46 + 0.54 * smooth((age(u) - stage + 0.21) / 0.21);
      const size = (u: number) => smooth((u - 0.017 * i) / 0.1) * close(u) * grow(u);
      const zTree = depth(stage);
      const yaw = 0.18 + (stage - 0.5) * 0.34;
      const face = [Math.sin(yaw), 0, Math.cos(yaw)] as [number, number, number];
      fx.shape(ageTree, { name: 'trees', pos: u => [x(stage), rail + (0.115 * k + 0.89 * high) * size(u), zTree],
        facing: face,
        size: [u => wide * size(u), u => high * size(u)],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08,
        p: { age: stage, branch: trunk, spread, lean, bud: u => 0.65 + 0.35 * grow(u) } });
      fx.shape(disc, { name: 'years', pos: [x(stage), rail, zTree], facing: face, size: u => 0.188 * k * show(u),
        color: 'accent', p: { radius: 0.61, hole: -0.1 } });
    }
    fx.shape(yearSlice, { name: 'woodSlice', pos: u => { const xp = cursor(u); return [xp, rail, depth(along(xp))]; },
      facing: 'upright',
      size: u => marker * k * show(u), color: 'primary', color2: 'secondary', color3: 'core', glow: 0.42,
      p: { count: Math.round(rings), phase: fx.rand.next() * 6.28, years: age, light: calm ? 0.35 : 1 } });
    fx.sound('hit', { at: 0.08 * fx.duration, pitch: 1.4, volume: 0.16 });
    fx.sound('hit', { at: (0.08 + slide) * fx.duration, pitch: 1.92, volume: 0.22 });
  },
});
