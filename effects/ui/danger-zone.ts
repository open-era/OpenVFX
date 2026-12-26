import { clamp01, defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import type { Fx, Origin } from '../../core/index.ts';
import { dangerFill, dangerFlash, dangerOutline } from '../../shapes/danger-zone.ts';

type Params =
  | 'radius'
  | 'warningTime'
  | 'shape'
  | 'fillMode'
  | 'spread'
  | 'outlineWidth'
  | 'stripes'
  | 'sparks';

const DURATION = 1.8;
// Fraction of the quad's half-size occupied by the circle footprint, leaving margin so rim glow never clips the quad edge.
const CIRCLE_UV = 0.82;

/** Compute quad placement, half-size, and matching particle emitter origin for circle (0), cone (1), or lane (2). */
function footprintLayout(
  kind: number,
  R: number,
  spread: number,
): { pos: readonly [number, number]; quad: number; origin: Origin; burstOrigin: Origin } {
  const qCircle = R / CIRCLE_UV;
  if (kind === 1) {
    // Forward cone with apex at (0, 0) pointing along +x.
    const quad = qCircle * 0.62;
    const cx = 0.74 * quad;
    const ang = 0.28 + (0.86 - 0.28) * clamp01((spread - 0.25) / 0.75);
    const arcR = 1.48 * quad;
    return {
      pos: [cx, 0],
      quad,
      origin: { shape: 'arc', r: arcR * 0.96, a0: -ang, a1: ang, at: [0, 0] },
      burstOrigin: { shape: 'arc', r: arcR * 0.65, a0: -ang * 0.85, a1: ang * 0.85, at: [0, 0] },
    };
  }
  if (kind === 2) {
    // Forward rectangular lane starting at (0, 0) along +x.
    const quad = qCircle * 0.60;
    const cx = 0.82 * quad;
    const halfH = (0.22 + (0.56 - 0.22) * clamp01((spread - 0.25) / 0.75)) * quad;
    return {
      pos: [cx, 0],
      quad,
      origin: { shape: 'box', w: 1.6 * quad, h: halfH * 1.9, at: [cx, 0] },
      burstOrigin: { shape: 'box', w: 1.5 * quad, h: halfH * 1.6, at: [cx, 0] },
    };
  }
  // Circle centred on (0, 0).
  return {
    pos: [0, 0],
    quad: qCircle,
    origin: { shape: 'ring', r: R },
    burstOrigin: { shape: 'disc', r: R * 0.92 },
  };
}

/** Shared builder for full motion and reduced motion (`calm`). */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const warn = fx.p.warningTime;
  const kind = Math.round(fx.p.shape);
  const mode = Math.round(fx.p.fillMode);
  const spread = fx.p.spread;
  const outlineW = fx.p.outlineWidth;
  const stripes = fx.p.stripes;
  const sparkCount = fx.p.sparks;

  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  const k = Math.sqrt(fx.intensity);
  const layout = footprintLayout(kind, R, spread);

  // Cleanly end well before DURATION so stepped themes (12/15 fps) never pop or leave a ghost.
  const impactHold = 0.12;
  const fadeStart = warn + impactHold;
  const endCap = DURATION - 0.09;
  const fadeDur = Math.max(0.18, Math.min(0.42, endCap - fadeStart));
  const fadeEnd = fadeStart + fadeDur;

  // Progressive fill curve: steady, clearly legible telegraph accelerating slightly right into impact.
  const fillProgress = (u: number): number => {
    const t = u * fadeEnd;
    if (t >= warn) return 1;
    const w = clamp01(t / Math.max(0.05, warn));
    return 0.82 * w + 0.18 * w * w;
  };
  // Brief brightness surge when the zone hits 100% full right at `warn`.
  const impactSurge = (u: number): number => {
    const t = u * fadeEnd;
    if (t < warn) {
      const lead = clamp01((t - warn * 0.9) / Math.max(0.05, warn * 0.1));
      return 0.22 * lead * lead;
    }
    return 1 - ease.out(clamp01((t - warn) / (impactHold + fadeDur * 0.65)));
  };
  // Flat themes shrink/collapse cleanly at exit instead of fading by alpha.
  const exitShrink = (u: number): number => {
    const t = u * fadeEnd;
    if (t <= fadeStart) return 1;
    const f = clamp01((t - fadeStart) / fadeDur);
    return flat ? Math.max(0, 1 - ease.in(clamp01(f / 0.84))) : 1;
  };
  const bodyAlpha = (u: number): number => {
    const t = u * fadeEnd;
    if (t <= fadeStart) return 1;
    const f = clamp01((t - fadeStart) / fadeDur);
    return flat ? (f < 0.84 ? 1 : 0) : 1 - ease.in(f);
  };

  // Wider outline in flat themes so toon's ink border frames a vivid red stroke instead of swallowing it.
  const baseLineW = (flat ? 0.058 * Math.sqrt(chunk) : 0.044) * outlineW;

  // 1. Progressive interior fill on the floor (ground space), behind the crisp perimeter outline.
  fx.shape(dangerFill, {
    name: 'fill',
    space: 'ground',
    dur: fadeEnd,
    pos: layout.pos,
    size: layout.quad,
    color: 'bad',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.55 : 0.05,
    alpha: bodyAlpha,
    p: {
      kind,
      mode,
      spread,
      fill: fillProgress,
      width: baseLineW * 0.92,
      stripes: calm ? stripes * 0.65 : stripes,
      flash: impactSurge,
      shrink: exitShrink,
      scroll: calm ? 0 : 1,
    },
  });
  fx.light({
    name: 'fill',
    dur: fadeEnd,
    pos: layout.pos,
    color: 'bad',
    radius: R * 2.2,
    intensity: (u) => {
      const t = u * fadeEnd;
      if (t <= warn) return (0.35 + 0.65 * clamp01(t / Math.max(0.05, warn))) * k;
      const out = 1 - ease.out(clamp01((t - warn) / Math.max(0.1, fadeEnd - warn)));
      return 1.8 * k * out;
    },
  });

  // 2. Thin, bright perimeter outline shown immediately at t = 0 on the floor (ground space).
  fx.shape(dangerOutline, {
    name: 'outline',
    space: 'ground',
    dur: fadeEnd,
    pos: layout.pos,
    size: layout.quad,
    color: 'bad',
    color2: fx.look.backdrop === 'light' ? 'secondary' : 'core',
    color3: 'accent',
    glow: soft ? 0.85 : 0.08,
    alpha: bodyAlpha,
    p: {
      kind,
      spread,
      width: (u) => baseLineW * (1 + 0.35 * impactSurge(u)),
      flash: impactSurge,
      shrink: exitShrink,
      ticks: 1,
    },
  });

  // 3. One-beat impact flash across the footprint right when the telegraph reaches 100% (`warn`).
  const flashDur = Math.min(0.32, Math.max(0.18, endCap - warn));
  const flashQuad = layout.quad * 1.1;
  fx.shape(dangerFlash, {
    name: 'impactFlash',
    space: 'ground',
    at: warn,
    dur: flashDur,
    pos: layout.pos,
    size: flashQuad,
    color: fx.look.backdrop === 'light' ? 'bad' : 'core',
    color2: 'bad',
    color3: 'secondary',
    glow: soft ? (calm ? 0.35 : 0.62) : 0.08,
    alpha: flat ? (u) => (u < 0.82 ? 1 : 0) : fall(0.08, ease.outCubic),
    p: {
      kind,
      spread,
      grow: calm ? (u) => 0.35 * ease.out(u) : ease.outCubic,
      width: (u) => (flat ? 0.14 : 0.12) * Math.max(0.8, outlineW * 0.8) * (1 - 0.85 * ease.out(u)),
      coreA: (u) => (calm ? 0.25 : 0.42) * (1 - ease.outCubic(clamp01(u / 0.65))),
    },
  });

  // 4. Perimeter warning motes rising buoyantly under negative gravity while the telegraph charges.
  const tickCount = Math.round(sparkCount * (calm ? 0.45 : 0.95) * k);
  if (sparkCount > 0.001 && tickCount > 0) {
    const tickEmit = Math.max(0.15, warn * 0.82);
    const tickLifeMax = Math.max(0.2, Math.min(0.42, fadeEnd - tickEmit - 0.04));
    fx.sprites({
      name: 'ticks',
      sprite: 'mote',
      at: 0.02,
      count: tickCount,
      emit: tickEmit,
      life: [tickLifeMax * 0.55, tickLifeMax],
      from: layout.origin,
      depthOffset: (p) => (p.r[3] - 0.5) * 1.4 * R,
      dir: Math.PI * 0.5,
      spread: 0.55,
      speed: [0.35, 0.95],
      gravity: -2.2,
      drag: 1.4,
      size: [0.06, 0.10],
      sizeOver: keys([0, 0.35], [0.2, 1], [0.75, 0.75], [1, 0]),
      alpha: 1,
      alphaOver: fade(0.08, 0.38),
      color: ['accent', 'bad', 'secondary'],
      glow: 0.85,
    });
  }

  // 5. Impact burst of crisp sparks popping upward under real gravity when the zone triggers at `warn`.
  const burstCount = Math.round(sparkCount * (calm ? 0.4 : 1.2) * k);
  if (sparkCount > 0.001 && burstCount > 0) {
    const burstLifeMax = Math.max(0.18, Math.min(0.38, endCap - warn - 0.04));
    fx.sprites({
      name: 'burst',
      sprite: 'spark',
      at: warn,
      count: burstCount,
      emit: 0.02,
      life: [burstLifeMax * 0.55, burstLifeMax],
      from: layout.burstOrigin,
      depthOffset: (p) => (p.r[3] - 0.5) * 1.6 * R,
      dir: Math.PI * 0.5,
      spread: 1.5,
      speed: calm ? [0.9, 1.8] : [1.8, 4.0],
      gravity: 9.5,
      drag: 1.8,
      size: [0.06, 0.10],
      aspect: [1.6, 3.0],
      rot: 'velocity',
      sizeOver: fall(0.3),
      alpha: 1,
      alphaOver: fade(0.04, 0.36),
      color: ['core', 'accent', 'bad'],
      glow: 0.95,
    });
  }

  // 6. Signal, sound & camera feel: signal fires at exact full warning time.
  fx.signal('impact', warn);
  fx.sound('charge', { at: 0, pitch: 0.85, volume: 0.48 });
  fx.sound('pop', { at: warn * 0.72, pitch: 1.15, volume: 0.32 });
  fx.sound('heavy', { at: warn, pitch: 1.02, volume: 0.82 });
  if (!calm) {
    fx.feel({ at: warn, shake: 0.18, hitstop: 20 });
  }
}

