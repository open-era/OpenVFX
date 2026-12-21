import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { coolingLeaf } from '../../shapes/foliage-cooling.ts';

export default defineEffect({
  id: 'ambient.foliage-cooling',
  title: 'Foliage cooling to grey',
  category: 'ambient',
  use: 'Centre on a shrub as twilight or a spell draws the colour out of its leaves.',
  find: {
    en: ['foliage color cooling to grey', 'leaves losing colour', 'grey foliage', 'desaturate plant', 'leaves turning gray'],
    zh: ['枝叶褪色', '树叶变灰', '草木失去色彩', '暮色中的叶子'],
  },
  events: [],
  timing: 'once',
  duration: 3,
  extent: 2.2,
  extentMax: 3.1,
  center: [0.15, 1.85],
  kind: 'sweep',
  objects: ['stem'],
  params: {
    pairs: { default: 3, min: 2, max: 4, about: 'Number of leaf pairs below the tip.' },
    length: { default: 1.77, min: 1.32, max: 2.14, about: 'Length of the lowest leaves in units.' },
    breadth: { default: 0.43, min: 0.27, max: 0.56, about: 'Width of each blade relative to its length.' },
    spread: { default: 1.29, min: 1, max: 1.65, about: 'Opening angle of the lowest pair in radians.' },
    lean: { default: 0.23, min: -0.55, max: 0.55, about: 'Tilt of the stem to the right in radians.' },
    crossing: { default: 0.46, min: 0.26, max: 0.6, about: 'Fraction of the play spent draining the colour.' },
    curl: { default: 0.14, min: -0.19, max: 0.24, about: 'Arch of each midrib away from a straight line.' },
  },
  variants: {
    sunset: {
      about: 'Amber and coral light slowly leaves a spray of broad leaves at sunset.',
      colors: ['#ff8441', '#bf3357', '#ffdb72'],
      params: { crossing: 0.59, breadth: 0.5, lean: -0.39 }, speed: 0.8,
    },
    willow: {
      about: 'Long narrow green leaves curl down as evening reaches a riverbank.',
      colors: ['#73bd66', '#157069', '#cfeb63'],
      params: { pairs: 4, breadth: 0.27, length: 2.1, curl: -0.18, spread: 1.6 },
    },
    blight: {
      about: 'A quick curse drains the violet colour from a squat herb.',
      colors: ['#cc64ff', '#672887', '#ffabb7'], speed: 1.5,
      params: { pairs: 2, crossing: 0.27, breadth: 0.55, length: 1.4, lean: 0 },
    },
  },
  build(fx) {
    const { pairs, length, breadth, spread, lean, crossing, curl } = fx.p as Record<
      'pairs' | 'length' | 'breadth' | 'spread' | 'lean' | 'crossing' | 'curl', number>;
    const count = Math.round(pairs);
    const k = Math.sqrt(fx.intensity);
    const scale = (u: number) => k * ease.smooth(clamp01(u / 0.14))
      * ease.smooth(clamp01((0.98 - u) / 0.18));
    const wave = (u: number) => (u - 0.17) / crossing;
    const axis = Math.PI / 2 - lean;
    const stem = 2.55;
    const root = -1.85;
    // Stand the sprig upright on the ground plane: its foot is the effect origin (y = 0), so the blades
    // rise from their floor contact and grow out of it as they scale in and out.
    const footX = root * Math.cos(axis);
    const footY = root * Math.sin(axis);
    let lowX = Infinity, highX = -Infinity, lowY = Infinity, highY = -Infinity;
    function blade(name: string, node: number, angle: number, span: number, arch: number, order: number, yaw = 0) {
      const x = node * Math.cos(axis) + 0.5 * span * Math.cos(angle) * Math.cos(yaw) - footX;
      const y = node * Math.sin(axis) + 0.5 * span * Math.sin(angle) - footY;
      // The blade's box, for the volume the drained colour leaves through.
      const halfLen = 0.5 * span, halfWide = 0.5 * breadth * span;
      const ex = Math.abs(Math.cos(angle)) * halfLen + Math.abs(Math.sin(angle)) * halfWide;
      const ey = Math.abs(Math.sin(angle)) * halfLen + Math.abs(Math.cos(angle)) * halfWide;
      lowX = Math.min(lowX, x - ex); highX = Math.max(highX, x + ex);
      lowY = Math.min(lowY, y - ey); highY = Math.max(highY, y + ey);
      // The base sits half a projected blade behind its centre along the midrib.
      const z = -halfLen * Math.cos(angle) * Math.sin(yaw);
      fx.shape(coolingLeaf, {
        name, dur: fx.duration, facing: [Math.sin(yaw), 0, Math.cos(yaw)],
        pos: u => [x * scale(u), y * scale(u), z * scale(u)],
        size: u => span * scale(u) / 1.84, rot: angle,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { breadth, arch, order, wave, stalk: name === 'stem' ? 1 : 0,
          tint: fx.recoloured(name) ? 0.22 : 0 },
      });
    }
    // 1. Contact shadow on the floor under the stem's foot: it grows and closes with the sprig and lies
    //    flat in the world, so it turns and foreshortens as the camera orbits. It belongs to the stem's
    //    root, so it keeps the stem part's name and hides with the object.
    const bed = Math.max(0.5, (highX - lowX) * 0.27 + (highY - lowY) * 0.05);
    fx.shape(disc, {
      name: 'stem', space: 'ground', dur: fx.duration, pos: [0, 0],
      size: [u => bed * 0.92 * scale(u), u => bed * 0.3 * scale(u)],
      color: 'secondary', color2: 'secondary', glow: 0, alpha: 0.4,
      p: { radius: 0.86, hole: -0.1, bloom: 0.3 },
    });
    blade('stem', root, axis, stem + 0.12, 0, 0);
    for (let i = 0; i < count; i++) {
      const t = i / count;
      for (const side of [-1, 1]) {
        const node = root + 0.5 + 2.05 * t + side * 0.065;
        const angle = axis + side * (spread - 0.52 * t + fx.rand.range(-0.06, 0.06));
        blade(i === 0 ? 'lowerLeaves' : 'leaves', node, angle,
          length * (1 - 0.26 * t) * fx.rand.range(0.95, 1.04), side * curl, 0.51 * (1 - t) + side * 0.055,
          (i % 2 ? -0.18 : 0.23) + side * 0.045);
      }
    }
    blade('leaves', root + stem, axis, 0.73 * length, curl * 0.5, 0);
    // 2. Colour drawn out of the leaves breaks loose as fine motes across the whole depth of the sprig,
    //    so the drain fills a volume instead of the plane of the blades; gravity, wind and lift move them,
    //    and they leave from the leaves, keeping the leaves part's name and colours.
    const grain = k * Math.max(0.72, length / 1.77);
    const boxLo = Math.max(0.5, lowY) * k;
    const boxHi = highY * 0.97 * k;
    fx.field({
      name: 'leaves', sprite: 'mote',
      count: Math.max(8, Math.round((14 + count * 7) * fx.intensity)),
      at: fx.duration * 0.17, emit: fx.duration * Math.min(0.54, crossing + 0.06),
      life: [0.44, 0.82],
      from3d: { shape: 'box', at: [(lowX + highX) * 0.5 * k, (boxLo + boxHi) * 0.5, 0],
        w: (highX - lowX) * 0.86 * k, h: (boxHi - boxLo) * 0.9, d: (0.5 + 0.24 * length) * k },
      tilt: 0.2, dragZ: 1.9,
      speed: [0.14 * grain, 0.46 * grain],
      gravity: 1 * grain, drag: 1.4,
      size: [0.06 * grain, 0.13 * grain],
      sizeOver: keys([0, 0.32], [0.14, 1], [0.72, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.1, 1], [0.6, 0.78], [1, 0]),
      color: ['accent', 'primary', 'secondary'],
      glow: 0.42,
      flow: { strength: 0.05 * grain, scale: 0.6, scroll: 0.8, z: 0.16 * grain },
    });
    fx.sound('whoosh', { at: fx.duration * 0.17, volume: 0.13, pitch: 0.67 });
  },
});
