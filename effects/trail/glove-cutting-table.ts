import { bump, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { glovePatternSheet, tailorChalkWedge } from '../../shapes/trail-glove-cutting-table.ts';

type Params =
  | 'lineWidth'
  | 'dustCount'
  | 'drawSpeed'
  | 'patternSize'
  | 'curveArch'
  | 'chalkSize'
  | 'liftGlow'
  | 'tableTilt';

const DUR = 1.5;

/** Builds both the full glove-cutting chalk stroke and its calm reduced-motion version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);

  const S = fx.p.patternSize;
  const arch = fx.p.curveArch;
  const lineW = fx.p.lineWidth;
  const tilt = fx.p.tableTilt;
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);

  // Rotate any pattern-local point by tableTilt so the hide, gusset line, chalk tip and dust stay locked together.
  const rotPt = (x: number, y: number): Vec2 => [x * cosT - y * sinT, x * sinT + y * cosT];

  // Curved glove thumb-gusset outline path for s in 0..1 across the paper pattern.
  const gussetPt = (s: number): Vec2 => {
    const x = (-0.56 + 1.12 * s) * S;
    const baseSlope = (-0.2 + 0.08 * s) * S;
    const thumbCurve = Math.sin(Math.PI * s) ** 1.18 * (0.44 * arch * S) + Math.sin(Math.PI * 2 * s) * (0.045 * S);
    return rotPt(x, baseSlope + thumbCurve);
  };
  const gussetPt3 = (s: number, z: number): [number, number, number] => {
    const [x, y] = gussetPt(s);
    return [x, y, z];
  };

  // Timing phases inside DUR (1.5 s): pattern arrives -> cutter draws gusset -> chalk lifts -> clean fade out by 1.34 s.
  const drawStart = 0.06;
  const drawSpan = Math.max(0.24, Math.min(0.62, 0.48 / fx.p.drawSpeed));
  const drawEnd = drawStart + drawSpan;
  const liftAt = drawEnd * DUR;

  // ---- 1. Leather cutting mat & paper thumb-gusset pattern sheet (`pattern`).
  // Holds steady until the chalk line finishes thinning (1.16 s), then folds away cleanly by 1.35 s.
  const patternQuad = S * 1.26;
  fx.shape(glovePatternSheet, {
    name: 'pattern',
    space: 'ground',
    pos: [0, 0, 0.01],
    dur: DUR * 0.92,
    size: patternQuad,
    rot: tilt,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.35,
    alpha: flat ? 1 : keys([0, 0], [0.09, 0.96], [0.84, 0.96], [1, 0]),
    p: {
      open: keys([0, 0.18], [0.11, 1], [0.84, 1], [0.97, 0]),
      arch,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Curved white tailor's chalk thumb-gusset stroke (`chalkLine`).
  // Draws forward as the chalk glides, stops cleanly where the chalk lifts, then thins away ahead of pattern close.
  const strokeHead = (u: number): number => {
    if (u <= drawStart) return 0;
    if (u >= drawEnd) return 1;
    return ease.inOut((u - drawStart) / drawSpan);
  };
  const strokeWidth = (u: number): number => {
    if (u <= drawStart) return 0;
    const hold = u < 0.68 ? 1 : Math.max(0, 1 - ease.in((u - 0.68) / 0.1));
    return lineW * hold * (pixel ? 1.2 : 1);
  };
  const strokeAlpha = (u: number): number => {
    if (u <= drawStart || u >= 0.78) return 0;
    return u < 0.68 ? 0.98 : Math.max(0, 1 - (u - 0.68) / 0.1);
  };

  // Primary bold chalk body painted strongly in accent so 3-colour lists show vivid contrast in every theme.
  fx.ribbon({
    name: 'chalkLine',
    space: 'ground',
    dur: DUR,
    segments: 28,
    path: (s) => gussetPt3(s, 0.03),
    head: strokeHead,
    tail: 0,
    width: strokeWidth,
    taper: (s) => 0.78 + 0.22 * Math.sin(Math.PI * s) ** 0.45,
    color: ['accent', 'accent', 'accent'],
    alpha: strokeAlpha,
    glow: 0.72,
  });

  // Crisp inner chalk-dust ridge running down the centre of the stroke.
  fx.ribbon({
    name: 'chalkLine',
    space: 'ground',
    dur: DUR,
    segments: 24,
    path: (s) => gussetPt3(s, 0.045),
    head: strokeHead,
    tail: 0,
    width: (u) => strokeWidth(u) * 0.34,
    taper: (s) => 0.72 + 0.28 * Math.sin(Math.PI * s) ** 0.5,
    color: ['core', 'core', 'primary'],
    alpha: (u) => strokeAlpha(u) * (flat ? 1 : 0.9),
    glow: 0.85,
  });

  // ---- 3. Gliding tailor's chalk wedge that traces the stroke and lifts cleanly off at drawEnd (`chalkTip`).
  const chalkDur = Math.min(DUR * 0.88, liftAt + 0.24);
  const chalkLiftFrac = liftAt / chalkDur;
  const chalkQuad = fx.p.chalkSize * 1.34;
  fx.shape(tailorChalkWedge, {
    name: 'chalkTip',
    space: 'ground',
    at: drawStart * DUR,
    dur: Math.max(0.18, chalkDur - drawStart * DUR),
    pos: (u) => {
      const localLift = Math.max(0.05, chalkLiftFrac - drawStart * (DUR / chalkDur));
      const s = u <= localLift ? ease.inOut(u / localLift) : 1;
      const base = gussetPt(s);
      const liftZ = u > localLift ? ease.outCubic((u - localLift) / Math.max(0.05, 1 - localLift)) * 0.42 : 0;
      return [base[0], base[1], 0.065 + liftZ];
    },
    size: (u) => {
      const localLift = Math.max(0.05, chalkLiftFrac - drawStart * (DUR / chalkDur));
      const enter = Math.min(1, u / 0.12);
      const exit = u <= localLift ? 1 : Math.max(0, 1 - ease.in((u - localLift) / Math.max(0.05, 1 - localLift)));
      return chalkQuad * enter * exit;
    },
    rot: (u) => {
      const localLift = Math.max(0.05, chalkLiftFrac - drawStart * (DUR / chalkDur));
      const s = u <= localLift ? ease.inOut(u / localLift) : 1;
      return tilt + (calm ? 0 : (0.5 - s) * 0.24);
    },
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: 0.65,
    alpha: flat ? 1 : keys([0, 0.2], [0.1, 1], [0.78, 1], [1, 0]),
    p: {
      lift: (u) => {
        const localLift = Math.max(0.05, chalkLiftFrac - drawStart * (DUR / chalkDur));
        return u <= localLift ? 0 : ease.out((u - localLift) / Math.max(0.05, 1 - localLift));
      },
      solid: flat ? 1 : 0,
    },
  });

  // ---- 4. Crisp lift glint ring right where the chalk leaves the paper (`liftGlint`).
  const liftPos = gussetPt(1);
  const liftQuad = (0.36 + 0.18 * fx.p.liftGlow) * (S / 1.65);
  if (flat) {
    fx.shape(solidRing, {
      name: 'liftGlint',
      space: 'ground',
      at: liftAt,
      dur: 0.26,
      pos: [liftPos[0], liftPos[1], 0.05],
      size: liftQuad,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: {
        radius: ramp(0.16, 0.68, ease.outCubic),
        width: ramp(0.2, 0, ease.out),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'liftGlint',
      space: 'ground',
      at: liftAt,
      dur: 0.3,
      pos: [liftPos[0], liftPos[1], 0.05],
      size: liftQuad,
      color: 'core',
      color2: 'accent',
      glow: Math.min(1, 0.55 + 0.35 * fx.p.liftGlow),
      alpha: fall(0.18, ease.out),
      p: {
        radius: ramp(0.14, 0.62, ease.outCubic),
        width: ramp(0.18, 0.03, ease.outCubic),
      },
    });
  }

  fx.light({
    name: 'chalkTip',
    at: drawStart * DUR,
    dur: Math.max(0.3, liftAt + 0.3 - drawStart * DUR),
    pos: rotPt(0, 0.1 * S),
    color: 'primary',
    radius: S * 1.4,
    intensity: keys([0, 0.2], [0.2, 0.75 * fx.p.liftGlow], [0.75, 0.65 * fx.p.liftGlow], [1, 0]),
  });

  // ---- 5. Fine chalk dust lifting from the stroke & settling onto the leather (`chalkDust`).
  if (fx.p.dustCount > 0) {
    const stations = 6;
    const puffPer = Math.max(1, Math.round((fx.p.dustCount * 0.48 * k) / stations));
    const grainPer = Math.max(1, Math.round((fx.p.dustCount * 0.52 * k) / stations));

    for (let i = 0; i < stations; i += 1) {
      const s = (i + 0.5) / stations;
      const pt = gussetPt(s);
      const emitAt = (drawStart + s * drawSpan) * DUR;
      const maxLife = Math.max(0.24, Math.min(0.46, DUR * 0.88 - emitAt));

      // Fine buoyant chalk dust puffs lifting gently off the stroke into the workshop air.
      fx.sprites({
        name: 'chalkDust',
        space: 'ground',
        at: emitAt,
        sprite: 'puff',
        count: puffPer,
        emit: 0.04,
        life: [maxLife * 0.68, maxLife],
        depthOffset: p => 0.05 + p.u * 0.42 + (p.r[3] - 0.5) * 0.14,
        from: { shape: 'disc', r: 0.09 + lineW * 0.4, at: pt },
        dir: Math.PI / 2,
        spread: 1.75,
        speed: [0.34, 0.85],
        drag: 3.0,
        gravity: -0.95,
        size: [0.095 + lineW * 0.36, 0.155 + lineW * 0.48],
        sizeOver: keys([0, 0.42], [0.28, 1.08], [1, flat ? 0 : 1.25]),
        alpha: flat ? 0.95 : 0.78,
        alphaOver: flat ? 1 : fall(0.4),
        color: ['accent', 'core'],
        glow: 0.38,
      });

      // Heavier chalk powder grains settling back down onto the leather hide under real gravity.
      fx.sprites({
        name: 'chalkDust',
        space: 'ground',
        at: emitAt + 0.02,
        sprite: 'mote',
        count: grainPer,
        emit: 0.05,
        life: [maxLife * 0.62, maxLife * 0.95],
        depthOffset: p => 0.04 + 4 * p.u * (1 - p.u) * 0.24 + (p.r[3] - 0.5) * 0.08,
        from: { shape: 'disc', r: 0.08 + lineW * 0.35, at: pt },
        dir: Math.PI / 2,
        spread: 2.2,
        speed: [0.45, 1.1],
        drag: 1.7,
        gravity: 4.5,
        size: [0.06, 0.095],
        sizeOver: fall(0.32),
        alphaOver: flat ? 1 : fall(0.42),
        color: ['accent', 'primary'],
        glow: 0.55,
      });
    }
  }

  // ---- 6. Sound and subtle tactile feel.
  fx.sound('whoosh', { at: drawStart * DUR, volume: 0.38, pitch: 1.4 * Math.sqrt(fx.p.drawSpeed) });
  fx.sound('pop', { at: liftAt, volume: 0.46, pitch: 1.22 });
  if (!calm) {
    fx.feel({ at: liftAt, zoom: 0.01 });
  }
}

export default defineEffect({
  id: 'trail.glove-cutting-table',
  title: 'Glove cutting table',
  category: 'trail',
  kind: 'trace',
  objects: ['pattern'],
  source: 'glove-cutting-table/chalk-thumb-gusset-outline',
  use: 'A cutter draws a curved thumb-gusset outline in chalk across a paper glove pattern on leather, lifting fine dust that settles on the hide before the chalk lifts cleanly away; place centred on the pattern or workbench.',
  find: {
    en: ['glove cutting', 'chalk outline', 'tailor chalk', 'thumb gusset', 'paper pattern', 'leather craft', 'chalk dust', 'pattern trace'],
    zh: ['手套裁剪', '粉笔画线', '裁缝粉笔', '拇指三角片', '纸样', '皮革工艺', '粉笔灰'],
  },
  events: ['ui.select', 'ui.confirm'],
  timing: 'once',
  duration: DUR,
  extent: 2.35,
  extentMax: 3.35,
  params: {
    lineWidth: {
      default: 0.165,
      min: 0.075,
      max: 0.25,
      about: 'Thickness of the curved tailor\'s chalk thumb-gusset stroke in units.',
    },
    dustCount: {
      default: 32,
      min: 0,
      max: 56,
      about: 'Total fine chalk dust puffs lifting from the stroke and grains settling on the leather; 0 for none.',
    },
    drawSpeed: {
      default: 1.0,
      min: 0.55,
      max: 1.85,
      about: 'Pace at which the cutter draws the chalk line across the paper pattern before lifting.',
    },
    patternSize: {
      default: 1.65,
      min: 1.05,
      max: 2.35,
      about: 'Half-width of the leather hide mat and paper glove pattern in units.',
    },
    curveArch: {
      default: 0.92,
      min: 0.45,
      max: 1.45,
      about: 'Height of the curved thumb-gusset arch traced across the pattern.',
    },
    chalkSize: {
      default: 0.48,
      min: 0.28,
      max: 0.64,
      about: 'Size of the angled tailor\'s chalk wedge gliding along the gusset line in units.',
    },
    liftGlow: {
      default: 1.0,
      min: 0.3,
      max: 1.85,
      about: 'Brightness and reach of the crisp lift glint where the chalk leaves the pattern.',
    },
    tableTilt: {
      default: 0.08,
      min: -0.35,
      max: 0.35,
      about: 'Workbench angle in radians rotating the pattern sheet and chalk stroke.',
    },
  },
  variants: {
    tailorChalk: {
      about: 'Warm ivory tailor\'s chalk drawn across cream butcher paper and rich tan calfskin leather.',
      colors: ['#f4dfba', '#8c5030', '#fffaf0'],
      params: { lineWidth: 0.15, dustCount: 28 },
    },
    indigoStencil: {
      about: 'Crisp Prussian-blue pattern draft with electric cyan chalk stroke and a brisk sweeping hand.',
      colors: ['#4fd2ff', '#274690', '#e8fbff'],
      params: { drawSpeed: 1.5, curveArch: 1.25, liftGlow: 1.45 },
    },
    crimsonHide: {
      about: 'Wide oxblood kidskin mat marked with a bold gilded chalk arch and generous settling powder.',
      colors: ['#ffb84d', '#9e2a3b', '#fff0b8'],
      params: { patternSize: 2.1, lineWidth: 0.2, dustCount: 40 },
    },
    cleanDraft: {
      about: 'A slow, crisp dust-free pattern outline with a fine chalk hairline and quiet lift.',
      params: { lineWidth: 0.085, dustCount: 0, drawSpeed: 0.7 },
      parts: { chalkDust: { off: true } },
      volume: 0.6,
    },
    quickNotch: {
      about: 'A compact glove-thumb pattern marked with a swift flick and small tailor\'s chalk wedge.',
      params: { patternSize: 1.2, drawSpeed: 1.7, chalkSize: 0.3, curveArch: 0.65 },
      pitch: 1.2,
    },
    pencilLine: {
      about: 'A fine graphite pencil line draws a shallow curve across warm white paper.',
      colors: ['#f4efdf', '#c2b8a5', '#43454b'],
      glow: 0,
      volume: 0,
      params: { lineWidth: 0.075, drawSpeed: 0.92, curveArch: 0.55, patternSize: 2.15, tableTilt: -0.12, dustCount: 12 },
      parts: {
        pattern: { colors: ['#f4f3f0', '#bab8b5', '#d6d5d2'] },
        chalkLine: { colors: ['#35373c', '#494b50', '#55575c'], size: 0.78 },
        chalkDust: { colors: ['#595a5f', '#3f4045', '#68696d'], size: 0.18 },
        chalkTip: { off: true },
        liftGlint: { off: true },
      },
    },
    pencilSmudge: {
      about: 'Dark graphite pencil dust smeared in a soft grey smudge across warm cream paper.',
      colors: ['#efe8d8', '#d8d0c0', '#464952'],
      glow: 0,
      density: 2,
      volume: 0.55,
      pitch: 0.85,
      params: { lineWidth: 0.24, dustCount: 56, drawSpeed: 0.85, curveArch: 0.45, patternSize: 1.75, tableTilt: -0.05 },
      parts: {
        pattern: { colors: ['#f1ebdd', '#dcd4c4', '#d5cdbd'] },
        chalkLine: { colors: ['#a5a198', '#8d8a82', '#beb9af'] },
        chalkDust: { colors: ['#444750', '#2d2f36', '#676a74'], size: 1.8 },
        chalkTip: { off: true },
        liftGlint: { off: true },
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
