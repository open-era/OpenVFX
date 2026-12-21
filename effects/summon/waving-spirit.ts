import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { spiritOutline, spiritRipple, spiritVeil } from '../../shapes/waving-spirit.ts';

type Params = 'size' | 'girth' | 'line' | 'swing' | 'waves' | 'motes' | 'hover' | 'linger' | 'reach' | 'halo' | 'mist';

// Shape quads map figure units to uv through this factor (kept in step with WS_FS in shapes/waving-spirit.ts).
const FS = 0.58;
// Half-size of the outline and veil quad, in world units per unit of `size`: a figure unit is 0.86 units wide.
const QUAD = 0.86 / FS;
// The hem sits at figure y about -0.90; lift the quad so the hem floats at the `hover` height.
const HEM = 0.9 * FS * QUAD;
// Ripple quad is larger than the figure quad so the arcs swept out beside the hand stay inside it.
const RIPPLE_QUAD = 1.2;

/** One builder for the normal and reduced-motion versions so they cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const S = p.size * k;
  const H = QUAD * S;
  // World units per figure unit.
  const W = FS * H;
  const baseY = p.hover + HEM * S;
  const girth = p.girth;
  const width = 0.062 * p.line;
  const waves = Math.max(1, Math.round(calm ? 1 : p.waves));
  const swing = p.swing * (calm ? 0.45 : 1);
  const linger = Math.max(0.6, Math.min(0.9, p.linger));
  const D = fx.duration;
  const soft = fx.look.edge > 0.2;
  const warm = (part: string): Role => (fx.recoloured(part) ? 'primary' : 'gold');

  const w0 = 0.42;
  const wEnd = w0 + 0.1 * waves;
  // The spirit holds until `linger` (or until the last wave finishes), then fades away before the end.
  const holdEnd = Math.max(linger, Math.min(0.9, wEnd + 0.06));
  // Outline and veil draw up from the ground, hold, then unroll away again back to the ground.
  const trace = (u: number): number => {
    if (u < 0.34) return 1.1 * ease.outCubic(clamp01(u / 0.34));
    if (u <= holdEnd) return 1.1;
    return 1.1 * (1 - ease.inOut(clamp01((u - holdEnd) / Math.max(0.08, 0.97 - holdEnd))));
  };
  const arm = (u: number): number => ease.outCubic(clamp01((u - 0.26) / 0.2));
  const waveUnit = (u: number): number => {
    const t = clamp01((u - w0) / (wEnd - w0));
    const env = clamp01(Math.min(t / 0.12, (1 - t) / 0.16));
    return env * Math.sin(TAU * waves * t);
  };
  const wave = (u: number): number => swing * waveUnit(u);
  const heart = (u: number): number => Math.min(1.15, 0.35 + 0.45 * arm(u) + 0.35 * Math.abs(waveUnit(u)));
  const rippleFan = (u: number): number => {
    if (u <= w0 - 0.01 || u >= wEnd + 0.05) return 0;
    return clamp01(Math.min((u - (w0 - 0.01)) / 0.045, (wEnd + 0.05 - u) / 0.05));
  };
  const rippleReach = (u: number): number => {
    const t = clamp01((u - w0) / (wEnd - w0));
    const beat = u > w0 && u < wEnd ? Math.abs(Math.sin(TAU * waves * t)) : 0;
    return p.reach * (0.72 + 0.3 * beat);
  };
  const ringGrow = (u: number): number => {
    if (u < 0.24) return 0.06 + 0.94 * ease.outCubic(clamp01(u / 0.24));
    if (u <= holdEnd) return 1;
    return 1 - ease.inOut(clamp01((u - holdEnd) / Math.max(0.08, 0.96 - holdEnd)));
  };
  // The shapes hide inside their shaders as the trace unrolls, so their layer alpha can drop to nothing just after
  // the last visible moment; flat themes then shrink nothing that still shows.
  const clean = (u: number): number => (u < 0.95 ? 1 : clamp01((0.985 - u) / 0.035));

  // ---- 1. Amber ring drawn on the ground below the spirit (a 3D torus mesh with a flat ring fallback) ----
  const R = 0.86 * S;
  fx.mesh({
    name: 'ground', geometry: 'ring3', count: 1, at: 0, dur: D,
    size: u => R * ringGrow(u),
    pos: [0, 0, 0.03],
    rot: u => (calm ? 0.25 : 1) * 0.9 * u,
    color: warm('ground'), color2: warm('ground'), color3: 'accent',
    rim: 0.6, emissive: soft ? 0.85 : 0.25,
    fallback: {
      shape: ring,
      spec: {
        at: 0, dur: D, space: 'ground', size: u => R * ringGrow(u),
        color: warm('ground'), color2: warm('ground'), glow: soft ? 0.7 : 0.1,
        p: { radius: 0.86, width: 0.1, bloom: 0.7 },
      },
    },
  });

  // ---- 2. Soft amber halo hugging the figure, drawn behind the mist body ----
  const outlineP = (layer: number) => ({ arm, wave, girth, width, bloom: p.halo, trace, layer });
  fx.shape(spiritOutline, {
    name: 'outline', at: 0, dur: D, pos: [0, baseY], size: H,
    color: warm('outline'), color2: 'accent', color3: 'core',
    alpha: clean, glow: soft ? 0.9 : 0.15, p: outlineP(0),
  });

  // ---- 3. Misty spirit body: an upright volume of vapour with the veil silhouette as its ordinary fallback ----
  fx.volume({
    name: 'veil', material: 'holy', fallback: spiritVeil,
    at: 0, dur: D, pos: [0, baseY], size: H, thickness: 0.6,
    density: u => 0.7 + 0.55 * heart(u),
    turbulence: calm ? 0.35 : 0.7,
    flow: calm ? 0.25 : 0.65,
    color: 'core', color2: 'accent', color3: 'primary',
    glow: soft ? 0.34 : 0.08,
    alpha: clean,
    p: { arm, wave, girth, trace, heart, mist: p.mist },
  });

  // ---- 4. Amber rim and hot core lines of the outline ----
  fx.shape(spiritOutline, {
    name: 'outline', at: 0, dur: D, pos: [0, baseY], size: H,
    color: warm('outline'), color2: 'accent', color3: 'core',
    alpha: clean, glow: soft ? 0.55 : 0.1, p: outlineP(1),
  });
  fx.shape(spiritOutline, {
    name: 'outline', at: 0, dur: D, pos: [0, baseY], size: H,
    color: 'core', color2: warm('outline'), color3: 'accent',
    alpha: clean, glow: soft ? 0.7 : 0.1, p: outlineP(2),
  });

  // ---- 5. Motion arcs that fan from the palm and beat with each swing of the hand ----
  fx.shape(spiritRipple, {
    name: 'ripple', at: 0, dur: D, pos: [0, baseY], size: H * RIPPLE_QUAD,
    color: warm('ripple'), color2: 'core', color3: 'accent',
    alpha: clean, glow: soft ? 0.9 : 0.12,
    p: { arm, wave, girth, reach: rippleReach, width: width * 1.15, fan: rippleFan, zoom: RIPPLE_QUAD },
  });

  // ---- 6. Spirit motes lifting off the figure in depth, buoyant and drifting with the game's forces ----
  const emitEnd = Math.min(0.74, Math.max(0.34, wEnd * 0.95));
  fx.sprites({
    name: 'motes', sprite: 'mote',
    at: 0.12 * D, count: p.motes * fx.intensity, emit: Math.max(0.3, (emitEnd - 0.12) * D),
    life: [0.45, 0.72],
    from: { shape: 'box', w: 1.4 * W, h: 1.2 * W, at: [0, baseY - 0.3 * W] },
    flight: { from3d: { shape: 'sphere', at: [0, baseY - 0.3 * W, 0], r: 0.58 * W }, tilt: 0.32, dragZ: 0.8, flowZ: 0.18 * k },
    dir: Math.PI / 2, spread: 0.9,
    speed: [0.26 * k, 0.72 * k],
    gravity: -0.36 * k, drag: 0.9,
    wobble: { amp: 0.05 * k, freq: calm ? 0.8 : 1.6 },
    size: [0.034 * k, 0.076 * k],
    sizeOver: keys([0, 0], [0.16, 1], [0.68, 0.72], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.62, 0.85], [1, 0]),
    color: ['core', 'accent', warm('motes')],
    glow: soft ? 0.9 : 0.25,
  });

  // ---- 7. Warm light shed from the spirit's chest ----
  fx.light({
    name: 'aura', color: warm('aura'),
    pos: [0, baseY + 0.15 * W],
    radius: 1.15 * S,
    intensity: u => 0.9 * heart(u) * clamp01(trace(u) / 0.5),
  });

  fx.sound('rise', { at: 0.25, volume: 0.55 });
  fx.sound('chime', { at: w0 * D, volume: 0.45 });
}

export default defineEffect({
  id: 'summon.waving-spirit',
  title: 'Waving spirit outline',
  category: 'summon',
  use: 'Place on the ground when a friendly summoned spirit appears, raises a hand to wave, and then drifts away.',
  find: {
    en: ['waving spirit with amber outline', 'waving ghost outline', 'amber spirit wave', 'friendly summon greeting', 'glowing spirit waves hello'],
    zh: ['挥手的琥珀色幽灵', '琥珀描边的挥手灵魂', '发光幽灵招手', '幽灵挥手轮廓', '召唤灵魂致意'],
  },
  events: ['spawn', 'spell.cast'],
  timing: 'once',
  duration: 3,
  center: [0, 1],
  extent: 1.45,
  extentMax: 2.55,
  kind: 'rim',
  objects: [],
  params: {
    size: { default: 1, min: 0.78, max: 1.3, about: 'Height of the spirit in effect units.' },
    girth: { default: 1, min: 0.82, max: 1.18, about: 'Width of the robe, head and raised hand.' },
    line: { default: 1, min: 0.62, max: 1.5, about: 'Thickness of the amber outline.' },
    swing: { default: 1, min: 0.45, max: 1.25, about: 'How wide the hand swings as it waves.' },
    waves: { default: 2, min: 1, max: 4, about: 'Number of hand waves before the spirit fades.' },
    motes: { default: 240, min: 70, max: 480, about: 'Number of spirit motes lifting off the figure.' },
    hover: { default: 0.2, min: 0.03, max: 0.5, about: 'Height the robe hem floats above the ground.' },
    linger: { default: 0.78, min: 0.62, max: 0.86, about: 'Earliest share of the play the spirit holds before it fades away.' },
    reach: { default: 0.3, min: 0.2, max: 0.38, about: 'Reach of the wave arcs fanning from the hand.' },
    halo: { default: 0.16, min: 0.08, max: 0.28, about: 'Glow spread around the amber outline.' },
    mist: { default: 0.55, min: 0.25, max: 0.85, about: 'Opacity of the ghost body inside the outline.' },
  },
  variants: {
    shy: {
      about: 'A small, quiet spirit with one slow narrow wave and only a few drifting motes.',
      speed: 0.82,
      params: { size: 0.82, girth: 0.88, swing: 0.62, waves: 1, motes: 120, mist: 0.45 },
    },
    festive: {
      about: 'A large, bright spirit waving eagerly four times with wide arcs and a dense trail of motes.',
      params: { size: 1.14, swing: 1.2, waves: 4, motes: 400, reach: 0.36, halo: 0.24, mist: 0.7 },
    },
    wisp: {
      about: 'A pale blue floating wisp that hovers higher with no motion arcs, for a cold haunting greeting.',
      colors: ['#8fe8ff', '#3a5bd9', '#c8fbff', '#ffffff'],
      params: { hover: 0.42, girth: 1.1, swing: 0.8, waves: 3, mist: 0.72 },
      parts: { ripple: { off: true } },
    },
  },
  build(fx) {
    make(fx, fx.reduced === true);
  },
  reduced(fx) {
    make(fx, true);
  },
});
