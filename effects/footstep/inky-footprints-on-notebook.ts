import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { inkyPrint, notebookPage } from '../../shapes/inky-footprints.ts';

// Timeline: the notebook page rolls open from the top, the footprints are pressed one after another while `walk`
// lasts, each print wets and holds, then the ink erodes out through the paper fibres. Every print is gone by
// PRINT_END; the page then rolls back shut and is gone by PAGE_OUT_END so nothing is left behind at the end.
const DURATION = 3.6;
const PAGE_OPEN = 0.55;
const STEP_START = 0.57;
const PRINT_END = 2.86;
const PAGE_OUT_START = 2.92;
const PAGE_OUT_END = 3.52;
// Page quad half-size in units. The shape insets the sheet 0.10 of a half-height from the left and right edge.
const PAGE_W = 3.3;
const PAGE_H = 2;
const SHEET_W = PAGE_W - 0.10 * PAGE_H;
const MARGIN = 0.32;
// Footprint quad proportions: a bare footprint fills most of a 2.33:1 quad.
const FOOT_ASPECT = 2.3333;
const FOOT_LEN = 0.82;
const FOOT_WID = FOOT_LEN / FOOT_ASPECT;

type Param = 'steps' | 'stride' | 'weave' | 'printSize' | 'walk' | 'hold' | 'bleed' | 'drops' | 'rows';

