import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { polarCurtain } from '../../shapes/polar-curtain.ts';

type Params = 'span' | 'height' | 'folds' | 'wave' | 'rays' | 'lean' | 'drift';

interface Bank {
  color: 'accent' | 'primary' | 'good';
  color2?: 'primary' | 'secondary' | 'good' | 'core';
  color3?: 'accent' | 'secondary' | 'good' | 'primary' | 'core';
  alpha?: number;
  glow: number;
  p: Record<string, number | ((u: number) => number)>;
  /** Amplitude and fixed shift of the bank's depth pleat, in effect units. */
  depthAmp: number;
  back: number;
  /** Number of depth waves across the bank and how far they drift over the loop, in radians. */
  waves: number;
  swing: number;
  foldPhase: number;
  sense: number;
}

function sky(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const scale = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const phase = TAU * fx.rand.next();
  const turn = (u: number) => calm ? 0.09 * Math.sin(TAU*u) : TAU*u + p.drift * Math.sin(TAU*u);
  const close = flat ? { p: { reach: keys([0, 1], [0.38, 0.44], [0.65, 0]) }, size: keys([0, 1], [0.23, 0.94], [0.5, 0.48], [0.66, 0]) }
    : { alpha: keys([0, 1], [0.42, 0.28], [0.82, 0]) };
  const size = [p.span * scale, 3.45 * scale] as const;
  const span = p.span * scale;
  const common = { phase, turn, folds: p.folds, wave: p.wave, rays: p.rays, lean: p.lean, height: p.height, flat: flat ? 1 : 0 };
  // Each bank is a pleated sheet of panels standing in the sky along a depth wave, their
  // facing following its slope, so the curtain folds toward and away from the viewer.
  const place = (name: string, slices: number, cfg: Bank) => {
    const bankTurn = (u: number) => cfg.sense * turn(u);
    const midTurn = bankTurn(0.5);
    const zAt = (gx: number, u: number) => cfg.back
      + cfg.depthAmp * Math.sin(Math.PI * cfg.waves * gx + cfg.foldPhase + cfg.swing * (bankTurn(u) - midTurn));
    const base = { name, close, color: cfg.color, color2: cfg.color2, color3: cfg.color3, alpha: cfg.alpha, glow: cfg.glow };
    if (flat) {
      // Flat themes keep the one drawn bank, stood at its own depth in the sky.
      const z = name === 'farVeil' ? -1.4 * scale : name === 'fringe' ? 0.35 * scale : 0;
      fx.shape(polarCurtain, { ...base, close, size, facing: 'upright', pos: [0, 0, z], p: cfg.p });
      return;
    }
    const overlap = 0.034;
    for (let k = 0; k < slices; k += 1) {
      const a = -1 + (2 * k) / slices, b = a + 2 / slices;
      const A = a - (k > 0 ? overlap : 0), B = b + (k < slices - 1 ? overlap : 0);
      const cx = ((A + B) / 2) * span;
      const hw = ((B - A) / 2) * span;
      const mid = (a + b) / 2;
      const slope = cfg.depthAmp * Math.PI * cfg.waves * Math.cos(Math.PI * cfg.waves * mid + cfg.foldPhase) / span;
      const len = Math.hypot(slope, 1);
      fx.shape(polarCurtain, {
        ...base,
        close,
        size: [hw, size[1]],
        facing: [-slope / len, 0, 1 / len],
        pos: (u: number) => [cx, 0, zAt(mid, u)],
        p: { ...cfg.p, x0: A, x1: B, fadeIn: k > 0 ? 2 * overlap : 0, fadeOut: k < slices - 1 ? 2 * overlap : 0 },
      });
    }
  };
  // The near and distant folds travel in opposite directions. Their different
  // pitches let the ridge disappear behind one bank and reappear at the next.
  place('farVeil', 4, {
    color: 'accent', color2: 'secondary', color3: fx.recoloured('farVeil') ? 'primary' : 'good',
    alpha: flat ? 1 : 0.63, glow: 0.65,
    p: { ...common, phase: phase + 2.1, turn: u => -turn(u), depth: 1,
      folds: 0.74*p.folds, wave: 0.76*p.wave, height: 0.84*p.height },
    depthAmp: 0.14 * span, back: -0.33 * span, waves: 0.65, swing: 0.24, foldPhase: phase + 1.9, sense: -1,
  });
  const painted = fx.recoloured('curtain');
  place('curtain', 5, {
    color: painted ? 'primary' : 'good',
    color2: painted ? 'secondary' : flat ? 'good' : 'primary',
    color3: painted || flat ? 'accent' : 'secondary', glow: 0.78, p: common,
    depthAmp: 0.17 * span, back: 0, waves: 0.8, swing: 0.34, foldPhase: phase, sense: 1,
  });
  place('fringe', 5, {
    color: fx.recoloured('fringe') ? 'primary' : 'good',
    color2: 'core', glow: 0.86, p: { ...common, hem: 1 },
    depthAmp: 0.17 * span, back: 0, waves: 0.8, swing: 0.34, foldPhase: phase, sense: 1,
  });
  fx.sound('portal', { loop: true, pitch: 0.72, volume: 0.12 });
}

export default defineEffect({
  id: 'light.northern-lights',
  title: 'Northern lights',
  category: 'light',
  use: 'Place in the night sky above the horizon for gently waving curtains of green polar light.',
  find: {
    en: ['waving green northern lights', 'aurora borealis', 'northern lights', 'rippling aurora', 'polar sky lights', 'aurora australis'],
    zh: ['绿色极光', '北极光', '极光光幕', '夜空中飘动的极光', '南极光'],
  },
  events: ['weather.storm'],
  timing: 'loop', duration: 8, attack: 0.5, release: 0.9,
  extent: 5, extentMax: 7,
  kind: 'glow', objects: [],
  params: {
    span: { default: 5, min: 3.6, max: 7, about: 'Half the width of the display in world units.' },
    height: { default: 1, min: 0.55, max: 1.3, about: 'How far rays climb above the lower edge.' },
    folds: { default: 1.8, min: 0.8, max: 3.3, about: 'Number of broad folds across the curtain.' },
    wave: { default: 0.23, min: 0.08, max: 0.34, about: 'Vertical swing of the ripples along each bank.' },
    rays: { default: 43, min: 12, max: 76, about: 'Density of fine rays running through the folds.' },
    lean: { default: 0.09, min: -0.24, max: 0.26, about: 'Sideways slant of the rays, negative to lean left.' },
    drift: { default: 0.34, min: -0.75, max: 0.85, about: 'How much the waves speed up and slow down during a cycle.' },
  },
  variants: {
    northernLights: { about: 'Tall emerald rays with violet tips spread slowly across a clear winter sky.',
      colors: ['#38f590', '#219eb1', '#9667ff'], params: { folds: 1.1, height: 1.27, rays: 60 }, speed: 0.75 },
    pinkStorm: { about: 'Sharp rose and indigo folds race across the sky during a magnetic storm.',
      colors: ['#ff538a', '#9035d6', '#6092ff'], params: { folds: 3, wave: 0.32, lean: -0.18 }, speed: 1.5 },
    dusk: { about: 'A low, nearly still blue veil traces a distant twilight horizon.',
      colors: ['#5cd6ff', '#514dc0', '#e798fd'], params: { height: 0.62, wave: 0.11, rays: 18 }, parts: { fringe: { off: true } }, speed: 0.5 },
  },
  build(fx) { sky(fx, false); },
  reduced(fx) { sky(fx, true); },
});
