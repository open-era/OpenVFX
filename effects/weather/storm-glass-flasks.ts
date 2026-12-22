import { clamp01, defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { camphorFrond, stormFlask } from '../../shapes/weather-storm-glass-flasks.ts';

type Params =
  | 'frondCount'
  | 'growthRate'
  | 'branchSpread'
  | 'flaskScale'
  | 'liquidLevel'
  | 'crystalGlow'
  | 'specks'
  | 'glints';

// Total duration of one storm-glass camphor crystallization play, in seconds.
const DURATION = 1.85;
const DOWN = -Math.PI / 2;

/** Shared builder for both normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const fronds = Math.round(fx.p.frondCount);
  const growRate = fx.p.growthRate;
  const spread = fx.p.branchSpread;
  const fScale = fx.p.flaskScale * k;
  const liq = fx.p.liquidLevel;
  const cGlow = fx.p.crystalGlow;
  const speckCount = fx.p.specks;
  const glintCount = fx.p.glints;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const chunkDiv = 1 / Math.sqrt(chunk);

  // Quad half-size of the sealed maritime storm flask.
  const flaskQuad = 1.42 * fScale;

  // ---- 1. Sealed maritime storm glass flask with clear tinted liquid & curved window reflection
  const flaskOpen = (u: number): number => {
    if (u < 0.09) return 0.34 + 0.66 * ease.outBack(u / 0.09);
    if (u > 0.78) {
      const s = 1 - ease.in(clamp01((u - 0.78) / 0.18));
      return flat && s < 0.36 ? 0 : Math.max(0, s);
    }
    return 1;
  };
  fx.shape(stormFlask, {
    name: 'flask',
    at: 0,
    dur: 1.68,
    pos: [0, 0],
    size: flaskQuad,
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: soft ? 0.5 : 0,
    alpha: flat ? 1 : fade(0.07, 0.22),
    p: {
      liquid: liq,
      glow: cGlow,
      open: flaskOpen,
    },
  });

  if (soft) {
    fx.shape(glow, {
      name: 'flask',
      at: 0.05,
      dur: 1.5,
      pos: [0, -0.14 * flaskQuad],
      size: [0.92 * flaskQuad, 0.98 * flaskQuad],
      color: 'accent',
      color2: 'core',
      alpha: (u) => (0.18 + 0.2 * Math.min(1.6, cGlow)) * fade(0.14, 0.34)(u),
      glow: 1,
      p: { power: 1.75 },
    });
  }

  // ---- 2. Branch-by-branch unfurling camphor crystal fern fronds filling the lower half of the flask
  const frondThickUv = pix ? 0.068 : Math.max(0.034, Math.min(0.058, 0.038 * Math.min(1.18, Math.sqrt(chunk))));
  const baseDrop = -0.35 * flaskQuad;
  const maxGrowDur = clamp01(0.58 / Math.max(0.5, growRate));
  const frondOpen = (u: number): number => {
    if (u < 0.08) return 0.34 + 0.66 * ease.out(u / 0.08);
    if (u > 0.76) {
      const s = 1 - ease.in(clamp01((u - 0.76) / 0.2));
      return flat && s < 0.36 ? 0 : Math.max(0, s);
    }
    return 1;
  };

  for (let i = 0; i < fronds; i++) {
    const frac = fronds > 1 ? i / (fronds - 1) : 0.5;
    const centered = frac * 2 - 1; // -1..+1 across lower flask curve
    const centerBias = 1 - Math.abs(centered);
    const startAt = 0.12 + Math.abs(centered) * 0.14 + (i % 2) * 0.03;
    const dur = Math.min(1.52 - startAt, 1.38);
    const frondSize = ((pix ? 0.35 : 0.31) + 0.13 * centerBias) * flaskQuad;
    const fxX = centered * 0.19 * flaskQuad;
    const fxY = baseDrop + (0.16 + 0.08 * centerBias) * flaskQuad;
    const tilt = -centered * (0.36 + 0.08 * Math.min(1.4, spread));

    fx.shape(camphorFrond, {
      name: 'fronds',
      at: startAt,
      dur,
      pos: [fxX, fxY],
      size: frondSize,
      rot: calm ? tilt : (u) => tilt + 0.042 * Math.sin(u * TAU * 1.5 + i),
      color: i % 2 === 0 ? 'accent' : 'primary',
      color2: i % 2 === 0 ? 'primary' : 'accent',
      color3: 'core',
      glow: soft ? 0.54 : 0,
      alpha: flat ? 1 : fade(0.06, 0.24),
      p: {
        grow: (u) => ease.outCubic(clamp01(u / Math.max(0.18, maxGrowDur))),
        spread,
        thick: frondThickUv,
        glow: cGlow,
        open: frondOpen,
      },
    });
  }

  // ---- 3. Lacy crystal frost veins climbing the curved inner walls of the storm flask
  const veinW = (0.042 + 0.015 * Math.min(1.6, cGlow)) * fScale * (pix ? 0.94 : Math.min(1.12, Math.sqrt(chunk)));
  for (let side = -1; side <= 1; side += 2) {
    fx.ribbon({
      name: 'veins',
      at: 0.22 + (side > 0 ? 0.05 : 0),
      dur: 1.18,
      segments: 28,
      path: (s, u) => {
        const climb = ease.outCubic(clamp01(u / Math.max(0.24, maxGrowDur * 0.9)));
        const y = (-0.64 + (0.68 + 0.22 * liq) * s * climb) * flaskQuad;
        const wallR = (0.34 - 0.12 * s * s) * flaskQuad;
        const flutter = 0.035 * spread * flaskQuad * Math.sin(s * 3.5 * Math.PI - u * (calm ? 1.5 : 3.5));
        return [side * (wallR - Math.abs(flutter) * 0.5) + flutter * 0.4, y];
      },
      head: (u) => ease.outCubic(clamp01(u / Math.max(0.22, maxGrowDur * 0.85))),
      tail: (u) => ease.inCubic(clamp01((u - 0.42) / 0.58)),
      width: flat
        ? keys([0, veinW * 0.48], [0.22, veinW], [0.7, veinW * 0.54], [0.85, 0], [1, 0])
        : keys([0, veinW * 0.42], [0.22, veinW], [0.74, veinW * 0.5], [0.95, 0], [1, 0]),
      taper: (s) => Math.sin(clamp01(s) * Math.PI) ** 0.62,
      color: side < 0 ? ['accent', 'core', 'accent'] : ['accent', 'primary', 'core'],
      alpha: flat ? keys([0, 1], [0.84, 1], [0.86, 0]) : fade(0.08, 0.24),
      glow: soft ? 0.84 : 0,
    });
  }

  // ---- 4. Barometric pressure-drop chill ring pulsing delicately outward when the crystal fern canopy locks in
  const chillAt = Math.min(0.62, 0.28 + 0.34 / Math.max(0.5, growRate));
  fx.shape(ring, {
    name: 'chill',
    at: chillAt,
    dur: 0.64,
    pos: [0, -0.14 * flaskQuad],
    size: (u) => {
      const s = (0.46 + 0.78 * ease.outCubic(u)) * flaskQuad;
      return flat && u > 0.76 ? 0 : s;
    },
    color: 'accent',
    color2: 'core',
    alpha: flat ? keys([0, 1], [0.68, 1], [0.78, 0]) : (u) => 0.78 * fade(0.1, 0.48)(u),
    glow: soft ? 0.78 : 0,
    p: { width: keys([0, 0.13], [0.28, 0.085], [0.7, 0.048], [0.84, 0]) },
  });

  // ---- 5. White camphor seed specks drifting gently downward through the liquid (real downward gravity!)
  if (speckCount >= 1) {
    const liqTopY = (-0.42 + 0.72 * liq) * flaskQuad;
    fx.sprites({
      name: 'specks',
      at: 0.03,
      emit: 0.54,
      count: Math.max(3, Math.round(speckCount * n)),
      sprite: 'mote',
      life: [0.52, 0.92],
      from: { shape: 'box', w: 0.54 * flaskQuad, h: 0.32 * flaskQuad, at: [0, liqTopY - 0.14 * flaskQuad] },
      dir: DOWN,
      spread: 0.85,
      speed: calm ? [0.16 * k, 0.44 * k] : [0.24 * k, 0.68 * k],
      drag: 2.1,
      gravity: (calm ? 1.4 : 2.8) * k,
      size: [0.044 * chunkDiv, 0.082 * chunkDiv],
      sizeOver: flat
        ? keys([0, 0.65], [0.18, 1], [0.72, 0.76], [1, 0])
        : keys([0, 0.42], [0.2, 1], [0.76, 0.75], [1, 0.14]),
      alphaOver: flat ? undefined : fade(0.08, 0.35),
      wobble: calm ? undefined : { amp: 0.09, freq: 1.8 },
      color: ['core', 'primary', 'secondary'],
      glow: 0.85,
    });
  }

  // ---- 6. Window-lit crystal tip glints & buoyant frost sparkles rising inside the chamber
  if (glintCount >= 1) {
    fx.sprites({
      name: 'glints',
      at: 0.32,
      emit: 0.56,
      count: Math.max(3, Math.round(glintCount * n)),
      sprite: 'spark',
      life: [0.34, 0.62],
      from: { shape: 'ring', r: 0.34 * flaskQuad, at: [0, -0.18 * flaskQuad] },
      dir: Math.PI * 0.5,
      spread: 2.0,
      speed: calm ? [0.35 * k, 0.8 * k] : [0.55 * k, 1.35 * k],
      drag: 2.4,
      gravity: (calm ? -0.9 : -1.8) * k,
      size: [0.038 * chunkDiv, 0.072 * chunkDiv],
      aspect: [1.5, 2.6],
      sizeOver: flat ? keys([0, 0.65], [0.16, 1], [0.7, 0.7], [1, 0]) : fall(0.32),
      alphaOver: flat ? undefined : fade(0.06, 0.36),
      color: ['accent', 'core', 'accent'],
      glow: 1,
    });
  }

  // ---- 7. Inner barometric crystal light, crystallization audio cues & gentle pulse feel
  fx.light({
    name: 'light',
    at: 0.06,
    dur: 1.56,
    pos: [0, -0.14 * flaskQuad],
    color: 'accent',
    radius: (1.5 + 1.4 * fScale) * k,
    intensity: keys([0, 0.2], [0.38, 1.15 * Math.min(1.5, cGlow)], [0.68, 0.95], [1, 0]),
  });

  fx.feel(calm ? { at: chillAt, hitstop: 14 } : { at: chillAt, shake: 0.06, zoom: 0.016 });
  fx.sound('pop', { at: 0.14, volume: 0.3, pitch: 1.35 });
  fx.sound('sparkle', { at: chillAt, volume: 0.46, pitch: 1.4 });
  fx.sound('whoosh', { at: chillAt + 0.04, volume: 0.36, pitch: 0.9 });
}

export default defineEffect({
  id: 'weather.storm-glass-flasks',
  title: 'Storm Glass Flasks',
  category: 'weather',
  kind: 'growth',
  objects: ['flask'],
  source: 'storm-glass-flasks/camphor-fern-unfurl',
  use: 'White camphor specks drift through the clear liquid of a sealed storm flask and unfold branch by branch into lacy crystalline fern fronds that signal an approaching squall.',
  find: {
    en: [
      'storm glass',
      'camphor fern',
      'weather flask',
      'crystal fronds',
      'barometer bottle',
      'frost bloom',
      'fitzroy glass',
      'crystal growth',
      'squall forecast',
    ],
    zh: ['风暴瓶', '樟脑结晶', '天气瓶', '冰晶蕨叶', '气压瓶', '晶体生长'],
  },
  events: ['weather.thunder', 'spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  // At flaskScale 1.58 + branchSpread 1.55 the flask and expanding chill ring reach ~2.65 units.
  extentMax: 2.85,
  elemental: true,
  params: {
    frondCount: {
      default: 5,
      min: 3,
      max: 7,
      about: 'Number of crystalline camphor fern fronds unfurling across the lower half of the storm flask; rounded to a whole number.',
    },
    growthRate: {
      default: 1.0,
      min: 0.5,
      max: 1.8,
      about: 'How rapidly each camphor frond unfolds branch by branch from its settled seed speck.',
    },
    branchSpread: {
      default: 1.0,
      min: 0.45,
      max: 1.55,
      about: 'Lateral reach and fan angle of the branching fern pinnae along each camphor crystal frond.',
    },
    flaskScale: {
      default: 1.15,
      min: 0.72,
      max: 1.58,
      about: 'Overall size of the sealed storm glass flask and its inner crystal chamber, in units.',
    },
    liquidLevel: {
      default: 0.62,
      min: 0.35,
      max: 0.85,
      about: 'Height of the clear camphor weather liquid resting inside the glass flask, as a fraction of the bulb.',
    },
    crystalGlow: {
      default: 1.0,
      min: 0.3,
      max: 1.8,
      about: 'Brightness of the window-lit specular highlights along the flask wall and unfurling fern tips.',
    },
    specks: {
      default: 22,
      min: 0,
      max: 46,
      about: 'White camphor seed specks drifting down through the liquid to seed the fronds; 0 for none.',
    },
    glints: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Crystalline tip glints and barometric frost sparkles twinkling across the blooming ferns; 0 for none.',
    },
  },
  variants: {
    galeWarning: {
      about: 'Full seven-frond storm forecast: vivid cyan-violet glass, wide rapid crystal branches, high meniscus and intense frost glints.',
      colors: ['#4ee8ff', '#28367a', '#c46bff', '#f5feff'],
      speed: 1.18,
      params: { frondCount: 7, growthRate: 1.6, branchSpread: 1.42, liquidLevel: 0.8, crystalGlow: 1.55, glints: 28 },
    },
    amberApothecary: {
      about: 'Warm study-lamp storm flask: honey-gold and bronze liquid, slow delicate frond growth, heavy settling camphor snow and no chill ring.',
      colors: ['#ffca62', '#6b4222', '#ff8243', '#fffbe8'],
      speed: 0.82,
      params: { frondCount: 4, growthRate: 0.65, branchSpread: 0.85, specks: 42, glints: 8 },
      parts: { chill: { off: true } },
    },
    glacialSquall: {
      about: 'Crisp arctic frost bottle: icy pale-blue crystal spires, narrow upright branches, brilliant specular glow and zero drifting specks.',
      colors: ['#9be4ff', '#2a5678', '#52ffc8', '#ffffff'],
      params: { frondCount: 6, branchSpread: 0.58, crystalGlow: 1.72, flaskScale: 1.32, glints: 24 },
      parts: { specks: { off: true } },
    },
    pocketVial: {
      about: 'Compact maritime desk vial: small scale, brisk crystallization, three stout fronds and soft barometric shimmer.',
      scale: 0.78,
      speed: 1.12,
      params: { flaskScale: 0.82, frondCount: 3, growthRate: 1.35, liquidLevel: 0.5, specks: 12, glints: 8 },
    },
    capsuleFrost: {
      about: 'Cryogenic frost creeping up the inner wall of a tall sealed glass capsule with crisp icy crystal veins and pale-blue glow.',
      colors: ['#5eb8e6', '#14334d', '#aef2ff', '#ffffff'],
      speed: 0.8,
      stretch: [0.84, 1.16],
      params: { frondCount: 5, growthRate: 0.72, branchSpread: 0.56, flaskScale: 1.24, liquidLevel: 0.85, crystalGlow: 1.55, glints: 14 },
      parts: {
        chill: { off: true },
        specks: { off: true },
        veins: { size: 1.6, brightness: 1.3 },
        fronds: { size: 0.9, brightness: 1.15 },
      },
    },
    honeyCrystalHalo: {
      about: 'A pale halo expands around tiny branching crystals in a flask of golden honey.',
      colors: ['#ffbc32', '#9d4008', '#fff4b5', '#fffff4'],
      speed: 0.78,
      params: { flaskScale: 1.4, liquidLevel: 0.85, frondCount: 3, growthRate: 1.35, branchSpread: 0.76, crystalGlow: 0.7, specks: 10, glints: 24 },
      parts: {
        flask: { colors: ['#ffac13', '#a74304', '#e37b03', '#ffeda7'] },
        veins: { off: true },
        fronds: { colors: ['#fffad6', '#d29b49', '#d4faff', '#ffffff'], size: 0.68, brightness: 1.25 },
        chill: { colors: ['#fff2bf', '#ffb437', '#b7f3ff', '#ffffff'], size: 0.39, speed: 0.72, brightness: 1.6 },
        glints: { size: 1.04, speed: 0.68 },
      },
    },
    trappedEmbers: {
      about: 'Fiery orange-gold embers drifting and rising inside a dark smoked-glass jar with warm inner glow and no frost fronds.',
      colors: ['#ff5e14', '#b8250a', '#ffaa2b', '#fff5cc'],
      speed: 0.88,
      params: { flaskScale: 1.38, liquidLevel: 0.74, crystalGlow: 1.35, specks: 46, glints: 32 },
      parts: {
        flask: { colors: ['#8ea0b2', '#221514', '#ff5e14', '#ffd899'] },
        fronds: { off: true },
        veins: { off: true },
        chill: { off: true },
        specks: { size: 1.45, brightness: 1.25 },
        glints: { size: 1.2, speed: 1.05 },
      },
    },
    settlingSpecks: {
      about: 'Tiny pale specks settle slowly through blue liquid in a clear glass flask.',
      colors: ['#5088a8', '#102e46', '#396681', '#e3faff'],
      scale: 1.14,
      speed: 0.62,
      params: { flaskScale: 1.12, liquidLevel: 0.64, crystalGlow: 0.4, specks: 42, glints: 0 },
      parts: {
        fronds: { off: true },
        veins: { off: true },
        chill: { off: true },
        light: { off: true },
        specks: { colors: ['#fff2c9', '#f1cc87', '#ffedc2', '#fffffa'], size: 0.85, brightness: 1.25 },
      },
    },
    colorfulMold: {
      about: 'Colourful fuzzy mould patches bloom and creep up the inner walls of a murky jar while pale spores drift through the liquid.',
      colors: ['#8fdc32', '#3a2a26', '#c44dff', '#f8ffb0'],
      speed: 0.72,
      stretch: [1.12, 0.94],
      params: { flaskScale: 1.34, frondCount: 7, growthRate: 0.78, branchSpread: 1.45, liquidLevel: 0.78, crystalGlow: 0.55, specks: 46, glints: 8 },
      parts: {
        flask: { colors: ['#7aa84a', '#3d2f1c', '#8fbf4c', '#eef7a8'] },
        fronds: { colors: ['#38d41c', '#8a1cf0', '#e81a8a', '#ffffff'], size: 1.24, brightness: 0.9 },
        veins: { colors: ['#00c8a0', '#c020ff', '#2aa8ff', '#ffffff'], size: 1.42, brightness: 0.95 },
        chill: { off: true },
        specks: { colors: ['#fff07e', '#ff9cf0', '#b0ff88', '#ffffff'], size: 1.22, brightness: 1.15 },
        glints: { colors: ['#ff8de8', '#e8ff78', '#fff7c4', '#ffffff'], size: 0.95, speed: 0.8 },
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
