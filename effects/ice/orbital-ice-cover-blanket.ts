import { bump, clamp01, defineEffect, ease, fall, keys, lerp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { orbitalCoverDrum, orbitalCoverSheet, orbitalIceShelf } from '../../shapes/ice-orbital-ice-cover-blanket.ts';

type Params =
  | 'unrollSpeed'
  | 'sheetWidth'
  | 'sheetLength'
  | 'drumSize'
  | 'panelCount'
  | 'sheenStrength'
  | 'frostSpray'
  | 'edgeGlints';

/** Total play duration in seconds (once). */
const DUR = 2.2;
/** Slices along the sheet unroll path for emitting frost spray right along the advancing leading edge. */
const SLICES = 6;

/** Shared builder for normal and reduced-motion (`calm = true`) versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const width = fx.p.sheetWidth * k;
  const length = fx.p.sheetLength * k;
  const drumR = fx.p.drumSize * k;
  const unrollSpeed = fx.p.unrollSpeed;
  const panels = Math.round(fx.p.panelCount);
  const sheen = fx.p.sheenStrength;
  const seedPhase = fx.rand.next();

  // Timing phases (in seconds of the 2.2s once play):
  // - open: 0 .. 0.14s (faceted sea-ice floe & payout drum settle cleanly into frame)
  // - unroll: 0.10 .. lockAt (drum rotates and empties while paying out the reflective blanket rightward)
  // - hold: lockAt .. closeStart (fully deployed blanket gleams taut across the frozen sea)
  // - close: closeStart .. endAt (sheet cleanly sweeps/folds out along x; drum & floe retract cleanly to 0)
  const unrollStart = 0.1;
  const unrollDur = clamp01((1.26 / unrollSpeed) / 1.8) * 1.44 + 0.24;
  const lockAt = Math.min(1.64, unrollStart + unrollDur);
  const closeStart = Math.max(lockAt + 0.14, 1.72);
  const endAt = flat ? 2.04 : 2.12;

  /** Unroll progress 0..1 at global play time t (seconds). */
  const progressAt = (t: number): number => {
    if (t <= unrollStart) return 0;
    if (t >= lockAt) return 1;
    const f = (t - unrollStart) / Math.max(0.05, lockAt - unrollStart);
    return ease.inOut(f) * 0.45 + ease.outCubic(f) * 0.55;
  };

  /** Close sweep fraction 0..1 for the blanket (completes slightly ahead of iceBed so corners stay framed). */
  const sheetEndAt = closeStart + (endAt - closeStart) * 0.82;
  const closeAt = (t: number): number => {
    if (t <= closeStart) return 0;
    if (t >= sheetEndAt) return 1;
    return ease.inCubic((t - closeStart) / Math.max(0.05, sheetEndAt - closeStart));
  };

  // Layout coordinates in world units (centred around origin [0, 0]):
  // Drum sits on the left end of the ice shelf; reflective blanket pays out rightward along +x.
  const drumX = -length * 0.46;
  const sheetStartX = drumX + drumR * 0.12;
  const sheetEndX = length * 0.46;
  const travel = Math.max(0.65, sheetEndX - sheetStartX);

  // Quad half-sizes with generous margin so glow, facets & ink outlines never clip.
  const bedHalfW = Math.max(1.25, length * 0.62 + drumR * 0.48);
  const bedHalfH = Math.max(0.95, width * 0.78 + 0.24);
  const sheetHalfW = Math.max(1.15, length * 0.56 + drumR * 0.35);
  const sheetHalfH = Math.max(0.75, width * 0.62 + 0.18);

  const toBedUvX = (wx: number): number => clamp01((wx / bedHalfW) * 0.5 + 0.5) * 2 - 1;
  const toSheetUvX = (wx: number): number => clamp01((wx / sheetHalfW) * 0.5 + 0.5) * 2 - 1;

  // ---- 1. Stationary faceted sea-ice floe beneath the unrolling cover ----
  const bedLeftW = drumX - drumR * 0.78;
  const bedRightW = sheetEndX + 0.36;
  fx.shape(orbitalIceShelf, {
    name: 'iceBed',
    at: 0,
    dur: endAt,
    pos: [0, 0],
    size: [bedHalfW, bedHalfH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0], [0.08, 0.88], [closeStart / endAt, 0.88], [1, 0]),
    glow: 0.22,
    p: {
      // Anchored under the drum on open (zero floating gap at frame 1), then sweeps closed cleanly behind the sheet!
      x0: (u) => {
        const t = u * endAt;
        const bedCloseStart = closeStart + 0.07;
        const c = t > bedCloseStart ? ease.inCubic((t - bedCloseStart) / Math.max(0.05, endAt - bedCloseStart)) : 0;
        return toBedUvX(lerp(bedLeftW, bedRightW, c * 0.92));
      },
      x1: (u) => {
        const t = u * endAt;
        const up = t < 0.14 ? ease.outCubic(t / 0.14) : 1;
        return toBedUvX(lerp(drumX + drumR * 0.9, bedRightW, up));
      },
      halfH: Math.min(0.86, (width * 0.68) / bedHalfH),
      shadeX: (u) => {
        const t = u * endAt;
        const p = progressAt(t);
        const leadW = sheetStartX + travel * p;
        return toBedUvX(leadW);
      },
      open: (u) => {
        const t = u * endAt;
        const up = t < 0.14 ? 0.35 + 0.65 * ease.outCubic(t / 0.14) : 1;
        const bedFadeStart = closeStart + (endAt - closeStart) * 0.55;
        const down = t > bedFadeStart ? 1 - ease.inCubic((t - bedFadeStart) / Math.max(0.05, endAt - bedFadeStart)) : 1;
        return clamp01(Math.min(up, down));
      },
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Unrolling reflective thermal foil blanket ----
  const sheetAnchorUv = toSheetUvX(sheetStartX);
  const sheetHalfHUv = Math.min(0.82, (width * 0.5) / sheetHalfH);
  fx.shape(orbitalCoverSheet, {
    name: 'sheet',
    at: unrollStart,
    dur: sheetEndAt - unrollStart,
    pos: [0, 0],
    size: [sheetHalfW, sheetHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0.2], [0.06, 1], [(closeStart - unrollStart) / (sheetEndAt - unrollStart), 1], [1, 0]),
    glow: 0.42,
    p: {
      x0: (u) => {
        const t = unrollStart + u * (sheetEndAt - unrollStart);
        // On close, left edge sweeps smoothly rightward to meet the leading edge so flat themes never squish or ghost!
        const c = closeAt(t);
        return toSheetUvX(sheetStartX + travel * c);
      },
      x1: (u) => {
        const t = unrollStart + u * (sheetEndAt - unrollStart);
        const p = progressAt(t);
        return toSheetUvX(sheetStartX + travel * p);
      },
      anchorX: sheetAnchorUv,
      halfH: sheetHalfHUv,
      panels,
      sheen,
      sheenPos: (u) => (calm ? 0.42 + 0.14 * seedPhase : (0.12 + 0.18 * seedPhase + u * 0.84) % 1),
      ripple: calm ? 0 : 0.02,
      solid: flat ? 1 : 0,
      specBoost: own('sheet') ? 0 : 1,
    },
  });

  // ---- 3. Luminous tension-hem sheen streaks & leading-edge roller skim ribbon ----
  const hemW = Math.max(0.05, width * 0.056) * (0.65 + 0.35 * Math.min(sheen, 1.5));
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'hemRibbons',
      at: unrollStart + 0.02,
      dur: sheetEndAt - unrollStart - 0.02,
      path: (s, u) => {
        const t = unrollStart + 0.02 + u * (sheetEndAt - unrollStart - 0.02);
        const p = progressAt(t);
        const c = closeAt(t);
        const x0 = sheetStartX + travel * c;
        const x1 = sheetStartX + travel * p;
        return [lerp(x0, x1, s), side * width * 0.49];
      },
      head: (u) => {
        const t = unrollStart + 0.02 + u * (sheetEndAt - unrollStart - 0.02);
        return Math.max(0.02, progressAt(t));
      },
      tail: (u) => {
        const t = unrollStart + 0.02 + u * (sheetEndAt - unrollStart - 0.02);
        const c = closeAt(t);
        // Trail behind the advancing edge during unroll, then sweep closed cleanly.
        return Math.min(1, Math.max(c, progressAt(t) - 0.62));
      },
      width: (u) => {
        const t = unrollStart + 0.02 + u * (sheetEndAt - unrollStart - 0.02);
        const lockPulse = 1 + 0.55 * Math.exp(-(((t - lockAt) / 0.14) ** 2));
        return hemW * lockPulse * (1 - closeAt(t));
      },
      taper: (s) => 0.35 + 0.65 * Math.sin(s * Math.PI),
      color: own('hemRibbons') ? ['primary', 'secondary'] : flat ? 'accent' : ['accent', 'core', 'primary'],
      alpha: flat ? 1 : keys([0, 0.2], [0.1, 0.95], [0.8, 0.85], [1, 0]),
      glow: 0.85,
      segments: 16,
    });
  }

  // Leading-edge luminous skim ribbon riding the front roller batten across the ice.
  fx.ribbon({
    name: 'hemRibbons',
    at: unrollStart + 0.02,
    dur: sheetEndAt - unrollStart - 0.02,
    path: (s, u) => {
      const t = unrollStart + 0.02 + u * (sheetEndAt - unrollStart - 0.02);
      const p = progressAt(t);
      const x = sheetStartX + travel * p;
      const half = width * 0.51;
      return [x, lerp(-half, half, s)];
    },
    head: 1,
    tail: 0,
    width: (u) => {
      const t = unrollStart + 0.02 + u * (sheetEndAt - unrollStart - 0.02);
      const lockBurst = 1 + 0.9 * Math.exp(-(((t - lockAt) / 0.13) ** 2));
      return Math.max(0.055, width * 0.072) * (0.65 + 0.35 * sheen) * lockBurst * (1 - closeAt(t));
    },
    taper: (s) => 0.4 + 0.6 * Math.sin(s * Math.PI),
    color: own('hemRibbons') ? ['primary', 'secondary'] : [hot('hemRibbons'), 'accent', hot('hemRibbons')],
    alpha: flat ? 1 : keys([0, 0.3], [0.1, 0.95], [0.8, 0.85], [1, 0]),
    glow: 0.95,
    segments: 12,
  });

  // ---- 4. Rotating cylindrical orbital payout drum on the left ice shelf ----
  const drumQuadW = Math.max(0.62, drumR * 1.95);
  const drumQuadH = Math.max(0.85, width * 0.66 + drumR * 0.68);
  const turnsTotal = calm ? 0 : 1.7 + 1.6 * unrollSpeed;
  // Once the drum empties and the close starts, the empty spool retracts cleanly slightly before the sheet sweep ends.
  const drumEndAt = closeStart + (endAt - closeStart) * 0.72;
  fx.shape(orbitalCoverDrum, {
    name: 'drum',
    at: 0,
    dur: drumEndAt,
    pos: [drumX, 0],
    size: [drumQuadW, drumQuadH],
    color: 'secondary',
    color2: 'accent',
    color3: hot('drum'),
    alpha: flat ? 1 : keys([0, 0], [0.06, 1], [closeStart / drumEndAt, 1], [1, 0]),
    glow: 0.35,
    p: {
      // Wound foil barrel visibly empties from full roll down to the bare core spindle!
      rollW: (u) => {
        const p = progressAt(u * drumEndAt);
        const radiusNow = drumR * lerp(1.0, 0.38, p);
        return Math.min(0.62, radiusNow / drumQuadW);
      },
      barrelH: Math.min(0.74, (width * 0.51) / drumQuadH),
      flangeW: Math.min(0.76, (drumR * 1.15) / drumQuadW),
      flangeT: Math.min(0.15, Math.max(0.068, (drumR * 0.28) / drumQuadH)),
      spin: (u) => progressAt(u * drumEndAt) * turnsTotal + seedPhase,
      open: (u) => {
        const t = u * drumEndAt;
        const up = t < 0.14 ? ease.outCubic(t / 0.14) : 1;
        const down = t > closeStart ? 1 - ease.inCubic((t - closeStart) / Math.max(0.05, drumEndAt - closeStart)) : 1;
        return clamp01(Math.min(up, down));
      },
      solid: flat ? 1 : 0,
    },
  });

  // ---- 5. Lively frost spray & snow chips kicked up ahead of the advancing leading edge ----
  const totalSpray = Math.round(fx.p.frostSpray * fx.intensity);
  if (totalSpray >= 1) {
    const share = (total: number, i: number): number =>
      Math.round((total * (i + 1)) / SLICES) - Math.round((total * i) / SLICES);
    const sliceSpan = Math.max(0.08, lockAt - unrollStart);
    for (let i = 0; i < SLICES; i += 1) {
      const s0 = i / SLICES;
      const s1 = (i + 1) / SLICES;
      const sm = 0.5 * (s0 + s1);
      const sliceAt = unrollStart + s0 * sliceSpan;
      const sliceEmit = Math.max(0.04, (s1 - s0) * sliceSpan);
      const xPos = sheetStartX + travel * progressAt(unrollStart + sm * sliceSpan) + 0.05;
      const halfSpanY = width * 0.49;
      const nShards = share(Math.ceil(totalSpray * 0.58), i);
      const nPuffs = share(Math.floor(totalSpray * 0.42), i);
      const maxLife = Math.max(0.2, Math.min(0.54, endAt - 0.1 - sliceAt - sliceEmit));

      if (nShards >= 1) {
        fx.sprites({
          name: 'frostSpray',
          sprite: 'shard',
          count: nShards,
          at: sliceAt,
          emit: sliceEmit,
          life: [maxLife * 0.52, maxLife],
          from: { shape: 'line', from: [xPos, -halfSpanY], to: [xPos, halfSpanY] },
          dir: 0.25,
          spread: 1.85,
          speed: calm ? [0.5, 1.1] : [1.2, 2.7],
          drag: 3.2,
          gravity: 4.4,
          size: pixel ? [0.06, 0.095] : [0.07, 0.125],
          aspect: pixel ? [1, 1.35] : [1.35, 2.3],
          rot: pixel ? 0 : 'velocity',
          sizeOver: fall(0.32),
          ...(flat ? {} : { alphaOver: fall(0.45) }),
          color: own('frostSpray') ? ['primary', 'secondary'] : [hot('frostSpray'), 'primary', 'secondary'],
          glow: 0.8,
        });
      }
      if (nPuffs >= 1) {
        fx.sprites({
          name: 'frostSpray',
          sprite: 'puff',
          count: nPuffs,
          at: sliceAt + 0.02,
          emit: sliceEmit,
          life: [maxLife * 0.55, maxLife],
          from: { shape: 'line', from: [xPos, -halfSpanY], to: [xPos, halfSpanY] },
          dir: 0.18,
          spread: 2.1,
          speed: calm ? [0.35, 0.8] : [0.75, 1.8],
          drag: 3.6,
          gravity: 2.4,
          size: [0.095, 0.165],
          sizeOver: bump(0.32),
          ...(flat ? {} : { alphaOver: fall(0.4) }),
          color: ['primary', 'secondary'],
          glow: 0.35,
        });
      }
    }
  }

  // ---- 6. Sparkling ice-shelf glints & batten lock flares along the settled cover ----
  const totalGlints = Math.round(fx.p.edgeGlints * fx.intensity);
  if (totalGlints >= 1) {
    const glintStart = unrollStart + 0.16;
    const glintEmit = Math.max(0.22, lockAt - glintStart + 0.12);
    const glintMaxLife = Math.max(0.22, Math.min(0.44, endAt - 0.1 - glintStart - glintEmit * 0.5));
    fx.sprites({
      name: 'edgeGlints',
      sprite: 'flare',
      count: totalGlints,
      at: glintStart,
      emit: glintEmit,
      life: [glintMaxLife * 0.55, glintMaxLife],
      from: { shape: 'box', w: travel * 0.94, h: width * 0.98, at: [sheetStartX + travel * 0.5, 0] },
      speed: calm ? [0.1, 0.25] : [0.22, 0.65],
      drag: 2.4,
      gravity: -0.8,
      size: [0.095, 0.175],
      sizeOver: keys([0, 0.2], [0.28, 1], [0.62, 0.82], [1, 0]),
      spin: calm || pixel ? 0 : [-2.4, 2.4],
      ...(flat ? {} : { alphaOver: bump(0.4) }),
      color: own('edgeGlints') ? ['primary', 'secondary'] : [hot('edgeGlints'), 'accent'],
      glow: 0.95,
    });
  }

  // ---- 7. Reflective sky-glint light sweeping across the ice shelf ----
  fx.light({
    name: 'light',
    at: 0.04,
    dur: endAt - 0.04,
    pos: [0, 0],
    color: 'primary',
    intensity: keys([0, 0], [0.15, 0.78], [lockAt / endAt, 1.2], [closeStart / endAt, 0.75], [1, 0]),
    radius: Math.max(2.6, length * 1.15),
  });

  // ---- Sound & camera feel ----
  fx.sound('whoosh', { at: 0.04, pitch: 0.65, volume: 0.85 });
  fx.sound('sweep', { at: 0.2, pitch: 0.9 + 0.12 * (unrollSpeed - 1), volume: 0.75 });
  fx.sound('sparkle', { at: lockAt, pitch: 1.05, volume: 0.65 });
  if (!calm) {
    fx.feel({ at: 0.04, shake: 0.05 });
    fx.feel({ at: lockAt, shake: 0.08, zoom: 0.015 });
  }
}

