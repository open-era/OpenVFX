import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { clothPanel, inkBead, inkGloss, inkStain } from '../../shapes/cloth-ink-matte.ts';

type Param =
  | 'clothSize'
  | 'spread'
  | 'press'
  | 'dryTime'
  | 'gloss'
  | 'ragged'
  | 'fingers'
  | 'weave'
  | 'matte'
  | 'beads'
  | 'spatter'
  | 'drape';

const DURATION = 3.4;
/** Half-width of the centre hanging cloth panel, half-height of every panel, and the projected half-width of a side fold. */
const CW = 0.58;
const CH = 0.88;
const PWW = 0.40;
/** Clothesline cord and peg placement. */
const SPAN = 1.48;
const LINE_Y = 0.99;
const SAG = 0.07;
const PEG_X = 0.74;
const PEG_Y = 0.90;
/** Weave cells per world unit, shared by the cloth panels and the stain soaking into them. */
const THREADS = 13;
const FILL = 0.86;

const PEG_OUTLINE: [number, number][] = [
  [0, 0.55], [0.15, 0.44], [0.20, 0.12], [0.23, -0.40], [0.15, -0.55], [0.05, -0.46],
  [0, -0.14], [-0.05, -0.46], [-0.15, -0.55], [-0.23, -0.40], [-0.20, 0.12], [-0.15, 0.44],
];
const PEG_GEOMETRY = { kind: 'extrude' as const, outline: PEG_OUTLINE, depth: 0.3, bevel: 0.014 };

const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

