import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { inkBloom, inkChain, inkShore, inkWaterMarks } from '../../shapes/ambient-ink-links-ashore.ts';

type Params = 'links' | 'inkWidth' | 'bend' | 'coast' | 'hatch' | 'ripples' | 'drops' | 'drawTime';

const DURATION = 2.6;

/** Where the chain's right end meets the inked coastline, in effect units. */
const LANDING: readonly [number, number] = [1.46, 0.23];
/** In the shore shape's own vertical coordinates (-1..1 over the quad's half-height of 1.75 units). */
const LAND_PY = 0.1314;

function make(calm: boolean) {
  return function build(fx: Fx<Params>): void {
    const { links, inkWidth, bend, coast, hatch, ripples, drops, drawTime } = fx.p as Record<Params, number>;
    const n = fx.intensity;
    const phase = fx.rand.range(0, TAU);
    const phase2 = fx.rand.range(0, TAU);

    // ---- timing: the chain draws from open water to the shore, holds, then un-draws cleanly before the end.
    const drawAt = 0.05;
    const drawT = drawTime * (calm ? 0.72 : 1);
    const drawEnd = drawAt + drawT;
    const remain = Math.max(0.32, DURATION - 0.12 - drawEnd);
    const holdUntil = drawEnd + remain * 0.44;
    const eraseEnd = holdUntil + remain * 0.54;
    const layerDur = eraseEnd;

    const revealAt = (u: number): number => {
      const t = u * layerDur;
      if (t <= drawAt) return 0;
      if (t < drawEnd) return ease.inOut((t - drawAt) / drawT);
      if (t <= holdUntil) return 1;
      if (t < eraseEnd) return 1 - ease.inOut((t - holdUntil) / (eraseEnd - holdUntil));
      return 0;
    };

    // The shore draws outward from the landing point as the chain arrives, and retreats as it un-draws.
    const shoreStart = drawAt + drawT * 0.72;
    const shoreFull = drawAt + drawT + 0.32;
    const shoreEraseStart = holdUntil + 0.04;
    const shoreRevealAt = (u: number): number => {
      const t = u * layerDur;
      if (t <= shoreStart) return 0;
      if (t < shoreFull) return ease.outCubic((t - shoreStart) / (shoreFull - shoreStart));
      if (t <= shoreEraseStart) return 1;
      if (t < eraseEnd) return 1 - ease.inOut((t - shoreEraseStart) / Math.max(0.06, eraseEnd - shoreEraseStart));
      return 0;
    };

    // ---- 1. Water marks: broken ink wave dashes low in the water, under the chain's path.
    if (ripples > 0) {
      fx.shape(inkWaterMarks, {
        name: 'water',
        dur: layerDur,
        pos: [-1.05, -1.425],
        size: [1.35, 0.575],
        color: 'secondary',
        color2: 'accent',
        color3: 'core',
        glow: 0,
        p: { rows: Math.round(ripples), width: 0.105, reveal: revealAt, phase: phase2 },
      });
    }

    // ---- 2. The ink chain itself: connected links drawn from open water to the shore.
    fx.shape(inkChain, {
      name: 'chain',
      dur: layerDur,
      pos: [-0.45, 0.03],
      size: [2.2, 1.25],
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      glow: 0,
      p: {
        links: Math.round(links),
        width: inkWidth,
        bend,
        phase,
        reveal: revealAt,
      },
    });

    // ---- 3. The inked shoreline: coast contour, land hatching and a parallel depth line.
    fx.shape(inkShore, {
      name: 'shore',
      dur: layerDur,
      pos: [1.55, 0],
      size: [1.15, 1.75],
      color: 'primary',
      color2: 'accent',
      color3: 'secondary',
      glow: 0,
      p: { coast, hatch, reveal: shoreRevealAt, phase: phase2, landY: LAND_PY },
    });

    // ---- 4. Landing bloom: an organic ink blot where the head of the chain touches the shore.
    if (!calm) {
      const bloomAt = drawEnd - 0.02;
      const bloomDur = 0.75;
      fx.shape(inkBloom, {
        name: 'landing',
        at: bloomAt,
        dur: bloomDur,
        pos: LANDING,
        size: [0.66, 0.66],
        color: 'primary',
        color2: 'secondary',
        color3: 'core',
        glow: 0,
        p: {
          open: keys([0, 0], [0.26, 1], [0.68, 1], [1, 0]),
          phase: phase2,
          wobble: 1,
        },
      });
    } else {
      // In reduced motion: a calm static ink mark on the shore, appearing with the landing and clearing with it.
      fx.shape(inkBloom, {
        name: 'landing',
        dur: layerDur,
        pos: LANDING,
        size: [0.66, 0.66],
        color: 'primary',
        color2: 'secondary',
        color3: 'core',
        glow: 0,
        p: {
          open: (u: number) => {
            const t = u * layerDur;
            const on = clamp01((t - (drawEnd - 0.04)) / 0.18) * clamp01((eraseEnd - t) / 0.2);
            return on;
          },
          phase: phase2,
          wobble: 1,
        },
      });
    }

    // ---- 5. Ink droplets flicked up from the landing point; they fall with real gravity.
    const dropCount = Math.round(drops * n * (calm ? 0.5 : 1));
    if (dropCount > 0) {
      fx.sprites({
        name: 'droplets',
        sprite: 'mote',
        at: drawEnd,
        count: dropCount,
        life: [0.45, 0.8],
        from: { shape: 'disc', r: 0.06, at: LANDING },
        dir: Math.PI / 2,
        spread: 1.5,
        speed: [1.0, 2.6],
        gravity: 7,
        drag: 0.6,
        size: [0.07, 0.13],
        aspect: [1.1, 1.7],
        rot: [-Math.PI, Math.PI],
        spin: [-6, 6],
        sizeOver: keys([0, 0.6], [0.15, 1], [0.62, 0.85], [1, 0]),
        alphaOver: keys([0, 0.75], [0.15, 1], [0.72, 1], [1, 0]),
        color: ['core', 'primary', 'secondary'],
        glow: 0.25,
      });
    }

    fx.sound('sweep', { at: drawAt + 0.04, volume: 0.24, pitch: 0.85 });
    fx.sound('splash', { at: drawEnd, volume: 0.28, pitch: 1.12 });
    fx.signal('ashore', drawEnd);
  };
}

