import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { cratePaint } from '../../shapes/crate-paint.ts';

type Params = 'size' | 'coverage' | 'patchScale' | 'chipping' | 'chips' | 'dust' | 'fall' | 'scatter' | 'tumble';

const DURATION = 1.9;

/** Shared builder: `calm` is the reduced-motion version with gentler scatter, slower tumble and no wobble. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { size, coverage, patchScale, chipping, chips, dust, fall, scatter, tumble } = fx.p;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;

  // Seed brings subtle placement and tilt differences to each play.
  const jx = fx.rand.range(-0.06, 0.06) * size;
  const jy = fx.rand.range(-0.05, 0.05) * size;
  const jrot = fx.rand.range(-0.06, 0.06);
  const bx = 0.76 * size + fx.rand.range(-0.05, 0.05) * size;
  const by = 0.42 * size + fx.rand.range(-0.04, 0.04) * size;
  const brot = 0.12 + fx.rand.range(-0.07, 0.07);
  const frontX = -0.18 * size + jx;
  const frontY = -0.2 * size + jy;

  // Crates hold their paint the whole chipping, then cleanly shrink out at the end (no ghost in flat themes).
  const shrink = (u: number): number => {
    const s = 1 - ease.in(clamp01((u - 0.8) / 0.16));
    return s < 0.08 ? 0 : s;
  };
  const crateAlpha = soft ? (u: number) => (u < 0.82 ? 1 : 1 - clamp01((u - 0.82) / 0.13)) : 1;
  const chipCurve = (offset: number) => (u: number) => 1.12 * clamp01((u / 0.94) * chipping + offset);
  const spread = 1.1 + 0.85 * scatter;
  const calmK = calm ? 0.48 : 1;

  // ---- 1. Back crate, slightly tilted behind the front one (part: 'crates') ----
  fx.shape(cratePaint, {
    name: 'crates', at: 0.03, dur: DURATION - 0.03,
    pos: [bx, by], rot: brot,
    size: [u => 0.66 * size * shrink(u), u => 0.62 * size * shrink(u)],
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: crateAlpha, glow: 0,
    p: { chip: chipCurve(0.06), cover: coverage * 0.97, patch: patchScale * 1.12 },
  });

  // ---- 2. Front crate (part: 'crates') ----
  fx.shape(cratePaint, {
    name: 'crates', dur: DURATION,
    pos: [frontX, frontY], rot: -0.05 + jrot,
    size: [u => 0.98 * size * shrink(u), u => 0.92 * size * shrink(u)],
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: crateAlpha, glow: 0,
    p: { chip: chipCurve(0), cover: coverage, patch: patchScale },
  });

  // ---- 3. Paint flakes peeling off and tumbling down under gravity (part: 'chips') ----
  fx.sprites({
    name: 'chips', sprite: 'shard', at: 0.05, count: Math.max(4, Math.round(chips * n)), emit: 0.92,
    life: [0.5, 0.85],
    from: { shape: 'box', w: 1.62 * size, h: 1.44 * size, at: [frontX, frontY] },
    dir: Math.PI / 2, spread: Math.min(TAU, spread * 1.22),
    speed: [0.28 * size * scatter, 0.9 * size * scatter * calmK],
    drag: 0.35, gravity: fall * (calm ? 0.82 : 1),
    rot: [0, TAU], spin: [-7 * tumble * calmK, 7 * tumble * calmK],
    size: [0.085 * size * k, 0.16 * size * k],
    aspect: [1.05, 1.9],
    sizeOver: keys([0, 0.5], [0.12, 1], [0.74, 0.86], [1, 0]),
    alphaOver: fade(0.04, 0.42),
    color: ['primary', 'accent', 'secondary'],
    glow: soft ? 0.4 : 0,
  });

  // Small dry flecks of paint and wood.
  fx.sprites({
    name: 'chips', sprite: 'square', at: 0.08, count: Math.max(3, Math.round(chips * 0.6 * n)), emit: 0.98,
    life: [0.4, 0.75],
    from: { shape: 'box', w: 1.56 * size, h: 1.38 * size, at: [frontX, frontY] },
    dir: Math.PI / 2, spread: Math.min(TAU, spread * 1.4),
    speed: [0.22 * size * scatter, 0.85 * size * scatter * calmK],
    drag: 0.5, gravity: fall * 1.05,
    rot: [0, TAU], spin: [-11 * tumble * calmK, 11 * tumble * calmK],
    size: [0.05 * size * k, 0.09 * size * k],
    aspect: [1, 1.5],
    sizeOver: keys([0, 0.55], [0.15, 1], [0.72, 0.8], [1, 0]),
    alphaOver: fade(0.03, 0.4),
    color: ['accent', 'primary', 'secondary'],
    glow: soft ? 0.34 : 0,
  });

  // ---- 4. Dry paint dust drifting down off the chipped surfaces (part: 'dust') ----
  if (dust >= 1) {
    fx.sprites({
      name: 'dust', sprite: 'mote', at: 0.06, count: Math.max(2, Math.round(dust * n)), emit: 0.9,
      life: [0.5, 0.88],
      from: { shape: 'box', w: 1.4 * size, h: 1.24 * size, at: [frontX, frontY] },
      dir: Math.PI / 2, spread: 2.3,
      speed: [0.12 * size * scatter, 0.45 * size * scatter * calmK],
      drag: 0.9, gravity: fall * 0.34,
      wobble: calm ? { amp: 0.012, freq: 1.1 } : { amp: 0.05 * size, freq: 1.4 },
      size: [0.038 * size * k, 0.078 * size * k],
      sizeOver: keys([0, 0.3], [0.16, 1], [0.72, 0.75], [1, 0]),
      alphaOver: fade(0.08, 0.45),
      color: ['core', 'accent', 'secondary'],
      glow: soft ? 0.55 : 0,
    });
  }

  // ---- Sound: dry paint crack, a peel sweep, then chips pattering down ----
  fx.sound('pop', { at: 0.04, volume: 0.42, pitch: 1.15 });
  fx.sound('sweep', { at: 0.14, volume: 0.34, pitch: 1.25 });
  fx.sound('rain', { at: 0.4, volume: 0.22, pitch: 1.55 });
}

export default defineEffect({
  id: 'ambient.crate-paint-chip',
  title: 'Paint chipping off wooden crates',
  category: 'ambient',
  kind: 'peel',
  objects: ['crates'],
  use: 'Play over painted wooden crates when their old coat cracks, flakes and falls away to bare wood.',
  find: {
    en: [
      'paint chipping off wooden crates', 'flaking paint on crates', 'crate paint peeling',
      'chipped crate paint', 'paint flakes falling off wood', 'old paint flaking off boxes',
    ],
    zh: ['木箱油漆脱落', '木板漆皮剥落', '木箱掉漆', '油漆碎片掉落', '旧木箱脱漆'],
  },
  events: ['hit.heavy', 'break.wood'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  center: [-0.1, -0.45],
  extentMax: 3.5,
  params: {
    size: { default: 1, min: 0.65, max: 1.5, about: 'Overall scale of the wooden crates, falling paint chips and dust.' },
    coverage: {
      default: 0.9, min: 0.25, max: 1,
      about: 'How much of the crates is still painted when the play starts; 0.25 starts mostly bare wood, 1 starts fully coated.',
    },
    patchScale: {
      default: 1, min: 0.5, max: 2,
      about: 'How finely the paint breaks up: low values lift in broad sheets, high values chip into many small flecks.',
    },
    chipping: {
      default: 1, min: 0.65, max: 1.6,
      about: 'How fast the paint cracks and flakes away; low values peel slowly, high values strip the crates quickly.',
    },
    chips: { default: 52, min: 12, max: 110, about: 'Number of paint flakes and flecks that break loose and tumble down; rounded to a whole number.' },
    dust: { default: 14, min: 0, max: 34, about: 'Dry paint dust motes drifting down off the chipped surfaces; 0 for none.' },
    fall: { default: 3.2, min: 1.5, max: 5.5, about: 'How strongly loose chips and dust are pulled down by gravity.' },
    scatter: { default: 1, min: 0.4, max: 1.8, about: 'How widely flakes and flecks spring out from the crate faces before falling.' },
    tumble: { default: 1, min: 0.25, max: 2.2, about: 'How fast loose paint flakes spin and tumble as they fall.' },
  },
  variants: {
    barnRed: {
      about: 'Classic barn-red paint on oak crates: thick coat breaking into plenty of tumbling red chips.',
      colors: ['#c9412d', '#8a5a30', '#f3cf8c'],
      params: { coverage: 0.98, patchScale: 1.15, chips: 62, dust: 18, scatter: 1.2 },
    },
    seaBlue: {
      about: 'Broad sheets of weathered blue paint peeling slowly off pale wood with gentle drift and few flecks.',
      colors: ['#2f8fb0', '#b58a57', '#e9ddc0'],
      params: { coverage: 0.82, patchScale: 0.65, chipping: 0.78, fall: 2.1, tumble: 0.65, chips: 34, dust: 8 },
    },
    strippedPine: {
      about: 'Crates almost stripped to bare pine: only sparse dry paint left, shedding a few small flecks fast.',
      colors: ['#d8c7a0', '#9a6a3a', '#fff1c9'],
      speed: 1.15,
      params: { coverage: 0.36, patchScale: 1.6, chips: 14, dust: 5, scatter: 0.7 },
    },
    quickScrape: {
      about: 'A violent scrape strips the crates fast, throwing a wide burst of chips and heavy paint dust.',
      colors: ['#5fc06a', '#7a5230', '#f2e5b8'],
      params: { coverage: 0.95, chipping: 1.55, chips: 88, dust: 28, scatter: 1.7, fall: 4.2, tumble: 1.6, size: 1.12 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
