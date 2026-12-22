import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { gustDraft, oakSpool } from '../../shapes/weather-gust-spool-winding.ts';

type Params =
  | 'skeinThickness'
  | 'glowStrength'
  | 'windCatch'
  | 'turnRate'
  | 'spoolScale'
  | 'strandCount'
  | 'strandWidth'
  | 'motes';

// Two seconds: exact whole frames in both toon (30 at 15 fps) and pixel (24 at 12 fps), so loops close cleanly.
const PERIOD = 2;
const OPEN = 0.36;
const RELEASE = 0.66;

/** Clean closing shrink curve reaching 0 well before RELEASE ends, preventing flat-theme ghosts. */
function closeBody(flat: boolean): (e: number) => number {
  return (e) => {
    if (e < 0.12) return 1 + 0.05 * ease.out(e / 0.12);
    const t = clamp01((e - 0.12) / 0.66);
    const v = 1.05 * (1 - ease.in(t));
    return flat && v < 0.22 ? 0 : v;
  };
}

/** Shared builder for both normal and reduced-motion (`calm = true`) versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const skein = fx.p.skeinThickness;
  const glow = fx.p.glowStrength;
  const catchAmt = fx.p.windCatch;
  const rate = Math.round(fx.p.turnRate);
  const S = fx.p.spoolScale;
  const strands = Math.round(fx.p.strandCount);
  const sWidth = fx.p.strandWidth;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const lightBg = fx.look.backdrop === 'light' ? 1 : 0;

  const baseAngle = fx.rand.next() * TAU;
  const cycles = calm ? 0 : rate;
  const introPhase = (u: number): number => (u - 1) * cycles * (OPEN / PERIOD);
  const introAlpha = flat ? 1 : fade(0.18, 0);

  const spoolQuad = S * 1.24;
  const draftQuad = S * (1.06 + 0.56 * catchAmt);
  const draftRadius = Math.min(0.76, 0.54 + 0.14 * catchAmt);
  const draftWidth = Math.min(0.088, (0.032 + 0.022 * sWidth) * (flat ? chunk * 0.92 : 1));

  const bodyClose = closeBody(flat);
  const softCloseAlpha = keys([0, 1], [0.52, 1], [0.78, 0]);
  const bodyCloseSpec = flat ? { size: bodyClose } : { size: bodyClose, alpha: softCloseAlpha };

  const draftCloseSize = (e: number): number => {
    const t = clamp01(e / 0.50);
    const v = 1 - ease.in(t);
    return flat && v < 0.22 ? 0 : v;
  };
  const draftCloseSpec = flat
    ? { size: draftCloseSize }
    : { size: draftCloseSize, alpha: keys([0, 1], [0.24, 1], [0.50, 0]) };

  const ribbonCloseSize = (e: number): number => {
    const t = clamp01(e / 0.34);
    const v = 1 - ease.in(t);
    return flat && v < 0.26 ? 0 : v;
  };
  const ribbonCloseAlpha = (e: number): number => (e < 0.34 ? (flat ? 1 : 1 - e / 0.34) : 0);

  const shrinkSprites = { size: keys([0, 1], [0.35, 0]) };
  const moteSizeOver = pix
    ? keys([0, 0.45], [0.2, 1], [0.74, 0.72], [1, 0])
    : flat
      ? keys([0, 0.35], [0.2, 1], [0.74, 0.55], [0.75, 0])
      : keys([0, 0.25], [0.18, 1], [1, 0.18]);
  const moteAlphaOver = flat ? undefined : fade(0.08, 0.30);

  // =========================================================================
  // 1. OPENING (loop: false, 0..OPEN): oak spool lands on bench & catches first draft
  // =========================================================================

  fx.shape(gustDraft, {
    name: 'windCatch', loop: false, dur: OPEN,
    size: (u) => draftQuad * (0.28 + 0.72 * ease.outCubic(u)),
    color: 'accent', color2: 'primary', color3: 'core', glow: soft ? 0.45 * Math.min(glow, 1.5) : 0,
    alpha: introAlpha,
    p: { radius: draftRadius, width: draftWidth, cycles: 0, phase: introPhase, glow, lightBg },
  });

  fx.shape(oakSpool, {
    name: 'spool', loop: false, dur: OPEN,
    size: (u) => spoolQuad * (0.24 + 0.76 * ease.outBack(u)),
    rot: (u) => -0.14 * (1 - ease.outCubic(u)),
    color: 'secondary', color2: 'primary', color3: 'core', glow: soft ? 0.22 * Math.min(glow, 1.5) : 0,
    alpha: introAlpha,
    p: { skein, glow, cycles: 0, phase: introPhase, lightBg },
  });

  if (fx.p.motes > 0) {
    fx.sprites({
      name: 'motes', loop: false, sprite: 'mote', count: (fx.p.motes / 16) * 8 * k, emit: 0.14, life: [0.28, 0.44],
      from: { shape: 'ring', r: S * 0.65 }, dir: Math.PI / 2, spread: 1.6,
      speed: [0.8 * S, 1.6 * S], gravity: 3.4, drag: 0.9,
      size: [0.052 * Math.sqrt(S), 0.088 * Math.sqrt(S)], sizeOver: moteSizeOver, alphaOver: moteAlphaOver,
      color: ['core', 'accent', 'primary'], glow: 0.75,
    });
  }

  fx.light({
    name: 'light', loop: false, dur: OPEN, color: 'primary',
    intensity: ramp(0.15, 0.65 * Math.min(glow, 1.6), ease.out), radius: S * 2.5,
  });

  // =========================================================================
  // 2. HELD STATE (at: OPEN, seamless 2 s loop)
  // =========================================================================

  // Swirling twin workshop breeze arcs drawing loose air around the oak spool!
  fx.shape(gustDraft, {
    name: 'windCatch', at: OPEN, size: draftQuad,
    color: 'accent', color2: 'primary', color3: 'core', glow: soft ? 0.45 * Math.min(glow, 1.5) : 0,
    p: { radius: draftRadius, width: draftWidth, cycles, phase: 0, glow, lightBg },
    close: draftCloseSpec,
  });

  // Turned oak spool with grain-textured flanges, plump tightening air skein & sweeping silver sheen!
  fx.shape(oakSpool, {
    name: 'spool', at: OPEN, size: spoolQuad,
    rot: (u) => (calm ? -0.04 : -0.04 + 0.055 * Math.sin(u * TAU * Math.min(rate, 2))),
    color: 'secondary', color2: 'primary', color3: 'core', glow: soft ? 0.22 * Math.min(glow, 1.5) : 0,
    p: { skein, glow, cycles, phase: 0, lightBg },
    close: bodyCloseSpec,
  });

  // Luminous gust strands catching the breeze from around the bench and winding tightly onto the skein waist!
  for (let i = 0; i < strands; i += 1) {
    const startAngle = baseAngle + (i / strands) * TAU;
    const yBand = strands > 1 ? ((i / (strands - 1)) - 0.5) * 0.44 * S : 0;
    const outerR = S * (0.88 + 0.64 * catchAmt);
    const waistR = S * (0.28 + 0.14 * skein);
    const makeStrand = (s: number, u: number): Vec2 => {
      // s = 0 outer loose gust tip -> s = 1 pulled taut onto the spinning skein waist!
      const spin = calm ? 0 : u * TAU * Math.min(rate, 2);
      const tight = 0.90 + 0.10 * Math.sin(spin + i * 1.4);
      const sweep = startAngle + spin + s * 2.65;
      const rad = (outerR * (1 - s) * (1 - s * 0.26) + waistR * s) * tight;
      const flutter = (calm ? 0.05 : 0.18 * Math.sin(spin * 2 + s * 5.0 + i * 1.7)) * (1 - s) * S;
      const x = Math.cos(sweep) * rad;
      const y = Math.sin(sweep) * rad * 0.62 + yBand * s + flutter;
      return [x, y];
    };
    const ribbonW = S * (0.075 + 0.095 * sWidth) * (0.85 + 0.15 * skein);
    const strandTaper = (s: number): number => {
      const lead = Math.sin(Math.min(1, s * 1.02) * Math.PI) ** 0.55;
      return lead * (0.55 + 0.55 * s);
    };
    fx.ribbon({
      name: 'strands', at: OPEN, dur: PERIOD, path: makeStrand,
      width: ribbonW,
      taper: strandTaper,
      color: i % 2 === 0 ? ['accent', 'accent', 'core'] : ['primary', 'accent', 'core'],
      alpha: flat ? 1 : 0.88, glow: soft ? 0.55 * Math.min(glow, 1.5) : 0, segments: 22,
      close: { size: ribbonCloseSize, alpha: ribbonCloseAlpha },
    });
  }

  const heldRingClose = flat
    ? { size: (e: number) => (e < 0.22 ? 1 - ease.in(e / 0.22) : 0) }
    : { alpha: keys([0, 1], [0.24, 0]) };
  // Silver tension-tightening pulse rings gliding off the skein waist on each full winding turn!
  const ringDur = PERIOD / Math.max(1, rate);
  if (calm) {
    if (flat) {
      fx.shape(solidRing, {
        name: 'sheenRings', at: OPEN, size: S * 1.08,
        color: 'accent', color2: 'core', glow: 0,
        p: { radius: 0.72, width: 0.055 * chunk }, close: heldRingClose,
      });
    } else {
      fx.shape(ring, {
        name: 'sheenRings', at: OPEN, size: S * 1.08,
        color: 'accent', color2: 'core', glow: 0.65 * Math.min(glow, 1.5), alpha: 0.5,
        p: { radius: 0.72, width: 0.055, bloom: 0.65 }, close: heldRingClose,
      });
    }
  } else if (flat) {
    fx.shape(solidRing, {
      name: 'sheenRings', at: OPEN, dur: ringDur, size: S * 1.14,
      color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.30, 0.86, ease.out), width: keys([0, 0.075 * chunk], [0.64, 0.03 * chunk], [0.80, 0]) },
      close: heldRingClose,
    });
  } else {
    fx.shape(ring, {
      name: 'sheenRings', at: OPEN, dur: ringDur, size: S * 1.14,
      color: 'accent', color2: 'core', glow: 0.75 * Math.min(glow, 1.5),
      alpha: keys([0, 0], [0.16, 0.65], [0.90, 0]),
      p: { radius: ramp(0.30, 0.86, ease.out), width: ramp(0.085, 0.02, ease.out), bloom: 0.75 },
      close: heldRingClose,
    });
  }

  // Falling workshop oak dust (positive gravity) + buoyant caught wind sparks (negative gravity).
  if (fx.p.motes > 0) {
    const moteRate = fx.p.motes * fx.intensity;
    fx.sprites({
      name: 'motes', at: OPEN, sprite: 'mote', rate: moteRate * 0.55, life: [0.36, 0.54],
      from: { shape: 'ring', r: S * 0.55 },
      dir: Math.PI / 2, spread: calm ? 0.45 : 1.5, speed: [0.75 * S, 1.55 * S], gravity: 3.6, drag: 0.8,
      size: [0.052 * Math.sqrt(S), 0.092 * Math.sqrt(S)], sizeOver: moteSizeOver, alphaOver: moteAlphaOver,
      color: ['core', 'accent', 'secondary'], glow: 0.78, close: shrinkSprites,
    });
    fx.sprites({
      name: 'motes', at: OPEN, sprite: 'spark', rate: moteRate * 0.45, life: [0.60, 0.95],
      from: { shape: 'disc', r: S * (0.65 + 0.35 * catchAmt) },
      dir: Math.PI / 2, spread: calm ? 0.25 : 0.9, speed: [0.25 * S, 0.65 * S], gravity: -1.15, drag: 0.45,
      wobble: calm ? undefined : { amp: 0.14, freq: 1.5 },
      size: [0.048 * Math.sqrt(S), 0.086 * Math.sqrt(S)], aspect: [1.15, 1.85],
      sizeOver: moteSizeOver, alphaOver: moteAlphaOver,
      color: ['core', 'primary', 'accent'], glow: 0.85, close: shrinkSprites,
    });
  }

  fx.light({
    name: 'light', at: OPEN, color: 'primary',
    intensity: (u) => (0.52 + (calm ? 0 : 0.24 * Math.sin(u * TAU * cycles))) * Math.min(glow, 1.6),
    radius: S * 2.6, close: { alpha: keys([0, 1], [0.76, 0]) },
  });

  // =========================================================================
  // 3. ENDING (when: 'stop', 0..RELEASE): unspooling release ring & final burst of motes
  // =========================================================================

  if (flat) {
    fx.shape(solidRing, {
      name: 'sheenRings', when: 'stop', dur: RELEASE * 0.78, size: S * 1.22,
      color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.32, 0.88, ease.outCubic), width: keys([0, 0.08 * chunk], [0.62, 0.03 * chunk], [0.78, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'sheenRings', when: 'stop', dur: RELEASE * 0.78, size: S * 1.22,
      color: 'accent', color2: 'core', glow: 0.75 * Math.min(glow, 1.5), alpha: keys([0, 0.7], [0.72, 0.18], [1, 0]),
      p: { radius: ramp(0.32, 0.88, ease.outCubic), width: ramp(0.088, 0.02, ease.out), bloom: 0.75 },
    });
  }

  if (fx.p.motes > 0) {
    fx.sprites({
      name: 'motes', when: 'stop', sprite: 'mote', count: (fx.p.motes / 16) * 7 * k, emit: 0.08, life: [0.22, 0.34],
      from: { shape: 'ring', r: S * 0.55 }, dir: Math.PI / 2, spread: 1.6,
      speed: [0.9 * S, 1.75 * S], gravity: 3.6, drag: 0.85,
      size: [0.052 * Math.sqrt(S), 0.088 * Math.sqrt(S)],
      sizeOver: keys([0, 1], [0.66, 0.82], [1, 0]), alphaOver: flat ? undefined : fade(0.05, 0),
      color: ['core', 'accent'], glow: 0.8,
    });
  }

  fx.feel({ at: 0, shake: 0.035, zoom: 0.01 });
  fx.sound('whoosh', { at: 0.04, volume: 0.44, pitch: 1.05 });
  fx.sound('portal', { loop: true, volume: 0.28, pitch: 1.15 });
  fx.sound('whoosh', { when: 'stop', volume: 0.42, pitch: 0.82 });
}

export default defineEffect({
  id: 'weather.gust-spool-winding',
  title: 'Gust Spool Winding',
  category: 'weather',
  kind: 'orbit',
  objects: ['spool'],
  source: 'gust-spool-winding/oak-spool-skein-hank',
  use: 'A carved oak spool on a workbench winds loose gusts into a plump luminous skein while silver sheen glides along its wood grain; place on a crafting bench, wind shrine or charging spell and stop when loosed.',
  find: {
    en: ['gust spool', 'wind spool', 'oak spool', 'air skein', 'winding wind', 'breeze hank', 'weather craft', 'bobbin wind'],
    zh: ['风线轴', '橡木线轴', '风缕缠绕', '微风线圈', '天气工坊', '银光木纹'],
  },
  events: ['charge.gather', 'absorb', 'buff.speed'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.25,
  center: [0, 0],
  extentMax: 4.5,
  elemental: true,
  params: {
    skeinThickness: {
      default: 1.0, min: 0.35, max: 1.85,
      about: 'Plumpness and bulge of the wound air skein wrapped tightly around the oak spool waist.',
    },
    glowStrength: {
      default: 1.0, min: 0.3, max: 2.0,
      about: 'Brightness of the silver sheen sweeping along the oak grain and the glowing wound strands.',
    },
    windCatch: {
      default: 1.0, min: 0.4, max: 1.8,
      about: 'Reach and sweep of loose workshop gusts curling inward to wrap around the spool.',
    },
    turnRate: {
      default: 2, min: 1, max: 4,
      about: 'Full winding turns and silver-sheen sweeps per 2 s loop; rounded to a whole number.',
    },
    spoolScale: {
      default: 1.32, min: 0.74, max: 1.85,
      about: 'Size of the carved oak spool and wound air hank on the workbench, in units.',
    },
    strandCount: {
      default: 3, min: 2, max: 5,
      about: 'Number of luminous gust ribbons coiling onto the spool waist; rounded to a whole number.',
    },
    strandWidth: {
      default: 1.0, min: 0.4, max: 1.8,
      about: 'Thickness of the winding air ribbons and swirling wind-catch draft arcs.',
    },
    motes: {
      default: 16, min: 0, max: 36,
      about: 'Falling oak-dust specks and buoyant caught wind sparks per second; 0 for none.',
    },
  },
  variants: {
    silverOak: {
      about: 'Pale silver-mist air skein wound slowly around warm workshop oak with bright sweeping sheen.',
      colors: ['#cfd8e3', '#8c5a32', '#f0f7ff'],
      speed: 0.85,
      params: { skeinThickness: 1.25, glowStrength: 1.45, turnRate: 1, motes: 12 },
    },
    galeSpool: {
      about: 'Stormy cyan-and-gold gale howling fast onto a wide spool with five thick strands and dense sparks.',
      colors: ['#38bdf8', '#334155', '#fde047'],
      speed: 1.3,
      params: { turnRate: 4, windCatch: 1.65, strandCount: 5, strandWidth: 1.35, motes: 32 },
    },
    hearthAmber: {
      about: 'Cozy golden lamplight breeze wound plump around dark mahogany timber with rich warm sheen.',
      colors: ['#fbbf24', '#6b3416', '#fff3b0'],
      params: { skeinThickness: 1.65, glowStrength: 1.75, turnRate: 2, spoolScale: 1.45, motes: 18 },
    },
    thimbleBobbin: {
      about: 'Tiny miniature workshop bobbin spinning softly in mint breeze with slender thread and zero motes.',
      colors: ['#6ee7b7', '#5c4033', '#d1fae5'],
      params: { spoolScale: 0.82, skeinThickness: 0.55, strandWidth: 0.55, windCatch: 0.65, motes: 0 },
    },
    floatingSkein: {
      about: 'Pure luminous caught-wind hank spinning in midair with the carved wooden oak spool removed.',
      colors: ['#a78bfa', '#3b82f6', '#f5f3ff'],
      params: { windCatch: 1.45, glowStrength: 1.6, strandCount: 4 },
      parts: { spool: { off: true } },
    },
    strandFade: {
      about: 'Glowing gust strands shine brightest at their loose outer tips and dim through rose to a dusky violet as they wind onto the spool.',
      colors: ['#ffd27a', '#7a4322', '#fff3c9'],
      speed: 0.9,
      params: { glowStrength: 1.5, strandCount: 4, strandWidth: 1.5, windCatch: 1.0, skeinThickness: 1.15 },
      parts: {
        windCatch: { opacity: 0.8, colors: ['#ffb85c', '#8a4a1e', '#ffe6ac'] },
        strands: { colors: [{ at: 0, color: '#fff6e0' }, { at: 0.3, color: '#ffc27a' }, { at: 0.58, color: '#e07a86' }, { at: 0.82, color: '#7a3f7d' }, { at: 1, color: '#2e1740' }] },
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
