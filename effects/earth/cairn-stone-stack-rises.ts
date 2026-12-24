import { defineEffect } from '../../core/define.ts';
import type { Fx } from '../../core/types.ts';
import { lerp } from '../../core/curve.ts';
import {
  cairnPebblePiles,
  shoreTideWash,
  tideFoamCrest,
  wetRimGlints,
} from '../../shapes/earth-cairn-stone-stack-rises.ts';

type Params =
  | 'sortSpeed'
  | 'pebbleCount'
  | 'wetSheen'
  | 'pileScale'
  | 'waveReach'
  | 'foamWidth'
  | 'gritCount'
  | 'sprayCount';

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Shoreline wave position along the sloping shingle beach over normalised time u in 0..1:
 * retreats down-slope from upper beach (+0.42) to low tide (-0.30), holds briefly so the sorted
 * wet pebbles gleam, surges back up (+0.50) to cover the piles, then slips back down-slope cleanly.
 */
function waveSlopeY(u: number): number {
  if (u < 0.44) {
    const t = clamp(u / 0.44, 0, 1);
    const ease = 1 - Math.pow(1 - t, 2.3);
    return lerp(0.42, -0.3, ease);
  }
  if (u < 0.65) {
    const t = clamp((u - 0.44) / 0.21, 0, 1);
    return -0.3 + Math.sin(t * Math.PI) * 0.038;
  }
  if (u < 0.85) {
    const t = clamp((u - 0.65) / 0.2, 0, 1);
    const surge = t * t * (3 - 2 * t);
    return lerp(-0.3, 0.5, surge);
  }
  const t = clamp((u - 0.85) / 0.15, 0, 1);
  const drain = t * t;
  return lerp(0.5, -0.14, drain);
}

/** Envelope for the tidal wash and foam crest so flat themes contract smoothly to zero at both ends. */
function waveVis(u: number): number {
  const enter = clamp((u - 0.015) / 0.075, 0, 1);
  const exit = clamp((0.985 - u) / 0.16, 0, 1);
  return enter * Math.pow(exit, 1.35);
}

