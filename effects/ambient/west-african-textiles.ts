import { clamp01, defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { loomBeam, shuttle, warpThreads, wovenCloth } from '../../shapes/ambient-weave.ts';

type Params = 'shuttleSpeed' | 'rowHeight' | 'width' | 'length' | 'columns' | 'warps' | 'tension' | 'shuttleSize' | 'fibres' | 'sparks';

// Eight seconds: 96 drawings at 12 a second and 120 at 15, so the stepped themes loop exactly.
const PERIOD = 8;
// Seconds the loom takes to wind down after stop().
const RELEASE = 0.7;
// Rows in the pattern: two stacked four-row diamonds. A period lays this many rows for each step of shuttleSpeed.
const CYCLE = 8;
// Half the height of the quad the cloth and the warp are drawn on, in units: the whole loom stands inside it.
const HALF = 2.3;
// Where the fell is (the line the shuttle weaves along; cloth is above it) and where the warp beam is, in units.
const FELL = -1.05;
const BEAM = -1.75;
// Half the thickness of a beam, in units.
const ROLL = 0.16;
// Share of each pass the cloth takes to rise by the beat; the rest is the shuttle's crossing.
const BEAT = 0.18;
// The cloth and the warp fill this share of their quad's width; the rest is margin, so no edge is cut by the quad.
const SPAN = 0.9;
// Depth in space, in effect units toward the viewer: the cloth hangs upright at the front of the loom, the warp
// threads stand behind it, the cloth beam sits in front of the top edge and the warp beam behind the threads.
const CLOTH_Z = 0;
const WARP_Z = -0.3;
const TOP_BEAM_Z = 0.08;
const BEAM_Z = -0.2;
// The shuttle throws in front of the fell on a line that bows toward the viewer at the middle of the cloth; the
// weft thread it trails lies on the same bowed line.
const THROW_Z = 0.16;
const THROW_BOW = 0.12;

/** The shuttle's place over one period: which pass it is on and how far across it has come (0 while the beat lifts the cloth). */
function pass(u: number, passes: number): { n: number; prog: number; f: number } {
  const x = u * passes;
  const n = Math.floor(x);
  const f = x - n;
  return { n, f, prog: clamp01((f - BEAT) / (1 - BEAT)) };
}

/** Both versions share one builder; `calm` is the reduced-motion one: the cloth still climbs, with no sparks or fibres. */
function make(fx: Fx<Params>, calm: boolean): void {
  const n = fx.intensity;
  const rounds = calm ? 1 : Math.max(1, Math.round(fx.p.shuttleSpeed));
  const passes = CYCLE * rounds;
  const passTime = PERIOD / passes;
  const W = fx.p.width;
  const half = W / 2;
  const top = FELL + fx.p.length;
  const row = fx.p.rowHeight;
  const cols = Math.max(4, Math.round(fx.p.columns));
  const pix = fx.look.theme.pixel > 0;
  // A standing part draws itself in and out by shrinking, solid: a fade is a ghost in toon and a checker in pixel.
  const shut = { size: (e: number): number => 1 - ease.in(e) };
  const chunk = fx.look.chunk;
  // The line the shuttle weaves along, at the middle of the row being laid.
  const lane = FELL - row / 2;
  // Depth of the fell line across the cloth, shared by the shuttle, its weft ribbon and the loose fibres and sparks.
  const fellZ = (x: number): number => THROW_Z + THROW_BOW * Math.sin(Math.PI * clamp01((x + half) / (2 * half)));

  // The warp: upright threads from the warp beam to the cloth beam. They show below the fell and through the gaps of
  // the cloth, and shimmer in turn as the tension works.
  fx.shape(warpThreads, {
    name: 'warp', pos: [0, 0, WARP_Z], facing: 'upright', size: [half / SPAN, HALF], color: 'core', color2: 'secondary', glow: 0.5, close: shut,
    p: { ends: Math.max(4, Math.round(fx.p.warps)), width: (0.008 + 0.012 * fx.p.tension) * (pix ? 1.4 : 1), top: top / HALF, bottom: BEAM / HALF, span: SPAN },
  });

  // The cloth, row by row, and the beam it winds on.
  fx.shape(wovenCloth, {
    name: 'cloth', pos: [0, 0, CLOTH_Z], facing: 'upright', size: [half / SPAN, HALF], color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.35, close: shut,
    p: { passes, beat: BEAT, row: row / HALF, fell: FELL / HALF, top: top / HALF, cols, span: SPAN, gap: Math.max(0, 1.6 - 0.9 * fx.p.tension) },
  });
  fx.shape(loomBeam, {
    name: 'beams', pos: [0, top, TOP_BEAM_Z], facing: 'upright', size: [half + 0.14, ROLL], color: 'accent', color2: 'secondary', color3: 'core', glow: 0.3, close: shut,
    p: { turn: rounds },
  });
  fx.shape(loomBeam, {
    name: 'beams', pos: [0, BEAM, BEAM_Z], facing: 'upright', size: [half + 0.14, ROLL], color: 'accent', color2: 'secondary', color3: 'core', glow: 0.3, close: shut,
    p: { turn: rounds },
  });

  // The weft thread the shuttle trails: a thin band on the same bowed 3D line across the fell. While the shuttle
  // crosses, the thread runs from the selvedge it left to the shuttle; while the cloth is beaten home, the whole
  // laid row shows and thins away as it joins the cloth.
  fx.ribbon({
    name: 'cloth', segments: 24,
    width: (u) => {
      const p0 = pass(u, passes);
      return 0.06 * (p0.f < BEAT ? 1 - clamp01(p0.f / BEAT) : clamp01(p0.prog * 6));
    },
    taper: (s) => 0.45 + 0.55 * s,
    color: ['accent', 'core', 'core'], glow: 0.6,
    close: { size: shut.size, alpha: (e: number): number => 1 - ease.in(e) },
    path: (s, u) => {
      const p0 = pass(u, passes);
      const dir = p0.n % 2 === 0 ? 1 : -1;
      if (p0.f < BEAT) {
        // The row just laid by the last pass lies across the whole fell while the beat lifts it home.
        const x = dir * half * (1 - 2 * s);
        return [x, lane, fellZ(x)] as Vec3;
      }
      const startX = -dir * half;
      const shuttleX = dir * (-1 + 2 * p0.prog) * half;
      const x = startX + (shuttleX - startX) * s;
      return [x, lane + 0.04 * Math.sin(p0.prog * Math.PI) * s, fellZ(x)] as Vec3;
    },
  });

  // The shuttle, thrown across the row being laid, always at the front of the weft. It turns about while the beat lifts the cloth.
  const sz = fx.p.shuttleSize;
  fx.shape(shuttle, {
    name: 'shuttle', facing: 'upright', size: [0.5 * sz, 0.17 * sz], color: 'core', color2: 'accent', color3: 'primary', glow: 0.5, close: shut,
    pos: (u) => {
      const s = pass(u, passes);
      const dir = s.n % 2 === 0 ? 1 : -1;
      const x = dir * (-1 + 2 * s.prog) * half;
      return [x, lane + 0.04 * Math.sin(s.prog * Math.PI), fellZ(x)] as Vec3;
    },
    // It turns end for end while the beat lifts the cloth, ready to go back the other way.
    rot: (u) => {
      const s = pass(u, passes);
      const e = ease.out(clamp01(s.f / BEAT));
      return s.n % 2 === 0 ? Math.PI * (1 - e) : Math.PI * e;
    },
    p: { belly: 0.8 },
  });

  if (!calm) {
    // Fibres lift off the yarn along the fell and drift up through the warm light.
    fx.sprites({
      name: 'fibres', sprite: 'mote', rate: fx.p.fibres * n, life: [0.8, 1],
      from: { shape: 'line', from: [-half, FELL], to: [half, FELL] }, dir: Math.PI / 2, spread: 0.7, speed: [0.1, 0.4], gravity: -0.5, drag: 0.4,
      depthOffset: (p) => fellZ(p.x) + 0.06 + (p.r[3] - 0.5) * 0.4 * p.u,
      size: [0.03, 0.06], sizeOver: pix ? fall(0.5) : keys([0, 0.4], [0.2, 1], [1, 0.2]), alphaOver: pix ? undefined : fade(0.15, 0.4),
      wobble: { amp: 0.06, freq: 1.2 }, color: ['core', 'accent', 'primary'], glow: 1, close: { size: keys([0, 1], [0.4, 0]) },
    });
    // Each beat knocks a short line of sparks off the fell.
    fx.sprites({
      name: 'sparks', sprite: 'spark', count: fx.p.sparks * n, emit: 0.05, dur: passTime, life: [0.18, 0.34],
      from: { shape: 'line', from: [-half, FELL], to: [half, FELL] }, dir: Math.PI / 2, spread: 0.9, speed: [0.9, 2.4], gravity: 2, drag: 2,
      depthOffset: (p) => fellZ(p.x) + 0.05 + (p.r[3] - 0.5) * 0.34 * p.u,
      size: [0.04 * chunk ** 0.5, 0.075 * chunk ** 0.5], aspect: [1.6, 3], sizeOver: fall(0.35), color: ['core', 'accent', 'primary'], glow: 1,
      close: { size: keys([0, 1], [0.35, 0]) },
    });
  }
  fx.light({ name: 'light', pos: [0, FELL + 0.5], color: 'primary', intensity: (u) => 0.65 + 0.12 * Math.sin(u * passes * Math.PI * 2), radius: 3 + W * 0.5 });

  fx.sound('sweep', { loop: true, volume: 0.25 });
}

export default defineEffect({
  id: 'ambient.west-african-textiles',
  title: 'Kente weaving loom',
  category: 'ambient',
  kind: 'trace',
  objects: ['beams', 'shuttle', 'warp'],
  use: 'A strip loom at work behind a village, workshop or menu screen: a shuttle crosses the warp, each row is beaten home and a diamond pattern climbs. Place it where the cloth should stand, and stop it when the work ends.',
  find: {
    en: ['kente', 'weaving', 'loom', 'shuttle', 'woven cloth', 'textile', 'west african cloth', 'weaver', 'weft and warp', 'strip weaving'],
    zh: ['织布机', '织布', '肯特布', '梭子', '西非织物', '编织', '纺织'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: HALF,
  source: 'west-african-textiles/shuttle-passage',
  params: {
    shuttleSpeed: { default: 1, min: 1, max: 3, about: 'How fast the shuttle works: 1 lays one row a second, 3 three; rounded to a whole number so the loop has no jump.' },
    rowHeight: { default: 0.3, min: 0.2, max: 0.45, about: 'Height of each woven row in units: the space between beats, so low is fine cloth and high is bold stripes.' },
    width: { default: 2.4, min: 1.6, max: 3.4, about: 'Width of the cloth and the warp in units.' },
    length: { default: 2.6, min: 1.6, max: 3, about: 'How much cloth shows between the fell and the cloth beam, in units.' },
    columns: { default: 8, min: 4, max: 12, about: 'Cells of the pattern across the cloth; four make one diamond. Rounded to a whole number.' },
    warps: { default: 8, min: 6, max: 20, about: 'Warp threads across the width, rounded to a whole number.' },
    tension: { default: 1, min: 0.3, max: 1.8, about: 'How tight the weave is: low leaves open gaps between threads, high packs rows close and thickens the warp.' },
    shuttleSize: { default: 1, min: 0.6, max: 1.8, about: 'Size of the shuttle.' },
    fibres: { default: 14, min: 0, max: 40, about: 'Fibres lifting off the yarn each second; 0 for none.' },
    sparks: { default: 8, min: 0, max: 24, about: 'Sparks knocked off the fell by each beat; 0 for none.' },
  },
  variants: {
    gold: {
      about: 'Royal kente: gold, black and red with a bright core, laid slowly.',
      colors: ['#f2b705', '#1b1209', '#c8281e', '#fff0a0'], params: { shuttleSpeed: 1, tension: 1.4 },
    },
    adire: {
      about: 'Indigo and white resist-dyed cloth: tall rows, fewer warp threads and no sparks.',
      colors: ['#2446a8', '#e8f0ff', '#6f94e8', '#ffffff'], params: { rowHeight: 0.4, warps: 6, sparks: 0 },
    },
    bogolan: {
      about: 'Mud cloth: earthy browns with fine rows, drifting fibres and a slow shuttle.',
      colors: ['#6b4423', '#e9d8b4', '#2b1b10', '#f4ecd6'], params: { rowHeight: 0.22, fibres: 30, sparks: 2, tension: 1.6 },
    },
    festival: {
      about: 'A feast-day rush: the shuttle flies three times as fast in hot colours with a shower of sparks.',
      colors: ['#ff3d5a', '#ffb000', '#00b8a9', '#fff7d6'], params: { shuttleSpeed: 3, sparks: 20 }, parts: { fibres: { density: 2 } },
    },
    pistonWeave: {
      about: 'A bright mechanical weave: dense multicolour diamonds climb in quick beats with sparks firing like pistons on every row.',
      colors: ['#ff2d95', '#00c2ff', '#ffd23f', '#ffffff'],
      params: { shuttleSpeed: 2, rowHeight: 0.26, width: 2.8, length: 2.8, columns: 8, warps: 16, tension: 1.6, shuttleSize: 1.15, fibres: 3, sparks: 22 },
      glow: 1.15,
      parts: { beams: { size: 1.1 }, sparks: { size: 1.2 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
