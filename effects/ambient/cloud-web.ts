import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { cloudWeb } from '../../shapes/cloud-web.ts';

type Params = 'radius' | 'cells' | 'width' | 'billow' | 'curl' | 'growth' | 'wall' | 'drift';
const duration = 3.2;

function weave(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const radius = p.radius * Math.sqrt(fx.intensity);
  const phase = fx.rand.next() * 21;
  const drift = (u: number) => u * p.drift * (calm ? 0.08 : 1);
  const clear = keys([0, 0], [0.65, 0], [0.83, 0.55], [0.96, 1.3]);
  const size = keys([0, radius], [0.68, radius], [0.85, 0.95 * radius], [0.9, 0.8 * radius], [0.96, 0]);
  // Build the veil in open air: the soft mist hangs behind, the bright threads stand upright in the middle and
  // the dew beads condense closest to the viewer. Each sheet is fixed upright in the scene and yawed a little,
  // so the three passes separate in depth and fan out as the camera turns. The fan opens as the web spreads.
  const sheet = (yaw: number, depth: (u: number) => number):
    { pos: (u: number) => [number, number, number]; facing: [number, number, number] } => ({
    pos: (u) => [0, 0, depth(u) * radius],
    facing: [Math.sin(yaw), 0, Math.cos(yaw)],
  });
  // Keep the three sheets nearly parallel so junctions stay together when the camera turns.
  const MIST_YAW = -0.13, DEW_YAW = 0.12;
  const MIST_DEPTH = (u: number) => -(0.08 + 0.14 * u);
  const DEW_DEPTH = (u: number) => 0.06 + 0.16 * u;
  // A small lead of loose mist condenses into threads and finally into dew.
  function field(layer: number) {
    const spread = (u: number) => {
      const t = Math.min(1, u / p.growth);
      return (1.08 + 0.12 * p.wall) * t * (1.26 - 0.26 * t) - layer * 0.044;
    };
    return {
      layer, spread, clear, phase, drift, cells: p.cells, curl: p.curl,
      breadth: p.width, billow: p.billow, wall: p.wall,
    };
  }
  fx.shape(cloudWeb, {
    name: 'mist', size, dur: duration, glow: 0.15, p: field(0),
    color: 'secondary', color2: 'accent',
    ...sheet(MIST_YAW, MIST_DEPTH),
  });
  fx.shape(cloudWeb, {
    name: 'threads', size, dur: duration, glow: 0.23, p: field(1),
    color: 'primary', color2: 'accent', color3: 'core',
    ...sheet(0, () => 0),
  });
  fx.shape(cloudWeb, {
    name: 'dew', size, dur: duration, glow: 0.38, p: field(2),
    color: 'core', color2: 'primary',
    ...sheet(DEW_YAW, DEW_DEPTH),
  });
  fx.sound('whoosh', { pitch: 0.62, volume: 0.19 });
}

export default defineEffect({
  id: 'ambient.cloud-web',
  title: 'Growing cloud web',
  category: 'ambient',
  use: 'Place at the centre of a forming mist bank to weave thin cloud strands across open air before they evaporate.',
  find: {
    en: ['thin cloud web growing', 'spreading cloud lace', 'wispy fog net', 'gossamer mist', 'fine vapour mesh', 'cloud filaments'],
    zh: ['薄云织网', '云网生长', '雾丝蔓延', '轻纱云雾', '云丝结网'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration,
  extent: 2.5,
  extentMax: 3.4,
  kind: 'branch',
  objects: [],
  params: {
    radius: { default: 2.5, min: 1.6, max: 3.4, about: 'Half-span of the spreading cloud in world units.' },
    cells: { default: 3.4, min: 2.3, max: 5.2, about: 'Number of open web cells along a radius.' },
    width: { default: 0.017, min: 0.011, max: 0.028, about: 'Thickness of a strand relative to the cloud radius.' },
    billow: { default: 1, min: 0.55, max: 1.55, about: 'Width of the cloudy fringes around the threads.' },
    curl: { default: 1, min: 0.42, max: 1.5, about: 'How deeply eddies bend the web between droplets.' },
    growth: { default: 0.57, min: 0.34, max: 0.7, about: 'Share of the lifetime spent weaving the full net.' },
    wall: { default: 0, min: 0, max: 1, about: 'From a round outward bloom at zero to a wall growing from below at one.' },
    drift: { default: 0.78, min: 0.22, max: 1.55, about: 'Distance the eddies travel through the forming cloud.' },
  },
  variants: {
    fireflyMesh: {
      about: 'Golden firefly lights weave a glowing green mesh that spreads and fades.',
      colors: ['#ffc929', '#235641', '#a7f346', '#ffffae'], glow: 2.2, speed: 0.82,
      parts: { mist: { off: true }, threads: { colors: ['#53cc83', '#266949', '#6cb244', '#76ce45'] } },
      params: { cells: 4.4, width: 0.016, billow: 0.66, curl: 0.48, growth: 0.56, drift: 1.55 },
    },
    glassNet: {
      about: 'Glass threads weave outward into a clear net with white glints at the joins.',
      colors: ['#82d3ed', '#38749a', '#295e9b', '#ffffff'], glow: 0.24, speed: 0.85,
      parts: { mist: { off: true } },
      params: { cells: 4.1, width: 0.016, billow: 0.55, curl: 0.45, growth: 0.54, drift: 0.22 },
    },
    silverWall: {
      about: 'A broad silver web rises through blue water to form an underwater barrier.',
      colors: ['#daeafa', '#256487', '#81bad4', '#f7ffff'], stretch: [1.35, 1],
      params: { wall: 1, cells: 4.7, width: 0.014, growth: 0.64, billow: 1.07, drift: 1.25 },
    },
    cirrus: {
      about: 'Long, fine wisps knit slowly across a high sky without forming droplets.',
      stretch: [1.55, 0.57], speed: 0.7, parts: { dew: { off: true } },
      params: { width: 0.012, cells: 2.6, curl: 1.38, billow: 1.45 },
    },
    emberLace: {
      about: 'A compact knot of amber smoke unfurls quickly over a dying fire.',
      colors: ['#ffa343', '#803544', '#ee6944', '#fff2ac'], speed: 1.4, scale: 0.76,
      params: { cells: 2.5, growth: 0.36, width: 0.024, curl: 0.65 },
    },
  },
  build(fx) { weave(fx, false); },
  reduced(fx) { weave(fx, true); },
});
