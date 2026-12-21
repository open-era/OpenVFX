import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { colonyBody, colonySpokes } from '../../shapes/ambient-colony.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'size' | 'reach' | 'spokes' | 'zones' | 'drift' | 'rag' | 'wander' | 'thick' | 'rim' | 'spores';

// Three seconds: a whole number of drawings in the stepped themes (45 at 15 a second, 36 at 12), so the loop never stutters.
const PERIOD = 3;
// Seconds the colony takes to grow from a dot to a full rosette.
const OPEN = 1.8;
// Seconds the ending takes: the spokes draw in, then the colony shrinks away.
const RELEASE = 0.9;
// Room round the full rosette inside its quad.
const ROOM = 1.1;

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
/** The colony's size over the release: held while the spokes draw in, then shrunk shut. */
function shrink(e: number): number {
  if (e < 0.35) return 1;
  return 1 - ease.in(clamp01((e - 0.35) / 0.6));
}
const gone = (e: number): number => (e < 0.9 ? 1 : 1 - (e - 0.9) / 0.1);

/** Both versions share one builder; `calm` is the reduced-motion one: the zones and pulses hold still. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.size;
  const k = Math.sqrt(fx.intensity);
  const reach = fx.p.reach;
  const quad = R * (1 + reach) * ROOM;
  const body = R / quad;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const drift = calm ? 0 : Math.round(fx.p.drift);
  const spokes = Math.round(fx.p.spokes);
  const phase = fx.rand.next();
  // Flat themes draw marks bigger, so the spokes thicken a little there.
  const width = (0.09 * fx.p.thick * Math.max(1, fx.look.chunk * 0.7)) / quad;
  const spokeReach = (reach * R) / quad;
  const wander = calm ? 0 : fx.p.wander;

  const matter = { radius: body, rings: fx.p.zones, rag: fx.p.rag, phase, rim: fx.p.rim, drift };
  const fan = { radius: body, reach: spokeReach, spokes, width, phase, wander };
  // The opening copy's clock ends exactly at the loop's start (0), moving at the loop's pace.
  const introClock = (u: number): number => (u - 1) * (OPEN / PERIOD) - u;
  const edge = (u: number): number => body * ease.out(clamp01((u - 0.12) / 0.5));
  const lead = (u: number): number => body * ease.out(clamp01(u / 0.5));
  const grown = (u: number): number => ease.out(clamp01((u - 0.4) / 0.6));
  const dot = 0.14 * R;
  const ringWidth = 0.05 * Math.max(1, fx.look.chunk * 0.8);
  const introAlpha = flat ? 1 : fade(0.1, 0);
  const swell = (u: number): number => dot * (0.3 + 0.7 * ease.out(clamp01(u / 0.3)));

  // ---- Growing: a pale dot swells into a ring, the mat fills it and the spokes lengthen.
  fx.shape(colonyBody, {
    name: 'colony', loop: false, dur: OPEN, size: quad, color: 'primary', color2: 'secondary', color3: 'core', glow: 0.1,
    alpha: introAlpha, p: { ...matter, radius: edge, t0: introClock },
  });
  fx.shape(colonySpokes, {
    name: 'spokes', loop: false, dur: OPEN, size: quad, color: 'accent', color2: 'primary', color3: 'core', glow: 0.5,
    alpha: introAlpha, p: { ...fan, radius: edge, grown, t0: introClock },
  });
  if (flat) {
    fx.shape(solidRing, {
      name: 'ring', loop: false, dur: OPEN, size: quad, color: 'core', color2: 'accent', glow: 0,
      p: { radius: lead, width: ringWidth * 1.4 },
    });
  } else {
    fx.shape(ring, {
      name: 'ring', loop: false, dur: OPEN, size: quad, color: 'core', color2: 'accent', glow: 0.9,
      alpha: introAlpha, p: { radius: lead, width: ringWidth },
    });
  }
  fx.shape(disc, {
    name: 'nucleus', loop: false, dur: OPEN, size: swell, color: 'core', color2: 'accent', glow: 0.8, p: { radius: 0.8, hole: -1, bloom: 0.6 },
  });

  // ---- Standing: the mat's zones drifting out, pulses running out along the spokes, spores lifting off the edge.
  const closing = { size: shrink, alpha: gone };
  fx.shape(colonyBody, {
    name: 'colony', at: OPEN, size: quad, color: 'primary', color2: 'secondary', color3: 'core', glow: 0.1, p: { ...matter, t0: 0 },
    close: closing,
  });
  fx.shape(colonySpokes, {
    name: 'spokes', at: OPEN, size: quad, color: 'accent', color2: 'primary', color3: 'core', glow: 0.5, p: { ...fan, grown: 1, t0: 0 },
    close: { size: shrink, alpha: gone, p: { grown: (e: number) => 1 - ease.in(clamp01(e / 0.5)) } },
  });
  if (flat) {
    fx.shape(solidRing, {
      name: 'ring', at: OPEN, size: quad, color: 'core', color2: 'accent', glow: 0, p: { radius: body, width: ringWidth * 1.4 }, close: closing,
    });
  } else {
    fx.shape(ring, {
      name: 'ring', at: OPEN, size: quad, color: 'core', color2: 'accent', glow: 0.9,
      alpha: (u) => 0.8 + 0.2 * Math.sin(u * TAU), p: { radius: body, width: ringWidth }, close: closing,
    });
  }
  fx.shape(disc, {
    name: 'nucleus', at: OPEN, size: (u) => dot * (1 + 0.1 * Math.sin(u * TAU)), color: 'core', color2: 'accent', glow: 0.8,
    p: { radius: 0.8, hole: -1, bloom: 0.6 }, close: closing,
  });
  // Spores lift off the colony's edge and drift out over the plate; a stream repeats every longest life.
  fx.sprites({
    name: 'spores', sprite: 'mote', rate: fx.p.spores * fx.intensity, life: [1.5, PERIOD], from: { shape: 'ring', r: R * 0.95 },
    speed: [0.15, 0.5], drag: 0.3, wobble: { amp: 0.08, freq: 0.7 }, size: [0.04, 0.08],
    sizeOver: pix ? keys([0, 0.4], [0.15, 1], [0.8, 0.8], [1, 0]) : keys([0, 0.3], [0.15, 1], [1, 0.3]),
    alphaOver: pix ? undefined : fade(0.12, 0.4), color: ['core', 'accent', 'primary'], glow: 1, close: { size: keys([0, 1], [0.35, 0]) },
  });
  fx.light({ name: 'light', at: OPEN, color: 'primary', intensity: (u) => 0.5 + 0.1 * Math.sin(u * TAU), radius: 2.5 * R + 0.5, close: { alpha: (e: number) => 1 - ease.in(e) } });
  fx.light({ name: 'light', loop: false, dur: OPEN, color: 'primary', intensity: (u) => 0.5 * u, radius: 2.5 * R + 0.5 });
  if (soft) {
    fx.sprites({
      name: 'spores', loop: false, sprite: 'mote', at: OPEN * 0.5, count: 8 * k, emit: 0.5, life: [0.6, 1.2], from: { shape: 'ring', r: R * 0.9 },
      speed: [0.3, 0.8], drag: 1, size: [0.04, 0.08], alphaOver: fade(0.1, 0.5), color: ['core', 'accent'], glow: 1,
    });
  }

  fx.sound('rise', { volume: 0.3 });
  fx.sound('sweep', { loop: true, volume: 0.15 });
  fx.sound('pop', { when: 'stop', volume: 0.4 });
}

export default defineEffect({
  id: 'ambient.microbes',
  title: 'Spoke rosette colony',
  category: 'ambient',
  kind: 'creep',
  objects: [],
  use: 'A culture is growing on a plate: a pale dot swells into a ring and sends spokes out across the plate. Play it on the dish, a map spot or an infected thing, and stop it when the culture is cleared.',
  find: {
    en: ['bacteria colony', 'petri dish', 'microbes', 'mold growth', 'infection spreading', 'agar plate', 'spore colony', 'culture growth', 'fungus'],
    zh: ['菌落', '培养皿', '细菌', '霉菌生长', '感染扩散', '微生物', '孢子'],
  },
  events: ['debuff.poison'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2,
  extentMax: 4,
  params: {
    size: { default: 1, min: 0.5, max: 1.6, about: 'Radius of the colony\'s round mat in units; 1 is a patch about a character wide.' },
    reach: { default: 0.8, min: 0.3, max: 1.2, about: 'How far the spokes run past the mat, as a share of its radius.' },
    spokes: { default: 12, min: 5, max: 20, about: 'Number of spokes round the edge; rounded to a whole number.' },
    zones: { default: 3, min: 1.5, max: 6, about: 'Rings of lighter and darker growth between the centre and the edge.' },
    drift: {
      default: 1, min: -2, max: 3,
      about: 'How many growth zones pass each point per three seconds; negative draws them inward, 0 holds them still. Rounded to a whole number so the loop has no jump.',
    },
    rag: { default: 0.5, min: 0, max: 1, about: 'How uneven the edge of the mat is; 0 is a clean circle.' },
    wander: { default: 0.5, min: 0, max: 1, about: 'How much each spoke wanders sideways as it runs; 0 keeps them straight.' },
    thick: { default: 1, min: 0.5, max: 2.2, about: 'Thickness of the spokes at their root: 0.5 hairs, 2.2 stout arms.' },
    rim: { default: 0.7, min: 0.2, max: 1, about: 'Brightness of the growing edge band of the mat.' },
    spores: { default: 6, min: 0, max: 20, about: 'Spores lifting off the colony per second; 0 for none.' },
  },
  variants: {
    mould: {
      about: 'A green mould: a ragged, grey-green mat with long wandering spokes and many spores.',
      colors: ['#a7c957', '#4f772d', '#e9f5db', '#d4e09b'], params: { rag: 1, wander: 1, spokes: 16, spores: 16, reach: 1 },
    },
    bloom: {
      about: 'A pink bloom: a few fat petal-like spokes on a smooth, bright mat.',
      colors: ['#ff6fa8', '#b3125c', '#fff0f6', '#ffd1e3'], params: { spokes: 7, thick: 2, rag: 0.1, wander: 0.1, reach: 0.6 },
    },
    frost: {
      about: 'A frost crystal: many fine straight spokes, a clean round mat and zones that hold still.',
      colors: ['#bfeaff', '#4aa8e8', '#ffffff', '#7fd4ff'], params: { spokes: 20, thick: 0.5, rag: 0, wander: 0, drift: 0, spores: 2 },
    },
    mini: {
      about: 'A tiny culture: a small mat with a few short spokes and almost no spores.',
      params: { size: 0.5, spokes: 6, reach: 0.4, zones: 2, spores: 1 },
    },
    blight: {
      about: 'A spreading blight: a huge dark mat with its zones racing out and spokes streaming far.',
      colors: ['#8a5ac2', '#3b1763', '#e6d0ff', '#c9a0ff'], params: { size: 1.4, drift: 3, reach: 1.2, spokes: 14, zones: 5 },
    },
    poppyPod: {
      about: 'A glowing poppy crown: thick amber ribs spread over a dark wine-red capsule disc with a bright rim and central boss.',
      colors: ['#ff522e', '#5a1226', '#ffb347', '#fff0c2'],
      glow: 1.25,
      params: { size: 0.9, reach: 1.2, spokes: 12, zones: 2, drift: 0, rag: 0, wander: 0, thick: 2.2, rim: 0.9, spores: 0 },
      parts: {
        colony: { size: 2.2, colors: ['#7a1c34', '#310814', '#ff9a4a'] },
        spokes: { colors: ['#ff522e', '#ffd166', '#fff2c4'], glow: 1.6 },
        ring: { off: true },
        nucleus: { size: 4.8, glow: 0.5, colors: ['#ff8a3c', '#ffe9b0'] },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
