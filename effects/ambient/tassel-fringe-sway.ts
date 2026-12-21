import { bump, defineEffect, fall, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { camelGirthStrap, tasselKnotBeads } from '../../shapes/ambient-tassel-fringe-sway.ts';

type Params =
  | 'stepRate'
  | 'strandCount'
  | 'bobHeight'
  | 'fringeWidth'
  | 'tasselLength'
  | 'swayAmp'
  | 'dustMotes'
  | 'sunGlints';

/** Seamless 2 s loop period (exact integer frame count in 15 fps toon and 12 fps pixel). */
const PERIOD = 2;

/** Shared builder for normal and reduced-motion (`calm = true`) versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const steps = Math.round(fx.p.stepRate);
  const strands = Math.round(fx.p.strandCount);
  const bobH = fx.p.bobHeight * k;
  const spanW = fx.p.fringeWidth * k;
  const dropL = fx.p.tasselLength * k;
  const sway = fx.p.swayAmp * k;
  const seedPhase = fx.rand.angle();

  // Shared quad half-dimensions centred at [0, 0] with generous headroom for bob & sway.
  const quadW = Math.max(1.2, spanW * 0.68);
  const quadH = Math.max(1.15, (dropL + bobH + 0.55) * 0.92);

  // Normalized UV geometry matching camelGirthStrap and tasselKnotBeads:
  const halfWUv = Math.min(0.78, (spanW * 0.5) / quadW);
  const rowHalfWUv = halfWUv * 0.9;
  const archUv = 0.1;
  const baseStrapUvY = 0.34;
  const bandHUv = 0.11;
  const bobUv = Math.min(0.24, bobH / quadH);

  /** Rhythmic camel stride lift (0 at rest between steps .. 1 at stride peak), exact integer cycles per 2 s! */
  const strideLift = (u: number, lag = 0): number => {
    if (calm) return 0.15;
    const ph = u * steps * TAU - lag;
    return (0.5 + 0.5 * Math.sin(ph)) ** 1.65;
  };

  // Sequenced release closing: hanging tassels & brass collars retract cleanly FIRST while the girth strap holds full width,
  // then the girth strap closes cleanly with both p.close and quad size reaching 0 ahead of release end!
  const strapClose = flat
    ? { size: keys([0, 1], [0.58, 1], [0.72, 0]), p: { close: keys([0, 1], [0.28, 1], [0.58, 0]) } }
    : { size: keys([0, 1], [0.64, 0.2], [0.76, 0]), alpha: keys([0, 1], [0.58, 0]), p: { close: keys([0, 1], [0.22, 1], [0.64, 0]) } };
  const knotClose = flat
    ? { size: keys([0, 1], [0.3, 1], [0.42, 0]), p: { close: keys([0, 1], [0.3, 0]) } }
    : { size: keys([0, 1], [0.38, 0.2], [0.48, 0]), alpha: keys([0, 1], [0.34, 0]), p: { close: keys([0, 1], [0.38, 0]) } };
  const strandClose = {
    size: keys([0, 1], [0.28, 0]),
    alpha: keys([0, 1], [0.32, 0]),
  };
  const spriteClose = flat
    ? { size: keys([0, 1], [0.32, 0]) }
    : { size: keys([0, 1], [0.4, 0]), alpha: keys([0, 1], [0.44, 0]) };

  // ---- 1. Hanging bobbing wool tassel strands (drawn behind the brass collars & girth strap rim) ----
  const strandW = Math.min(0.3, Math.max(0.145, (spanW / strands) * 0.54));
  for (let i = 0; i < strands; i += 1) {
    const frac = strands > 1 ? i / (strands - 1) : 0.5;
    const nx = frac * 2 - 1;
    const lag = frac * 1.45;
    const anchorX = nx * rowHalfWUv * quadW;
    const archY = archUv * (nx * nx - 0.35) * quadH;
    const alt = i % 2 === 0;
    const lenJitter = 0.94 + 0.12 * Math.sin(i * 2.1 + seedPhase);
    const thisLen = dropL * lenJitter;

    fx.ribbon({
      name: 'tasselStrands',
      path: (s, u) => {
        const lift = strideLift(u, lag) * bobUv * quadH;
        const topY = (baseStrapUvY - bandHUv * 0.92) * quadH + archY + lift;
        const ph = u * steps * TAU - lag;
        const swingX = calm
          ? 0
          : sway * (0.16 * s + 0.84 * s * s) * Math.cos(ph - 0.65 - s * 0.72);
        const curlLift = calm ? 0 : bobH * 0.26 * s * Math.sin(ph - 0.5);
        return [anchorX + swingX, topY - s * thisLen + curlLift];
      },
      head: 1,
      tail: 0,
      width: strandW,
      // Sculpted bell-tufted wool tassel silhouette: slim cord -> cinched collar -> lush flared wool skirt -> blunt fringe cut!
      taper: (s) => {
        if (s < 0.16) return lerp(0.3, 0.26, s / 0.16);
        if (s < 0.34) return lerp(0.26, 0.96, (s - 0.16) / 0.18);
        if (s < 0.88) return lerp(0.96, 1.12, (s - 0.34) / 0.54);
        if (s < 0.96) return lerp(1.12, 0.78, (s - 0.88) / 0.08);
        return lerp(0.78, 0.05, (s - 0.96) / 0.04);
      },
      color: own('tasselStrands')
        ? ['primary', 'secondary']
        : alt
          ? ['accent', 'primary', 'secondary']
          : ['primary', 'accent', 'secondary'],
      alpha: flat ? 1 : 0.95,
      glow: 0.32,
      segments: 16,
      close: strandClose,
    });
  }

  // ---- 2. Brass tassel bead collars riding the neck of each hanging strand ----
  fx.shape(tasselKnotBeads, {
    name: 'tasselKnots',
    pos: [0, 0],
    size: [quadW, quadH],
    color: 'accent',
    color2: 'secondary',
    color3: hot('tasselKnots'),
    glow: 0.45,
    close: knotClose,
    p: {
      halfW: rowHalfWUv,
      arch: archUv,
      neckY: baseStrapUvY - bandHUv * 1.12,
      strands,
      steps,
      bobUv,
      swayUv: Math.min(0.14, (sway * 0.22) / quadW),
      animate: calm ? 0 : 1,
      close: 1,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 3. Curved woven camel saddle girth strap bobbing smoothly with each stride ----
  fx.shape(camelGirthStrap, {
    name: 'girthStrap',
    pos: [0, 0],
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.35,
    close: strapClose,
    p: {
      halfW: halfWUv,
      bandH: bandHUv,
      arch: archUv,
      baseY: baseStrapUvY,
      steps,
      bobUv,
      animate: calm ? 0 : 1,
      strands,
      close: 1,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 4. Fine desert road dust shaken softly off the bobbing wool fringe ----
  // Max life 1.0 s divides the 2 s period exactly so the stream closes seamlessly.
  if (fx.p.dustMotes >= 0.5) {
    fx.sprites({
      name: 'desertDust',
      sprite: 'puff',
      rate: fx.p.dustMotes * fx.intensity,
      life: [0.5, 1.0],
      from: { shape: 'line', from: [-spanW * 0.44, -dropL * 0.32], to: [spanW * 0.44, -dropL * 0.32] },
      dir: -Math.PI * 0.5,
      spread: 2.2,
      speed: calm ? [0.12, 0.32] : [0.28, 0.72],
      drag: 2.6,
      gravity: 1.65,
      size: [0.065, 0.12],
      sizeOver: bump(0.32),
      ...(flat ? {} : { alphaOver: fall(0.42) }),
      color: ['primary', 'secondary'],
      glow: 0.28,
      close: spriteClose,
    });
  }

  // ---- 5. Warm sunlit glints flashing off the brass tassel beads & wool tips ----
  // Max life 0.5 s divides the 2 s period exactly so the stream closes seamlessly.
  if (fx.p.sunGlints >= 0.5) {
    fx.sprites({
      name: 'sunGlints',
      sprite: 'flare',
      rate: fx.p.sunGlints * fx.intensity,
      life: [0.25, 0.5],
      from: { shape: 'box', w: spanW * 0.88, h: dropL * 0.9, at: [0, 0.05 * quadH] },
      speed: calm ? [0.08, 0.2] : [0.16, 0.45],
      drag: 2.2,
      gravity: -0.95,
      size: [0.075, 0.135],
      sizeOver: bump(0.38),
      ...(flat ? {} : { alphaOver: bump(0.4) }),
      spin: calm || pixel ? 0 : [-2.2, 2.2],
      color: own('sunGlints') ? ['primary', 'secondary'] : [hot('sunGlints'), 'accent'],
      glow: 0.9,
      close: spriteClose,
    });
  }

  // ---- 6. Warm sunlit caravan light pulsing softly with the stride cadence ----
  fx.light({
    name: 'light',
    pos: [0, 0.1 * quadH],
    color: 'primary',
    intensity: (u) => 0.55 + 0.28 * strideLift(u, 0.5),
    radius: Math.max(2.4, spanW * 1.15),
    close: { alpha: keys([0, 1], [0.58, 0]) },
  });

  // ---- Rhythmic caravan stride sounds ----
  fx.sound('whoosh', { loop: true, pitch: 0.72 + 0.08 * steps, volume: 0.45 });
  for (let i = 0; i < steps; i += 1) {
    const t = ((i + 0.25) / steps) * PERIOD;
    fx.sound('coin', { at: t, pitch: 1.35 + 0.08 * (i % 2), volume: 0.34 });
  }
}

export default defineEffect({
  id: 'ambient.tassel-fringe-sway',
  title: 'Tassel Fringe Sway',
  category: 'ambient',
  kind: 'strips',
  objects: ['girthStrap'],
  use: 'A woven saddle girth band lifts with each slow caravan stride and sends a row of hanging wool tassels bobbing and settling in rhythm; place it on a mount, awning, or market banner.',
  find: {
    en: ['tassel fringe', 'camel girth', 'wool tassels', 'caravan sway', 'saddle fringe', 'hanging tassels', 'fabric bob', 'market fringe'],
    zh: ['流苏摇摆', '驼鞍穗饰', '毛线流苏', '商队摇晃', '布边流苏'],
  },
  events: ['ambient.dust', 'ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.5,
  attack: 0.2,
  extent: 2.15,
  extentMax: 3.1,
  elemental: true,
  source: 'tassel-fringe-sway/pack-camel-girth-tassel-bob',
  params: {
    stepRate: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Number of slow camel stride bobs across each 2 s loop; rounded to a whole number.',
    },
    strandCount: {
      default: 6,
      min: 4,
      max: 9,
      about: 'Number of hanging wool tassel strands spaced along the woven girth strap; rounded to a whole number.',
    },
    bobHeight: {
      default: 0.28,
      min: 0.08,
      max: 0.44,
      about: 'Vertical lift height of the girth strap and bobbing tassels on each stride, in units.',
    },
    fringeWidth: {
      default: 2.55,
      min: 1.45,
      max: 3.2,
      about: 'Horizontal span of the woven camel girth strap and hanging tassel row, in units.',
    },
    tasselLength: {
      default: 1.02,
      min: 0.52,
      max: 1.45,
      about: 'Hanging drop length of each wool tassel strand below the girth band, in units.',
    },
    swayAmp: {
      default: 0.34,
      min: 0.06,
      max: 0.58,
      about: 'Side-to-side pendulum swing amplitude of the wool tassel tips during each stride, in units.',
    },
    dustMotes: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Fine desert dust motes shaken softly off the bobbing wool fringe per second; 0 for none.',
    },
    sunGlints: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Small sunlit glints flashing off the brass tassel beads and wool tips per second; 0 for none.',
    },
  },
  variants: {
    saffronCaravan: {
      about: 'Sun-drenched saffron, crimson and burnished brass saddle fringe bobbing at a slow desert pace.',
      colors: ['#f28c28', '#8a231b', '#ffd659', '#fff6d6'],
      params: { stepRate: 2, strandCount: 6, bobHeight: 0.28, sunGlints: 18 },
    },
    indigoNomad: {
      about: 'Deep desert-indigo and turquoise braided fringe with nine long swaying tassels and sparkling brass beads.',
      colors: ['#3fb8ff', '#1e2e78', '#9cf7ff'],
      params: { strandCount: 9, tasselLength: 1.28, swayAmp: 0.44, sunGlints: 20 },
    },
    briskTrot: {
      about: 'A lively pack-train gait with rapid four-step bobs, wide pendulum swing and kicked-up desert dust.',
      speed: 1.25,
      params: { stepRate: 4, bobHeight: 0.4, swayAmp: 0.52, dustMotes: 28 },
    },
    ceremonialGold: {
      about: 'Wide regal festival girth hung with lush long emerald-and-gold tassels and a slow stately rhythm.',
      colors: ['#4be096', '#165947', '#ffd44d'],
      speed: 0.8,
      params: { stepRate: 1, fringeWidth: 3.0, tasselLength: 1.35, strandCount: 8, sunGlints: 22 },
    },
    quietCamp: {
      about: 'Compact four-tassel resting girth swaying softly at dusk with no dust motes and no sunlit glints.',
      params: { stepRate: 1, strandCount: 4, fringeWidth: 1.5, bobHeight: 0.1, swayAmp: 0.1, dustMotes: 0, sunGlints: 0 },
      volume: 0.45,
    },
    clothPads: {
      about: 'Four broad linen cloth pads hanging from a slim wooden drying bar and swinging gently without beads, dust or glints.',
      colors: ['#e5dccb', '#9e886f', '#f4eee2'],
      speed: 0.85,
      stretch: [1.18, 0.88],
      params: { stepRate: 2, strandCount: 4, bobHeight: 0.08, fringeWidth: 2.55, tasselLength: 0.78, swayAmp: 0.44, dustMotes: 0, sunGlints: 0 },
      parts: {
        tasselKnots: { off: true },
        girthStrap: { colors: ['#7c5c3e', '#4b3421', '#9c7b58'], stretch: [1.04, 0.55], offset: [0, 0.14] },
        tasselStrands: { size: 1.55 },
      },
      volume: 0.4,
    },
    fabricStraps: {
      about: 'Four long, slim woven cloth straps swinging freely in a wide pendulum motion with no saddle band or beads.',
      colors: ['#d6b384', '#7e5c37', '#f0dec2'],
      speed: 1.1,
      stretch: [0.8, 1.38],
      params: { stepRate: 3, strandCount: 4, bobHeight: 0.12, fringeWidth: 1.95, tasselLength: 1.45, swayAmp: 0.58, dustMotes: 0, sunGlints: 0 },
      parts: {
        girthStrap: { off: true },
        tasselKnots: { off: true },
        tasselStrands: { size: 0.92 },
      },
      volume: 0.5,
    },
    arenaBanner: {
      about: 'A broad crimson-and-gold stadium banner with woven diamond trim and short golden fringe bobbing smoothly in rhythm.',
      colors: ['#d92b2b', '#6e1118', '#ffd24c', '#fff7d6'],
      speed: 1.05,
      params: { stepRate: 2, strandCount: 9, bobHeight: 0.26, fringeWidth: 2.9, tasselLength: 0.52, swayAmp: 0.12, dustMotes: 0, sunGlints: 12 },
      parts: {
        tasselKnots: { off: true },
        girthStrap: { stretch: [1.05, 1.75], offset: [0, -0.62] },
        tasselStrands: { colors: ['#ffd24c', '#b87414'], size: 0.55, offset: [0, -0.1] },
      },
      volume: 0.65,
    },
    lampshadeTremble: {
      about: 'Nine gold tassels tremble in short, quick ripples along a curved lampshade rim.',
      colors: ['#efad35', '#a36215', '#ffe18a', '#fff7dc'],
      speed: 1.8,
      params: { stepRate: 4, strandCount: 9, bobHeight: 0.08, fringeWidth: 2.85, tasselLength: 0.78, swayAmp: 0.06, dustMotes: 0, sunGlints: 0 },
      parts: {
        girthStrap: { colors: ['#eabe70', '#96551e', '#ffe9a3'], stretch: [1, 0.68], offset: [0, 0.1] },
        tasselStrands: { size: 1.32 },
      },
      volume: 0,
    },
    hangingCoats: {
      about: 'A row of long blue-grey wool coats with golden tassel drops hanging from a wooden clothes rail and swaying gently.',
      colors: ['#658b9c', '#2c4150', '#ffd257', '#fff6d8'],
      speed: 0.9,
      params: { stepRate: 2, strandCount: 4, bobHeight: 0.12, fringeWidth: 2.35, tasselLength: 1.15, swayAmp: 0.42, dustMotes: 0, sunGlints: 6 },
      parts: {
        girthStrap: { colors: ['#6f4e32', '#3b2616', '#a37b4f'], stretch: [1.06, 0.5], offset: [0, 0.2] },
        tasselStrands: { colors: ['#6f93a6', '#2c4150'], size: 1.45 },
        tasselKnots: { colors: ['#ffd257', '#c48a1e', '#fff6b8'], offset: [0, -1.2], stretch: [1, 1.5] },
      },
      volume: 0.45,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
