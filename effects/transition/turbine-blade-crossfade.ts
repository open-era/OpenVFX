import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { turbineHub, turbineSeam, turbineStage } from '../../shapes/turbine-stage.ts';

type Param = 'blades' | 'sweep' | 'chord' | 'hub' | 'vanes' | 'hop' | 'blend' | 'cutAt' | 'glint' | 'turn';

const DURATION = 1.6;
// Clean margins at the exact first and last moments and on the first and last held drawing of the stepped themes,
// so no theme shows a ghost before it starts or after it clears, at any speed, curve or parameter mix.
const START_PAD = 0.03;
const FADE_IN = 0.085;
const FADE_OUT = 0.9;
const FADE_END = 0.945;

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number): number => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};
const easeOutCubic = (x: number): number => 1 - (1 - clamp01(x)) ** 3;

/**
 * Shared builder for the full and reduced-motion plays. Two matched turbine stages share blade count, phase and
 * radii, so their blades line up in the same place. The old stage covers the screen, then fades over the solid new
 * stage that sits beneath it while the view hops one stage deeper; a bright alignment seam runs out across the
 * blades as the cut passes and the hub cap stays fixed on the axis. `covered` fires at the cut while the new stage
 * already fills the frame. The calm build keeps the crossfade and the covered hub but drops the hop, drift and seam
 * sweep.
 */
const buildTurbine = (calm: boolean) => (fx: Fx<Param>) => {
  const { blades, sweep, chord, hub, vanes, hop, blend, cutAt, glint, turn } = fx.p;
  const D = fx.duration;
  const phase = fx.rand.range(0, Math.PI * 2);
  const vphase = fx.rand.range(0, Math.PI * 2);
  const boltPhase = fx.rand.range(0, Math.PI * 2);

  const half = Math.max(0.06, Math.min(0.28, blend * 0.5));
  const cut = Math.max(0.36, Math.min(0.64, cutAt));
  const hopK = calm ? hop * 0.1 : hop;
  const turnK = calm ? 0 : turn;
  const hopIn = Math.max(0.055, Math.min(0.13, half * 0.55));
  const hopOut = Math.max(0.07, Math.min(0.16, half * 0.7));

  const pulse = (u: number): number => {
    if (u <= cut - hopIn || u >= cut + hopOut) return 0;
    return u <= cut ? easeOutCubic((u - (cut - hopIn)) / hopIn) : 1 - smooth((u - cut) / hopOut);
  };
  const scaleAt = (u: number): number => 1 + hopK * pulse(u);
  const oyAt = (u: number): number => 0.045 * hopK * pulse(u);
  const turnAt = (u: number): number => turnK * (smooth((u - 0.05) / 0.9) - 0.5);
  const coverIn = (u: number): number => smooth((u - START_PAD) / (FADE_IN - START_PAD));
  const coverOut = (u: number): number => 1 - smooth((u - FADE_OUT) / (FADE_END - FADE_OUT));
  const blendAt = (u: number): number => smooth((u - (cut - half)) / (2 * half));
  const newAlpha = (u: number): number => coverIn(u) * coverOut(u);
  const oldAlpha = (u: number): number => newAlpha(u) * (1 - blendAt(u));
  const seamIn = Math.max(0.05, Math.min(half + 0.03, cut - 0.06));
  const seamOut = Math.max(0.05, Math.min(half + 0.04, 0.92 - cut));
  const seamBump = (u: number): number => {
    const x = (u - (cut - seamIn)) / (seamIn + seamOut);
    if (x <= 0 || x >= 1) return 0;
    const s = Math.sin(Math.PI * x);
    return s * s;
  };
  const seamAlpha = (u: number): number => (calm ? 0.75 : 1) * seamBump(u) * (0.35 + 0.65 * glint);
  const seamRadius = (u: number): number => (calm ? hub + 0.36 : hub + (1.06 - hub) * blendAt(u));
  const seamWidth = 0.026 + 0.05 * glint;
  const dim = calm ? 0.3 : 1;

  const motion = {
    scale: scaleAt,
    turn: turnAt,
    ox: 0,
    oy: oyAt,
    dim,
  };
  const count = Math.max(3, Math.round(blades));
  const vaneCount = Math.max(4, Math.round(vanes));

  // New stage underneath: full opaque cover from the first fade to the last.
  fx.post(turbineStage, {
    name: 'newStage', color: 'secondary', color2: 'accent', color3: 'core',
    alpha: newAlpha,
    p: { ...motion, blades: count, sweep, chord, hub, vanes: vaneCount, phase, vphase, stage: 1 },
  });
  // Old stage on top: fades over the solid new stage as the cut passes.
  fx.post(turbineStage, {
    name: 'oldStage', color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: oldAlpha,
    p: { ...motion, blades: count, sweep, chord, hub, vanes: vaneCount, phase, vphase, stage: 0 },
  });
  // Alignment seam sweeping outward across the matched blades during the blended cut.
  fx.post(turbineSeam, {
    name: 'seam', color: 'core', color2: 'accent', color3: 'primary',
    alpha: seamAlpha,
    p: { ...motion, r: seamRadius, width: seamWidth },
  });
  // Fixed hub cap on the axis, aligned across both stages.
  fx.post(turbineHub, {
    name: 'hub', color: 'accent', color2: 'secondary', color3: 'core',
    alpha: newAlpha,
    p: { ...motion, hub, phase: boltPhase },
  });

  fx.signal('covered', D * cut);
  fx.sound('whoosh', { volume: 0.38, pitch: 0.72 });
  fx.sound('click', { at: D * cut, volume: 0.45, pitch: 0.85 });
  fx.sound('sweep', { at: D * cut, volume: 0.32, pitch: 1.15 });
};