export default defineEffect({
  id: 'ui.danger-zone',
  title: 'Danger zone',
  category: 'ui',
  kind: 'hud',
  objects: [],
  use: 'Warns where an incoming attack will land on the floor: an outline appears at once, fills over the warning time, flashes and fires an "impact" signal, then fades. Place on the ground at the attack origin or target.',
  find: {
    en: ['danger zone', 'ground slam shockwave warning', 'ground slam warning', 'shockwave warning', 'telegraph', 'aoe warning', 'floor indicator', 'attack warning', 'boss telegraph', 'cone warning', 'line telegraph'],
    zh: ['危险区域', '技能预警', '地面红圈', 'Boss预警', '范围提示', '扇形预警', '直线预警'],
  },
  events: ['attack.warning'],
  timing: 'once',
  duration: DURATION,
  extent: 2.4,
  extentMax: 4.5,
  source: 'boss-fights/floor-outline',
  params: {
    radius: { default: 1.6, min: 0.7, max: 3.0, about: 'Size of the danger zone on the floor in units: circle radius, or reach scale for cone and lane.' },
    warningTime: { default: 1.1, min: 0.45, max: 1.4, about: 'Seconds the telegraph takes to fill before flashing and firing the impact signal.' },
    shape: { default: 0, min: 0, max: 2, about: 'Footprint on the floor: 0 is a circle, 1 is a forward cone along +x, 2 is a forward lane along +x (rounded to a whole number).' },
    fillMode: { default: 0, min: 0, max: 1, about: 'How the interior fills over the warning time: 0 fills inward from the rim, 1 fills outward from the centre or origin (rounded to 0 or 1).' },
    spread: { default: 0.55, min: 0.25, max: 1.0, about: 'Opening width of the zone: half-angle in radians for a cone, relative half-width for a lane, or cardinal bracket span for a circle.' },
    outlineWidth: { default: 1, min: 0.45, max: 2.2, about: 'Thickness of the bright perimeter outline and the advancing fill frontier.' },
    stripes: { default: 1, min: 0, max: 2, about: 'Strength and density of the diagonal hazard stripes inside the filled region; 0 draws a clean unstriped fill.' },
    sparks: { default: 14, min: 0, max: 36, about: 'Warning motes rising around the perimeter and impact sparks popping when the zone triggers; 0 leaves a clean floor indicator with no particles.' },
  },
  variants: {
    cone: {
      about: 'A forward breath or cleave telegraph: a directional cone opening along +x that fills from the rim inward.',
      params: { shape: 1, spread: 0.64, radius: 1.8, outlineWidth: 1.2 },
    },
    lane: {
      about: 'A boss charge or beam corridor: a rectangular floor lane along +x filling outward from the caster.',
      params: { shape: 2, fillMode: 1, spread: 0.46, radius: 1.72, stripes: 1.5 },
    },
    nova: {
      about: 'An expanding arcane blast zone in hot magenta and violet that fills rapidly from the centre outward.',
      colors: ['#ff3b9a', '#6d24ff', '#ffe266'],
      params: { shape: 0, fillMode: 1, warningTime: 0.75, radius: 1.85, sparks: 28 },
    },
    poison: {
      about: 'A toxic acid-green floor hazard with thick hazard stripes and a slow, ominous fill.',
      colors: ['#7dff2a', '#235e00', '#eaff80'],
      speed: 0.78,
      params: { radius: 1.75, stripes: 1.9, outlineWidth: 1.4, warningTime: 1.32 },
    },
    crisp: {
      about: 'A clean, high-contrast amber telegraph with no stripes or particles for busy bullet-hell arenas.',
      colors: ['#ffaa1d', '#b84200', '#fff299'],
      params: { stripes: 0, sparks: 0, outlineWidth: 1.35 },
      parts: { ticks: { off: true }, burst: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
