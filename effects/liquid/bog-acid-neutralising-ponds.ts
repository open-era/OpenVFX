import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { slurryCloud, slurryRipple } from '../../shapes/liquid-bog-acid-neutralising-ponds.ts';

type Param =
  | 'slurryThickness'
  | 'pourRate'
  | 'cloudSpread'
  | 'streamSplits'
  | 'swirlTurns'
  | 'foamCount'
  | 'splashDrops'
  | 'flocCount';

const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);

function pour(fx: Fx<Param>, calm: boolean): void {
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const thick = fx.p.slurryThickness;
  const rate = fx.p.pourRate;
  const spread = fx.p.cloudSpread;
  const splits = Math.round(fx.p.streamSplits);
  const swirl = fx.p.swirlTurns;
  const speedScale = Math.pow(rate, 0.32);
  const hitAt = 0.09 / speedScale;
  const pourDur = clamp(0.96 / speedScale, 0.68, 1.24);
  const seedPhase = fx.rand.angle();

  // 1. Swirling milky slurry cloud spreading across the ochre pond surface and sinking out of sight.
  fx.shape(slurryCloud, {
    name: 'slurryCloud',
    space: 'ground',
    at: hitAt * 0.85,
    dur: 1.56 - hitAt * 0.85,
    size: spread * k,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: keys([0, 0], [0.05, 1], [0.91, 1], [0.99, 0]),
    glow: 0.22,
    p: {
      radius: keys([0, 0.25], [0.16, 0.7], [0.58, 0.93], [0.84, 0.96], [1, 0.8]),
      swirl,
      thickness: thick,
      phase: ramp(0, (calm ? 0.5 : 1.65) * Math.sqrt(rate) * (0.45 + 0.45 * swirl), ease.out),
      dissolve: keys([0, 0], [0.73, 0], [0.97, 1.15], [1, 1.25]),
      bloom: 0.72,
    },
  });

  // 2. Concentric wavy liquid ripples spreading out from where the slurry enters the water.
  const rippleDur = clamp(0.88 / Math.pow(rate, 0.2), 0.68, 1.06);
  const rippleBand = 0.095 * clamp(thick, 0.68, 1.35);
  fx.shape(slurryRipple, {
    name: 'ripples',
    space: 'ground',
    at: hitAt,
    dur: rippleDur,
    size: spread * 1.16 * k,
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    alpha: 1,
    glow: 0.42,
    p: {
      radius: ramp(0.14, 0.8, ease.outCubic),
      width: keys([0, 0.035], [0.16, rippleBand], [0.68, rippleBand * 0.64], [0.95, 0], [1, 0]),
      wave: calm ? 0.28 : 0.82,
      phase: ramp(0, (calm ? 0.5 : 1.5) * Math.sqrt(rate), ease.out),
      breaks: ramp(0.04, 0.74, ease.in),
      bloom: 0.6,
    },
  });
  fx.shape(slurryRipple, {
    name: 'ripples',
    space: 'ground',
    at: hitAt + 0.28 / speedScale,
    dur: clamp(rippleDur * 1.0, 0.7, 1.08),
    size: spread * 1.04 * k,
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    alpha: 1,
    glow: 0.35,
    p: {
      radius: ramp(0.12, 0.78, ease.outCubic),
      width: keys([0, 0.032], [0.18, rippleBand * 0.9], [0.68, rippleBand * 0.56], [0.95, 0], [1, 0]),
      wave: calm ? 0.24 : 0.75,
      phase: ramp(1.1, 1.1 + (calm ? 0.45 : 1.35) * Math.sqrt(rate), ease.out),
      breaks: ramp(0.08, 0.78, ease.in),
      bloom: 0.52,
    },
  });

  // 3. The chute pour arc: milky slurry running down from an elevated lip into the pond centre.
  const chuteX = -1.42 * clamp(0.78 + 0.22 * Math.sqrt(rate), 0.78, 1.18);
  const chuteY = 1.56;
  const pourHead = (u: number): number => ease.out(clamp01((u + 0.06) / 0.22));
  const pourTail = (u: number): number => ease.in(clamp01((u - 0.64) / 0.34));
  const streamWidth = 0.29 * thick * k;

  fx.ribbon({
    name: 'pourStream',
    at: 0,
    dur: pourDur,
    segments: 20,
    path: (s, u) => {
      const wobble = calm ? 0 : 0.05 * Math.sin(s * 9.0 - u * 11.0 * rate + seedPhase) * Math.sin(s * Math.PI);
      const x = chuteX * (1 - s) + 0.22 * s * (1 - s) - 0.1 * s + wobble;
      const y = chuteY * (1 - s * s) + 0.1 * s * (1 - s) + 0.04 * s;
      return [x, y];
    },
    head: pourHead,
    tail: pourTail,
    width: (u) => streamWidth * keys([0, 0.75], [0.16, 1], [0.74, 0.9], [0.98, 0], [1, 0])(u),
    taper: (s) => Math.pow(Math.sin(clamp01(s) * Math.PI * 0.92 + 0.08), 0.45) * (0.72 + 0.36 * (1 - s * 0.5)),
    color: ['core', 'primary', 'accent'],
    alpha: 1,
    glow: 0.45,
  });

  // Inner bright slurry sheen running down the core of the chute stream.
  fx.ribbon({
    name: 'pourStream',
    at: 0.01,
    dur: pourDur * 0.96,
    segments: 16,
    path: (s, u) => {
      const wobble = calm ? 0 : 0.032 * Math.sin(s * 9.0 - u * 11.0 * rate + seedPhase) * Math.sin(s * Math.PI);
      const x = chuteX * (1 - s) + 0.2 * s * (1 - s) - 0.1 * s + wobble;
      const y = chuteY * (1 - s * s) + 0.13 * s * (1 - s) + 0.04 * s;
      return [x, y];
    },
    head: pourHead,
    tail: pourTail,
    width: (u) => streamWidth * 0.48 * keys([0, 0.6], [0.18, 1], [0.72, 0.82], [0.97, 0], [1, 0])(u),
    taper: (s) => Math.pow(Math.sin(clamp01(s) * Math.PI * 0.9 + 0.1), 0.5) * 0.95,
    color: ['core', 'accent', 'primary'],
    alpha: 1,
    glow: 0.75,
  });

  // Branching thin streams splitting across the pond surface where the pour meets the water.
  const splitDur = clamp(1.0 / Math.pow(rate, 0.22), 0.74, 1.18);
  const splitReach = spread * 0.96 * k;
  for (let i = 0; i < splits; i += 1) {
    const frac = splits === 1 ? 0 : (i / (splits - 1)) * 2 - 1;
    const baseAngle = frac * 1.52 + 0.14 * Math.sin(seedPhase + i * 2.1);
    const curlDir = (i % 2 === 0 ? 1 : -1) * (0.48 + 0.4 * swirl);
    const branchLen = splitReach * (0.86 + 0.14 * Math.cos(i * 1.7 + seedPhase));
    const branchWidth = 0.185 * thick * k * (0.84 + 0.2 * (1 - Math.abs(frac) * 0.5));
    fx.ribbon({
      name: 'pourStream',
      space: 'ground',
      at: hitAt + i * 0.022,
      dur: splitDur,
      segments: 18,
      path: (s, u) => {
        const r = branchLen * s;
        const a = baseAngle + curlDir * s * s + (calm ? 0 : 0.18 * Math.sin(s * 6.0 - u * 5.2 + i));
        return [-0.1 + Math.cos(a) * r, 0.04 + Math.sin(a) * r];
      },
      head: (u) => ease.outCubic(clamp01(u / 0.48)),
      tail: (u) => ease.in(clamp01((u - 0.46) / 0.52)),
      width: (u) => branchWidth * keys([0, 0.45], [0.2, 1], [0.72, 0.68], [0.98, 0], [1, 0])(u),
      taper: (s) => 0.38 + 0.85 * (1 - s * 0.75) * Math.sin(clamp01(s) * Math.PI * 0.85 + 0.15),
      color: i % 2 === 0 ? ['core', 'accent', 'primary'] : ['core', 'primary', 'secondary'],
      alpha: 1,
      glow: 0.42,
    });
  }

  // 4. Pale fizzing foam puffs rising gently around the pour impact zone.
  const puffScale = Math.pow(thick, 0.42) / Math.sqrt(fx.look.chunk);
  if (fx.p.foamCount >= 1) {
    fx.sprites({
      name: 'foamPuffs',
      sprite: 'puff',
      at: hitAt + 0.01,
      emit: clamp(0.52 / Math.pow(rate, 0.22), 0.36, 0.66),
      count: fx.p.foamCount * n,
      life: [0.46, 0.8],
      from: { shape: 'ring', r: 0.24 * spread, at: [-0.08, 0.04] },
      speed: [0.44 * spread * Math.sqrt(rate), 0.94 * spread * Math.sqrt(rate)],
      drag: 2.6,
      gravity: -0.75,
      size: [0.22 * puffScale, 0.38 * puffScale],
      sizeOver: bump(0.28),
      rot: [0, 6.28],
      spin: calm ? [-0.3, 0.3] : [-1.1, 1.1],
      color: ['accent', 'primary', 'secondary'],
      alphaOver: fade(0.12, 0.36),
      glow: 0.32,
    });
  }

  // 5. Milky splash droplets arcing up from the pour impact and falling back onto the pond.
  if (fx.p.splashDrops >= 1) {
    const dropScale = Math.pow(thick, 0.32);
    const vScale = Math.sqrt(rate);
    fx.sprites({
      name: 'splashDrops',
      sprite: 'spark',
      at: hitAt,
      emit: clamp(0.46 / speedScale, 0.32, 0.6),
      count: fx.p.splashDrops * n,
      life: [0.34, 0.6],
      from: { shape: 'disc', r: 0.24, at: [-0.08, 0.04] },
      dir: Math.PI * 0.46,
      spread: 1.55,
      speed: [2.2 * vScale, 4.5 * vScale],
      drag: 1.05,
      gravity: 8.8,
      size: [0.08 * dropScale, 0.135 * dropScale],
      aspect: [1.5, 2.7],
      rot: 'velocity',
      sizeOver: keys([0, 0.6], [0.18, 1], [0.76, 0.7], [1, 0]),
      color: ['primary', 'accent', 'secondary'],
      alphaOver: fall(0.55),
      glow: 0.55,
    });
  }

  // 6. Settling mineral floc flecks drifting outward over the swirling cloud and sinking downward.
  if (fx.p.flocCount >= 1) {
    fx.sprites({
      name: 'floc',
      sprite: 'mote',
      at: hitAt + 0.22,
      emit: 0.44,
      count: fx.p.flocCount * n,
      life: [0.52, 0.82],
      from: { shape: 'disc', r: 0.58 * spread },
      speed: [0.22 * spread, 0.58 * spread],
      drag: 2.1,
      gravity: 1.85,
      wobble: calm ? undefined : { amp: 0.14, freq: 2.2 },
      size: [0.072, 0.13],
      sizeOver: bump(0.28),
      color: ['secondary', 'accent', 'primary'],
      alphaOver: fade(0.14, 0.4),
      glow: 0.4,
    });
  }

  // 7. Surface gleam, gentle splash feel and pouring/fizzing sounds.
  fx.light({
    name: 'light',
    at: hitAt * 0.6,
    dur: 1.18,
    color: 'primary',
    radius: 2.1 * spread * k,
    intensity: keys([0, 0], [0.16, 1.15], [0.65, 0.65], [1, 0]),
  });
  if (!calm) {
    fx.feel({ at: hitAt, shake: 0.08 });
  }
  fx.sound('rain', { at: 0.02, volume: 0.72, pitch: 0.85 + 0.15 * rate });
  fx.sound('pop', { at: hitAt + 0.1, volume: 0.5, pitch: 1.12 });
}

