import { clamp01, defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { absorbentPaper, inkBlot, inkDrop, paperDent } from '../../shapes/liquid-ink-dent.ts';

type Params =
  | 'dropSize'
  | 'dentRadius'
  | 'dentDepth'
  | 'dentSpring'
  | 'bleedRadius'
  | 'bleedSpeed'
  | 'feather'
  | 'veins'
  | 'soak'
  | 'spatter'
  | 'paperSize';

const TOTAL = 2.6;
const TOUCH = 0.3;
const END = 2.45;
const DENT_DUR = 2.05;

/** Quad half-size per unit of nominal radius, so ragged edges and fringe stay inside the quad. */
const PAPER_FIT = 0.84;
const DENT_FIT = 0.52;
const RIPPLE_FIT = 0.86;
const RIPPLE_START = 1.30;
const RIPPLE_BASE = 1.75;
const RIPPLE_EXTRA = 0.45;

/** The ink blot's shape-space radius, and the quad's half-size in units of the blot's reach. */
const BLOT_RUV = 0.50;
const BLOT_QUAD = 1.15;
/** The halo's shape-space radius and its largest edge in shape space (lobe + fibre wick + fringe). */
const HALO_RUV = 0.42;
const HALO_EDGE = 0.7398;

/**
 * The dimple's depth over seconds since impact: pressed in fast, a damped bounce whose size follows `spring`,
 * held while the ink soaks, then relaxing flat as the wet fibres swell.
 */
function dentDepthAt(t: number, depth: number, spring: number): number {
  const press = ease.outCubic(clamp01(t / 0.075));
  const springAmt = clamp01((spring - 0.3) / 1.7);
  const bounce = 0.30 * (0.30 + 0.70 * springAmt) * Math.exp(-t * 4.6) * Math.sin(t * (16 + 6 * spring));
  const hold = 1 + bounce;
  const relax = 1 - ease.inCubic(clamp01((t - 1.5) / 0.5));
  return depth * press * hold * relax;
}

function buildInkDent(fx: Fx<Params>): void {
  const P = fx.p;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);

  const drop = P.dropSize;
  const dentR = P.dentRadius * k;
  const depth = P.dentDepth;
  const spring = P.dentSpring;
  const springAmt = clamp01((spring - 0.3) / 1.7);
  const bleedR = P.bleedRadius * k;
  const speed = P.bleedSpeed;
  const feather = P.feather;
  const soak = P.soak;
  const paperHalf = P.paperSize * k;

  // Steady capillary creep time: quick first spread, then a slower wick out through the fibres.
  const soakTime = Math.max(0.62, Math.min(1.62, 1.25 / speed));

  // Recolour state per part; a part keeps its neutral ink-on-paper tones unless the play or part was recoloured.
  const paperOwn = fx.recoloured('paper', true);
  const paperAny = fx.recoloured('paper');
  const blotRec = fx.recoloured('blot');
  const dentRec = fx.recoloured('dent');
  const dropRec = fx.recoloured('drop');
  const haloRec = fx.recoloured('soak');
  const veinRec = fx.recoloured('veins');
  const spatRec = fx.recoloured('spatter');

  // 1. The deckled absorbent paper sheet (the object the effect happens to).
  const paperDur = END;
  const paperQuad = paperHalf / PAPER_FIT;
  const paperBody: Role = paperOwn ? 'primary' : paperAny ? 'core' : 'light';
  const dampUv = (bleedR * (0.95 + 0.12 * soak)) / paperQuad;
  fx.shape(absorbentPaper, {
    name: 'paper',
    at: 0,
    dur: paperDur,
    size: paperQuad,
    rot: fx.rand.range(-0.035, 0.035),
    color: paperBody,
    color2: paperAny ? 'accent' : 'core',
    color3: paperAny ? 'secondary' : 'dark',
    alpha: keys([0, 1], [0.84, 1], [1, 0]),
    glow: 0,
    p: {
      grain: 0.55 + 0.35 * feather,
      edge: 0.55 + 0.4 * feather,
      tint: paperAny ? 0.42 : 0.12,
      damp: paperAny ? 0.62 : 0.33,
      soak: (u) => {
        const t = u * paperDur;
        const spread = ease.outCubic(clamp01((t - TOUCH) / (soakTime * 1.35)));
        return spread * Math.min(0.80, dampUv / 0.92);
      },
      swell: (u) => 0.9 * ease.out(clamp01((u * paperDur - TOUCH) / (soakTime * 1.1))),
    },
  });

  // 2. The falling ink drop: a glossy teardrop that meets the paper exactly at TOUCH.
  const dropQ = 0.62 * drop * k;
  const startY = (0.42 + 0.5 * drop) * k;
  fx.shape(inkDrop, {
    name: 'drop',
    at: 0,
    dur: TOUCH,
    size: dropQ,
    pos: (u) => [0, startY * (1 - ease.in(u))],
    rot: 0,
    color: dropRec ? 'primary' : 'dark',
    color2: dropRec ? 'secondary' : 'ink',
    color3: dropRec ? 'accent' : 'light',
    alpha: 1,
    glow: 0.3,
    p: { radius: 0.26, tail: 0.88, gloss: 0.85 },
  });

  // 3. The damp pigment halo wicking ahead of the dark stain: a ragged ring around it.
  const haloDur = END - TOUCH - 0.04;
  const haloR = bleedR * (1.18 + 0.15 * soak);
  const haloQuad = haloR / HALO_EDGE;
  const haloBody: Role = haloRec ? 'accent' : 'secondary';
  const haloRim: Role = haloRec ? 'secondary' : 'dark';
  fx.shape(inkBlot, {
    name: 'soak',
    at: TOUCH + 0.04,
    dur: haloDur,
    size: haloQuad,
    color: haloBody,
    color2: haloBody,
    color3: haloRim,
    alpha: keys([0, 1], [0.84, 1], [1, 0]),
    glow: 0,
    p: {
      radius: (u) => HALO_RUV * (0.35 + 0.65 * ease.out(clamp01((u * haloDur) / (soakTime * 1.15)))),
      feather: 0.55 + 0.35 * feather,
      coreMix: 0.30,
      rim: haloRec ? 1.0 : 0.55,
      fibre: 0.6,
      hollow: 0.66,
    },
  });

  // 4. The ink stain spreading outward through the fibres: quick first burst, then slow capillary wicking.
  const blotQuad = bleedR * BLOT_QUAD;
  const blotDur = END - TOUCH;
  fx.shape(inkBlot, {
    name: 'blot',
    at: TOUCH,
    dur: blotDur,
    size: blotQuad,
    color: blotRec ? 'primary' : 'dark',
    color2: blotRec ? 'secondary' : 'ink',
    color3: blotRec ? 'accent' : 'dark',
    alpha: keys([0, 1], [0.84, 1], [1, 0]),
    glow: 0,
    p: {
      radius: (u) => {
        const t = u * blotDur;
        const burst = ease.outCubic(clamp01(t / (soakTime * 0.45)));
        const creep = ease.out(clamp01((t - soakTime * 0.12) / (soakTime * 1.15)));
        return BLOT_RUV * (0.12 + 0.36 * burst + 0.52 * creep);
      },
      feather,
      coreMix: blotRec ? 0.80 : 0.66,
      rim: 0.65,
      fibre: 0.85,
      hollow: 0,
    },
  });

  // 5. Capillary tendrils wicking outward from the stain along crooked fibre paths.
  const veinCount = Math.round(P.veins);
  const veinColor: readonly Role[] = veinRec ? ['secondary', 'primary', 'accent'] : ['ink', 'dark', 'ink'];
  const baseAngle = fx.rand.angle();
  const veinEnd = END - TOUCH - 0.18;
  for (let i = 0; i < veinCount; i += 1) {
    const a0 = baseAngle + (i / Math.max(1, veinCount)) * TAU + fx.rand.range(-0.3, 0.3);
    const startR = bleedR * fx.rand.range(0.14, 0.26);
    const endR = bleedR * fx.rand.range(0.66, 0.98) * (0.88 + 0.14 * feather);
    const bend1 = fx.rand.range(-0.34, 0.34);
    const bend2 = fx.rand.range(-0.46, 0.46);
    const delay = TOUCH + 0.08 + fx.rand.range(0, 0.32) / speed;
    const dur = Math.max(0.55, Math.min(veinEnd, END - delay - 0.02));
    const wScale = fx.rand.range(0.7, 1.15);
    fx.ribbon({
      name: 'veins',
      at: delay,
      dur,
      segments: 16,
      path: (sPos, u) => {
        const t = u * dur;
        const grow = ease.outCubic(clamp01(t / (soakTime * 0.9)));
        const r = lerp(startR * Math.min(1, grow * 1.4), endR * grow, sPos);
        const kink = bend1 * Math.sin(sPos * Math.PI * 1.6) + bend2 * sPos * sPos * 0.6;
        const ang = a0 + kink * (0.45 + 0.55 * feather);
        return [Math.cos(ang) * r, Math.sin(ang) * r];
      },
      head: (u) => 0.08 + 0.92 * ease.outCubic(u),
      tail: keys([0, 0], [0.55, 0], [0.86, 0.86], [1, 1]),
      width: (u) => {
        const env = keys([0, 0], [0.10, 1], [0.72, 0.85], [0.9, 0.35], [1, 0])(u);
        const w = (0.055 + 0.035 * feather) * wScale * Math.sqrt(bleedR) * env;
        return w < 0.006 ? 0 : w;
      },
      taper: (sPos) => Math.max(0.12, (1 - 0.88 * sPos) * (0.8 + 0.2 * Math.sin(sPos * Math.PI * 3))),
      color: veinColor,
      alpha: flat ? 1 : keys([0, 0.95], [0.86, 0.92], [1, 0]),
      glow: 0,
    });
  }

  // 6. The concave dimple pressed into the sheet: shaded bowl, raised lip and cast shadow, over the ink too.
  const dentQuad = dentR / DENT_FIT;
  const dentShadow: Role = dentRec ? 'secondary' : 'dark';
  const dentLight: Role = dentRec ? 'primary' : 'light';
  const dentRim: Role = dentRec ? 'accent' : 'ink';
  fx.shape(paperDent, {
    name: 'dent',
    at: TOUCH,
    dur: DENT_DUR,
    size: dentQuad,
    color: dentShadow,
    color2: dentLight,
    color3: dentRim,
    alpha: 1,
    glow: 0,
    p: {
      radius: DENT_FIT,
      lip: 0.12,
      depth: (u) => dentDepthAt(u * DENT_DUR, depth, spring),
      wobble: 0.7,
      ripple: 0,
      rippleAmp: 0,
    },
  });

  // 7. A compression ripple that runs outward from the pressed lip and thins away.
  const ripScale = RIPPLE_BASE + RIPPLE_EXTRA * springAmt;
  const ripDur = 0.78 / Math.max(0.55, speed);
  const ripQuad = (dentR * ripScale) / RIPPLE_FIT;
  const ripAmp = (0.55 + 0.45 * springAmt) * depth;
  fx.shape(paperDent, {
    name: 'dent',
    at: TOUCH + 0.015,
    dur: ripDur,
    size: ripQuad,
    color: dentShadow,
    color2: dentLight,
    color3: dentRim,
    alpha: 1,
    glow: 0,
    p: {
      radius: 0,
      lip: 0.01,
      depth: 0,
      wobble: 0.6,
      ripple: (u) => lerp(RIPPLE_START, ripScale, ease.outCubic(u)) * (dentR / ripQuad),
      rippleAmp: (u) => ripAmp * keys([0, 0], [0.10, 1], [0.52, 0.78], [1, 0])(u),
    },
  });

  // 8. Fine ink spatter droplets flicked off the drop at impact; they fly and fall back with real gravity.
  const spatCount = Math.round(P.spatter * fx.intensity);
  if (spatCount >= 1) {
    const spatColour: readonly Role[] = spatRec ? ['primary', 'secondary', 'accent'] : ['ink', 'dark', 'ink'];
    const root = Math.sqrt(bleedR);
    fx.sprites({
      name: 'spatter',
      sprite: 'mote',
      at: TOUCH + 0.01,
      emit: 0.05,
      count: spatCount,
      life: [0.36, 0.72],
      from: { shape: 'disc', r: 0.12 * drop * k },
      speed: [1.4 * root, 3.0 * root],
      drag: 3.4,
      gravity: 7.5,
      size: [0.06 * k, 0.12 * k],
      sizeOver: keys([0, 0.45], [0.14, 1], [0.7, 0.8], [1, 0]),
      alphaOver: flat ? 1 : keys([0, 1], [0.5, 0.9], [1, 0]),
      color: spatColour,
      glow: 0,
    });
  }

  // 9. A soft press on the camera and two tiny sounds: the drop touching paper, then the ink wicking out.
  fx.feel({ at: TOUCH, shake: 0.035 });
  fx.sound('drip', { at: TOUCH, volume: 0.7, pitch: 0.8 });
  fx.sound('sweep', { at: TOUCH + 0.1, volume: 0.35, pitch: 0.62 });
}

