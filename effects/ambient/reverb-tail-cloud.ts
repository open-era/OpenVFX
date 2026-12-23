import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { reverbCloud, vaultArches } from '../../shapes/ambient-reverb-tail-cloud.ts';

type Params =
  | 'hazeDensity'
  | 'fadeCurve'
  | 'vaultHeight'
  | 'archCount'
  | 'bellRing'
  | 'echoRibbons'
  | 'hazePuffs'
  | 'dustMotes';

const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;
const DURATION = 1.4;

/** Shared builder for both normal and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const density = fx.p.hazeDensity;
  const decay = fx.p.fadeCurve;
  const vaultH = fx.p.vaultHeight;
  const arches = Math.round(fx.p.archCount);
  const bell = fx.p.bellRing;
  const ribScale = fx.p.echoRibbons;
  const k = Math.sqrt(fx.intensity);
  const chunk = fx.look.chunk;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Tail envelope controlled by fadeCurve: low decay lingers full and long, high decay thins swiftly.
  const tailDecay = (u: number): number => {
    if (u <= 0.16) return ease.out(u / 0.16);
    if (u >= 0.96) return 0;
    const t = (u - 0.16) / 0.8;
    return Math.max(0, (1 - t) ** decay);
  };

  const flatThin = (u: number): number => {
    if (!flat) return 1;
    // Decay controls when the flat silhouette begins its upward floor-to-crown dissolve (0.38..0.68).
    const start = Math.max(0.36, Math.min(0.68, 0.72 - 0.12 * decay));
    const end = Math.min(0.92, start + 0.22);
    if (u >= end) return 0;
    if (u <= start) return 1;
    return 1 - ease.in((u - start) / (end - start));
  };
  const flatQuad = (u: number): number => {
    if (!flat) return 1;
    const start = Math.max(0.36, Math.min(0.68, 0.72 - 0.12 * decay));
    const end = Math.min(0.92, start + 0.22);
    return u >= end + 0.02 ? 0 : 1;
  };

  // ---- 1. Pale acoustic reverb cloud blooming and climbing inside the nave (`tailCloud`) ----
  const cloudW = vaultH * (0.86 + 0.18 * Math.min(density, 1.5));
  const cloudH = vaultH * (0.88 + 0.16 * Math.min(density, 1.5));
  fx.shape(reverbCloud, {
    name: 'tailCloud', at: 0.03, dur: DURATION * 0.92,
    pos: (u) => [0, (-0.14 + 0.24 * (calm ? ease.out(u) : ease.outCubic(u))) * vaultH],
    size: [(u) => cloudW * flatQuad(u), (u) => cloudH * flatQuad(u)],
    color: 'accent', color2: 'core', color3: 'core', glow: soft ? 0.85 : 0,
    alpha: flat ? 1 : (u) => Math.min(0.94, (0.42 + 0.42 * density) * tailDecay(u)),
    p: {
      spread: (u) => (calm ? 0.45 + 0.45 * ease.out(u) : ease.outCubic(Math.min(1, u / 0.65))),
      density,
      thin: flatThin,
      scale: 1,
    },
  });

  // ---- 2. Nested pointed stone vault arches catching the climbing afterglow (`vaultRibs`) ----
  const vaultW = vaultH * 1.06;
  const vaultTall = vaultH * 1.18;
  fx.shape(vaultArches, {
    name: 'vaultRibs', dur: DURATION * 0.94,
    size: [(u) => vaultW * flatQuad(u), (u) => vaultTall * flatQuad(u)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.62 : 0,
    alpha: flat ? 1 : (u) => Math.min(0.98, keys([0, 0.45], [0.1, 0.96], [0.7, 0.82], [0.96, 0], [1, 0])(u) * (0.55 + 0.45 * Math.pow(Math.max(0, 1 - u), 0.35 * decay))),
    p: {
      arches,
      climb: (u) => (calm ? 0.5 + 0.45 * ease.out(u) : ease.outCubic(Math.min(1, u / 0.72))),
      glow: density,
      thin: flatThin,
      scale: 1,
    },
  });

  // ---- 3. Initial bell-strike harmonic pulse waves opening in the lower nave (`bellPulse`) ----
  const strikeY = -0.14 * vaultH;
  const pulseSize = vaultH * (0.54 + 0.24 * bell);
  if (soft) {
    fx.shape(glow, {
      name: 'bellPulse', at: 0, dur: DURATION * 0.52, pos: [0, strikeY],
      size: pulseSize * 0.9, color: 'core', color2: 'primary', glow: 0.95,
      alpha: (u) => Math.min(0.94, (0.45 + 0.36 * bell) * keys([0, 0.2], [0.14, 0.94], [1, 0])(u)),
      p: { power: 1.75 },
    });
    fx.shape(ring, {
      name: 'bellPulse', at: 0, dur: DURATION * 0.46, pos: [0, strikeY],
      size: pulseSize, color: 'primary', color2: 'core', glow: 0.92,
      alpha: (u) => Math.min(0.92, (0.55 + 0.3 * bell) * keys([0, 0.2], [0.14, 0.9], [0.74, 0.28], [1, 0])(u)),
      p: { radius: ramp(0.14, 0.88, ease.outCubic), width: ramp(0.11, 0.02, ease.out), bloom: 0.88 },
    });
    fx.shape(ring, {
      name: 'bellPulse', at: 0.09, dur: DURATION * 0.44, pos: [0, strikeY],
      size: pulseSize * 1.12, color: 'accent', color2: 'core', glow: 0.88,
      alpha: (u) => Math.min(0.84, (0.42 + 0.28 * bell) * keys([0, 0], [0.18, 0.8], [0.76, 0.25], [1, 0])(u)),
      p: { radius: ramp(0.18, 0.9, ease.outCubic), width: ramp(0.08, 0.018, ease.out), bloom: 0.85 },
    });
  } else {
    fx.shape(solidRing, {
      name: 'bellPulse', at: 0, dur: DURATION * 0.38, pos: [0, strikeY],
      size: (u) => pulseSize * (u >= 0.88 ? 0 : 1),
      color: 'primary', color2: 'core', glow: 0,
      p: {
        radius: ramp(0.16, 0.86, ease.outCubic),
        width: keys([0, 0], [0.12, Math.max(0.11 * Math.sqrt(chunk) * (0.72 + 0.28 * bell), pix ? 0.145 : 0)], [0.62, 0.075], [0.86, 0], [1, 0]),
      },
    });
    fx.shape(solidRing, {
      name: 'bellPulse', at: 0.09, dur: DURATION * 0.36, pos: [0, strikeY],
      size: (u) => pulseSize * 1.08 * (u >= 0.88 ? 0 : 1),
      color: 'accent', color2: 'core', glow: 0,
      p: {
        radius: ramp(0.2, 0.88, ease.outCubic),
        width: keys([0, 0], [0.14, Math.max(0.095 * Math.sqrt(chunk) * (0.72 + 0.28 * bell), pix ? 0.135 : 0)], [0.6, 0.065], [0.86, 0], [1, 0]),
      },
    });
  }
  fx.light({
    name: 'bellPulse', at: 0, dur: DURATION * 0.85, pos: [0, 0.05 * vaultH],
    color: 'primary', radius: vaultH * 2.6,
    intensity: (u) => (0.55 + 0.55 * density) * (0.65 + 0.35 * bell) * tailDecay(u),
  });

  // ---- 4. Rising acoustic echo ribbons tracing the inner pointed vault arch air-space (`echoArcs`) ----
  const ribWBase = Math.max(0.092 * ribScale * (flat ? Math.sqrt(chunk) : 1), pix ? 0.125 : 0);
  const arcSpecs: readonly { side: number; span: number; apex: number; delay: number }[] = [
    { side: -1, span: 0.56, apex: 0.78, delay: 0.02 },
    { side: 1, span: 0.56, apex: 0.78, delay: 0.02 },
    { side: -1, span: 0.34, apex: 0.54, delay: 0.09 },
    { side: 1, span: 0.34, apex: 0.54, delay: 0.09 },
  ];
  for (let i = 0; i < arcSpecs.length; i += 1) {
    const a = arcSpecs[i]!;
    fx.ribbon({
      name: 'echoArcs', at: a.delay, dur: DURATION * 0.78, segments: 18,
      path: (s) => {
        // Follows a crisp pointed gothic ogive profile climbing up the inner arch bay toward the keystone.
        const x = a.side * vaultH * a.span * (1 - s ** 1.45);
        const y = vaultH * (-0.42 + (a.apex + 0.42) * Math.sin(s * Math.PI * 0.5));
        return [x, y];
      },
      head: (u) => (calm ? 0.92 : ease.outCubic(Math.min(1, u / 0.54))),
      tail: (u) => (calm ? 0.14 : ease.in(Math.max(0, (u - 0.24) / 0.68))),
      width: (u) => {
        if (flat) return ribWBase * keys([0, 0], [0.14, 1], [0.68, 0.74], [0.85, 0], [1, 0])(u);
        return ribWBase * keys([0, 0], [0.14, 1.08], [0.76, 0.38], [1, 0])(u);
      },
      taper: (s) => Math.sin(s * Math.PI) ** 0.55,
      color: i < 2 ? ['accent', 'core'] : ['primary', 'core'],
      alpha: flat ? keys([0, 1], [0.85, 1], [0.87, 0]) : (u) => Math.min(0.94, (0.58 + 0.38 * density) * tailDecay(u)),
      glow: soft ? 0.88 : 0,
    });
  }

  // ---- 5. Buoyant pale haze puffs climbing gently into the high stone vault (`naveHaze`) ----
  // Real negative gravity lifts the acoustic mist softly up toward the vaulted ribs.
  const puffCount = Math.round(fx.p.hazePuffs * k);
  const puffSizeOver = pix
    ? keys([0, 0.65], [0.22, 1], [0.7, 0.82], [0.82, 0], [1, 0])
    : flat
      ? keys([0, 0.55], [0.22, 1], [0.72, 0.78], [0.84, 0], [1, 0])
      : keys([0, 0.42], [0.24, 1], [0.78, 1.15], [1, 0.22]);
  fx.sprites({
    name: 'naveHaze', at: 0.06, sprite: 'puff', count: puffCount, emit: 0.34,
    life: [0.42, 0.7],
    from: { shape: 'line', from: [-vaultH * 0.46, -vaultH * 0.24], to: [vaultH * 0.46, -vaultH * 0.24] },
    dir: UP, spread: calm ? 0.5 : 1.05,
    speed: calm ? [0.18, 0.42] : [0.35, 0.78], gravity: -0.95, drag: 1.2,
    size: pix ? [0.12, 0.19] : [0.14, 0.24],
    sizeOver: puffSizeOver, alphaOver: flat ? undefined : fade(0.14, 0.42),
    wobble: calm ? undefined : { amp: 0.08, freq: 1.5 },
    color: ['secondary', 'primary', 'core'], glow: soft ? 0.55 : 0,
  });

  // ---- 6. Lit dust motes settling slowly down through the quiet stone nave (`vaultMotes`) ----
  // Real downward gravity lets cathedral dust specks settle as the bell's reverb tail fades out.
  const moteCount = Math.round(fx.p.dustMotes * k);
  const moteSizeOver = pix
    ? keys([0, 0.75], [0.2, 1], [0.72, 0.8], [0.82, 0], [1, 0])
    : flat
      ? keys([0, 0.65], [0.2, 1], [0.74, 0.74], [0.84, 0], [1, 0])
      : fall(0.45);
  fx.sprites({
    name: 'vaultMotes', at: 0.08, sprite: 'mote', count: moteCount, emit: 0.38,
    life: [0.42, 0.72],
    from: { shape: 'box', w: vaultH * 0.96, h: vaultH * 0.75 },
    dir: DOWN, spread: calm ? 0.45 : 1.1,
    speed: calm ? [0.16, 0.4] : [0.32, 0.75], gravity: 1.65, drag: 1.2,
    size: [0.065, 0.115], sizeOver: moteSizeOver, alphaOver: flat ? undefined : fade(0.12, 0.38),
    wobble: calm ? undefined : { amp: 0.09, freq: 1.8 },
    color: ['core', 'accent'], glow: soft ? 0.9 : 0,
  });

  // ---- Struck nave bell audio and subtle acoustic feel ----
  fx.sound('coin', { at: 0, pitch: 0.56, volume: 0.72 });
  fx.sound('sparkle', { at: 0.06, pitch: 0.88, volume: 0.58 });
  fx.sound('portal', { at: 0.14, pitch: 1.05, volume: 0.42 });

  if (!calm) {
    fx.feel({ at: 0.02, shake: Math.min(0.14, 0.055 * bell), zoom: 0.012 });
  }
}

export default defineEffect({
  id: 'ambient.reverb-tail-cloud',
  title: 'Reverb Tail Cloud',
  category: 'ambient',
  kind: 'vapour',
  objects: ['vaultRibs'],
  use: 'A struck bell opens a pale multi-lobed cloud of acoustic light under nested pointed stone vault arches, climbing along the ribs and thinning softly as the reverberation dies away.',
  find: {
    en: ['reverb tail', 'vault mist', 'cathedral echo', 'bell afterglow', 'stone arches', 'acoustic cloud', 'nave haze', 'lingering resonance'],
    zh: ['混响尾云', '穹顶微光', '钟声余韵', '石拱回声', '教堂光雾'],
  },
  events: ['level.start', 'checkpoint', 'debuff.clear'],
  timing: 'once',
  duration: DURATION,
  extent: 2.0,
  // At max vaultHeight (2.15), tall stone vault ribs reach 2.15 * 1.18 = 2.54 units and settling motes stay inside 3.4 units.
  extentMax: 3.4,
  elemental: true,
  source: 'reverb-tail-cloud/vaultmist-nave-afterglow',
  params: {
    hazeDensity: {
      default: 1, min: 0.35, max: 1.9,
      about: 'Fullness and luminance of the pale acoustic light cloud opening in the nave air.',
    },
    fadeCurve: {
      default: 1.2, min: 0.45, max: 2.6,
      about: 'Tail decay steepness of the reverberating afterglow: 0.45 lingers long and full, 2.6 thins swiftly.',
    },
    vaultHeight: {
      default: 1.45, min: 0.9, max: 2.15,
      about: 'Overall height and span of the pointed stone vault arches and climbing reverb cloud, in units.',
    },
    archCount: {
      default: 3, min: 2, max: 4,
      about: 'Number of nested pointed stone vault arches catching the climbing afterglow; rounded to a whole number.',
    },
    bellRing: {
      default: 1, min: 0.4, max: 1.8,
      about: 'Strength and reach of the initial struck-bell harmonic pulse waves in the lower nave.',
    },
    echoRibbons: {
      default: 1, min: 0.35, max: 1.8,
      about: 'Thickness of the rising acoustic echo ribbons tracing the inner curve of the vault ribs.',
    },
    hazePuffs: {
      default: 14, min: 0, max: 32,
      about: 'Soft buoyant vapour puffs drifting upward into the arches; 0 for none.',
    },
    dustMotes: {
      default: 18, min: 0, max: 40,
      about: 'Luminous cathedral dust motes settling slowly down through the nave air as the chord dies; 0 for none.',
    },
  },
  variants: {
    vesperGold: {
      about: 'Candlelit evening nave: warm bronze stone ribs, golden bell pulse and lingering honeyed haze across four arches.',
      colors: ['#fbbf24', '#78350f', '#fef3c7'],
      params: { archCount: 4, fadeCurve: 0.65, hazeDensity: 1.45, dustMotes: 28 },
    },
    cisternSilver: {
      about: 'Flooded moonlight cistern: cool silver-blue resonance rising cleanly under towering slate arches with bold ribbons.',
      colors: ['#7dd3fc', '#334155', '#e0f2fe'],
      params: { vaultHeight: 1.95, echoRibbons: 1.55, bellRing: 1.45 },
      speed: 0.85,
    },
    cryptWhisper: {
      about: 'Low vaulted stone crypt: compact two-arch chamber with swift crisp decay, tight bell chime and light dust.',
      params: { archCount: 2, vaultHeight: 1.0, fadeCurve: 2.3, hazePuffs: 6, dustMotes: 10 },
      speed: 1.25,
    },
    cathedralToll: {
      about: 'Great bronze bell toll: towering nave arches, dense luminous cloud, booming harmonic rings and rich rising mist.',
      params: { vaultHeight: 2.05, archCount: 4, hazeDensity: 1.75, bellRing: 1.7, hazePuffs: 26 },
    },
    pureRibs: {
      about: 'Minimalist architectural reverb: crisp gothic stone ribs, climbing echo ribbons and bell pulse with no puffs or dust.',
      params: { hazePuffs: 0, dustMotes: 0, archCount: 4, echoRibbons: 1.5, bellRing: 1.3 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
