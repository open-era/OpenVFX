import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { hookDrape, hookGlint, hookRail, hookRings } from '../../shapes/curtain-hook-glints.ts';

type Params = 'hooks' | 'railSpan' | 'drop' | 'cover' | 'slide' | 'pleats' | 'foldDepth' | 'glintSize' | 'cascade' | 'flash';

const RAIL_Y = 1.15;
const CURTAIN_TOP = RAIL_Y - 0.055;
/** The drape shape runs from uv.y 0.955 at its top edge to uv.y -0.93 at its hem. */
const DRAPE_SPAN = 1.885;
const GLINT_START = 0.05;

export default defineEffect({
  id: 'light.curtain-hook-glints',
  title: 'Curtain hooks glinting in sequence',
  category: 'light',
  use: 'Place along a curtain rail as the curtain slides across so each hook catches a bright glint in turn with the slide.',
  find: {
    en: ['sliding curtain hooks glint sequentially', 'curtain hooks glinting one after another', 'curtain rings flashing as the drape slides', 'sequential glints along a curtain rail', 'curtain rail sparkles in a row'],
    zh: ['窗帘滑动挂钩依次闪光', '帘钩逐个闪亮', '窗帘滑过时挂钩依次反光', '窗帘轨道上的连续闪耀'],
  },
  events: ['scene.change'],
  timing: 'once',
  duration: 2,
  extent: 2.18,
  extentMax: 2.8,
  kind: 'glints',
  objects: ['rail', 'curtain', 'hooks'],
  params: {
    hooks: { default: 7, min: 4, max: 8, about: 'Number of hooks spaced along the curtain rail.' },
    railSpan: { default: 2, min: 1.7, max: 2.4, about: 'Half-length of the rail from its centre to each finial.' },
    drop: { default: 2.5, min: 1.7, max: 3.05, about: 'Drop of the hanging curtain from rail to hem.' },
    cover: { default: 0.6, min: 0.5, max: 0.72, about: 'Share of the rail half-length covered by the curtain panel.' },
    slide: { default: 0.85, min: 0.35, max: 1, about: 'Fraction of its free rail travel the curtain slides across.' },
    pleats: { default: 6, min: 3, max: 10, about: 'Pleats gathered across the width of the curtain.' },
    foldDepth: { default: 0.65, min: 0.25, max: 1, about: 'Depth of the fold shading, from flat cloth to deep pleats.' },
    glintSize: { default: 0.44, min: 0.28, max: 0.62, about: 'Reach of each hook glint from the hook outward.' },
    cascade: { default: 0.42, min: 0.3, max: 0.54, about: 'Fraction of the play the glint wave takes to cross from the first hook to the last.' },
    flash: { default: 0.15, min: 0.1, max: 0.19, about: 'Fraction of the play one hook glint lasts.' },
  },
  variants: {
    velvetDrape: {
      about: 'A heavy wine velvet curtain with broad golden glints across six hooks, sliding slowly.',
      colors: ['#c02a4e', '#4a1233', '#ffb74d', '#fff3cf'],
      params: { hooks: 6, railSpan: 2.1, drop: 2.78, cover: 0.66, pleats: 5, foldDepth: 0.86, glintSize: 0.49, cascade: 0.4, flash: 0.17 },
      speed: 0.86,
    },
    sheerLinen: {
      about: 'A pale linen curtain with many fine pleats and small quick glints on eight hooks.',
      colors: ['#a7d6f0', '#3f6f8d', '#f4fbff', '#ffffff'],
      params: { hooks: 8, railSpan: 2.2, drop: 2.2, cover: 0.68, pleats: 9, foldDepth: 0.38, glintSize: 0.28, cascade: 0.3, flash: 0.1, slide: 0.95 },
      speed: 1.28,
    },
    brassCascade: {
      about: 'A warm brass rail and dense row of hooks flash quickly one after another in amber.',
      colors: ['#e8a93a', '#6f3d18', '#ffe27a', '#fffbe2'],
      params: { hooks: 8, railSpan: 1.9, drop: 2.35, cover: 0.56, pleats: 7, foldDepth: 0.72, glintSize: 0.42, cascade: 0.5, flash: 0.12, slide: 0.75 },
      speed: 1.16,
    },
    midnightStage: {
      about: 'A deep indigo stage curtain with fewer, larger icy glints creeping across slowly.',
      colors: ['#4b5bd2', '#171d45', '#9becff', '#ffffff'],
      params: { hooks: 5, railSpan: 2.05, drop: 2.9, cover: 0.62, pleats: 4, foldDepth: 0.9, glintSize: 0.54, cascade: 0.52, flash: 0.18, slide: 0.68 },
      speed: 0.82,
    },
  },
  build(fx) {
    const { hooks, railSpan, drop, cover, slide, pleats, foldDepth, glintSize, cascade, flash } = fx.p as Record<Params, number>;
    const n = Math.max(2, Math.round(hooks));
    const pl = Math.max(1, Math.round(pleats));
    const R = railSpan;
    const halfW = cover * R;
    const room = Math.max(0.02, R - halfW - 0.12);
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const hemPhase = fx.rand.angle();
    const glintPhase = fx.rand.angle();
    const env = (u: number) => ease.smooth(clamp01((0.955 - u) / 0.15));
    const slideP = (u: number) => clamp01((u - 0.03) / 0.69);
    const slideX = (u: number) => -room * slide + 2 * room * slide * ease.inOut(slideP(u));
    const sway = (u: number) => Math.sin(Math.PI * slideP(u));
    const sheenX = (u: number) => -1.35 + 2.7 * ease.smooth(clamp01((u - 0.04) / (cascade + flash * 0.55)));
    const sheen = (u: number) => Math.sin(Math.PI * clamp01((u - 0.03) / (cascade + flash * 0.9)));
    const step = cascade / Math.max(1, n - 1);

    const spacing = (2 * 0.88 * halfW) / (n - 1);
    const ringOuter = Math.min(0.185, 0.46 * spacing);
    const rings = (back: boolean) => fx.shape(hookRings, {
      name: 'hooks', dur: fx.duration, facing: 'upright',
      pos: u => [slideX(u) * k * env(u), RAIL_Y * k * env(u), (back ? -0.36 : 0.36) * ringOuter * k * env(u)],
      size: [(u: number) => (halfW + 0.095) * k * env(u), (u: number) => 0.27 * k * env(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: {
        hooks: n, span: (0.88 * halfW) / 0.27, outer: ringOuter / 0.27, inner: (ringOuter * 0.5) / 0.27,
        start: GLINT_START, step, flash, phase, back: back ? 1 : 0,
      },
    });
    rings(true);
    // Layer the rounded sections around the pole axis without grounding the hanging cloth.
    for (const z of [-0.055, 0.055, 0]) {
      const section = Math.sqrt(1 - (z / 0.105) ** 2);
      fx.shape(hookRail, {
        name: 'rail', dur: fx.duration, facing: 'upright',
        pos: u => [0, RAIL_Y * k * env(u), z * k * env(u)],
        size: [(u: number) => (R + 0.14) * k * env(u), (u: number) => 0.21 * k * env(u)],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { span: (R - 0.105) / (R + 0.14), finial: 0.5 * section, thick: 0.214, gleam: 0.85 },
      });
    }

    const qh = drop / DRAPE_SPAN;
    const cy = CURTAIN_TOP - 0.955 * qh;
    // Use the same fold coordinates on successive cloth layers: only the raised
    // shoulders and crests cross in front of their neighbours as the view turns.
    const relief = halfW * foldDepth * 0.64 / pl;
    for (const level of [0, 0.33, 0.66, 1]) {
      fx.shape(hookDrape, {
        name: 'curtain', dur: fx.duration, facing: 'upright',
        pos: u => [slideX(u) * k * env(u), cy * k * env(u),
          (-0.045 + (level - 0.65) * relief * (1 + 0.22 * sway(u))) * k * env(u)],
        size: [(u: number) => halfW * k * env(u), (u: number) => qh * k * env(u)],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { pleats: pl, depth: foldDepth, phase, hem: hemPhase, sheenX, sheen, sway, level },
      });
    }

    rings(false);

    fx.shape(hookGlint, {
      name: 'glints', dur: fx.duration, facing: 'upright',
      pos: u => [slideX(u) * k * env(u), RAIL_Y * k * env(u), ringOuter * 0.56 * k * env(u)],
      size: [(u: number) => (0.88 * halfW + 1.15 * glintSize) * k * env(u), (u: number) => 1.25 * glintSize * k * env(u)],
      color: 'accent', color2: 'core', color3: 'primary', glow: 0.6,
      p: {
        hooks: n, span: (0.88 * halfW) / (1.25 * glintSize), start: GLINT_START, step, flash, phase: glintPhase,
      },
    });

    fx.sound('sweep', { at: 0.06 * fx.duration, pitch: 0.88, volume: 0.22 });
    for (let i = 0; i < n; i += 1) {
      fx.sound('tick', { at: (GLINT_START + i * step + flash * 0.2) * fx.duration, pitch: 0.95 + 0.06 * i, volume: 0.09 });
    }
    fx.sound('sparkle', { at: (GLINT_START + flash * 0.18) * fx.duration, pitch: 1.4, volume: 0.16 });
  },
});
