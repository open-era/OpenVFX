import { defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { hornbeamLeafMound, woodenLeafRake } from '../../shapes/nature-leaf-pile-figure-gust.ts';

type Params =
  | 'pileHeight'
  | 'rakePull'
  | 'leafCount'
  | 'pileWidth'
  | 'rakeScale'
  | 'gustCurl'
  | 'crestFlutter'
  | 'sunRim';

/** One full rake-drag, lift and inward-creep breath: 5/3 s aligns cleanly to 12 fps (pixel) and 15 fps (toon). */
const PERIOD = 5 / 3;
const RELEASE = 0.55;
const ATTACK = 0.2;
const TWO_PI = Math.PI * 2;
const UP = Math.PI / 2;

/** Clean solid collapse over release so flat and pixel themes never leave faint ghosts. */
function closeIn(e: number): number {
  if (e < 0.14) return 1 + 0.05 * ease.out(e / 0.14);
  return 1.05 * (1 - ease.in(Math.min(1, (e - 0.14) / 0.68)));
}

function make(fx: Fx<Params>, calm: boolean): void {
  const pileH = fx.p.pileHeight;
  const rakePull = fx.p.rakePull;
  const leafCount = fx.p.leafCount;
  const pileW = fx.p.pileWidth;
  const rakeS = fx.p.rakeScale;
  const gustCurl = fx.p.gustCurl;
  const flutter = fx.p.crestFlutter;
  const sunRim = fx.p.sunRim;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const moteChunk = Math.min(chunk, 1.15);

  const closeAlpha = flat ? keys([0, 1], [0.8, 1], [0.84, 0]) : fall(0.12, ease.in);

  const moundW = pileW * 1.32 * (0.94 + 0.06 * k);
  const moundH = (1.12 + 0.62 * pileH) * (0.94 + 0.06 * k);
  const moundY = -0.14;
  const crestY = moundY + moundH * 0.44;

  // Seamless periodic rake cycle: 0..0.52 drags leaves leftward along lawn into the heap, 0.52..1.0 lifts and arcs back!
  const creepCurve = (u: number): number => 0.5 - 0.5 * Math.cos(u * TWO_PI);

  // ---- 1. Warm low autumn sunlight pool behind the leaf mound (soft themes only, inside leafMound part)
  if (soft) {
    fx.shape(glow, {
      name: 'leafMound',
      dur: PERIOD,
      pos: [0, moundY + moundH * 0.12, -0.38],
      facing: 'upright',
      size: [moundW * 1.15, moundH * 1.05],
      color: 'primary',
      color2: 'accent',
      glow: 0.72,
      alpha: (u) => 0.26 * Math.min(1.4, sunRim) * (0.86 + 0.14 * Math.sin(u * TWO_PI)),
      p: { power: 2.0 },
      close: { size: closeIn, alpha: fall(0, ease.in) },
    });
  }

  // ---- 2. Loose creeping mound of layered hornbeam leaves rising to a sunlit crest
  // Tapered upright slices build a solid 3D leaf heap grounded on the same lawn line.
  for (const [z, s] of [[-0.36, 0.66], [-0.25, 0.79], [-0.14, 0.89], [-0.03, 0.96]] as const) {
    fx.shape(hornbeamLeafMound, {
      name: 'leafMound',
      dur: PERIOD,
      pos: [0, moundY - 0.21 * moundH * (1 - s), z],
      facing: 'upright',
      size: [moundW * s, moundH * s],
      color: 'secondary',
      color2: 'secondary',
      color3: 'secondary',
      glow: 0,
      alpha: 0.85,
      p: {
        creep: calm ? 0.45 : creepCurve,
        heightScale: pileH,
        sunRim: sunRim * 0.35,
        close: 0,
      },
      close: {
        size: closeIn,
        alpha: closeAlpha,
      },
    });
  }
  fx.shape(hornbeamLeafMound, {
    name: 'leafMound',
    dur: PERIOD,
    pos: [0, moundY, 0.08],
    facing: 'upright',
    size: [moundW, moundH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.45 : 0.1,
    alpha: 1,
    p: {
      creep: calm ? 0.45 : creepCurve,
      heightScale: pileH,
      sunRim,
      close: 0,
    },
    close: {
      size: closeIn,
      alpha: closeAlpha,
    },
  });

  // ---- 3. Wooden garden leaf-rake dragging across the damp lawn toward the mound and lifting back in an arc
  const rakeQuad = rakeS * 1.24 * (0.94 + 0.06 * k);
  const strokeSpan = (0.62 + 0.48 * rakePull) * (calm ? 0.5 : 1);
  const rakeBaseX = moundW * 0.54 + 0.24;
  const rakeBaseY = moundY + 0.16;
  const rakePosAt = (z: number) => (u: number): [number, number, number] => {
    // Phase A (0..0.52): low smooth drag leftward toward the heap; Phase B (0..52..1): lift over the leaves and arc back right!
    if (u < 0.52) {
      const t = ease.inOut(u / 0.52);
      const x = rakeBaseX + strokeSpan * (0.55 - t);
      const y = rakeBaseY - 0.12 * Math.sin(t * Math.PI);
      return [x, y, z];
    }
    const t = ease.inOut((u - 0.52) / 0.48);
    const x = rakeBaseX + strokeSpan * (-0.45 + t);
    const lift = Math.sin(t * Math.PI) * (0.46 + 0.18 * rakePull) * (calm ? 0.55 : 1);
    return [x, rakeBaseY + lift, z];
  };
  const rakeTilt = (u: number): number => {
    if (calm) return 0.48;
    if (u < 0.52) return 0.36 + 0.28 * ease.inOut(u / 0.52);
    return 0.64 - 0.28 * ease.inOut((u - 0.52) / 0.48);
  };

  fx.shape(woodenLeafRake, {
    name: 'woodRake',
    dur: PERIOD,
    pos: rakePosAt(0.08),
    facing: 'upright',
    size: rakeQuad * 0.96,
    color: 'secondary',
    color2: 'secondary',
    color3: 'secondary',
    glow: 0,
    alpha: 0.72,
    p: { tilt: rakeTilt, close: 0 },
    close: { size: closeIn, alpha: closeAlpha },
  });
  fx.shape(woodenLeafRake, {
    name: 'woodRake',
    dur: PERIOD,
    pos: rakePosAt(0.16),
    facing: 'upright',
    size: rakeQuad,
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.54 : 0.1,
    alpha: 1,
    p: { tilt: rakeTilt, close: 0 },
    close: { size: closeIn, alpha: closeAlpha },
  });

  // ---- 4. Curling autumn gust ribbons hugging the lawn and sweeping gracefully up to the mound crest (zero wrap jumps!)
  const ribW = Math.min(0.14, Math.max(0.055, 0.088 * gustCurl)) * Math.min(chunk, 1.2);
  const ribCloseSize = keys([0, 1], [0.55, 0.22], [0.76, 0]);
  const ribCloseAlpha = flat ? keys([0, 1], [0.72, 1], [0.78, 0]) : keys([0, 1], [0.68, 0.35], [0.8, 0]);
  const ribTaper = (s: number): number => Math.sin(s * Math.PI);
  const gustReach = moundW * (0.68 + 0.2 * gustCurl);

  fx.ribbon({
    name: 'gustRibbons',
    dur: PERIOD,
    path: (s, u) => {
      // Continuous curve from right lawn edge (s=0) sweeping inward and curling smoothly up over the crest (s=1)!
      const ph = u * TWO_PI;
      const sway = Math.sin(s * Math.PI * 2 - ph);
      const x = gustReach * Math.pow(1 - s, 1.15) - 0.16 * s + 0.12 * gustCurl * Math.sin(s * Math.PI) * sway;
      const climb = Math.pow(s, 1.45) * (moundH * 0.72 * (0.78 + 0.22 * gustCurl));
      const curl = 0.13 * gustCurl * Math.sin(s * Math.PI) * Math.cos(s * Math.PI * 1.8 - ph);
      const y = moundY - 0.34 + climb + curl;
      const z = 0.44 * Math.pow(1 - s, 0.9) + 0.26 * gustCurl * Math.sin(s * Math.PI) * Math.cos(s * Math.PI * 1.5 - ph) + 0.08;
      return [x, y, z];
    },
    width: ribW,
    segments: 24,
    taper: ribTaper,
    color: ['accent', 'primary'],
    glow: soft ? 0.82 : 0.18,
    alpha: flat ? 0.96 : 0.84,
    close: { size: ribCloseSize, alpha: ribCloseAlpha },
  });

  if (!calm) {
    fx.ribbon({
      name: 'gustRibbons',
      dur: PERIOD,
      path: (s, u) => {
        // Counter-sweeping left lawn gust curling inward and lifting stray leaves up the left flank!
        const ph = u * TWO_PI + Math.PI;
        const sway = Math.sin(s * Math.PI * 2 - ph);
        const x = -gustReach * Math.pow(1 - s, 1.15) + 0.14 * s - 0.12 * gustCurl * Math.sin(s * Math.PI) * sway;
        const climb = Math.pow(s, 1.45) * (moundH * 0.68 * (0.78 + 0.22 * gustCurl));
        const curl = 0.12 * gustCurl * Math.sin(s * Math.PI) * Math.cos(s * Math.PI * 1.8 - ph);
        const y = moundY - 0.34 + climb + curl;
        const z = -0.36 * Math.pow(1 - s, 0.9) + 0.32 * gustCurl * Math.sin(s * Math.PI) * Math.sin(s * Math.PI * 1.4 - ph) + 0.08;
        return [x, y, z];
      },
      width: ribW * 0.88,
      segments: 24,
      taper: ribTaper,
      color: ['primary', 'core'],
      glow: soft ? 0.78 : 0.16,
      alpha: flat ? 0.94 : 0.8,
      close: { size: ribCloseSize, alpha: ribCloseAlpha },
    });
  }

  // ---- 5. Stray hornbeam leaves drawn inward across the lawn and pulled up to the mound crest (upward gust lift!)
  const moteSizeOver = pix ? keys([0, 1], [0.62, 1], [0.8, 0]) : keys([0, 0.3], [0.18, 1], [0.72, 0.68], [1, 0]);
  if (leafCount > 0) {
    const leafRate = Math.max(1, (leafCount / PERIOD) * (calm ? 0.5 : 1) * fx.intensity);
    fx.sprites({
      name: 'strayLeaves',
      sprite: 'petal',
      dur: PERIOD,
      rate: leafRate,
      life: [0.28, 0.45],
      from: { shape: 'box', w: moundW * 1.38, h: 0.38, at: [0.14, moundY - 0.24] },
      depthOffset: 0.36,
      dir: UP,
      spread: 1.35,
      speed: [0.35, 0.85],
      gravity: -1.9,
      drag: 1.3,
      pull: { to: [0, crestY], over: keys([0, 0], [0.85, 0.74], [1, 0.92]) },
      size: soft ? [0.12, 0.21] : [0.1 * moteChunk, 0.17 * moteChunk],
      sizeOver: moteSizeOver,
      rot: 'velocity',
      spin: [-4.5, 4.5],
      alphaOver: pix ? undefined : fade(0.14, 0.36),
      color: ['primary', 'accent', 'secondary'],
      glow: soft ? 0.74 : 0.12,
    });
  }

  // ---- 6. Crisp dry leaf flakes tumbling off the mound crest and settling back down (real downward gravity + floor!)
  if (flutter > 0) {
    const flutterRate = Math.max(1, (flutter / PERIOD) * (calm ? 0.5 : 1) * fx.intensity);
    fx.sprites({
      name: 'crestFlutter',
      sprite: 'shard',
      dur: PERIOD,
      rate: flutterRate,
      life: [0.24, 0.42],
      from: { shape: 'disc', r: moundW * 0.36, at: [0, crestY] },
      depthOffset: 0.28,
      dir: UP,
      spread: 1.85,
      speed: [0.4, 1.05],
      gravity: 3.6,
      drag: 1.1,
      size: soft ? [0.085, 0.155] : [0.068 * moteChunk, 0.125 * moteChunk],
      sizeOver: moteSizeOver,
      spin: [-5.5, 5.5],
      alphaOver: pix ? undefined : fade(0.12, 0.36),
      color: ['accent', 'primary', 'core'],
      glow: soft ? 0.78 : 0.12,
    });
  }

  // ---- 7. Warm low autumn light & crisp dry-leaf raking audio
  fx.light({
    name: 'light',
    dur: PERIOD,
    pos: [0, crestY * 0.6],
    color: 'primary',
    intensity: (u) => (0.9 + 0.22 * Math.sin(u * TWO_PI)) * Math.min(1.5, sunRim),
    radius: moundW * 1.35 + 1.1,
    close: { alpha: fall(0, ease.in) },
  });

  fx.sound('whoosh', { at: 0.04, volume: 0.42, pitch: 0.88 + 0.14 * rakePull });
  fx.sound('sweep', { at: 0.45, volume: 0.36, pitch: 1.02 });
  fx.sound('sweep', { when: 'stop', at: 0.02, volume: 0.26, pitch: 0.82 });
}

export default defineEffect({
  id: 'nature.leaf-pile-figure-gust',
  title: 'Leaf Pile Figure Gust',
  category: 'nature',
  source: 'leaf-pile-figure-gust/hornbeam-rake-mound',
  use: 'A wooden rake drags across a damp lawn pushing hornbeam leaves into a creeping mound while curling gusts draw stray leaves up to its sunlit crest; stop to settle cleanly.',
  find: {
    en: [
      'leaf pile',
      'autumn leaves',
      'wooden rake',
      'leaf mound',
      'hornbeam',
      'gust ribbons',
      'leaf figure',
      'raking leaves',
    ],
    zh: ['落叶堆', '秋叶', '木耙', '树叶堆', '阵风', '落叶旋风', '扫叶'],
  },
  events: ['ambient.dust', 'charge.gather', 'ambient.fireflies'],
  timing: 'sustained',
  duration: PERIOD,
  attack: ATTACK,
  release: RELEASE,
  extent: 2.8,
  center: [0.15, 0],
  // At pileWidth 2.3, pileHeight 1.6, rakePull 1.7, rakeScale 1.45, gustCurl 1.75 and max leaves/flakes, all geometry stays within 4.8 units.
  extentMax: 4.8,
  elemental: true,
  params: {
    pileHeight: {
      default: 1.0,
      min: 0.55,
      max: 1.6,
      about: 'Standing height and crest fullness of the raked hornbeam leaf mound, in units.',
    },
    rakePull: {
      default: 1.0,
      min: 0.45,
      max: 1.7,
      about: 'Sweep reach and pulling stride of the wooden rake dragging leaves into the heap.',
    },
    leafCount: {
      default: 18,
      min: 0,
      max: 42,
      about: 'Stray hornbeam leaves drawn inward across the lawn and pulled up toward the mound crest; 0 for none.',
    },
    pileWidth: {
      default: 1.55,
      min: 0.9,
      max: 2.3,
      about: 'Horizontal breadth of the loose leaf heap resting on the damp lawn, in units.',
    },
    rakeScale: {
      default: 1.0,
      min: 0.55,
      max: 1.45,
      about: 'Size of the wooden leaf-rake head, tines and handle sweeping beside the heap.',
    },
    gustCurl: {
      default: 1.0,
      min: 0.4,
      max: 1.75,
      about: 'Lift and curling sweep of the autumn air ribbons drawing stray leaves up to the crest.',
    },
    crestFlutter: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Dry leaf flakes lifting over the mound crest and tumbling back down the slope; 0 for none.',
    },
    sunRim: {
      default: 1.0,
      min: 0.35,
      max: 1.8,
      about: 'Brightness of the low autumn sunlight catching the crisp serrated leaf edges and crest.',
    },
  },
  variants: {
    amberOrchard: {
      about: 'Late-afternoon golden hornbeam heap: warm amber leaves, deep russet base, bright sunlit rim and lively creeping gusts.',
      colors: ['#ff9c38', '#6b3626', '#ffe46b', '#fff7dc'],
      params: { pileHeight: 1.25, sunRim: 1.55, leafCount: 26, gustCurl: 1.25 },
    },
    crimsonSumac: {
      about: 'Deep autumn scarlet-and-plum leaf mound: tall dramatic heap with wide rake pulls and lively tumbling crest flakes.',
      colors: ['#f0434e', '#4d2248', '#ffbd4a', '#fff0e6'],
      params: { pileHeight: 1.48, rakePull: 1.5, crestFlutter: 24, rakeScale: 1.2 },
    },
    frostLawn: {
      about: 'Crisp dawn raking over frost-tipped sage leaves: broad low mound, slow gentle rake pull and no tumbling crest flakes.',
      colors: ['#63d6b4', '#2c4a5c', '#d4f2ff', '#ffffff'],
      params: { pileWidth: 2.05, pileHeight: 0.72, crestFlutter: 0 },
      speed: 0.82,
    },
    windHeap: {
      about: 'Self-gathering living leaf heap in copper and moss: brisk curling gusts pulling dense stray leaves up with the wooden rake switched off.',
      colors: ['#ff7a29', '#2b5e44', '#a8ff60', '#fff8d6'],
      params: { gustCurl: 1.6, leafCount: 36, sunRim: 1.4 },
      parts: { woodRake: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
