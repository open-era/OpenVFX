import { defineEffect, ease, keys, pulse } from '../../core/index.ts';
import { pileBlade, pileCloth } from '../../shapes/ambient-pile.ts';
import { glow } from '../../shapes/basic.ts';

const UP = Math.PI / 2;
/** One pass of the blade. 3 s is a whole number of drawings at 12 fps (pixel) and 15 fps (toon), so stepped themes loop exactly. */
const PERIOD = 3;
// Seconds the ending takes after stop(): the panel draws in over it.
const RELEASE = 0.5;
// Seconds the opening takes: the panel unrolls to full size, then the standing copy takes over on the same clock.
const GROW = 0.3;
// The panel's half-size inside its square quad, in the shapes' own units (see shapes/ambient-pile.ts).
const HX = 0.86;
const HY = 0.66;
// Half-size, in units, of the quad at size 1.
const QUAD = 1.5;
// The panel's outer edge in the shapes' own units: the shaders round it 0.02 outside hx, hy.
const PANEL_HX = HX + 0.02;
const PANEL_HY = HY + 0.02;
// Solid cloth slab: normalized outline (half-width 1) of the woven panel, real through-thickness and soft edge.
const SLAB_ASPECT = PANEL_HY / PANEL_HX;
const SLAB_DEPTH = 0.1;
// Solid shearing blade: its through-thickness relative to its half-length.
const BLADE_DEPTH = 0.042;

/** A rounded rectangle outline in local [right, up] units, counterclockwise. */
function roundedRect(hw: number, hh: number, r: number): readonly (readonly [number, number])[] {
  const out: [number, number][] = [];
  const corners: readonly (readonly [number, number, number])[] = [
    [hw - r, hh - r, 0], [-hw + r, hh - r, Math.PI / 2],
    [-hw + r, -hh + r, Math.PI], [hw - r, -hh + r, Math.PI * 1.5],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= 2; i++) {
      const a = a0 + i * (Math.PI / 4);
      out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  }
  return out;
}

const SLAB = { kind: 'extrude', outline: roundedRect(1, SLAB_ASPECT, 0.02 / PANEL_HX), depth: SLAB_DEPTH, bevel: 0.014 } as const;

/** The shearing blade as a solid bar: a long bar with a chamfered leading edge, normalized to half-length 1. */
function bladeSolid(unitWidth: number): { kind: 'extrude'; outline: readonly (readonly [number, number])[]; depth: number; bevel: number } {
  const w = unitWidth;
  const outline: readonly (readonly [number, number])[] = [
    [-1, -0.6 * w], [-0.8, -w], [0.8, -w], [1, -0.6 * w], [1, w], [-1, w],
  ];
  return { kind: 'extrude', outline, depth: BLADE_DEPTH, bevel: Math.min(0.24 * w, BLADE_DEPTH * 0.45) };
}

/** The panel's close, as a share of its standing size over the release (0 at the stop, 1 at the end): a small swell, then in. */
function closeIn(e: number): number {
  if (e < 0.12) return 1 + 0.04 * ease.out(e / 0.12);
  return 1.04 * (1 - ease.in(Math.min(1, (e - 0.12) / 0.88)));
}