function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const solid = fx.look.solid > 0;
  const k = clamp(fx.intensity, 0.4, 2.2);
  const scale = p.pileScale * (0.92 + 0.08 * k);
  const washHalf = 1.38 * p.waveReach;
  const pileHalf = 1.26 * scale;
  const foamBase = 0.125 * p.foamWidth;
  const crestBase = 0.092 * p.foamWidth;
  const sheen = p.wetSheen * (0.9 + 0.1 * k);
  const pebblesN = Math.round(p.pebbleCount);
  const sortSpd = calm ? Math.max(0.85, p.sortSpeed) : p.sortSpeed;

  // 1. Tapered coastal tidal swash sheet retreating and surging across the sloping shingle shore.
  const waveDur = 1.34;
  fx.shape(shoreTideWash, {
    name: 'tideWash',
    at: 0,
    dur: waveDur,
    size: (u) => washHalf * (u > 0.84 ? lerp(1, 0.08, clamp((u - 0.84) / 0.16, 0, 1)) : 1),
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: solid ? 0 : 0.36,
    alpha: solid ? 1 : (u) => clamp((1 - u) / 0.12, 0, 1),
    p: {
      waveY: (u) => waveSlopeY(u),
      sheetDepth: (u) => {
        const returning = clamp((u - 0.65) / 0.2, 0, 1);
        return lerp(0.32, 0.44, returning);
      },
      foamW: foamBase,
      sheen,
      vis: (u) => waveVis(u),
      phase: (u) => (calm ? 0.6 + u * 1.8 : u * 6.5),
    },
  });

  // 2. Three rough size-sorted cairn piles of rolling wet river pebbles catching thin top rim light.
  //    Synced to wall-clock wave time so the returning wave crest sweeps cleanly over each tier.
  const pileDur = 1.18;
  fx.shape(cairnPebblePiles, {
    name: 'pebbles',
    at: 0,
    dur: pileDur,
    size: (u) => pileHalf * (u > 0.9 ? lerp(1, 0.08, clamp((u - 0.9) / 0.1, 0, 1)) : 1),
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: solid ? 0 : 0.34,
    alpha: solid ? 1 : (u) => clamp((1 - u) / 0.1, 0, 1),
    p: {
      sortT: (u) => {
        const wt = (u * pileDur) / waveDur;
        return calm ? clamp(0.42 + wt * 1.25 * sortSpd, 0, 1) : clamp((wt - 0.01) * 2.02 * sortSpd, 0, 1);
      },
      count: pebblesN,
      sheen,
      coverY: (u) => {
        const wt = (u * pileDur) / waveDur;
        if (wt < 0.66) return -0.95;
        if (wt < 0.86) return waveSlopeY(wt) - 0.1;
        return 0.72;
      },
      sweep: (u) => clamp(((u * pileDur) / waveDur - 0.22) / 0.48, 0, 1),
      vis: (u) => {
        const enter = clamp((u - 0.015) / 0.06, 0, 1);
        const exit = clamp((0.97 - u) / 0.09, 0, 1);
        return enter * exit;
      },
    },
  });

  // 3. Crisp scalloped shoreline foam crest locked tightly onto the leading wave lip.
  fx.shape(tideFoamCrest, {
    name: 'foamArc',
    at: 0,
    dur: waveDur,
    size: (u) => washHalf * (u > 0.84 ? lerp(1, 0.08, clamp((u - 0.84) / 0.16, 0, 1)) : 1),
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: solid ? 0 : 0.68,
    alpha: solid ? 1 : (u) => clamp((1 - u) / 0.12, 0, 1),
    p: {
      waveY: (u) => waveSlopeY(u),
      foamW: crestBase,
      vis: (u) => waveVis(u),
      phase: (u) => (calm ? 0.8 + u * 2.0 : u * 7.2),
      surge: (u) => clamp((u - 0.65) / 0.19, 0, 1) * clamp((0.95 - u) / 0.1, 0, 1),
    },
  });

  // 4. Water-film specular glints gleaming along the wet upper rims of each sorted pebble pile.
  fx.shape(wetRimGlints, {
    name: 'rimGlints',
    at: 0.22,
    dur: 0.76,
    size: pileHalf,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: solid ? 0 : 0.88,
    alpha: 1,
    p: {
      sweep: (u) => clamp(u * 1.18, 0, 1),
      sheen,
      vis: (u) => {
        const up = clamp(u / 0.16, 0, 1);
        const down = clamp((0.92 - u) / 0.22, 0, 1);
        return up * down;
      },
      count: pebblesN,
      phase: (u) => (calm ? 0.5 : u * 3.8),
    },
  });

  // 5. Tumbling shingle grit rolling down the sloping beach under real gravity as the tide pulls back.
  const gritN = Math.round(p.gritCount * (calm ? 0.45 : 1) * k);
  if (gritN > 0) {
    fx.sprites({
      name: 'grit',
      at: 0.06,
      emit: 0.54,
      count: gritN,
      life: [0.34, 0.54],
      sprite: 'shard',
      color: ['secondary', 'primary'],
      from: { shape: 'box', w: 1.2 * scale, h: 0.42 * scale, at: [-0.08 * scale, 0.08 * scale] },
      dir: -0.34,
      spread: 1.15,
      speed: [0.55 * p.sortSpeed, 1.35 * p.sortSpeed],
      gravity: 6.4,
      drag: 1.75,
      size: [0.065 * scale, 0.115 * scale],
      sizeOver: (u) => Math.sin(clamp(u, 0, 1) * Math.PI) * (1 - 0.35 * u),
      alphaOver: solid ? 1 : (u) => clamp(1 - Math.pow(u, 2.2), 0, 1),
      spin: [-7, 7],
    });
  }

  // 6. Retreating and surging wave sea-spray droplets arcing off the foam crest under real gravity.
  const sprayN = Math.round(p.sprayCount * (calm ? 0.45 : 1) * k);
  if (sprayN > 0) {
    fx.sprites({
      name: 'spray',
      at: 0.05,
      emit: 0.78,
      count: sprayN,
      life: [0.3, 0.48],
      sprite: 'drop',
      color: ['accent', 'core'],
      from: { shape: 'box', w: 1.42 * p.waveReach, h: 0.28 * p.waveReach, at: [0, -0.22 * p.waveReach] },
      dir: 1.45,
      spread: 2.1,
      speed: [0.55, 1.35],
      gravity: 5.2,
      drag: 1.35,
      size: [0.06 * p.foamWidth, 0.105 * p.foamWidth],
      sizeOver: (u) => Math.pow(clamp(1 - u, 0, 1), 0.55),
      alphaOver: solid ? 1 : (u) => clamp(1 - u * u, 0, 1),
      glow: solid ? 0 : 0.48,
      rot: 'velocity',
    });
  }

  // 7. Rising coastal mist motes catching the wet-rim light over the sorted cairn stacks.
  const mistN = Math.max(4, Math.round((6 + 6 * p.wetSheen) * (calm ? 0.5 : 1) * k));
  fx.sprites({
    name: 'sheenDust',
    at: 0.26,
    emit: 0.54,
    count: mistN,
    life: [0.3, 0.48],
    sprite: 'mote',
    color: ['accent', 'core', 'primary'],
    from: { shape: 'box', w: 1.15 * scale, h: 0.36 * scale, at: [0, 0.14 * scale] },
    dir: 1.57,
    spread: 1.75,
    speed: [0.22, 0.65],
    gravity: -1.65,
    drag: 1.9,
    size: [0.055 * (0.7 + 0.3 * p.wetSheen), 0.1 * (0.7 + 0.3 * p.wetSheen)],
    sizeOver: (u) => Math.sin(clamp(u, 0, 1) * Math.PI),
    alphaOver: solid ? 1 : (u) => Math.sin(clamp(u, 0, 1) * Math.PI) * 0.85,
    glow: solid ? 0 : 0.62,
  });

  // 8. Soft coastal reflection glow pulsing as the wet pebble tops catch the light.
  fx.light({
    name: 'light',
    at: 0.18,
    dur: 1.05,
    color: 'primary',
    radius: 1.9 * Math.max(scale, p.waveReach),
    intensity: (u) => Math.sin(clamp(u, 0, 1) * Math.PI) * (0.75 + 0.45 * p.wetSheen) * k,
  });

  // Sound & tactile feel.
  fx.sound('whoosh', { at: 0.02, volume: 0.46, pitch: 0.82 });
  fx.sound('pop', { at: 0.24, volume: 0.42, pitch: 0.86 });
  fx.sound('pop', { at: 0.4, volume: 0.34, pitch: 1.18 });
  fx.sound('sparkle', { at: 0.54, volume: 0.4, pitch: 1.14 });
  fx.sound('whoosh', { at: 0.96, volume: 0.5, pitch: 0.72 });

  if (!calm) {
    fx.feel({ at: 0.24, shake: 0.14, zoom: 0.014 });
    fx.feel({ at: 0.98, shake: 0.12 });
  }
}