function paint(fx: Fx<Param>, calm: boolean): void {
  const { clothSize, spread, press, dryTime, gloss, ragged, fingers, weave, matte, beads, spatter, drape } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const S = clothSize * k;

  // The cloth hangs in space: a centre panel facing forward and two side folds angled back from its hinges.
  const angle = 0.15 + drape * 0.75;
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const foldHalf = PWW / cosA;
  const sxC = CW / FILL;
  const sy = CH / FILL;
  const sxW = foldHalf / FILL;
  const fxCenter = THREADS * sxC;
  const fy = THREADS * sy;
  const fxWing = THREADS * sxW;
  const offRight = THREADS * (CW + foldHalf);
  const offLeft = THREADS * (CW - foldHalf);
  const foldSeed = fx.rand.range(0.5, 7.5);
  const rightLight = 0.30;
  const leftLight = -0.34;

  // Everything shrinks together toward the origin at the end so the play empties cleanly in every theme.
  const env = (u: number): number => 1 - smooth((u - 0.84) / 0.155);
  const tOf = (u: number): number => u * DURATION;

  const dryEnd = Math.min(0.84, Math.max(0.36, dryTime)) * DURATION;
  const dryStart = Math.min(press + 0.10, dryEnd * 0.5);
  const creepEnd = press * 0.55 + DURATION * 0.30;
  const growAt = (t: number): number => {
    const quick = ease.outCubic(clamp01(t / press));
    const creep = ease.out(clamp01((t - press * 0.55) / Math.max(0.15, creepEnd - press * 0.55)));
    return 0.80 * quick + 0.20 * creep;
  };
  const dryAt = (t: number): number => ease.smooth(clamp01((t - dryStart) / Math.max(0.2, dryEnd - dryStart)));
  const glossSpan = Math.max(0.2, (dryEnd - dryStart) * 0.78);
  const wetAt = (t: number): number => 1 - ease.smooth(clamp01((t - dryStart) / glossSpan));

  // 1. The clothesline cord sagging across the top, behind the cloth and pegs.
  fx.ribbon({
    name: 'line', dur: DURATION,
    path: (s, u) => {
      const e = env(u);
      const q = 2 * s - 1;
      return [q * SPAN * S * e, (LINE_Y - SAG * (1 - q * q)) * S * e, -0.035 * q * q * S * e];
    },
    width: (u) => 0.06 * S * env(u),
    taper: (s) => 0.55 + 0.45 * Math.sin(Math.PI * s),
    color: ['secondary', 'primary', 'secondary'],
    alpha: (u) => env(u), glow: 0,
  });

  // 2. The hanging woven cloth: the centre panel and its two side folds receding in depth.
  fx.shape(clothPanel, {
    name: 'cloth', dur: DURATION, facing: [0, 0, 1],
    size: [u => sxC * S * env(u), u => sy * S * env(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { fx: fxCenter, fy, off: 0, weave, folds: 1, light: 0, hemL: 0, hemR: 0, hemT: 1, hemB: 1, seed: foldSeed },
  });
  fx.shape(clothPanel, {
    name: 'cloth', dur: DURATION, facing: [-sinA, 0, cosA],
    pos: (u) => { const e = S * env(u); return [-(CW + PWW) * e, 0, -foldHalf * sinA * e]; },
    size: [u => sxW * S * env(u), u => sy * S * env(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { fx: fxWing, fy, off: offLeft, weave, folds: 1, light: leftLight, hemL: 1, hemR: 0, hemT: 1, hemB: 1, seed: foldSeed },
  });
  fx.shape(clothPanel, {
    name: 'cloth', dur: DURATION, facing: [sinA, 0, cosA],
    pos: (u) => { const e = S * env(u); return [(CW + PWW) * e, 0, -foldHalf * sinA * e]; },
    size: [u => sxW * S * env(u), u => sy * S * env(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { fx: fxWing, fy, off: offRight, weave, folds: 1, light: rightLight, hemL: 0, hemR: 1, hemT: 1, hemB: 1, seed: foldSeed },
  });

  // 3. The ink blot pressed onto the cloth, kept on the thread grid of the centre panel.
  const blotQ = spread * CW * 1.55 * S;
  const stainSeed = fx.rand.range(1.2, 7.6);
  const tintStain = fx.recoloured('stain') ? 1 : 0;
  const tintBead = fx.recoloured('beads') ? 1 : 0;
  const inkParams = {
    ragged, fingers, weave, matte,
    fx: fxCenter, fxo: 0, fy, seed: stainSeed,
    grow: (u: number) => growAt(tOf(u)),
    dry: (u: number) => dryAt(tOf(u)),
    tide: 0.8,
    tint: tintStain,
  };
  fx.shape(inkStain, {
    name: 'stain', dur: DURATION, facing: [0, 0, 1],
    pos: (u) => [0, 0, 0.035 * S * env(u)],
    size: (u) => blotQ * env(u),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: inkParams,
  });

  // 4. Satellite ink drops pinned on the cloth just outside the blot, drying on their own clocks.
  const nb = Math.max(0, Math.round(beads * k));
  for (let i = 0; i < nb; i++) {
    const upper = i % 2 === 0;
    const slot = Math.floor(i / 2);
    const slots = Math.max(1, upper ? Math.ceil(nb / 2) : Math.floor(nb / 2));
    const t = (slot + 0.5) / slots;
    const angleB = (upper ? 0.95 : Math.PI + 0.95) + t * (Math.PI - 1.9) + fx.rand.range(-0.16, 0.16);
    const dist = blotQ * fx.rand.range(1.02, 1.20);
    const bx = Math.cos(angleB) * dist;
    const by = Math.sin(angleB) * dist;
    const beadQ = (0.065 * S * fx.rand.range(0.78, 1.24)) / 0.74;
    const appear = press * 0.35 + i * 0.02 + fx.rand.range(0, 0.05);
    const ds = dryStart * fx.rand.range(0.9, 1.05);
    const de = Math.min(dryEnd * fx.rand.range(0.88, 0.99), dryEnd);
    const seedB = fx.rand.range(1.0, 8.5);
    const wobble = fx.rand.range(0.15, 0.45);
    const zB = 0.05 * S;
    fx.shape(inkBead, {
      name: 'beads', dur: DURATION, facing: [0, 0, 1],
      pos: (u) => {
        const e = env(u);
        return [bx * e, by * e, zB * e];
      },
      size: (u) => {
        const t2 = tOf(u);
        return beadQ * env(u) * ease.outCubic(clamp01((t2 - appear) / 0.10));
      },
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: {
        dry: (u: number) => ease.smooth(clamp01((tOf(u) - ds) / Math.max(0.2, de - ds))),
        gloss, wobble, seed: seedB, tint: tintBead,
      },
    });
  }

  // 5. Wet gloss over the fresh blot: curved reflections and a hot pin that shrink and break away as it dries.
  fx.shape(inkGloss, {
    name: 'gloss', dur: DURATION, facing: [0, 0, 1],
    pos: (u) => [0, 0, 0.075 * S * env(u)],
    size: (u) => blotQ * env(u),
    color: 'accent', color2: 'core', color3: 'primary', glow: 0,
    p: {
      ragged, fingers, gloss, seed: stainSeed,
      grow: (u: number) => growAt(tOf(u)),
      wet: (u: number) => wetAt(tOf(u)),
    },
  });

  // 6. Two solid pegs clamping the cloth top onto the line, protruding toward the viewer.
  for (const side of [-1, 1]) {
    fx.mesh({
      name: 'pegs', space: 'view', geometry: PEG_GEOMETRY, dur: DURATION,
      pos: (u) => { const e = S * env(u); return [side * PEG_X * e, PEG_Y * e, 0.07 * e]; },
      size: (u) => 0.30 * S * env(u),
      color: 'accent', color2: 'secondary', color3: 'primary',
      rim: 0.5, emissive: 0.06, fallback: 'none',
    });
  }

  // 7. A few ink droplets flicked off the cloth when the blot lands, thrown out into space around it.
  const dots = Math.max(0, Math.round(spatter * k * (calm ? 0.3 : 1)));
  fx.sprites({
    name: 'spatter', sprite: 'mote', at: 0.02, emit: 0.05,
    count: dots,
    from: { shape: 'ring', r: 0.20 * S },
    flight: { from3d: { shape: 'sphere', at: [0, 0, 0.22 * S], r: 0.20 * S }, tilt: 0.55, dragZ: 1.6 },
    speed: calm ? [0.50 * S, 1.20 * S] : [1.00 * S, 2.60 * S],
    drag: 2.0, gravity: 5.5, life: [0.32, 0.60],
    size: [0.05 * S, 0.095 * S],
    sizeOver: (u) => 1 - 0.35 * u,
    alphaOver: (u) => Math.min(1, u * 4) * clamp01(1 - 0.35 * u) * (1 - smooth((u - 0.55) / 0.45)),
    color: ['accent', 'primary', 'secondary'], glow: 0.1,
  });

  fx.sound('drip', { at: 0.05, pitch: 1.12, volume: 0.42 });
}

export default defineEffect({
  id: 'liquid.cloth-ink-turning-matte',
  title: 'Cloth ink turning matte',
  category: 'liquid',
  use: 'Play on a hanging cloth swatch when fresh wet ink has just landed on it and slowly loses its wet shine, drying into a matte stain in the weave.',
  find: {
    en: [
      'cloth ink turning matte', 'ink drying on fabric', 'wet ink on cloth drying matte',
      'glossy ink mark fading on fabric', 'ink blot drying on woven cloth', 'ink stain losing its shine on a swatch',
    ],
    zh: ['布料上的墨水变哑光', '墨迹在布面变干', '湿墨在布料上干透', '布面墨渍失去光泽', '挂布上的墨点变哑光', '织物上的墨迹变干'],
  },
  events: ['item.drop'],
  timing: 'once',
  duration: DURATION,
  extent: 1.55,
  extentMax: 2.0,
  kind: 'creep',
  objects: ['cloth', 'line', 'pegs'],
  params: {
    clothSize: { default: 1, min: 0.8, max: 1.25, about: 'Scale of the hanging cloth swatch, its line and pegs.' },
    spread: { default: 0.5, min: 0.34, max: 0.66, about: 'Final radius of the ink stain as a fraction of the centre panel half-width.' },
    press: { default: 0.26, min: 0.12, max: 0.55, about: 'Seconds the fresh blot takes to press out to its width.' },
    dryTime: { default: 0.62, min: 0.38, max: 0.82, about: 'Share of the play when the wet gloss has fully dried to matte.' },
    gloss: { default: 1, min: 0.4, max: 1.6, about: 'Size and breadth of the wet reflections on the fresh ink.' },
    ragged: { default: 0.55, min: 0.15, max: 1, about: 'How uneven and lumpy the rim of the ink blot is.' },
    fingers: { default: 5, min: 0, max: 8, about: 'Capillary ink fingers reaching ahead of the rim; 0 for a smooth rim.' },
    weave: { default: 0.7, min: 0.2, max: 1.05, about: 'Strength of the thread pattern on the cloth and showing through the ink.' },
    matte: { default: 0.85, min: 0.35, max: 1.2, about: 'Chalky matte grain and bloom on the dried stain.' },
    beads: { default: 4, min: 0, max: 6, about: 'Small satellite ink drops resting on the cloth; 0 for none.' },
    spatter: { default: 10, min: 0, max: 18, about: 'Ink droplets flicked off the cloth at the press; 0 for none.' },
    drape: { default: 0.45, min: 0.2, max: 0.75, about: 'How far the side folds of the cloth angle back in depth.' },
  },
  variants: {
    vermilion: {
      about: 'Seal-red ink on warm cream linen dries to a dusty matte mark with a wide gloss.',
      colors: ['#b3172f', '#5a0f1e', '#f2c27a', '#ffe9d6'],
      parts: { cloth: { colors: { primary: '#c6ad82', secondary: '#8f7854', accent: '#f1e3c4' } } },
      params: { fingers: 7, ragged: 0.72, gloss: 1.3, dryTime: 0.68, matte: 1.0, spread: 0.56 },
    },
    blotting: {
      about: 'A big feathered blue-black blot wicks far across the cloth and turns matte quickly with a burst of spatter.',
      colors: ['#1f3a5c', '#0e1d30', '#8fb6d6', '#eaf4ff'],
      params: { spread: 0.64, ragged: 0.85, fingers: 8, weave: 0.95, dryTime: 0.46, spatter: 16, matte: 1.1, beads: 5 },
    },
    slowShine: {
      about: 'A small dense indigo blot on dark denim keeps its wet gloss almost to the end before going matte.',
      colors: ['#2c2f6e', '#14163a', '#f3d27a', '#fff8e0'],
      parts: { cloth: { colors: { primary: '#2b3754', secondary: '#1b2438', accent: '#58698c' } } },
      params: { spread: 0.38, dryTime: 0.8, gloss: 1.45, beads: 6, drape: 0.3, press: 0.2, weave: 0.5 },
      speed: 0.85,
    },
    bare: {
      about: 'Just the ink blot and its wet gloss drying to matte with the cloth, line and pegs switched off.',
      parts: { cloth: { off: true }, line: { off: true }, pegs: { off: true } },
      params: { spread: 0.56, fingers: 6, gloss: 1.2, dryTime: 0.58 },
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