export default defineEffect({
  id: 'footstep.inky-footprints-on-notebook',
  title: 'Fading inky footprints across a notebook',
  category: 'footstep',
  use: 'Play on a ruled notebook page as something with wet ink on its feet steps across it, leaving dark barefoot prints that bleed and fade into the paper.',
  find: {
    en: ['fading inky footprints across notebook', 'ink footprints on ruled paper', 'wet ink barefoot prints on a notebook page', 'ink footprints bleeding and fading on paper', 'inky steps crossing a notebook'],
    zh: ['笔记本上渐隐的墨迹脚印', '横线纸上的墨水脚印', '纸页上淡去的墨印脚印', '墨迹赤脚脚印渐隐', '穿过笔记本的墨脚印'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: DURATION,
  extent: 3.3,
  kind: 'creep',
  objects: ['paper', 'ruling'],
  params: {
    steps: { default: 4, min: 2, max: 5, about: 'Number of inky footprints pressed across the page.' },
    stride: { default: 1.15, min: 1, max: 1.45, about: 'Forward distance in units between successive prints.' },
    weave: { default: 0.28, min: 0.16, max: 0.42, about: 'Sideways offset of each alternating foot from the trail centre.' },
    printSize: { default: 1, min: 0.8, max: 1.25, about: 'Scale of each footprint.' },
    walk: { default: 1.05, min: 0.55, max: 1.65, about: 'Seconds the stepping feet take to cross the page.' },
    hold: { default: 0.95, min: 0.35, max: 1.45, about: 'Seconds each wet print holds before the ink starts fading.' },
    bleed: { default: 1, min: 0.45, max: 1.7, about: 'How far the ink feathers and wicks into the paper.' },
    drops: { default: 7, min: 3, max: 12, about: 'Ink droplets splashed up by each step.' },
    rows: { default: 10, min: 6, max: 13, about: 'Number of ruled lines printed on the page.' },
  },
  variants: {
    blueInk: {
      about: 'Blue-black fountain-pen ink on cream ruled paper with a red margin, bleeding slowly across the page.',
      colors: { core: '#fffdf2', primary: '#2b3f8c', secondary: '#0e1642', accent: '#c9434e' },
      speed: 0.92,
      params: { bleed: 1.45, hold: 1.05, weave: 0.3 },
    },
    quickScurry: {
      about: 'Light quick steps leave small prints and only a few drops that dry away fast.',
      speed: 1.08,
      params: { steps: 5, stride: 1.04, weave: 0.2, printSize: 0.86, walk: 0.6, hold: 0.42, bleed: 0.55, drops: 4 },
    },
    spilledViolet: {
      about: 'Three big heavy violet-ink prints soak and bleed widely, splashing drops across the page.',
      colors: { core: '#fbf5e6', primary: '#6a3fb8', secondary: '#241046', accent: '#e0702a' },
      speed: 0.86,
      params: { steps: 3, stride: 1.38, weave: 0.36, printSize: 1.22, walk: 1.3, hold: 1.2, bleed: 1.6, drops: 12 },
    },
    redStamp: {
      about: 'Tidy red-ink prints cross a yellowed page with blue ruled lines and a blue binding tape.',
      colors: { core: '#fff4d8', primary: '#e03a3a', secondary: '#5c0f1a', accent: '#2f5aa8' },
      params: { steps: 4, stride: 1.1, weave: 0.24, printSize: 1.08, walk: 0.82, hold: 0.7, bleed: 0.85, drops: 6 },
    },
  },
  build(fx) {
    const { steps, stride, weave, printSize, walk, hold, bleed, drops, rows } = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.max(2, Math.round(steps));
    // Flat themes have no soft gloss, so the wet sheen is kept faint there instead of turning into pale patches.
    const gloss = 1 - 0.85 * clamp01(fx.look.solid);

    // ---- The notebook page lying open on the ground: paper stock first, then its printed ruling.
    // It is wiped open from the binding at the start and folds back shut at the end, empty before the play ends.
    const pageReveal = (u: number): number => {
      const t = u * DURATION;
      const open = ease.smooth(clamp01(t / PAGE_OPEN));
      const leave = 1 - ease.smooth(clamp01((t - PAGE_OUT_START) / (PAGE_OUT_END - PAGE_OUT_START)));
      return open * leave;
    };
    // Once the page has rolled fully shut, its quad is tapered away as well so no layer lingers to the last frame.
    const pageTaper = (u: number): number => {
      const t = u * DURATION;
      return 1 - clamp01((t - PAGE_OUT_END) / (DURATION - 0.05 - PAGE_OUT_END));
    };
    fx.shape(notebookPage, {
      name: 'paper', space: 'ground', dur: DURATION, size: [u => PAGE_W * pageTaper(u), u => PAGE_H * pageTaper(u)],
      color: 'core', color2: 'primary', color3: 'accent', glow: 0,
      p: { layer: 0, reveal: pageReveal },
    });
    fx.shape(notebookPage, {
      name: 'ruling', space: 'ground', dur: DURATION, size: [u => PAGE_W * pageTaper(u), u => PAGE_H * pageTaper(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { layer: 1, rows: Math.round(rows), weight: 0.028, reveal: pageReveal },
    });

    // ---- Footprints: alternate right and left feet along a gentle seeded curve crossing the page.
    const phase = fx.rand.range(0, Math.PI * 2);
    const toeOut = 0.08 + 0.05 * fx.rand.range(0, 1);
    const amp = 0.07 + 0.52 * weave;
    let halfLen = FOOT_LEN * Math.min(printSize * k, 1.45);
    halfLen = Math.min(halfLen, 0.8 * stride);
    const maxHalfSpan = Math.max(0.3, SHEET_W - MARGIN - halfLen * 1.15);
    const spacing = n > 1 ? Math.min(stride, (2 * maxHalfSpan) / (n - 1)) : 0;
    const span = (n - 1) * spacing;
    // Keep successive prints from overlapping when the stride is squeezed to fit the page.
    halfLen = Math.min(halfLen, 0.8 * spacing);
    const halfWid = halfLen / FOOT_ASPECT;
    const dropScale = halfLen / FOOT_LEN;

    const trail: { x: number; y: number; heading: number; side: number; birth: number }[] = [];
    for (let i = 0; i < n; i += 1) {
      const t = i / (n - 1);
      const foot = i % 2 === 0 ? -1 : 1; // right foot starts below the midline, left foot above
      const wave = phase + t * 2.4;
      const cy = amp * Math.sin(wave);
      const slope = span > 0.1 ? (amp * 2.4 * Math.cos(wave)) / span : 0;
      const heading = Math.atan(slope) + foot * toeOut;
      const jitter = fx.rand.range(-0.012, 0.012);
      trail.push({
        x: (t - 0.5) * span,
        y: cy + foot * weave,
        heading,
        side: -foot,
        birth: Math.max(STEP_START - 0.01, STEP_START + walk * t + jitter),
      });
    }

    for (const s of trail) {
      const life = Math.max(0.32, PRINT_END - s.birth);
      const pressT = 0.085;
      const holdT = Math.min(hold, life * 0.55);
      const fadeStart = Math.max(pressT * 0.7, holdT);
      const fadeSpan = Math.max(0.1, life - fadeStart);
      const wetSpan = Math.max(0.08, fadeSpan * 0.62);

      // The wet inky print on the paper: pressed in, wicking and holding, then eroding away through the fibres.
      fx.shape(inkyPrint, {
        name: 'prints', space: 'ground', at: s.birth, dur: life,
        pos: [s.x, s.y], rot: s.heading, size: [halfLen, halfWid],
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
        p: {
          press: (u: number) => ease.outCubic(clamp01((u * life) / pressT)),
          bleed: (u: number) => bleed * (0.78 + 0.22 * ease.outCubic(clamp01((u * life) / 0.5))),
          fade: (u: number) => ease.smooth(clamp01((u * life - fadeStart) / fadeSpan)),
          wet: (u: number) => 1 - ease.smooth(clamp01((u * life - fadeStart) / wetSpan)),
          side: s.side,
          scatter: 0.62 + 0.38 * Math.min(bleed, 1.7),
          gloss,
        },
      });

      // Ink droplets flung up off the page by each press, arcing over the paper and falling back.
      fx.field({
        name: 'inkDrops', space: 'ground', sprite: 'mote', at: s.birth + 0.02, emit: 0.05,
        count: Math.max(1, Math.round(drops * fx.intensity)),
        life: [0.28, 0.5],
        from3d: { shape: 'box', w: halfLen * 1.2, h: halfWid * 2.0, d: 0.04, at: [s.x, s.y, 0.03] },
        dir: s.heading + Math.PI, spread: 4.8, tilt: 0.9,
        speed: [0.7 * dropScale, 1.75 * dropScale],
        drag: 3.6, dragZ: 3.6, gravityZ: -5,
        size: [0.03 * dropScale, 0.072 * dropScale], sizeOver: (u: number) => 1 - u * u,
        color: ['primary', 'secondary'], glow: 0.1,
      });

      fx.sound('step', { at: s.birth, volume: 0.1, pitch: fx.rand.range(0.92, 1.08) });
    }
  },
});