export default defineEffect({
  id: 'ambient.ink-links-ashore',
  title: 'Ink links drawing ashore',
  category: 'ambient',
  use: 'Play over a shoreline or travel map to draw a connected chain of ink links across the water to an inked coast.',
  find: {
    en: [
      'ink links drawing ashore',
      'chain of ink links to shore',
      'inked coastline drawing',
      'hand drawn ink chain across water',
      'ink links reaching the shore',
      'map coast chain line',
    ],
    zh: ['墨链上岸', '墨链画向岸边', '墨线链条靠岸', '手绘墨链海岸', '墨水链条引向岸上'],
  },
  events: ['ui.select', 'scene.change'],
  timing: 'once',
  duration: DURATION,
  extent: 2.9,
  extentMax: 2.9,
  kind: 'cord',
  objects: [],
  params: {
    links: { default: 8, min: 5, max: 14, about: 'Number of connected ink links in the chain.' },
    inkWidth: { default: 0.19, min: 0.1, max: 0.26, about: 'Thickness of each inked link stroke, as a share of the link spacing.' },
    bend: { default: 0.5, min: 0, max: 1, about: 'How much the chain meanders on its way to the shore: 0 runs straight.' },
    coast: { default: 0.6, min: 0.2, max: 1, about: 'How deeply the inked shoreline bays and headlands curve.' },
    hatch: { default: 5, min: 0, max: 9, about: 'Density of slanted ink hatching across the land: 0 for none.' },
    ripples: { default: 3, min: 0, max: 5, about: 'Rows of broken ink wave marks on the water: 0 for none.' },
    drops: { default: 7, min: 0, max: 14, about: 'Ink droplets flicked up where the chain lands: 0 for none.' },
    drawTime: { default: 1.15, min: 0.65, max: 1.5, about: 'Seconds the chain takes to draw from the water to the shore.' },
  },
  variants: {
    parchment: {
      about: 'Warm sepia ink on an old chart: fine links, a gentle coast and light hatching.',
      colors: ['#3b2412', '#9c6a33', '#c9994e', '#fff0c9'],
      params: { inkWidth: 0.15, bend: 0.72, hatch: 3, ripples: 2, drops: 4, drawTime: 1.3 },
    },
    heavy: {
      about: 'A bold, heavy ink drawing with thick links, dense land hatching and a slow hand.',
      colors: ['#141a2e', '#3d4f7c', '#6b86b8', '#e6f0ff'],
      params: { links: 11, inkWidth: 0.25, bend: 0.8, coast: 0.85, hatch: 8, ripples: 4, drops: 11, drawTime: 1.4 },
    },
    minimal: {
      about: 'Just the chain and the bare shoreline, with no water marks, hatching or droplets.',
      params: { inkWidth: 0.25, hatch: 0, ripples: 0, drops: 0, coast: 0.35 },
    },
    brisk: {
      about: 'A quick sketch: large bold links, a choppy coast and a flurry of ink drops.',
      colors: ['#1d5c3a', '#4f9e5b', '#a9d36b', '#f2ffe0'],
      params: { links: 6, inkWidth: 0.24, bend: 0.25, coast: 1, hatch: 6, ripples: 5, drops: 14, drawTime: 0.65 },
    },
  },
  build: make(false),
  reduced: make(true),
});