export default defineEffect({
  id: 'liquid.ink-dent',
  title: 'Ink Drop on Paper',
  category: 'liquid',
  kind: 'deform',
  objects: ['paper'],
  use: 'An ink drop falls onto absorbent paper, dents a dimple into the sheet and bleeds outward into fibres. Place it on a scroll, letter, map, blotter or paper surface where a drop lands.',
  find: {
    en: [
      'ink drop dents absorbent paper',
      'ink drop on paper',
      'ink dent',
      'paper dimple',
      'ink blot',
      'ink stain',
      'ink bleed',
      'blotting paper',
      'calligraphy drop',
      'ink soak',
      'sumi ink',
      'paper soak',
    ],
    zh: ['墨水滴纸', '墨水洇纸', '纸上墨滴', '墨滴压痕', '宣纸晕墨', '墨渍扩散', '水墨渗透'],
  },
  events: ['item.drop', 'ui.confirm'],
  timing: 'once',
  duration: TOTAL,
  extent: 2.1,
  extentMax: 3.0,
  params: {
    dropSize: {
      default: 1,
      min: 0.5,
      max: 1.8,
      about: 'How big the falling ink drop is and how wide it lands on the sheet.',
    },
    dentRadius: {
      default: 0.62,
      min: 0.3,
      max: 1.05,
      about: 'How wide the concave dimple pressed into the paper is, in units.',
    },
    dentDepth: {
      default: 0.8,
      min: 0.2,
      max: 1,
      about: 'How deep and dark the dimple reads: 0.2 is a shallow press, 1 a deep crater.',
    },
    dentSpring: {
      default: 1,
      min: 0.3,
      max: 2,
      about: 'How springy the paper is after impact: how far the dimple rebounds and how far its ripple runs.',
    },
    bleedRadius: {
      default: 1.08,
      min: 0.55,
      max: 1.5,
      about: 'How far the ink stain spreads across the paper, in units.',
    },
    bleedSpeed: {
      default: 1,
      min: 0.55,
      max: 1.8,
      about: 'How quickly the ink wicks outward through the fibres.',
    },
    feather: {
      default: 0.65,
      min: 0.1,
      max: 1,
      about: 'How ragged and fibrous the stain edge and its wicking tendrils are.',
    },
    veins: {
      default: 8,
      min: 0,
      max: 14,
      about: 'How many capillary ink tendrils wick out from the stain; 0 for none. Rounded to a whole number.',
    },
    soak: {
      default: 0.7,
      min: 0.1,
      max: 1.2,
      about: 'How wide and strong the wet pigment halo is around the stain.',
    },
    spatter: {
      default: 12,
      min: 0,
      max: 24,
      about: 'How many fine ink droplets flick off the drop at impact; 0 for none. Rounded to a whole number.',
    },
    paperSize: {
      default: 1.75,
      min: 1.25,
      max: 2.3,
      about: 'How large the deckled paper sheet is, in units of its half-size.',
    },
  },
  variants: {
    thickInk: {
      about: 'Heavy black ink that spreads wide and dark, dents the sheet deep and flicks plenty of spatter.',
      colors: ['#1b2238', '#070a14', '#56638f', '#efe9dc'],
      params: { dentDepth: 1, dentSpring: 1.4, bleedRadius: 1.28, bleedSpeed: 0.7, feather: 0.55, veins: 12, soak: 0.9, spatter: 18 },
    },
    crimsonSeal: {
      about: 'Deep vermilion seal ink pressing into cream paper with generous spatter, for a stamped or official mark.',
      colors: ['#b01926', '#58080f', '#ff6a58', '#f6e7d4'],
      params: { dropSize: 1.15, dentDepth: 0.9, bleedRadius: 1.2, bleedSpeed: 1.45, feather: 0.8, veins: 10, spatter: 22, soak: 0.85 },
    },
    watery: {
      about: 'Thin pale ink that wicks far and slow in a broad damp halo, with only a shallow press in the paper.',
      colors: ['#4a6fa8', '#1d2f56', '#9fc3e8', '#f0f4f8'],
      params: { bleedRadius: 1.42, bleedSpeed: 0.62, feather: 1, veins: 6, soak: 1, spatter: 6, dentDepth: 0.55, dentSpring: 0.7 },
    },
    hardPress: {
      about: 'A big bouncing drop that punches a wide deep dimple into the sheet and leaves only a tight quick stain.',
      params: { dropSize: 1.35, dentRadius: 0.88, dentDepth: 1, dentSpring: 2, bleedRadius: 0.7, bleedSpeed: 1.6, feather: 0.3, veins: 3, soak: 0.4, spatter: 16 },
    },
    mini: {
      about: 'A small quick ink drop and dimple for tiny UI marks, with few tendrils and droplets.',
      scale: 0.6,
      speed: 1.2,
      params: { dropSize: 0.7, dentRadius: 0.5, bleedRadius: 0.85, feather: 0.55, veins: 5, spatter: 6, soak: 0.55, paperSize: 1.45 },
    },
    slowBleed: {
      about: 'A calm slow spread into a wide feathery stain with many tendrils and a broad halo.',
      params: { bleedSpeed: 0.55, bleedRadius: 1.4, feather: 0.95, veins: 12, soak: 1.05, spatter: 8, dentSpring: 0.7 },
    },
  },
  build(fx) {
    buildInkDent(fx);
  },
});
