import { bump, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { browComb, browRim } from '../../shapes/shield-mind-shield-hex-dome.ts';

type Params =
  | 'cellCount'
  | 'unfoldSpeed'
  | 'rimGlow'
  | 'archWidth'
  | 'archCurve'
  | 'cellFill'
  | 'ticks'
  | 'motes';

const DURATION = 1.5;

/** Shared builder for normal and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const cells = fx.p.cellCount;
  const speed = fx.p.unfoldSpeed;
  const rimAmt = fx.p.rimGlow;
  const width = fx.p.archWidth;
  const curve = fx.p.archCurve;
  const fillAmt = fx.p.cellFill;
  const n = fx.intensity;
  const k = Math.sqrt(n);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const softBoost = soft ? 1.4 : 1;

  // Phase timings inside DURATION (1.5 s): sequential cell unfold -> lock-in flash & hold -> sink cleanly beneath brow.
  const unfoldDur = Math.min(0.92, Math.max(0.36, 0.68 / speed));
  const lockAt = unfoldDur * 0.96;
  const sinkStart = Math.min(1.06, unfoldDur + 0.24);
  const sinkEnd = 1.4;
  const rimSinkEnd = sinkEnd - 0.1;

  // Quad sizing: brow arch spans x in [-0.82, 0.82] and y up to ~0.78, leaving clean halo room inside the quad.
  const quad = width / 0.8;
  const archSpanR = width * 0.82;
  const archYOffset = -0.06 * width;

  // ---- 1. Unfolding hexagonal brow comb (`comb`): cells snap open steadily one by one, lock, then sink cleanly.
  const combUnfold = (u: number): number => {
    const t = u * DURATION;
    if (calm) return Math.min(1, 0.38 + 0.62 * ease.out(t / unfoldDur));
    if (t >= unfoldDur) return 1;
    // Steady paced sweep starting immediately at the centre brow cell so t = 0.01s already shows the seed hex.
    return 0.14 + 0.86 * (t / unfoldDur);
  };
  const combSink = (u: number): number => {
    const t = u * DURATION;
    if (t <= sinkStart) return 0;
    if (t >= sinkEnd) return 1;
    return ease.in((t - sinkStart) / (sinkEnd - sinkStart));
  };
  const combSize = (u: number): number => {
    const t = u * DURATION;
    if (t < unfoldDur) return quad * (0.94 + 0.06 * ease.out(t / unfoldDur));
    if (t <= sinkStart) return quad;
    if (t >= sinkEnd) return 0;
    // Gently pulls inward as it sinks just beneath the brow.
    return quad * (1 - 0.14 * ease.in((t - sinkStart) / (sinkEnd - sinkStart)));
  };
  const combAlpha = (u: number): number => {
    if (flat) return 1;
    const t = u * DURATION;
    if (t <= sinkStart) return 1;
    if (t >= sinkEnd) return 0;
    return 1 - ease.in((t - sinkStart) / (sinkEnd - sinkStart));
  };

  fx.shape(browComb, {
    name: 'comb',
    dur: DURATION,
    size: combSize,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.65 : 0.05,
    alpha: combAlpha,
    p: {
      cells,
      curve,
      unfold: combUnfold,
      sink: combSink,
      fillAmt,
      rim: rimAmt,
      line: chunk,
      solid: flat ? 1 : 0,
      shimmer: calm ? 0 : 1,
    },
  });

  // ---- 2. Arched brow crown rim & temple anchors (`rim`): traces open with the comb, flares on lock, fades/thins out before comb ends.
  const baseRimW = ((flat ? 0.056 : 0.034) + (flat ? 0.028 : 0.022) * rimAmt) * Math.sqrt(chunk);
  const rimWidth = (u: number): number => {
    const t = u * DURATION;
    if (t >= rimSinkEnd) return 0;
    const lockBump = 1 + (calm ? 0.15 : 0.38) * Math.exp(-(((t - lockAt) / 0.09) ** 2));
    if (t <= sinkStart) return baseRimW * lockBump;
    const s = 1 - ease.in((t - sinkStart) / Math.max(0.05, rimSinkEnd - sinkStart));
    return baseRimW * s;
  };
  const rimAlpha = (u: number): number => {
    if (flat) return 1;
    const t = u * DURATION;
    if (t <= sinkStart) return 1;
    if (t >= rimSinkEnd) return 0;
    return 1 - ease.in((t - sinkStart) / Math.max(0.05, rimSinkEnd - sinkStart));
  };
  const rimReveal = (u: number): number => {
    const t = u * DURATION;
    if (calm) return Math.min(1, 0.25 + 0.75 * ease.out(t / unfoldDur));
    return t >= unfoldDur ? 1 : ease.inOut(t / unfoldDur);
  };

  fx.shape(browRim, {
    name: 'rim',
    dur: DURATION,
    size: combSize,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.9 : 0,
    alpha: rimAlpha,
    p: {
      curve,
      width: rimWidth,
      reveal: rimReveal,
      expand: 0,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 3. Lock-in psychic confirmation wave (`wave`): crisp crescent ripple when the last hex locks.
  const waveDur = Math.min(0.36, Math.max(0.22, 1.38 - lockAt));
  const waveExpandMax = calm ? 0.04 : 0.14;
  const waveW = ((flat ? 0.068 : 0.048) + 0.026 * rimAmt) * Math.sqrt(chunk);
  fx.shape(browRim, {
    name: 'wave',
    at: lockAt,
    dur: waveDur,
    size: quad * 1.16,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 1 : 0,
    alpha: flat ? 1 : fall(0.25, ease.out),
    p: {
      curve,
      width: ramp(waveW, 0, ease.out),
      reveal: 1,
      expand: ramp(0, waveExpandMax, ease.outCubic),
      solid: flat ? 1 : 0,
    },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'wave',
      at: lockAt,
      dur: Math.min(0.32, waveDur),
      pos: [0, 0.28 * width * curve],
      size: [width * 1.12, width * (0.58 + 0.28 * curve)],
      color: 'accent',
      color2: 'core',
      glow: 1,
      alpha: (u) => (calm ? 0.28 : 0.48) * bump(0.22)(u),
      p: { power: 1.6 },
    });
  }

  // ---- 4. Snap-lock ticks of light (`ticks`): crisp glints popping along the brow arc as cells unfold.
  if (fx.p.ticks > 0) {
    const tickEmit = Math.min(unfoldDur * 0.9, 0.96);
    const tickMaxLife = Math.min(0.34, Math.max(0.18, 1.38 - 0.04 - tickEmit));
    fx.sprites({
      name: 'ticks',
      sprite: 'flare',
      at: 0.04,
      count: fx.p.ticks * k,
      emit: tickEmit,
      life: [tickMaxLife * 0.62, tickMaxLife],
      from: {
        shape: 'arc',
        r: archSpanR * (0.72 + 0.22 * curve),
        a0: Math.PI * 0.12,
        a1: Math.PI * 0.88,
        at: [0, archYOffset],
      },
      speed: [0.1, 0.3],
      drag: 2.8,
      size: [0.12 * softBoost, 0.19 * softBoost],
      sizeOver: bump(0.28),
      alphaOver: pix ? undefined : bump(0.3),
      spin: calm ? 0 : [-2.5, 2.5],
      color: ['accent', 'core', 'primary'],
      glow: 1,
    });
  }

  // ---- 5. Buoyant honeycomb motes (`motes`): lifting clearly upward off the crown arc (negative gravity).
  if (fx.p.motes > 0) {
    const liftMult = calm ? 0.45 : 1;
    const moteAt = unfoldDur * 0.3;
    const moteEmit = Math.min(Math.max(0.24, sinkStart - moteAt - 0.12), 0.65);
    const moteMaxLife = Math.min(0.46, Math.max(0.22, 1.38 - moteAt - moteEmit));
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      at: moteAt,
      count: fx.p.motes * n,
      emit: moteEmit,
      life: [moteMaxLife * 0.65, moteMaxLife],
      from: {
        shape: 'arc',
        r: archSpanR * (0.82 + 0.2 * curve),
        a0: Math.PI * 0.14,
        a1: Math.PI * 0.86,
        at: [0, archYOffset + 0.06 * width],
      },
      dir: Math.PI / 2,
      spread: 0.55,
      speed: [0.35 * liftMult, 0.8 * liftMult],
      gravity: -2.1 * liftMult,
      drag: 0.65,
      size: [0.072 * softBoost, 0.12 * softBoost],
      sizeOver: pix ? keys([0, 0.4], [0.2, 1], [0.75, 0.85], [1, 0]) : keys([0, 0.3], [0.2, 1], [1, 0.15]),
      alphaOver: pix ? undefined : fade(0.1, 0.35),
      wobble: calm ? undefined : { amp: 0.09, freq: 2.8 },
      color: ['accent', 'core', 'secondary'],
      glow: 0.95,
    });
  }

  // ---- 6. Temple settling sparks (`sparks`): fine luminous dust falling gently as the ward sinks beneath the skin.
  const sparkCount = Math.max(6, Math.round((cells + rimAmt * 4) * 1.15));
  const sparkAt = Math.min(0.84, lockAt * 0.9);
  const sparkEmit = 0.18;
  const sparkMaxLife = Math.min(0.36, Math.max(0.2, 1.38 - sparkAt - sparkEmit));
  fx.sprites({
    name: 'sparks',
    sprite: 'spark',
    at: sparkAt,
    count: sparkCount * k,
    emit: sparkEmit,
    life: [sparkMaxLife * 0.62, sparkMaxLife],
    from: {
      shape: 'arc',
      r: archSpanR * (0.82 + 0.16 * curve),
      a0: Math.PI * 0.05,
      a1: Math.PI * 0.95,
      at: [0, archYOffset],
    },
    dir: -Math.PI / 2,
    spread: 1.35,
    speed: [calm ? 0.22 : 0.45, calm ? 0.5 : 1.05],
    gravity: 2.3,
    drag: 1.4,
    size: [0.062 * softBoost, 0.095 * softBoost],
    aspect: [1.6, 2.8],
    sizeOver: pix ? keys([0, 0.5], [0.2, 1], [1, 0]) : fall(0.35),
    alphaOver: pix ? undefined : fade(0.08, 0.4),
    color: ['core', 'primary', 'secondary'],
    glow: 0.95,
  });

  // ---- 7. Subtle psychic brow light (`light`), sounds and tactile lock-in feel.
  fx.light({
    name: 'light',
    dur: sinkEnd,
    pos: [0, 0.25 * width * curve],
    color: 'accent',
    intensity: (u) => {
      const t = u * sinkEnd;
      if (t < lockAt) return 0.9 * ease.out(t / Math.max(lockAt, 0.01));
      if (t < sinkStart) return 1.25 - 0.35 * ((t - lockAt) / Math.max(sinkStart - lockAt, 0.01));
      return 0.9 * (1 - ease.in((t - sinkStart) / Math.max(sinkEnd - sinkStart, 0.01)));
    },
    radius: width * 3.1,
  });

  fx.sound('shield', { volume: 0.55, pitch: 1.2 });
  fx.sound('sparkle', { at: lockAt, volume: 0.6, pitch: 1.15 });
  fx.sound('sweep', { at: sinkStart, volume: 0.35, pitch: 0.85 });
  if (!calm) {
    fx.feel({ at: lockAt, shake: 0.04, zoom: 0.012 });
  }
}

export default defineEffect({
  id: 'shield.mind-shield-hex-dome',
  title: 'Mind Shield Hex Dome',
  category: 'shield',
  kind: 'wave',
  objects: [],
  source: 'mind-shield-hex-dome/psyward-brow-comb-unfold',
  use: 'Pale hexagons unfold cell by cell across a curved brow visor with crisp ticks of light, lock with a psychic arc, and sink smoothly beneath the skin.',
  find: {
    en: [
      'mind shield hex dome',
      'mind shield',
      'psychic ward',
      'brow comb',
      'hex visor',
      'honeycomb shield',
      'psi barrier',
      'mental defense',
      'psionic dome',
    ],
    zh: ['心灵护盾', '六边形精神穹顶', '精神护罩', '灵能面罩', '蜂窝结界', '心智屏障'],
  },
  events: ['hit.blocked', 'shield.hit'],
  timing: 'once',
  duration: DURATION,
  attack: 0.2,
  extent: 2.4,
  center: [0, 0.35],
  extentMax: 4.1,
  elemental: true,
  params: {
    cellCount: {
      default: 5,
      min: 3,
      max: 9,
      about: 'Hexagon cells across the width of the brow comb; higher draws finer honeycomb plating.',
    },
    unfoldSpeed: {
      default: 1,
      min: 0.55,
      max: 1.8,
      about: 'How rapidly the hexagonal cells unfold and snap locked across the brow before sinking in.',
    },
    rimGlow: {
      default: 1,
      min: 0.35,
      max: 2,
      about: 'Thickness and brightness of the arched psychic crown rim, temple anchors and lock wave.',
    },
    archWidth: {
      default: 1.35,
      min: 0.75,
      max: 2.1,
      about: 'Half-width of the arched brow comb visor in units.',
    },
    archCurve: {
      default: 0.65,
      min: 0.3,
      max: 1,
      about: 'How steeply the brow comb arches upward, from a sleek flat visor (0.3) to a tall crown dome (1).',
    },
    cellFill: {
      default: 0.75,
      min: 0.2,
      max: 1.4,
      about: 'Richness of the crystalline hexagon cell facets behind the bright outlines.',
    },
    ticks: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Snap-lock ticks of light popping along the brow as cells unfold; 0 for none.',
    },
    motes: {
      default: 14,
      min: 0,
      max: 34,
      about: 'Buoyant honeycomb motes lifting off the comb as it locks and settles; 0 for none.',
    },
  },
  variants: {
    oracleCrown: {
      about: 'A tall golden psychic tiara of fine honeycomb cells unfolding slowly with luminous temple flares.',
      colors: ['#ffe066', '#d48806', '#ff9e3d'],
      params: { cellCount: 8, archCurve: 0.95, rimGlow: 1.6, unfoldSpeed: 0.7, ticks: 26 },
    },
    visorSnap: {
      about: 'A sleek, flat cyan tactical visor of bold hexagons that snaps shut in an instant with no rising motes.',
      colors: ['#3df5ff', '#0b4f8a', '#b8ffff'],
      params: { cellCount: 4, archCurve: 0.35, unfoldSpeed: 1.7, rimGlow: 1.2, motes: 0 },
      parts: { motes: { off: true } },
    },
    amethystWard: {
      about: 'A wide violet-magenta mind barrier with rich crystalline facets and drifting psychic motes.',
      colors: ['#d96bff', '#4a148c', '#ff70c8'],
      params: { archWidth: 1.85, cellFill: 1.3, motes: 30, ticks: 20, rimGlow: 1.4 },
    },
    quietVeil: {
      about: 'A compact, subtle brow comb with thin outlines, no lock-in wave and gentle sound for passive wards.',
      params: { archWidth: 0.9, rimGlow: 0.45, cellFill: 0.35, ticks: 6, motes: 6 },
      parts: { wave: { off: true } },
      volume: 0.5,
      shake: 0,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