export default defineEffect({
  id: 'ice.orbital-ice-cover-blanket',
  title: 'Orbital Ice Cover Blanket',
  category: 'ice',
  kind: 'peel',
  objects: ['drum', 'iceBed'],
  use: 'An orbital reflective sheet unrolls from a turning ice-shelf drum across a frozen sea; place it where the cover anchors and point it along the unroll direction.',
  find: {
    en: ['orbital ice cover', 'reflective blanket', 'ice sheet drum', 'thermal foil', 'unroll sheet', 'ice shelf', 'frozen sea cover', 'polar blanket'],
    zh: ['轨道冰盖毯', '反光冰毯', '冰面卷轴展开', '极地遮阳膜', '冰架滚筒'],
  },
  events: ['spawn', 'checkpoint', 'level.start'],
  timing: 'once',
  duration: DUR,
  extent: 2.1,
  extentMax: 3.1,
  elemental: true,
  source: 'orbital-ice-cover-blanket/quelmor-sheet-drum-spin-out',
  params: {
    unrollSpeed: {
      default: 1.0,
      min: 0.5,
      max: 1.8,
      about: 'How briskly the drum turns and pays out the reflective cover across the frozen sea.',
    },
    sheetWidth: {
      default: 1.45,
      min: 0.7,
      max: 2.1,
      about: 'Cross-sea width of the reflective cover blanket and its paying-out drum, in units.',
    },
    sheetLength: {
      default: 2.75,
      min: 1.5,
      max: 3.6,
      about: 'Total reach the reflective blanket unrolls across the frozen sea, in units.',
    },
    drumSize: {
      default: 0.48,
      min: 0.28,
      max: 0.68,
      about: 'Radius of the heavy orbital spool drum and end flanges on the ice shelf, in units.',
    },
    panelCount: {
      default: 6,
      min: 3,
      max: 12,
      about: 'Number of ribbed reflective foil panels folded along the unrolling sheet; rounded to a whole number.',
    },
    sheenStrength: {
      default: 1.0,
      min: 0.25,
      max: 1.85,
      about: 'Intensity and width of the sweeping sky-reflection band and edge sheen across the cover.',
    },
    frostSpray: {
      default: 26,
      min: 0,
      max: 52,
      about: 'Crisp snow crystals and frost chips kicked up along the sliding leading edge; 0 for none.',
    },
    edgeGlints: {
      default: 14,
      min: 0,
      max: 30,
      about: 'Sparkling ice-shelf glints and lock-batten flares twinkling along the settled blanket; 0 for none.',
    },
  },
  variants: {
    solarFoil: {
      about: 'Warm gold-copper thermal foil rolling out across a sunlit frozen sea with bright specular sheen.',
      colors: ['#f5c85b', '#9e5a24', '#fff0a6', '#ffffff'],
      params: { sheenStrength: 1.65, panelCount: 8, edgeGlints: 22 },
    },
    polarNight: {
      about: 'Deep indigo-cyan orbital shading blanket unrolling slowly under polar twilight with heavy frost spray.',
      colors: ['#4fd2ff', '#1b4a8a', '#9bf2ff'],
      speed: 0.8,
      params: { unrollSpeed: 0.7, sheenStrength: 0.6, frostSpray: 38, edgeGlints: 6 },
    },
    wideSpan: {
      about: 'An extra-wide planetary sea cover with a heavy drum and broad ribbed bays sweeping across a vast stretch of ice.',
      params: { sheetWidth: 1.95, sheetLength: 3.4, drumSize: 0.62, panelCount: 10, frostSpray: 40 },
      shake: 1.6,
    },
    rapidDeploy: {
      about: 'Emergency high-speed spool spin-out snapping a narrow silver-violet cover onto the ice with a brisk frost wake.',
      colors: ['#c4d8ff', '#4b5ba8', '#ff96d5'],
      speed: 1.35,
      params: { unrollSpeed: 1.7, sheetWidth: 0.9, panelCount: 4, frostSpray: 44 },
      pitch: 1.2,
    },
    calmSurvey: {
      about: 'A quiet, compact blanket unroll with soft jade-mint foil, no kicked-up frost spray and no edge ribbons.',
      colors: ['#63e6c5', '#216e73', '#d4ff8f'],
      params: { sheetWidth: 1.0, sheetLength: 1.85, drumSize: 0.34, frostSpray: 0, edgeGlints: 8 },
      parts: { hemRibbons: { off: true } },
      volume: 0.6,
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
