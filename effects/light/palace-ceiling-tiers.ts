import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { apexCrown, palaceTier, risingCrest, tierGlow } from '../../shapes/palace-ceiling-tiers.ts';

type Params = 'tiers' | 'span' | 'rise' | 'lip' | 'cascade' | 'bloom' | 'rays' | 'motes';

const DURATION = 2.4;
// Depth of each tier as a share of its width: the ceiling is seen at an upward angle.
const SQUASH = 0.52;
// Share of the tier width lost by each inner tier, from the outermost to the crown plate.
const NARROW = 0.68;
const OCT_R = 0.74;

const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));

/** Builds the full ascending effect and its calm reduced-motion counterpart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { tiers, span, rise, lip, cascade, bloom, rays, motes } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const n = Math.max(2, Math.min(5, Math.round(tiers)));
  const W = span * k;
  const pixel = fx.look.theme.pixel > 0;
  const coffers = pixel ? 1 : 2;
  const simple = pixel ? 1 : 0;
  const seedPhase = fx.rand.range(0, TAU);

  const fadeFrom = DURATION * 0.79;
  const fadeSpan = DURATION - fadeFrom;
  const structFade = DURATION * 0.84;

  const apexAt = calm ? 0.16 : 0.10 + cascade * 0.95;
  const apexSize = 0.62 * W;

  // ---- 1. Palace ceiling tiers (the object), outer and lower first, inner and higher on top.
  // ---- 2. Luminous tiers: each tier's glow layer starts when the ascending light reaches it.
  for (let i = 0; i < n; i += 1) {
    const t = i / Math.max(1, n - 1);
    const wi = W * (1 - NARROW * t);
    const hi = wi * SQUASH;
    const yi = rise * SQUASH * W * NARROW * t;
    const sizeX = wi / OCT_R;
    const sizeY = hi / OCT_R;

    // The structure holds steady, then shrinks or fades cleanly away at the end.
    const aStruct = (u: number): number => clamp01((DURATION - u * DURATION) / (DURATION - structFade));
    fx.shape(palaceTier, {
      name: 'tiers',
      dur: DURATION,
      pos: [0, yi],
      size: [sizeX, sizeY],
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      glow: flat ? 0 : 0.1,
      alpha: aStruct,
      p: { radius: OCT_R, band: lip, coffers, simple },
    });

    const s = calm ? 0.05 + 0.06 * cascade * t : 0.10 + cascade * t;
    const dur = Math.max(0.2, DURATION - s);
    const aGlow = (u: number): number => {
      const at = s + u * dur;
      const up = ease.outCubic(clamp01((at - s) / 0.16));
      const down = ease.inOut(clamp01((DURATION - at) / fadeSpan));
      return up * down;
    };
    fx.shape(tierGlow, {
      name: 'glow',
      at: s,
      dur,
      pos: [0, yi],
      size: [sizeX, sizeY],
      color: 'core',
      color2: 'accent',
      color3: 'secondary',
      glow: flat ? 0.14 : 0.62,
      alpha: aGlow,
      p: {
        radius: OCT_R,
        band: lip,
        coffers,
        bloom,
        solid: flat ? 1 : 0,
        glint: calm ? 0 : 1,
        phase: seedPhase + i * 1.15,
        simple,
      },
    });
  }

  // ---- 3. Rising crest of light: a pointed chevron climbing from the lowest tier to the crown.
  if (!calm) {
    const crestY0 = -SQUASH * W * 1.06;
    const crestY1 = rise * SQUASH * W * NARROW + 0.06 * W;
    const crestDur = Math.min(DURATION - 0.1, cascade * 0.95 + 0.16);
    const aCrest = (u: number): number => {
      const at = u * crestDur;
      const up = ease.out(clamp01(at / 0.1));
      const down = clamp01((1 - u) / 0.22);
      return up * down;
    };
    fx.shape(risingCrest, {
      name: 'crest',
      at: 0.06,
      dur: crestDur,
      pos: (u) => [0, crestY0 + (crestY1 - crestY0) * ease.inOut(clamp01(u))],
      size: [1.18 * W, 0.27 * W],
      color: 'core',
      color2: 'accent',
      color3: 'primary',
      glow: flat ? 0.15 : 0.78,
      alpha: aCrest,
      p: { solid: flat ? 1 : 0, thick: 0.13, span: 0.78 },
    });
  }

  // ---- 4. Crown medallion and sunburst opening when the glow reaches the top tier.
  const apexDur = Math.max(0.2, DURATION - apexAt);
  const aApex = (u: number): number => {
    const at = apexAt + u * apexDur;
    const up = ease.outCubic(clamp01((at - apexAt) / 0.12));
    const down = ease.inOut(clamp01((DURATION - at) / fadeSpan));
    return up * down;
  };
  const apexOpen = (u: number): number => {
    if (calm) return 0.82;
    return 0.25 + 0.75 * ease.outCubic(clamp01((u * apexDur) / 0.28));
  };
  fx.shape(apexCrown, {
    name: 'apex',
    at: apexAt,
    dur: apexDur,
    pos: [0, rise * SQUASH * W * NARROW],
    size: apexSize,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: flat ? 0.15 : 0.86,
    alpha: aApex,
    p: {
      rays: Math.round(rays),
      open: apexOpen,
      solid: flat ? 1 : 0,
      spin: calm ? 0 : 1,
      phase: seedPhase,
    },
  });

  // ---- 5. Golden motes lifting off the lit ceiling on real upward (negative) gravity.
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    at: 0.06,
    count: Math.round(motes * fx.intensity),
    emit: 0.85,
    life: [0.75, 1.35],
    from: { shape: 'box', w: W * 1.6, h: SQUASH * W * 1.5, at: [0, 0.06] },
    dir: Math.PI / 2,
    spread: calm ? 0.35 : 0.85,
    speed: calm ? [0.05, 0.2] : [0.15, 0.55],
    gravity: calm ? -0.45 : -1.05,
    drag: 0.3,
    wobble: { amp: calm ? 0.015 : 0.045, freq: calm ? 0.8 : 1.6 },
    size: [0.055 * k, 0.105 * k],
    sizeOver: keys([0, 0.45], [0.25, 1], [0.75, 0.85], [1, 0.3]),
    alphaOver: keys([0, 0.15], [0.22, 1], [0.62, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: 0.85,
  });

  fx.sound('rise', { at: 0.04, volume: 0.42 });
  fx.sound('chime', { at: apexAt, volume: 0.4, pitch: 1.05 });
}

export default defineEffect({
  id: 'light.palace-ceiling-tiers',
  title: 'Palace ceiling tiers',
  category: 'light',
  use: 'Ignite a palace ceiling above a room: place it at the ceiling centre so each carved tier lights from the outer rim up to the crown.',
  find: {
    en: ['palace ceiling tiers glow upward', 'palace ceiling', 'tiered coffered ceiling', 'ceiling tiers light up', 'royal ceiling glow'],
    zh: ['宫殿天花板层级向上发光', '宫殿藻井发光', '天花板分层亮起', '宫殿穹顶灯光', '层层向上发光'],
  },
  events: ['level.start', 'victory'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  extentMax: 3.4,
  kind: 'lamprow',
  objects: ['tiers'],
  params: {
    tiers: { default: 4, min: 2, max: 5, about: 'Number of nested octagonal ceiling tiers from the outer rim up to the crown.' },
    span: { default: 1.9, min: 1.35, max: 2.55, about: 'Half-width of the widest outer tier in effect units.' },
    rise: { default: 0.62, min: 0.12, max: 0.92, about: 'How far each higher tier shifts upward toward the crown, as a share of the room it leaves.' },
    lip: { default: 0.17, min: 0.06, max: 0.3, about: 'Share of each tier covered by its carved coffer band.' },
    cascade: { default: 0.95, min: 0.35, max: 1.4, about: 'Seconds the glow takes to climb from the lowest tier to the crown.' },
    bloom: { default: 0.7, min: 0.2, max: 1.3, about: 'Size of the warm glow halo around each lit tier.' },
    rays: { default: 12, min: 6, max: 24, about: 'Number of sunburst rays around the crown medallion.' },
    motes: { default: 24, min: 8, max: 48, about: 'Number of golden dust motes drifting upward from the lit tiers.' },
  },
  variants: {
    grand: {
      about: 'A grand five-tier ceiling, wider and taller, with a dense crown sunburst and a slow golden climb.',
      params: { tiers: 5, span: 2.35, rise: 0.78, cascade: 1.25, rays: 20, motes: 38, bloom: 0.95, lip: 0.15 },
    },
    jade: {
      about: 'A jade-green lacquer ceiling with three tiers and a quick cool cascade.',
      colors: ['#2be6b0', '#0c5b55', '#d9fff4', '#f4fffb'],
      params: { tiers: 3, cascade: 0.55, rays: 8, motes: 16, lip: 0.22, bloom: 0.85 },
    },
    mini: {
      about: 'A compact two-tier ceiling with a small quiet crown and few motes, for tight rooms.',
      params: { tiers: 2, span: 1.4, rise: 0.35, cascade: 1.25, rays: 6, motes: 8, bloom: 0.35, lip: 0.14 },
    },
    crimson: {
      about: 'A crimson and rose-gold palace ceiling that climbs faster with fewer, brighter rays.',
      colors: ['#ff4d6d', '#7a1330', '#ffd166', '#fff1e0'],
      params: { tiers: 4, rise: 0.85, cascade: 0.6, rays: 16, motes: 30, bloom: 1.1, lip: 0.2 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