export default defineEffect<Params>({
  id: 'earth.cairn-stone-stack-rises',
  title: 'Cairn Stone Stack Rises',
  category: 'earth',
  kind: 'debris',
  objects: ['pebbles'],
  source: 'cairn-stone-stack-rises/shore-pebble-sort-tide',
  use: 'When river pebbles roll down a sloping shore into sorted cairn piles and catch the wet rim light before the next wave covers them.',
  find: {
    en: [
      'cairn',
      'stone stack',
      'pebbles',
      'shore',
      'tide',
      'beach',
      'wet stone',
      'shingle',
      'riverstone',
      'earth',
    ],
    zh: ['石堆', '玛尼堆', '鹅卵石', '潮汐', '海滩', '湿润高光', '土石'],
  },
  events: ['land', 'water.splash'],
  timing: 'once',
  duration: 1.42,
  extent: 1.65,
  extentMax: 2.2,
  elemental: true,
  params: {
    sortSpeed: {
      default: 1.0,
      min: 0.55,
      max: 1.85,
      about: 'How briskly wet pebbles roll down the beach slope and sort into stacked piles.',
    },
    pebbleCount: {
      default: 7,
      min: 4,
      max: 8,
      about: 'Number of smooth river pebbles sorted across the three shoreline cairn piles.',
    },
    wetSheen: {
      default: 0.78,
      min: 0.25,
      max: 1.35,
      about: 'Width and brilliance of the crisp specular rim catching each wet pebble top.',
    },
    pileScale: {
      default: 1.0,
      min: 0.65,
      max: 1.4,
      about: 'Overall size of the sorted river pebbles and stacked cairns.',
    },
    waveReach: {
      default: 1.0,
      min: 0.6,
      max: 1.35,
      about: 'How far the retreating and returning tidal wash reaches across the shingle slope.',
    },
    foamWidth: {
      default: 1.0,
      min: 0.45,
      max: 1.75,
      about: 'Thickness of the scalloped surf foam crest riding the wave lip.',
    },
    gritCount: {
      default: 22,
      min: 0,
      max: 44,
      about: 'Tumbling shingle grit particles sliding down-slope as the tide pulls back; 0 for none.',
    },
    sprayCount: {
      default: 18,
      min: 0,
      max: 36,
      about: 'Retreating sea-spray droplets kicking off the foam edge; 0 for none.',
    },
  },
  variants: {
    stormShingle: {
      about: 'Heavy storm surf rushing briskly over large dark shingle cobbles with thick foam and spray.',
      colors: ['#4ab8d4', '#395574', '#92f2ff'],
      intensity: 1.15,
      params: {
        sortSpeed: 1.45,
        pebbleCount: 8,
        pileScale: 1.2,
        waveReach: 1.22,
        foamWidth: 1.5,
        gritCount: 38,
        sprayCount: 32,
      },
    },
    amberCove: {
      about: 'Warm golden-hour cove where wet stones hold a vivid sunlit rim shimmer.',
      colors: ['#f2a440', '#874c27', '#ffe68c'],
      speed: 0.84,
      params: {
        sortSpeed: 0.78,
        wetSheen: 1.28,
        foamWidth: 0.88,
      },
      parts: {
        rimGlints: { size: 1.22 },
      },
    },
    tidalBasalt: {
      about: 'Compact volcanic tide-pool basalt stack with crisp seafoam contrast and light spray.',
      colors: ['#7c6cd9', '#3f4970', '#58ebc8'],
      params: {
        pebbleCount: 5,
        pileScale: 0.82,
        waveReach: 0.85,
        foamWidth: 0.78,
        sprayCount: 10,
      },
    },
    quietBrook: {
      about: 'Gentle shallow creek sorting pebbles slowly without grit scatter or camera shake.',
      colors: ['#63c4a6', '#47786d', '#c9f592'],
      speed: 0.8,
      shake: 0,
      params: {
        sortSpeed: 0.68,
        wetSheen: 0.96,
        foamWidth: 0.58,
        gritCount: 0,
        sprayCount: 8,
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
