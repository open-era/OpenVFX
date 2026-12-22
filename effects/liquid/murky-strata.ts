import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { murkyStrata } from '../../shapes/murky-strata.ts';

type Controls = 'width' | 'depth' | 'bands' | 'settle' | 'wave' | 'turbidity' | 'flecks' | 'gloss' | 'bubbles';

function strata(fx: Fx<Controls>, calm: boolean): void {
  const { width, depth, bands, settle, wave, turbidity, flecks, gloss, bubbles } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const W = width * k;
  const H = depth * k;
  const n = Math.round(bands);
  const phase = fx.rand.next();
  const D = fx.duration;
  const grain = 0.72 + 0.28 * k;

  // The body swells in quickly and shrinks shut at the end, leaving nothing behind in any theme.
  const grow = (u: number) => ease.outCubic(clamp01(u / 0.08));
  const shrink = (u: number) => 1 - ease.in(clamp01((u - 0.8) / 0.14));
  const scale = (u: number) => grow(u) * shrink(u);
  const size: readonly [((u: number) => number), ((u: number) => number)] = [
    (u: number) => W * scale(u), (u: number) => H * scale(u),
  ];
  // The murky mixture separates, then the clear upper band grows down from the surface.
  const split = (u: number) => ease.smooth(clamp01((u * D - 0.22) / settle));
  const clear = (u: number) => ease.smooth(clamp01((u * D - 0.42) / (settle * 0.85)));
  const p = {
    split, clear, bands: n, phase, gloss,
    wave: wave * (calm ? 0.45 : 1),
    turb: turbidity,
    time: (u: number) => u * D * (calm ? 0.3 : 1),
  };

  fx.shape(murkyStrata, {
    name: 'liquid', size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.1,
    p: { ...p, layer: 0 },
  });
  fx.shape(murkyStrata, {
    name: 'clearing', size, color: 'core', color2: 'accent', color3: 'primary', glow: 0.24,
    p: { ...p, layer: 1 },
  });

  // Sediment flecks hang in the murk, then sink slowly as the liquid separates.
  const grains = Math.max(1, Math.round(flecks * fx.intensity));
  fx.sprites({
    name: 'sediment', sprite: 'shard', count: grains, emit: 0.42,
    from: { shape: 'box', w: 1.42 * W, h: 0.72 * H, at: [0, 0.1 * H] },
    life: [0.55, 0.9], dir: -Math.PI / 2, spread: 0.45, speed: [0, 0.05 * H],
    gravity: 1.6 * H * (calm ? 0.6 : 1), drag: 5, rot: [0, Math.PI * 2], spin: [-1.6, 1.6],
    size: [0.056 * grain, 0.105 * grain], aspect: [1.1, 2.0],
    sizeOver: keys([0, 0.55], [0.12, 1], [0.78, 0.8], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.62, 0.9], [1, 0]),
    color: ['accent', 'primary', 'secondary'], glow: 0.12,
  });

  // Small bubbles rise through the cleared top band once it starts to open.
  const fizz = Math.max(1, Math.round(bubbles * fx.intensity));
  fx.sprites({
    name: 'bubbles', sprite: 'mote', count: fizz, at: 0.52, emit: calm ? 0.5 : 0.8,
    from: { shape: 'box', w: 1.1 * W, h: 0.46 * H, at: [0, -0.02 * H] },
    life: [0.45, 0.8], dir: Math.PI / 2, spread: 0.5, speed: [0.04 * H, 0.14 * H],
    gravity: -1.3 * H * (calm ? 0.7 : 1), drag: 5,
    size: [0.048 * grain, 0.088 * grain], aspect: 1,
    sizeOver: keys([0, 0.45], [0.14, 1], [0.72, 1], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.7, 0.95], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.5,
  });

  fx.sound('water', { at: 0.08, volume: 0.3, pitch: 0.72 });
  fx.sound('bubble', { at: 0.55, volume: 0.2, pitch: 1.05 });
}

export default defineEffect({
  id: 'liquid.murky-strata',
  title: 'Murky liquid separating into bands',
  category: 'liquid',
  use: 'Place on a body of murky water or sludge to show its suspended matter settling out into distinct wavy horizontal bands.',
  find: {
    en: ['murky liquid separating into bands', 'turbid liquid settling into layers', 'muddy water stratifying', 'dark fluid forming bands', 'sludge settling into strata', 'murky fluid stratification'],
    zh: ['浑浊液体分层', '浑浊液体分离成层', '泥水分层', '暗色液体形成条带', '沉淀分层'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 3,
  extent: 1.5, extentMax: 2.1,
  kind: 'liquid', objects: [], elemental: true,
  params: {
    width: { default: 1.5, min: 1.1, max: 2.1, about: 'Half-width of the liquid body in world units.' },
    depth: { default: 0.95, min: 0.66, max: 1.3, about: 'Half-height of the liquid body in world units.' },
    bands: { default: 4, min: 3, max: 6, about: 'Number of layers the liquid separates into.' },
    settle: { default: 1.45, min: 0.8, max: 2.1, about: 'Seconds the murky mixture takes to separate into bands.' },
    wave: { default: 0.42, min: 0.1, max: 0.85, about: 'How deeply the band boundaries undulate, in band widths.' },
    turbidity: { default: 0.72, min: 0.25, max: 1, about: 'Contrast of the cloudy swirls before the liquid separates.' },
    flecks: { default: 26, min: 10, max: 46, about: 'Number of suspended sediment flecks that settle out.' },
    gloss: { default: 0.7, min: 0.2, max: 1, about: 'Brightness of the surface sheen and the settling fronts.' },
    bubbles: { default: 8, min: 3, max: 14, about: 'Number of bubbles rising through the clearing upper band.' },
  },
  variants: {
    oilWater: { about: 'Golden oil floats clear over dark water in three smooth layers.', colors: ['#f0a23c', '#6b3a1e', '#ffe6a8', '#fff6dc'], speed: 1.05, params: { bands: 3, wave: 0.26, turbidity: 0.82, settle: 1.15, gloss: 0.8 } },
    thickSludge: { about: 'Heavy dark sludge drops out into many thick bands with dense flecks.', colors: ['#8a5a34', '#3a2418', '#c79a5b', '#f0d9a8'], speed: 0.82, params: { bands: 6, wave: 0.28, turbidity: 1, settle: 1.95, flecks: 42, gloss: 0.42 } },
    quickSplit: { about: 'A fast churning split with tall wobbly bands and lively bubbles.', speed: 1.55, params: { settle: 0.82, wave: 0.78, bands: 5, flecks: 36, bubbles: 14 } },
    calmBasin: { about: 'A wide shallow basin settles slowly into gentle teal bands.', colors: ['#3fb6d8', '#1b4c7a', '#9be8e0', '#f2ffff'], speed: 0.85, params: { width: 2, depth: 0.78, wave: 0.16, settle: 1.85, gloss: 0.95, bubbles: 4 } },
    oilVinegar: { about: 'A golden oil slick floats cleanly over a distinct pale vinegar layer.', colors: ['#e4ecc0', '#c8d69e', '#ffb21f', '#ffe072'], speed: 1.1, params: { bands: 3, wave: 0.18, turbidity: 0.9, settle: 0.95, flecks: 10, gloss: 0.95, bubbles: 12 } },
  },
  build(fx) { strata(fx, false); },
  reduced(fx) { strata(fx, true); },
});
