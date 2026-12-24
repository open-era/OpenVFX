import { clamp01, defineEffect, ease, fade, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { coatBody, coatCollar, coatShadow, coatSleeve, hookFace } from '../../shapes/hanging-coat-jerks-back.ts';

type Params = 'gust' | 'snap' | 'drape' | 'length' | 'sleeve' | 'flutter' | 'dust' | 'draught' | 'cast';

/** Shape quad half-size and centre height at intensity 1: the coat hangs in space from a wall hook above. */
const HALF = 1.35;
const CY = -0.70;

function wrap01(t: number): number {
  const x = t - Math.floor(t);
  return x < 0 ? x + 1 : x;
}

/**
 * Hem displacement in uv units over one period: the draught pushes the coat out to 0.36, then its abrupt backward
 * jerk runs 0.36..0.455, followed by a rebound and a damped settle that returns it to rest by 1.
 */
function recoil(u: number, G: number, S: number): number {
  if (u < 0.36) return G * ease.inOut(u / 0.36);
  if (u < 0.455) return lerp(G, -S, ease.outCubic((u - 0.36) / 0.095));
  const R = S * 0.24;
  if (u < 0.62) return lerp(-S, R, ease.inOut((u - 0.455) / 0.165));
  const t = clamp01((u - 0.62) / 0.38);
  return R * (1 - ease.smooth(t)) * Math.cos(t * TAU * 1.25);
}

/** How violently the cloth moves at u, 0..1, for flutter, mask softness and the draught wisps. */
function flux(u: number): number {
  const push = 0.35 * Math.sin(Math.PI * clamp01(u / 0.36));
  const jerk = Math.exp(-Math.pow((u - 0.43) / 0.085, 2));
  const rebound = 0.40 * Math.exp(-Math.pow((u - 0.57) / 0.115, 2));
  return clamp01(push + jerk + rebound);
}

function paint(fx: Fx<Params>, calm: boolean): void {
  const { gust, snap, drape, length: coatLen, sleeve, flutter, dust, draught, cast } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const half = HALF * k;
  const cy = CY * k;
  const G = 0.12 + 0.40 * gust;
  const S = 0.16 + 0.54 * snap;
  const seed = fx.rand.angle();
  const swingAt = (u: number): number => (calm ? 0.055 * Math.sin(u * TAU) * (0.6 + 0.4 * gust) : recoil(u, G, S) / 1.12);
  const fluxAt = (u: number): number => (calm ? 0.14 + 0.06 * Math.sin(u * TAU) : flux(u));

  // Standing coat parts shrink shut and fade when the game stops the loop, so nothing lingers as a ghost.
  const close = { size: keys([0, 1], [0.35, 1], [0.80, 0]), alpha: keys([0, 1], [0.40, 1], [0.82, 0]) };
  const zShift = (u: number, lag: number, zBase: number, zMul: number): [number, number, number] => {
    const d = swingAt(wrap01(u - lag));
    return [0, cy, (zBase + zMul * d) * k];
  };

  // ---- 1. Cast shadow on the wall behind the coat (`shadow`), at the wall plane -0.275.
  const shadowSwing = (u: number): number => (calm ? -0.42 : -0.72) * swingAt(wrap01(u - 0.035));
  fx.shape(coatShadow, {
    name: 'shadow', pos: [0, cy, -0.275 * k], facing: 'upright', size: half, close,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: {
      swing: shadowSwing,
      bow: (u) => 0.10 * shadowSwing(u),
      flutter: (u) => (calm ? 0.2 : 0.75) * flutter * fluxAt(wrap01(u - 0.03)),
      phase: (u) => seed + 0.7 + u * TAU * 3,
      spread: drape, len: coatLen,
      blur: (u) => (0.072 - 0.040 * cast) + 0.030 * fluxAt(u),
      strength: 0.28 + 0.72 * cast,
    },
  });

  // ---- 2. Turned wall peg and round backplate on the wall (`hook`): one lathe solid pointing toward the viewer,
  // with the hook face as its explicit flat fallback.
  const hookProfile: [number, number][] = [
    [0, 0], [0.13, 0], [0.13, 0.035], [0.105, 0.055], [0.06, 0.062], [0.05, 0.07],
    [0.047, 0.29], [0.065, 0.31], [0.06, 0.35], [0.03, 0.38], [0, 0.39],
  ];
  fx.mesh({
    name: 'hook', space: 'view', geometry: { kind: 'lathe', profile: hookProfile, segments: 16 },
    size: k, pos: [0, -0.01 * k, -0.31 * k], variation: 0,
    color: 'secondary', color2: 'primary', color3: 'core', rim: 0.55, emissive: 0.12, close,
    fallback: {
      shape: hookFace,
      spec: {
        name: 'hook', pos: [0, -0.01 * k, 0.06 * k], facing: 'upright', size: 0.24 * k, close,
        color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
      },
    },
  });

  // ---- 3. The coat itself (`coat`, `sleeves`, `collar`): upright cloth panels standing at separate depths so the
  // draught push and the backward snap turn the whole garment in space.
  fx.shape(coatBody, {
    name: 'coat', pos: (u) => zShift(u, 0.022, 0.02, 0.40), facing: 'upright', size: half, close,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: {
      part: 0, spread: drape * 1.035, len: coatLen,
      swing: (u) => 0.84 * swingAt(wrap01(u - 0.022)),
      bow: (u) => 0.10 * swingAt(wrap01(u - 0.022)),
      flutter: (u) => (calm ? 0.28 : 1) * flutter * (0.35 + 0.85 * fluxAt(wrap01(u - 0.016))),
      phase: (u) => seed + 1.7 + u * TAU * 3,
    },
  });

  const sleeveLayer = (side: -1 | 1, lag: number, zBase: number, phaseOff: number): void => {
    fx.shape(coatSleeve, {
      name: 'sleeves', pos: (u) => zShift(u, lag, zBase, 0.46), facing: 'upright', size: half, close,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: {
        side, slen: sleeve,
        swing: (u) => 0.88 * swingAt(wrap01(u - lag)),
        bow: (u) => 0.08 * swingAt(wrap01(u - lag)),
        flutter: (u) => (calm ? 0.25 : 1) * flutter * (0.30 + 0.95 * fluxAt(wrap01(u - lag * 0.6))),
        phase: (u) => seed + phaseOff + u * TAU * 3,
        out: (u) => (calm ? 0.25 : 0.22 + 0.55 * fluxAt(wrap01(u - lag))),
      },
    });
  };
  sleeveLayer(-1, 0.030, 0.08, 2.4);
  sleeveLayer(1, 0.012, 0.20, 0.6);

  fx.shape(coatBody, {
    name: 'coat', pos: (u) => zShift(u, 0, 0.12, 0.52), facing: 'upright', size: half, close,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: {
      part: 1, spread: drape, len: coatLen,
      swing: (u) => swingAt(u),
      bow: (u) => 0.12 * swingAt(u),
      flutter: (u) => (calm ? 0.30 : 1) * flutter * (0.38 + 1.05 * fluxAt(u)),
      phase: (u) => seed + u * TAU * 3,
    },
  });

  fx.shape(coatCollar, {
    name: 'collar', pos: (u) => zShift(u, 0.005, 0.17, 0.42), facing: 'upright', size: half, close,
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.12,
    p: {
      swing: (u) => 0.25 * swingAt(wrap01(u - 0.005)),
      flutter: (u) => (calm ? 0.25 : 1) * flutter * (0.3 + 0.6 * fluxAt(u)),
      phase: (u) => seed + 3.1 + u * TAU * 3,
      len: coatLen,
    },
  });

  // ---- 4. Draught wisps (`draught`): bands of moving air sweeping across and around the coat in space.
  const pushEnv = keys([0, 0], [0.06, 1], [0.28, 0.9], [0.40, 0]);
  const recEnv = keys([0, 0], [0.33, 0], [0.365, 1], [0.44, 0.85], [0.57, 0]);
  const calmEnv = (u: number): number => 0.42 + 0.22 * Math.sin(Math.PI * u);
  const wispClose = { size: keys([0, 1], [0.30, 1], [0.80, 0]), alpha: keys([0, 1], [0.32, 1], [0.82, 0]) };
  if (draught > 0.01) {
    fx.ribbon({
      name: 'draught', width: (u) => (calm ? 0.070 : 0.115) * draught * (calm ? calmEnv(u) : pushEnv(u)),
      color: ['core', 'primary', 'accent'], glow: 0.42, segments: 24, close: wispClose,
      taper: (s) => Math.pow(Math.sin(Math.PI * clamp01(s)), 0.7),
      path: (s, u) => {
        const ph = TAU * u;
        const x = (-1.28 + 2.56 * s) * k;
        const y = (-0.44 - 0.40 * s + 0.17 * Math.sin(s * 7.0 + ph + seed) + 0.07 * Math.sin(s * 12.5 - ph * 2.0)) * k;
        const z = (0.44 + 0.16 * Math.sin(s * 4.5 + 0.9 + ph) + 0.08 * s) * k;
        return [x, y, z];
      },
    });
    if (!calm) {
      fx.ribbon({
        name: 'draught', width: (u) => 0.125 * draught * recEnv(u),
        color: ['accent', 'core', 'primary'], glow: 0.5, segments: 24, close: wispClose,
        taper: (s) => Math.pow(Math.sin(Math.PI * clamp01(s)), 0.7),
        path: (s, u) => {
          const ph = TAU * u * 2;
          const x = (1.18 - 2.30 * s) * k;
          const y = (-0.34 - 0.62 * s + 0.20 * Math.sin(s * 6.0 + 0.8 + ph) * (0.5 + 0.5 * Math.sin(Math.PI * s))) * k;
          const z = (0.58 - 0.18 * s + 0.12 * Math.sin(s * 4.2 + 1.6 + ph)) * k;
          return [x, y, z];
        },
      });
    }
  }

  // ---- 5. Dust (`motes`): fine dust drifting through the draught volume, plus the puff shaken loose at the snap.
  if (dust > 0.01) {
    fx.field({
      name: 'motes', sprite: 'mote', count: Math.max(1, Math.round(80 * fx.intensity * dust)),
      life: [0.75, 1.5], close: { size: keys([0, 1], [0.30, 1], [0.78, 0]) },
      from3d: { shape: 'box', w: 1.5 * k, h: 1.7 * k, d: 0.72 * k, at: [0, -0.72 * k, 0.18 * k] },
      dir: 0.12, spread: 1.4, tilt: 0.22, speed: [0.05, 0.32],
      gravity: 0.18, drag: 0.4, gravityZ: 0, dragZ: 0.4,
      flow: { strength: 0.12, z: 0.10, scale: 0.55, scroll: 0.9 },
      size: [0.034 * k, 0.078 * k], sizeOver: (u) => 0.78 + 0.36 * Math.sin(Math.PI * u),
      alphaOver: fade(0.15, 0.35), color: ['core', 'primary', 'accent'], glow: 0.55,
    });
    if (!calm) {
      fx.sprites({
        name: 'motes', sprite: 'mote', count: Math.max(1, Math.round(24 * fx.intensity * (0.35 + 0.65 * dust))),
        at: 1.03, emit: 0.16, life: [0.5, 1.0], close: { size: keys([0, 1], [0.28, 1], [0.78, 0]) },
        from: { shape: 'box', w: 0.9 * k, h: 1.15 * k, at: [0, -0.82 * k] },
        flight: { from3d: { shape: 'sphere', at: [0, -0.82 * k, 0.22 * k], r: 0.55 * k }, tilt: 0.24, dragZ: 1.3, flowZ: 0.06 },
        dir: 0.25, spread: 1.35, speed: [0.35, 1.25], gravity: 1.4, drag: 1.8,
        size: [0.038 * k, 0.09 * k], color: ['core', 'primary', 'accent'], glow: 0.5,
        alphaOver: fade(0.05, 0.55),
      });
    }
  }

  fx.sound('wind', { loop: true, volume: 0.16, pitch: 0.78 });
  fx.sound('whoosh', { at: calm ? 0.9 : 1.02, volume: calm ? 0.16 : 0.30, pitch: 0.82 });
}

export default defineEffect({
  id: 'ambient.hanging-coat-jerks-back',
  title: 'Hanging coat jerks back',
  category: 'ambient',
  use: 'Place at a wall-mounted coat hook: a hanging coat is pushed out by a draught, then yanked sharply back and settles.',
  find: {
    en: ['hanging coat jerks back abruptly', 'coat on hook snaps back', 'coat recoils in a draught', 'hanging coat yanked backward', 'coat swaying then jerks'],
    zh: ['挂着的衣大衣猛地向后一甩', '挂钩上的外套突然向后弹回', '大衣在风中猛然后收'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 3,
  release: 0.55,
  extent: 1.8,
  extentMax: 2.2,
  center: [0, -0.78],
  kind: 'strips',
  objects: ['coat', 'hook'],
  params: {
    gust: { default: 0.55, min: 0.15, max: 1, about: 'How far the draught pushes the coat out before it snaps back.' },
    snap: { default: 0.75, min: 0.35, max: 1, about: 'How hard and far the coat jerks back, and how much it rebounds.' },
    drape: { default: 1, min: 0.72, max: 1.3, about: 'Breadth of the coat across its shoulders and hem.' },
    length: { default: 1, min: 0.75, max: 1.25, about: 'Hem length, from a short jacket to a long coat.' },
    sleeve: { default: 1, min: 0.8, max: 1.3, about: 'Length of the hanging sleeves.' },
    flutter: { default: 0.5, min: 0, max: 1, about: 'How much the hem and sleeves ripple as the cloth moves; 0 keeps them smooth.' },
    dust: { default: 0.55, min: 0, max: 1, about: 'Density of the drifting dust and the puff shaken loose at the jerk; 0 for none.' },
    draught: { default: 0.6, min: 0, max: 1, about: 'Visibility of the draught wisps sweeping past the coat; 0 for none.' },
    cast: { default: 0.7, min: 0.2, max: 1, about: 'How dark and sharp the coat shadow is on the wall behind it.' },
  },
  variants: {
    gusty: {
      about: 'A strong storm draught drives the coat far out and its backward snap rips through loose sleeves.',
      params: { gust: 0.95, snap: 0.9, draught: 1, flutter: 0.95, cast: 0.85 },
      colors: ['#7fd0ff', '#274a73', '#e8f7ff', '#ffffff'],
    },
    heavy: {
      about: 'A long heavy winter coat snaps back hard with only a short slow push and settles in thick folds.',
      params: { snap: 1, gust: 0.4, drape: 1.28, length: 1.22, sleeve: 1.25, flutter: 0.25, dust: 0.4, draught: 0.35, cast: 0.95 },
      colors: ['#c99252', '#5e3f28', '#f2d7a0', '#fff4dc'],
    },
    quiet: {
      about: 'A short light jacket barely stirs in a gentle draught, with no wisps and only a trace of dust.',
      params: { gust: 0.18, snap: 0.36, drape: 0.78, length: 0.82, sleeve: 0.84, flutter: 0.15, dust: 0.12, draught: 0, cast: 0.45 },
      colors: ['#9adbb0', '#2f5a49', '#f3ffe8', '#ffffff'],
    },
  },
  build(fx) {
    paint(fx, false);
  },
  reduced(fx) {
    paint(fx, true);
  },
});