export default defineEffect({
  id: 'transition.turbine-blade-crossfade',
  title: 'Turbine blade crossfade',
  category: 'transition',
  kind: 'transition',
  objects: [],
  use: 'Play across the screen to hop from one turbine blade stage to the next, the old stage dissolving over the new one with the blades lined up in the same place; swap scenes on covered.',
  find: {
    en: [
      'aligned turbine blade crossfade',
      'turbine stage hop cut',
      'blades crossfade matched positions',
      'turbine blade dissolve transition',
      'stage to stage blade cut',
      'matched blade stage crossfade',
    ],
    zh: ['涡轮叶片交叉淡化', '对齐叶片转场', '涡轮级间跳切', '叶片匹配位置渐变'],
  },
  events: ['scene.change', 'level.start', 'level.complete'],
  timing: 'transition',
  duration: DURATION,
  extent: 4,
  params: {
    blades: { default: 11, min: 7, max: 16, about: 'Matched blades around the rotor hub, shared by both stages.' },
    sweep: { default: 0.85, min: 0.15, max: 1.5, about: 'Backward sweep of each blade in radians from root to tip.' },
    chord: { default: 0.3, min: 0.15, max: 0.43, about: 'Blade width as a share of the gap between blades.' },
    hub: { default: 0.27, min: 0.17, max: 0.38, about: 'Radius of the hub cap in screen half-heights.' },
    vanes: { default: 28, min: 16, max: 40, about: 'Stator vanes around the casing ring.' },
    hop: { default: 0.11, min: 0.02, max: 0.24, about: 'Size jump of the view at the blended cut.' },
    blend: { default: 0.34, min: 0.16, max: 0.52, about: 'Share of the transition spent crossfading the old stage over the new one.' },
    cutAt: { default: 0.5, min: 0.42, max: 0.58, about: 'Point in the transition where the hop cut lands and covered fires.' },
    glint: { default: 0.6, min: 0.15, max: 1, about: 'Brightness and width of the alignment seam that sweeps out with the cut.' },
    turn: { default: 0.16, min: 0, max: 0.45, about: 'Matched angular drift of both stages in radians across the play; 0 holds still.' },
  },
  variants: {
    snap: {
      about: 'A hard, quick hop: short crossfade and a large stage jump with a bright seam.',
      speed: 1.2,
      params: { blend: 0.18, hop: 0.21, glint: 0.95, cutAt: 0.47, sweep: 1.0 },
    },
    deepBore: {
      about: 'A deep bore of many thin blades with a big hub, strong sweep and a heavy jump.',
      colors: ['#42e0c8', '#1c3f66', '#ffe27a'],
      params: { blades: 15, chord: 0.22, sweep: 1.35, hub: 0.35, hop: 0.2, vanes: 38, glint: 0.55 },
    },
    softBlend: {
      about: 'A slow, gentle dissolve with almost no hop and a thin warm seam.',
      colors: ['#f2a65a', '#3a3552', '#ffe9c2'],
      speed: 0.8,
      params: { blend: 0.5, hop: 0.03, glint: 0.24, cutAt: 0.5, blades: 9, sweep: 0.45, turn: 0.08 },
    },
    wideVanes: {
      about: 'Few wide blades in a dense fan of casing vanes with a quick mid jump.',
      params: { blades: 7, chord: 0.42, sweep: 0.55, hub: 0.2, vanes: 40, hop: 0.14, blend: 0.26, cutAt: 0.55, glint: 0.7 },
    },
  },
  source: 'borescope-blade-glow/stage-to-stage-hop-cut',
  build: buildTurbine(false),
  reduced: buildTurbine(true),
});
