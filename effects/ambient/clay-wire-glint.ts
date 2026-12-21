import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import { clayWire } from '../../shapes/ambient-clay-wire-glint.ts';
import { clayWireFloor } from '../../shapes/ambient-clay-wire-glint-depth.ts';

// The joint stands upright above a floor through the effect origin, its centre at the half-height of the default
// clay bank so the lower bank rests just over the floor. The effect's centre rises with it, so the 2D projection
// of the same design stays where it was.
const FLOOR = 1.08;

export default defineEffect({
  id: 'ambient.clay-wire-glint',
  title: 'Wire gleams through shifting clay',
  category: 'ambient',
  use: 'Play at a flexing clay joint as the surface draws apart and briefly reveals the twisted wire inside.',
  find: {
    en: ['wire gleams through shifting clay', 'exposed armature glint', 'modeling clay stretches over wire', 'metal glint under clay'],
    zh: ['黏土移开露出闪光的铁丝', '泥塑骨架反光', '黏土下的金属丝'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.8, extent: 1.65, extentMax: 2.15, center: [0, FLOOR],
  kind: 'glints', objects: ['clay', 'wire'],
  params: {
    radius: { default: 1.6, min: 1.15, max: 2.1, about: 'Half-size of the area being kneaded.' },
    gap: { default: 0.17, min: 0.105, max: 0.26, about: 'How far each bank of clay pulls back.' },
    gauge: { default: 0.035, min: 0.023, max: 0.055, about: 'Thickness of each armature strand.' },
    turns: { default: 3.6, min: 1.6, max: 6, about: 'Twists per unit of exposed wire.' },
    bend: { default: 0.085, min: 0.025, max: 0.145, about: 'Depth of the curve in the buried wire.' },
    grain: { default: 0.72, min: 0.15, max: 1.25, about: 'Strength of fingerprint ridges and grit in the clay.' },
    travel: { default: 0.39, min: 0.18, max: 0.53, about: 'Distance the opening slides from the centre in either direction.' },
    shine: { default: 0.21, min: 0.12, max: 0.31, about: 'Length of the reflected star on the wire.' },
    hold: { default: 0.33, min: 0.16, max: 0.48, about: 'Fraction of the play spent with the seam fully open.' },
  },
  variants: {
    terracotta: { about: 'A thick brass twist shines through coarse red potting clay.', colors: ['#ef9359','#7a3426','#ffcd77','#fff5cd'], params: { grain: 1.2, gauge: 0.052, gap: 0.23, turns: 2.3 } },
    porcelain: { about: 'A hairline of silver slides under smooth, pale slip.', colors: ['#eee5d4','#627189','#9fd9fb','#ffffff'], params: { bend: 0.032, grain: 0.18, gauge: 0.024, gap: 0.11, travel: 0.5 }, speed: 0.82 },
    quickPeek: { about: 'A small joint flexes just long enough to catch one sharp glint.', params: { radius: 1.18, hold: 0.16, shine: 0.3, turns: 5.6, bend: 0.13 }, speed: 1.38 },
  },
  build(fx) {
    const { radius, gap, gauge, turns, bend, grain, travel, shine, hold } = fx.p as Record<
      'radius' | 'gap' | 'gauge' | 'turns' | 'bend' | 'grain' | 'travel' | 'shine' | 'hold', number>;
    const phase = fx.rand.range(-0.8, 0.8);
    const rot = fx.rand.range(0.19, 0.43);
    const calm = fx.reduced;
    const span = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => span * ease.outCubic(clamp01(u / 0.16)) * ease.smooth(clamp01((0.97 - u) / 0.2));
    const pressure = (u: number) => ease.smooth(clamp01((0.39 - Math.abs(u - 0.48)) / (0.39 - hold / 2)));
    const reach = (u: number) => travel * (calm ? 0.28 : 1) * (2 * ease.smooth(clamp01((u - 0.17) / 0.61)) - 1);
    const p = { gap, gauge, turns, bend, grain, phase, pressure, reach, shine: (u: number) =>
      shine * (calm ? 0.55 : 0.34 + 0.66 * ease.smooth(clamp01(1 - Math.abs(u - 0.48) / 0.19))) };
    const section = (slice: number) => ({
      facing: 'upright' as const, size, rot,
      pos: (u: number): [number, number, number] => [0, FLOOR, size(u) * slice * (0.135 + 0.018 * pressure(u))],
    });
    const grow = (u: number) => ease.outCubic(clamp01(u / 0.16)) * ease.smooth(clamp01((0.97 - u) / 0.2));
    // The upright joint stands over a floor contact mark: a soft clay shade under it, pressed with its grain, with the
    // gleam's light pooled and sliding across the floor as the opening travels.
    fx.shape(clayWireFloor, {
      name: 'clay', space: 'ground', pos: [0, 0], size: [u => span * 1.02 * grow(u), u => span * 0.44 * grow(u)],
      rot: 0, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.36,
      p: { shift: reach, pressure, gap, grain, phase },
    });
    const bank = (slice: number) => fx.shape(clayWire, {
      ...section(slice), name: 'clay', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { ...p, pass: 0, slice },
    });
    for (const slice of [-1, -0.7, -0.4, 0]) bank(slice);
    fx.shape(clayWire, { ...section(0.14), name: 'wire', color: 'accent', color2: fx.recoloured('wire') ? 'primary' : 'light', color3: 'core', glow: 0, p: { ...p, pass: 1 } });
    for (const slice of [0.25, 0.5, 0.75, 1]) bank(slice);
    fx.shape(clayWire, { ...section(0.19), name: 'gleam', color: 'accent', color2: fx.recoloured('gleam') ? 'primary' : 'light', color3: 'core', glow: 0.42, p: { ...p, pass: 2 } });
    // Clay crumbs peel off the parting banks through the thickness of the joint: 3D births across a box, falling
    // with the game's gravity and drifting with its wind.
    fx.field({
      name: 'clay', sprite: 'shard', at: 0.24, emit: 0.9,
      count: Math.max(1, Math.round(24 * fx.intensity)),
      life: [0.34, 0.58],
      from3d: { shape: 'box', at: [0, FLOOR, 0], w: span * 1.44, h: span * 0.2, d: span * 0.46 },
      speed: [0.1 * span, 0.48 * span], drag: 1.5,
      gravity: 2.2 * span * (calm ? 0.55 : 1),
      flow: { strength: (calm ? 0.03 : 0.11) * span, scale: 0.55, scroll: 1.4, z: (calm ? 0.03 : 0.14) * span },
      size: [0.036 * span, 0.075 * span],
      sizeOver: keys([0, 0], [0.14, 1], [0.72, 0.8], [1, 0]),
      alphaOver: fade(0.1, calm ? 0.24 : 0.42),
      color: ['accent', 'primary', 'secondary'], glow: 0.3,
    });
    // Metal glints shed by the exposed wire scatter through the depth of the opening, each a tiny spark drifting
    // with gravity and wind. The seam stays the artwork; glints are only what the glint may blow about.
    fx.field({
      name: 'gleam', sprite: 'spark', at: 0.3, emit: 0.84,
      count: Math.max(1, Math.round(34 * fx.intensity)),
      life: [0.3, 0.54],
      from3d: { shape: 'box', at: [0, FLOOR, 0], w: span * 1.16, h: span * 0.18, d: span * 0.4 },
      speed: [0.08 * span, 0.44 * span], drag: 1.8,
      gravity: 0.9 * span * (calm ? 0.4 : 1),
      flow: { strength: (calm ? 0.02 : 0.09) * span, scale: 0.48, scroll: 1.8, z: (calm ? 0.02 : 0.12) * span },
      size: [0.03 * span, 0.06 * span],
      sizeOver: keys([0, 0], [0.12, 1], [0.7, 0.75], [1, 0]),
      alphaOver: fade(0.08, calm ? 0.22 : 0.4),
      color: ['core', 'accent', 'primary'], glow: 1,
    });
    // The gleam lights the scene around the joint while the seam is open (glow kind pairs its light with the artwork).
    fx.light({
      name: 'gleam', pos: [0, FLOOR], color: 'accent', radius: span * 2.4,
      intensity: (u: number) => 1.5 * pressure(u) * (calm ? 0.55 : 1),
    });
    fx.sound('hit', { at: 0.23, volume: 0.16, pitch: 0.68 });
  },
});