export default defineEffect({
  id: 'liquid.bog-acid-neutralising-ponds',
  title: 'Ochre pool slurry pour',
  category: 'liquid',
  kind: 'liquid',
  objects: [],
  source: 'bog-acid-neutralising-ponds/ochre-pool-slurry-pour',
  use: 'A pale lime slurry pours down a chute into a brown acid pond, splits into thin surface streams, swirls into milky clouds and settles. Place it where the stream meets the water.',
  find: {
    en: ['slurry pour', 'lime dosing', 'ochre pond', 'bog acid', 'neutralising pond', 'milky cloud', 'liquid pour', 'foam fizz', 'water mixing'],
    zh: ['泥浆倾倒', '石灰中和', '赭色池塘', '酸沼治理', '乳白扩散', '液体倾注', '水面漩涡'],
  },
  events: ['water.splash', 'debuff.clear'],
  timing: 'once',
  duration: 1.6,
  extent: 2.4,
  extentMax: 4.5,
  elemental: true,
  params: {
    slurryThickness: {
      default: 1.0,
      min: 0.45,
      max: 1.9,
      about: 'Thickness of the poured slurry stream, its milky cloud bands and foam body: 0.45 is a thin limewash trickle, 1.9 is a heavy creamy pour.',
    },
    pourRate: {
      default: 1.0,
      min: 0.45,
      max: 1.85,
      about: 'Speed and force of the pour down the chute: low drips slowly with a calm ripple, high surges rapidly with vigorous splashing.',
    },
    cloudSpread: {
      default: 2.25,
      min: 1.0,
      max: 3.6,
      about: 'Radius in units that the milky slurry cloud and surface ripples spread across the pond.',
    },
    streamSplits: {
      default: 3,
      min: 1,
      max: 5,
      about: 'How many branching surface streams split off where the slurry pour meets the pond water.',
    },
    swirlTurns: {
      default: 1.4,
      min: 0.3,
      max: 3.0,
      about: 'How tightly the milky lime clouds and surface rivulets curl into swirls across the ochre pool.',
    },
    foamCount: {
      default: 16,
      min: 0,
      max: 36,
      about: 'How many pale fizzing foam puffs rise where the lime meets the acid water; 0 for none.',
    },
    splashDrops: {
      default: 18,
      min: 0,
      max: 40,
      about: 'How many milky splash droplets kick up and arc back down from the pour impact; 0 for none.',
    },
    flocCount: {
      default: 20,
      min: 0,
      max: 44,
      about: 'How many fine mineral floc flecks drift across the cloud and sink out of sight; 0 for none.',
    },
  },
  variants: {
    ochreLime: {
      about: 'Natural restoration palette: creamy chalk-white lime slurry pouring into warm rust-ochre bog water with pale mint neutralising veins.',
      colors: ['#f4eed8', '#9e5320', '#9ae6b4', '#ffffff'],
      params: { slurryThickness: 1.25, cloudSpread: 2.6, swirlTurns: 1.8, foamCount: 22 },
    },
    alkaliSurge: {
      about: 'A heavy, fast alkali dose: thick surging streams, five wide surface splits and vigorous splashing foam.',
      colors: ['#c6fff6', '#21788a', '#5cffd6', '#ffffff'],
      params: { slurryThickness: 1.75, pourRate: 1.65, cloudSpread: 3.1, streamSplits: 5, foamCount: 30, splashDrops: 32 },
      shake: 1.5,
    },
    acidQuench: {
      about: 'Bright lime-green chemical neutralisation over deep violet-amber acid water with tight vortex swirls and heavy fizz.',
      colors: ['#9dff3b', '#7b2c8e', '#ffe45e', '#f2ffd9'],
      params: { swirlTurns: 2.6, foamCount: 34, flocCount: 34, streamSplits: 4 },
    },
    trickleDose: {
      about: 'A quiet, measured trickle from a small chute: thin stream, tight milky pool and slow settling floc with no splash.',
      scale: 0.78,
      speed: 0.85,
      params: { slurryThickness: 0.55, pourRate: 0.65, cloudSpread: 1.4, streamSplits: 2, foamCount: 8, flocCount: 28 },
      parts: { splashDrops: { off: true } },
    },
    foamCrown: {
      about: 'An amber stream pours into a small pool and raises a crown of creamy white foam around the impact.',
      colors: ['#e48a22', '#8c3c0b', '#ffc356', '#fff2be'],
      glow: 0.35,
      shake: 0,
      density: 1.4,
      params: { slurryThickness: 1.28, pourRate: 0.52, cloudSpread: 1.58, streamSplits: 1, swirlTurns: 0.55, foamCount: 36, splashDrops: 8, flocCount: 0 },
      parts: {
        slurryCloud: { colors: ['#a64c12', '#652306', '#d58425', '#fff0bc'] },
        foamPuffs: { size: 1.35, colors: ['#fff9e7', '#ffde9c', '#ffffff', '#ffffff'] },
        splashDrops: { colors: ['#fff9de', '#ffbb51', '#fff0bf', '#ffffff'] },
        light: { off: true },
      },
    },
    clearStream: {
      about: 'Two blue-green ripples spread over a murky patch of stream water as the brown silt settles out of sight.',
      colors: ['#756343', '#354e4e', '#439891', '#edffff'],
      speed: 0.8,
      glow: 0.65,
      shake: 0,
      params: { slurryThickness: 0.72, pourRate: 0.45, cloudSpread: 2.65, swirlTurns: 0.95, foamCount: 0, splashDrops: 0, flocCount: 14 },
      parts: {
        pourStream: { off: true },
        light: { off: true },
        ripples: { size: 0.92, colors: ['#75e6ee', '#3198bc', '#c0fff7', '#ffffff'] },
      },
    },
    greenWaterClears: {
      about: 'A cloudy green patch of pond water clears as fine flecks sink beneath soft ripples.',
      colors: ['#68b77b', '#378366', '#8abe85', '#e1ffeb'],
      speed: 0.62,
      glow: 0.18,
      shake: 0,
      params: { slurryThickness: 0.86, pourRate: 0.5, cloudSpread: 2.65, swirlTurns: 0.45, foamCount: 0, splashDrops: 0, flocCount: 32 },
      parts: {
        pourStream: { off: true },
        light: { off: true },
        ripples: { size: 0.88, colors: ['#75bfa3', '#397a73', '#a6dfc8', '#e0fff1'] },
        floc: { size: 1.05, colors: ['#87c779', '#d3e99a', '#b2da8d', '#edf9cd'] },
      },
    },
    clearIntoDark: {
      about: 'A stream of clear water pours into a dark pool and curls into pale blue eddies beneath spreading ripples.',
      colors: ['#86d4ed', '#16415b', '#53aecf', '#edfcff'],
      speed: 0.78,
      glow: 0.14,
      shake: 0,
      params: { slurryThickness: 0.86, pourRate: 0.74, cloudSpread: 1.9, streamSplits: 2, swirlTurns: 1.75, foamCount: 0, splashDrops: 10, flocCount: 0 },
      parts: {
        slurryCloud: { size: 1.4, colors: ['#103553', '#040f20', '#4f95ae', '#ceeafa'] },
        ripples: { size: 1.16, colors: ['#4385a4', '#163956', '#488499', '#a8dfef'] },
        light: { off: true },
      },
    },
    dyeRinse: {
      about: 'A violet stream loses its dye as it pours into clear water and sends out pale ripples.',
      colors: ['#83b9e9', '#479dcc', '#dcffff', '#af0ce5'],
      speed: 0.72,
      glow: 0.08,
      shake: 0,
      params: { slurryThickness: 1.54, pourRate: 0.55, cloudSpread: 1.04, streamSplits: 1, swirlTurns: 0.3, foamCount: 0, splashDrops: 6, flocCount: 0 },
      parts: {
        slurryCloud: { off: true },
        light: { off: true },
        splashDrops: { colors: ['#84d6f2', '#469cbc', '#cefbff', '#f0ffff'] },
        ripples: { size: 1.56, colors: ['#72bfd9', '#448da6', '#b4e6f5', '#edffff'] },
      },
    },
    brownSiltCloud: {
      about: 'A cloud of brown silt billows through the water and sheds fine grains as it settles.',
      colors: ['#885f40', '#664933', '#98734e', '#d9ac78'],
      speed: 0.6,
      glow: 0.06,
      shake: 0,
      params: { slurryThickness: 0.78, pourRate: 0.54, cloudSpread: 2.25, swirlTurns: 0.48, foamCount: 32, splashDrops: 0, flocCount: 40 },
      parts: {
        pourStream: { off: true },
        light: { off: true },
        ripples: { size: 1.02, colors: ['#537c82', '#385a61', '#658f94', '#96baba'] },
        foamPuffs: { size: 3.1, colors: ['#92643e', '#61432b', '#a3754c', '#c19668'] },
        floc: { size: 0.72, colors: ['#7a4e2a', '#bc9269', '#a97748', '#dfba89'] },
      },
    },
    liquidMetalBasin: {
      about: 'Liquid metal spreads across the bottom of a basin in a silver pool with dark swirls and a rippling rim.',
      colors: ['#d1d3d5', '#28292d', '#888b91', '#fafbff'],
      speed: 0.72,
      glow: 0.42,
      shake: 0,
      params: { slurryThickness: 1.45, pourRate: 0.55, cloudSpread: 1.9, swirlTurns: 0.65, foamCount: 0, splashDrops: 0, flocCount: 0 },
      parts: {
        pourStream: { off: true },
        light: { off: true },
        ripples: { size: 0.91, colors: ['#8498a5', '#41505a', '#51616f', '#e9f6ff'] },
      },
    },
    rimFoam: {
      about: 'A milky stream pours into a compact ochre pool while thick creamy foam builds in a growing ring around its outer rim.',
      colors: ['#efe3c0', '#7a4a20', '#f6e6b0', '#fffdf4'],
      speed: 0.8,
      glow: 0.32,
      shake: 0,
      density: 1.15,
      params: { slurryThickness: 1.15, pourRate: 0.64, cloudSpread: 2.7, streamSplits: 1, swirlTurns: 0.4, foamCount: 36, splashDrops: 8, flocCount: 18 },
      parts: {
        slurryCloud: { size: 0.64, colors: ['#b98a4e', '#5f3a18', '#e2c184', '#f7ecd2'] },
        ripples: { size: 0.56, glow: 1.2, colors: ['#fff4d0', '#b98649', '#ffeab2', '#ffffff'] },
        foamPuffs: { size: 1.5, colors: ['#fffdf2', '#ffeec0', '#ffffff', '#ffffff'] },
        splashDrops: { size: 0.9 },
        floc: { size: 1.0, colors: ['#fff6dc', '#d9b273', '#f4e2b4', '#ffffff'] },
        light: { off: true },
      },
    },
  },
  build(fx) {
    pour(fx, false);
  },
  reduced(fx) {
    pour(fx, true);
  },
});
