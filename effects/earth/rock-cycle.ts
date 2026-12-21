import { bump, clamp01, defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { siltBed, siltRipples } from '../../shapes/earth-silt.ts';

type Param = 'grainSize' | 'driftSpeed' | 'waterDepth' | 'density' | 'valleyWidth' | 'bands' | 'bedHeight' | 'ripples' | 'cloud' | 'sway';

/** One period, in seconds. Grain lives (up to 2 s) divide it, so a baked loop repeats exactly. */
const PERIOD = 4;
/** The bed thickens, and the water clears, over this long after the start; then the standing layers carry on. */
const OPEN = 2;
/** How far the bed's quad reaches above the floor line, in units, for its rolling surface. */
const ABOVE = 0.2;

/**
 * The grain rain. `calm` is the reduced-motion version: the same silt settling, with no sway, no landing rings and a
 * bed that holds still.
 *
 * Colours. The grains are the hot, pale `core` with `primary` and a few `accent` ones; the cloud and the rings are
 * `primary`; the bed's bands cycle `primary`, `secondary`, `accent` over a darker seam, so a list of three colours
 * shows as three layers of sediment; the waterline is `primary`.
 */
function rain(fx: Fx<Param>, calm: boolean): void {
  const { grainSize, driftSpeed, waterDepth, density, valleyWidth, bands, bedHeight, ripples, cloud, sway } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const W = valleyWidth;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const area = (W * waterDepth) / 10.5;
  // The bed: its quad runs from `bedHeight` below the floor line to ABOVE over it; its surface, full, sits on the line.
  // The bed fills 92% of its quad's width and from 90% of the way down, so the quad's edge never cuts it.
  const bedHalf = (bedHeight + ABOVE) / 1.9;
  const top = (bedHalf - ABOVE) / bedHalf;
  const bedPos: [number, number] = [0, ABOVE - bedHalf];
  const wave = 0.1 / bedHalf;
  // In space the bed lies across the valley floor and the water is a slab over it: as deep as the bed quad,
  // centred over the bed. Each grain and puff keeps a depth across the slab and sways gently in depth as it
  // sinks (the lateral wander the 2D view shows comes in depth too); the waterline bows in depth.
  const columnZ = 2 * bedHalf;
  const columnMid = -bedPos[1];
  const driftZ = (p: Particle): number => (p.r[3] - 0.5) * columnZ + columnMid
    + (calm ? 0 : 0.22 * sway * columnZ * Math.sin(p.u * TAU + p.r[2] * TAU));
  // The surface wave turns whole times a period (the opening turns once, so it hands over where the standing one starts).
  const turn = calm ? 0 : TAU;

  // The cloud: a pale haze of silt that starts thick and clears as the water settles, then a thin standing one. The
  // cloud puffs are themed marks, so flat themes draw them solid: fewer, smaller and less of them there.
  const puff = (flat ? 0.5 : 1) * cloud;
  const cloudSpec = {
    name: 'cloud', sprite: 'puff' as const, from: { shape: 'box' as const, w: 2 * W, h: waterDepth, at: [0, waterDepth / 2] as [number, number] },
    size: (flat ? [0.2, 0.34] : [0.4, 0.7]).map((x) => x * Math.sqrt(chunk)) as [number, number], sizeOver: ramp(0.8, 1.2), alpha: flat ? 1 : 0.4,
    alphaOver: flat ? undefined : bump(0.4), color: ['core', 'primary', 'primary', 'secondary'] as ('core' | 'primary' | 'secondary')[], glow: 0.25,
    gravity: 1.2 * driftSpeed, drag: 2.5, rot: [0, TAU] as [number, number], spin: calm ? 0 : [-0.4, 0.4] as [number, number],
    wobble: calm ? undefined : { amp: 0.15 * sway, freq: 0.8 },
    depthOffset: driftZ,
    close: { size: keys([0, 1], [0.4, 0]) },
  };
  if (puff > 0) {
    fx.sprites({ ...cloudSpec, loop: false, count: 26 * puff * area * k, emit: OPEN * 0.7, life: [1.4, 2], sizeOver: flat ? keys([0, 0.8], [0.7, 1], [1, 0]) : ramp(0.8, 1.2) });
    fx.sprites({ ...cloudSpec, rate: 2.2 * puff * area * k, life: [1.4, 2], sizeOver: flat ? keys([0, 0.8], [0.7, 1], [1, 0]) : ramp(0.8, 1.2), at: OPEN });
  }

  // The water's top line: a thin wavy ribbon.
  fx.ribbon({
    name: 'waterline', path: (s, u) => {
      const z = columnMid + (calm ? 0 : 0.3 * columnZ * Math.sin(s * TAU * 2 + u * TAU));
      return [(s - 0.5) * 2 * W, waterDepth + (calm ? 0 : 0.06) * Math.sin(s * TAU * 3 + u * TAU), z];
    },
    width: 0.07 * chunk, color: ['primary', 'accent'], alpha: 1, glow: 0.7, segments: 48,
    close: { size: keys([0, 1], [0.5, 0]), alpha: keys([0, 1], [0.5, 0]) },
  });

  // The bed: bands of sediment that thicken as silt lands, in the opening, then stand.
  const bedP = (h: number) => ({ top, bands, wave, h });
  fx.shape(siltBed, {
    name: 'bed', space: 'ground', loop: false, dur: OPEN, size: [W / 0.92, bedHalf], pos: bedPos, color: 'primary', color2: 'secondary', color3: 'accent',
    p: { ...bedP(1), h: ramp(0.55, 1, ease.outCubic), phase: (u) => turn * u },
  });
  fx.shape(siltBed, {
    name: 'bed', space: 'ground', at: OPEN, size: [W / 0.92, bedHalf], pos: bedPos, color: 'primary', color2: 'secondary', color3: 'accent',
    p: { ...bedP(1), phase: (u) => turn * u },
    close: { size: keys([0, 1], [0.85, 1], [1, 0]), p: { h: keys([0, 1], [0.8, 0.2]) } },
  });

  // Where the grains land: thin rings on the surface, a few at a time.
  if (!calm && ripples >= 1) {
    fx.shape(siltRipples, {
      name: 'ripples', space: 'ground', at: 0.4, size: [W, 0.45], pos: [0, 0.3, 0.05], color: 'primary', color3: 'accent', color2: 'secondary',
      alpha: flat ? 1 : 0.9, p: { n: ripples, turns: 2, reach: 0.8 + 0.15 * grainSize, width: 0.08 * chunk, y0: -0.667 },
      close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  // The silt: fine pale grains drifting down through the water and sinking into the bed. Falling is the game's
  // gravity: a slow pull against the water's drag, so the grains reach a steady drift. They are hidden as they reach
  // the bed.
  const sink = (p: Particle): void => {
    p.size *= clamp01((p.y - 0.02) / 0.3);
  };
  fx.sprites({
    name: 'silt', sprite: 'mote', rate: 40 * density * area * k, life: [1.2, 2], from: { shape: 'box', w: 2 * W, h: waterDepth, at: [0, waterDepth / 2] },
    gravity: 2 * driftSpeed, drag: 2.5, wobble: calm ? undefined : { amp: 0.25 * sway, freq: 1.1 },
    depthOffset: driftZ,
    size: [0.06, 0.12].map((x) => x * grainSize * (flat ? 0.6 : 1.3)) as [number, number], sizeOver: pixel ? undefined : fall(0.3),
    alphaOver: flat ? undefined : bump(0.35), color: ['core', 'core', 'primary', 'accent'], glow: 0.8, each: sink,
    close: { size: keys([0, 1], [0.5, 0]) },
  });

  fx.sound('rain', { loop: true, volume: 0.25 });
}

export default defineEffect({
  id: 'earth.rock-cycle',
  title: 'Grain rain',
  category: 'earth',
  kind: 'grains',
  objects: ['bed'],
  use: 'Silt settling out of the water onto a valley floor: pale grains drift down through a cloud, ring the surface where they land and build bands of sediment. Play it where the water is; stop it to let the water clear.',
  find: {
    en: ['sediment', 'silt settling', 'grain rain', 'riverbed', 'flooded valley', 'geology', 'underwater dust', 'sedimentation', 'strata'],
    zh: ['沉积', '泥沙沉降', '河床', '地层', '地质', '水下尘埃'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: 1,
  attack: 0.4,
  extent: 3.9,
  center: [0, 1.3],
  extentMax: 6.8,
  params: {
    grainSize: { default: 1, min: 0.5, max: 2.5, about: 'Size of each grain of silt, and of the rings it makes where it lands: 2.5 is coarse sand.' },
    driftSpeed: { default: 1, min: 0.4, max: 2.5, about: 'How fast the grains sink through the water: low hangs in it, high rains down.' },
    waterDepth: { default: 3, min: 1.5, max: 5, about: 'Depth of the water above the floor in units; the grains and the cloud fill all of it.' },
    density: { default: 1, min: 0.3, max: 2.5, about: 'How many grains are in the water at once: 2.5 is a thick suspension.' },
    valleyWidth: { default: 3.5, min: 2, max: 6, about: 'Half the width of the valley floor in units.' },
    bands: { default: 5, min: 2, max: 9, about: 'How many bands of sediment make the bed; few are thick, many are fine.' },
    bedHeight: { default: 0.8, min: 0.4, max: 1.6, about: 'Thickness of the sediment bed below the floor line in units.' },
    ripples: { default: 4, min: 0, max: 6, about: 'How many rings are spreading where grains land at once; 0 for none.' },
    cloud: { default: 1, min: 0, max: 2, about: 'How much pale cloud hangs in the water, thick at first and clearing; 0 for none.' },
    sway: { default: 1, min: 0, max: 2.5, about: 'How far the grains and the cloud wander sideways as they sink; 0 falls straight.' },
  },
  variants: {
    flood: {
      about: 'A muddy flood: a thick brown cloud, coarse heavy grains and a deep, dark-banded bed.',
      colors: ['#c79a62', '#6b4a2b', '#e8d3a8', '#fff4dc'], params: { cloud: 2, density: 2, grainSize: 1.6, waterDepth: 4, bedHeight: 1.2, driftSpeed: 1.5 },
    },
    glacial: {
      about: 'Cold glacial flour hanging in clear milky-blue water, drifting very slowly over fine pale bands.',
      colors: ['#9fe3ff', '#3a6fa8', '#eaf8ff', '#ffffff'], params: { driftSpeed: 0.5, grainSize: 0.6, bands: 8, density: 1.4, sway: 0.4 },
    },
    desert: {
      about: 'Wind-sorted dust settling in warm bands of red and gold, dry and heavy with no cloud and no rings.',
      colors: ['#e0733a', '#8a3a1c', '#ffcf6a', '#fff0cf'], params: { cloud: 0, ripples: 0, driftSpeed: 1.8, bands: 3, bedHeight: 1.4 },
    },
    still: {
      about: 'A still, deep pool: grains hang almost motionless in a tall column of clear water and barely ring the bed.',
      speed: 0.6, params: { driftSpeed: 0.4, waterDepth: 4.5, ripples: 2, sway: 0.3, cloud: 0.4 },
    },
    shallow: {
      about: 'A shallow puddle with quick rings and a thin bed, for a small stream or a rain-fed pool.',
      scale: 0.7, params: { waterDepth: 1.8, ripples: 6, bedHeight: 0.5, valleyWidth: 2.6 },
    },
    dustVeil: {
      about: 'Fine wheat-colored grains drift down through a soft veil of dust.',
      colors: ['#b77d3e', '#85512d', '#995628', '#e9bf83'],
      glow: 0.12,
      density: 1.6,
      params: { cloud: 1.4, ripples: 0, driftSpeed: 1.3, grainSize: 0.92, density: 2.4, waterDepth: 4.2, sway: 0.35 },
      parts: { bed: { off: true }, waterline: { off: true }, cloud: { size: 0.42 } },
    },
    saltGlint: {
      about: 'Coarse crystalline salt grains falling briskly through clear air, glinting bright with no water or bed.',
      colors: ['#7e8996', '#535c68', '#e5c068', '#f4f7fb'],
      glow: 1.6,
      speed: 1.15,
      intensity: 1.4,
      params: { cloud: 0, ripples: 0, driftSpeed: 2.1, grainSize: 1.65, density: 2.3, valleyWidth: 2.6, waterDepth: 4.5, sway: 0.15 },
      parts: { bed: { off: true }, waterline: { off: true } },
    },
    metalDust: {
      about: 'A column of fine steel-gray dust falls straight down with scattered silver glints.',
      colors: ['#617080', '#38434e', '#f4f8fe', '#a6b5c6'],
      glow: 0.2,
      density: 2.8,
      intensity: 1.45,
      params: { valleyWidth: 2, waterDepth: 5, grainSize: 0.77, driftSpeed: 2.2, density: 2.5, sway: 0, ripples: 0, cloud: 0.8 },
      parts: { bed: { off: true }, waterline: { off: true }, cloud: { size: 0.25 } },
    },
    metalFilings: {
      about: 'Steel filings rain down in bright silver glints and settle onto a dark metal heap that catches the light.',
      colors: ['#8f9eaf', '#3a444f', '#eef6ff', '#d3e0ee'],
      glow: 1.7,
      intensity: 1.5,
      speed: 1.1,
      params: { grainSize: 1.45, driftSpeed: 2.3, density: 2.5, valleyWidth: 2, waterDepth: 3.2, bands: 6, bedHeight: 1.4, ripples: 0, cloud: 0, sway: 0.15 },
      parts: {
        waterline: { off: true },
        bed: { colors: ['#566270', '#262c33', '#b9c8d8'] },
        silt: { size: 1.1 },
      },
    },
    pinkBrine: {
      about: 'Pale salt grains drift through shallow pink water above rippling bands of rose and blush.',
      colors: ['#ff91b4', '#cf427a', '#ffd8d3', '#fff9ed'],
      speed: 0.7,
      glow: 0.45,
      params: { waterDepth: 1.5, bedHeight: 1.6, valleyWidth: 3.4, bands: 5, grainSize: 1.1, density: 1.5, driftSpeed: 0.65, sway: 1.2, ripples: 3, cloud: 0 },
      parts: { waterline: { size: 2, colors: ['#e34f88', '#ffafc8'] } },
    },
    gildedSlate: {
      about: 'Fine gold dust glitters as it settles onto a ledge of layered slate.',
      colors: ['#d68c1e', '#bd7526', '#ffcd45', '#fff6c4'],
      glow: 1.8,
      params: { grainSize: 1.25, driftSpeed: 1.6, density: 2.4, valleyWidth: 2.85, waterDepth: 2.6, bands: 4, bedHeight: 1.5, sway: 0.45, cloud: 0, ripples: 0 },
      parts: { waterline: { off: true }, bed: { colors: ['#677183', '#313240', '#474e60'] }, silt: { offset: [0, -0.18] } },
    },
  },
  source: 'rock-cycle/grain-rain',
  build(fx) {
    rain(fx, false);
  },
  reduced(fx) {
    rain(fx, true);
  },
});