export default defineEffect({
  id: 'ambient.central-african',
  title: 'Pile row shear',
  category: 'ambient',
  kind: 'sweep',
  objects: ['cloth', 'blade'],
  use: 'A craft or market scene with a woven pile cloth: a blade shears it row by row and each fresh cut glows. Play it on a panel, a stall banner or a loading card, and stop it when the scene ends.',
  find: {
    en: ['raffia cloth', 'pile cloth', 'shear', 'woven panel', 'kuba cloth', 'central african textile', 'weaving', 'fabric cut', 'embroidered cloth', 'loom'],
    zh: ['拉菲草布', '绒面织物', '剪绒', '织布', '中非纺织', '编织图案'],
  },
  events: ['ambient.dust'],
  source: 'central-african/pile-row-shear',
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: GROW,
  extent: QUAD,
  // Size 1.6, with the fibres it throws up and the solid blade's overhang at its steepest tilt.
  extentMax: 4.1,
  params: {
    rows: { default: 9, min: 4, max: 16, about: 'Rows of pile loops across the panel. Rounded to a whole number.' },
    bladeAngle: { default: 0.3, min: -0.7, max: 0.7, about: 'Tilt of the blade from level, in radians; negative tilts it the other way, 0 sweeps level.' },
    pileHeight: { default: 1, min: 0.3, max: 1.6, about: 'How tall the pile stands: shade and depth of the loops and of the ridges the blade lifts.' },
    loops: { default: 13, min: 6, max: 22, about: 'Loops along each row.' },
    size: { default: 1, min: 0.6, max: 1.6, about: 'Size of the panel, as a share of the usual size.' },
    pass: { default: 0.8, min: 0.45, max: 0.92, about: 'Share of each cycle the blade spends crossing the panel; the rest is the cloth settling. Lower is a faster blade.' },
    pooling: { default: 1, min: 0.2, max: 2, about: 'Strength of the light that pools in a fresh cut row.' },
    linger: { default: 1, min: 0.4, max: 2.2, about: 'How long that light stays in a cut row, as a share of the usual time.' },
    drift: { default: 1, min: -3, max: 3, about: 'Loops the pattern slides along each cycle; negative slides it the other way, 0 holds it still. Rounded to a whole number.' },
    bladeWidth: { default: 1, min: 0.5, max: 2.2, about: 'Thickness of the blade line, as a share of the usual width.' },
    fibres: { default: 10, min: 0, max: 30, about: 'Loose raffia fibres thrown up per second; 0 for none.' },
  },
  variants: {
    kuba: {
      about: 'Natural raffia: warm straw loops with dark brown shade and pale gold light.',
      colors: ['#c99a4b', '#5e3417', '#f0d27a', '#fff2c4'], params: { rows: 11, loops: 16, pileHeight: 1.2 },
    },
    deep: {
      about: 'Indigo cloth with a deep pile in a few fat rows and a slow, steeply tilted blade.',
      colors: ['#3d52c4', '#161c5e', '#8fb8ff', '#e6f0ff'], params: { rows: 6, loops: 9, pileHeight: 1.6, bladeAngle: -0.45, pass: 0.9, linger: 1.8 },
    },
    swift: {
      about: 'A quick blade over fine rows that throws a spray of fibres and leaves only a flash of light.',
      params: { rows: 14, loops: 20, pass: 0.5, linger: 0.5, fibres: 26, bladeWidth: 0.7 }, speed: 1.3,
    },
    mini: {
      about: 'A small swatch for a tag or icon: few big loops, no fibres.',
      params: { size: 0.65, rows: 5, loops: 8, bladeWidth: 1.6, fibres: 0 }, parts: { glow: { off: true } },
    },
    still: {
      about: 'A level blade over a cloth that does not slide, with no fibres and no light behind it.',
      params: { bladeAngle: 0, drift: 0, fibres: 0, pooling: 1.4 }, parts: { glow: { off: true }, light: { off: true } },
    },
  },
  build(fx) {
    const n = fx.intensity;
    const s = fx.p.size;
    const quad = QUAD * s;
    const soft = fx.look.edge > 0.2;
    const rows = Math.round(fx.p.rows);
    const drift = Math.round(fx.p.drift);
    // Flat themes draw marks bigger, so the loops read there with fewer of them on a row.
    const loops = Math.max(4, Math.round(fx.p.loops / Math.sqrt(fx.look.chunk)));
    const sweep = fx.p.pass;
    const breathe = pulse(1);
    const panel = {
      hx: HX, hy: HY, rows, loops, angle: fx.p.bladeAngle, relief: fx.p.pileHeight, light: fx.p.pooling, fade: 7 / fx.p.linger, drift,
      sweep, period: PERIOD, cutW: fx.p.bladeWidth,
    };
    const blade = { hx: HX, hy: HY, angle: fx.p.bladeAngle, width: 0.1 * fx.p.bladeWidth * Math.sqrt(fx.look.chunk) / s, sweep, period: PERIOD };
    const shrinkOut = { size: keys([0, 1], [0.35, 0]) };
    // Geometry of the woven panel and the shearing blade in space: the panel is a thick slab standing upright and
    // the blade is a real solid bar crossing its front face, raised off the cloth and tilted by the blade angle.
    const slabSize = PANEL_HX * quad;
    const clothFront = (g: number): number => 0.5 * SLAB_DEPTH * slabSize * g;
    const clothZ = clothFront(1) + 0.004;
    const angle = fx.p.bladeAngle;
    const sa = Math.sin(angle);
    const ca = Math.cos(angle);
    const reach = (Math.abs(sa) * HX + ca * HY) * quad;
    // The solid blade spans the chord of the panel at this tilt, so it always crosses the full woven width.
    const chord = Math.min(PANEL_HX * quad / Math.max(Math.abs(ca), 1e-3), PANEL_HY * quad / Math.max(Math.abs(sa), 1e-3));
    const bladeHalf = chord + 0.02 * quad;
    const bladeWidth = 0.075 * fx.p.bladeWidth * Math.sqrt(fx.look.chunk);
    const bladeGeom = bladeSolid(bladeWidth / bladeHalf);
    const bladeZ = clothZ + 0.06 * quad + 0.5 * BLADE_DEPTH * bladeHalf;
    const sweepTime = sweep * PERIOD;
    const bladeX0 = -sa * reach * 1.16;
    const bladeY0 = ca * reach * 1.16;
    const bladeVx = 2.32 * sa * reach / sweepTime;
    const bladeVy = -2.32 * ca * reach / sweepTime;
    const growSize = (u: number): number => 0.3 + 0.7 * ease.outBack(u);
    // The blade shows only over the shear pass; it stays off across the period boundary (u = 0 / 1) and reaches full
    // opacity before crossing the panel's top edge, fading out again once clear of the bottom edge.
    const fadeIn0 = 0.015 * sweep;
    const fadeIn1 = 0.065 * sweep;
    const fadeOut0 = 0.935 * sweep;
    const fadeOut1 = 0.985 * sweep;
    const bladeAlpha = (u: number): number => {
      if (u <= fadeIn0 || u >= fadeOut1) return 0;
      if (u < fadeIn1) return (u - fadeIn0) / (fadeIn1 - fadeIn0);
      if (u <= fadeOut0) return 1;
      return (fadeOut1 - u) / (fadeOut1 - fadeOut0);
    };

    // A soft pool of light behind the cloth, in themes that can draw light.
    if (soft) {
      fx.shape(glow, {
        name: 'glow', pos: [0, 0, -0.18 * quad], size: quad * 1.25, color: 'accent', color2: 'primary', glow: 1,
        alpha: (u) => 0.18 + 0.1 * breathe(u), p: { power: 1.8 },
        close: { alpha: keys([0, 1], [0.5, 0]) },
      });
    }

    // The panel unrolls to full size, then the standing copy takes the same clock on. Both are a solid slab in
    // space with the woven pile face a hair proud of its front, turned to stand upright in the scene.
    const clothColours = { color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.4 } as const;
    const bladeColours = { color: 'core', color2: 'accent', glow: 0.8 } as const;
    const clothSolid = { name: 'cloth', geometry: SLAB, color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.55, emissive: 0.06, variation: 0, fallback: 'none' } as const;
    fx.mesh({
      ...clothSolid, at: 0, dur: GROW, loop: false,
      size: (u) => slabSize * growSize(u),
      alpha: (u) => (u < 1 ? 1 : 0),
    });
    fx.mesh({ ...clothSolid, at: GROW, size: slabSize, close: { size: closeIn } });
    fx.shape(pileCloth, {
      name: 'cloth', loop: false, dur: GROW, size: (u) => quad * growSize(u), ...clothColours,
      alpha: (u) => (u < 1 ? 1 : 0), pos: (u) => [0, 0, clothFront(growSize(u)) + 0.004], facing: 'upright',
      p: { ...panel, clock: 0 },
    });
    fx.shape(pileCloth, {
      name: 'cloth', at: GROW, size: quad, ...clothColours, pos: [0, 0, clothZ], facing: 'upright',
      p: { ...panel, clock: GROW }, close: { size: closeIn },
    });
    // The blade is a solid bar sweeping down the front face of the cloth on the same clock as the shader's cut.
    // Canvas 2D hosts draw the bright line shape it names as its fallback; Three and WebGL2 draw the real solid.
    fx.mesh({
      name: 'blade', geometry: bladeGeom, at: 0,
      pos: [bladeX0, -bladeZ, bladeY0], size: bladeHalf,
      speed: bladeVx, lift: bladeVy, tilt: -angle, alpha: bladeAlpha,
      color: 'core', color2: 'accent', color3: 'primary', rim: 0.85, emissive: 0.55, variation: 0,
      // The blade is gone at once as the panel starts to close, so it never crosses a panel that is drawing in.
      close: { size: closeIn, alpha: keys([0, 1], [0.08, 0]) },
      fallback: {
        shape: pileBlade,
        spec: {
          name: 'blade', at: GROW, size: quad, ...bladeColours,
          alpha: (u) => bladeAlpha((u + GROW / PERIOD) % 1),
          p: { ...blade, clock: GROW },
          close: { size: closeIn, p: { width: keys([0, 1], [0.08, 0]) } },
        },
      },
    });

    // Loose fibres lifted off the cut and falling back. They may be blown about, so they are particles; the game's
    // gravity and wind move them.
    fx.sprites({
      name: 'fibres', at: GROW, sprite: 'mote', rate: fx.p.fibres * n, life: [0.5, 1],
      from: { shape: 'box', w: 2 * HX * quad, h: 2 * HY * quad }, dir: UP, spread: 1.4, speed: [0.4 * s, 1.3 * s], gravity: 1.2 * s, drag: 0.6,
      flight: { from3d: { shape: 'sphere', at: [0, 0.05 * s, 0.3 * s], r: 0.72 * s }, tilt: 0.45, dragZ: 1.1, flowZ: 0.14 },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.5 * s * p.u,
      size: [0.05, 0.1], sizeOver: keys([0, 0.4], [0.2, 1], [1, 0.1]), color: ['accent', 'primary', 'core'], glow: 0.6, close: shrinkOut,
    });

    fx.light({ name: 'light', at: GROW, pos: [0, 0.3], color: 'accent', intensity: (u) => 0.45 + 0.25 * breathe(u), radius: 2.5 * s + 1 });

    fx.sound('sweep');
  },
});
