import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import { duskCurtain } from '../../shapes/dusk-curtain.ts';
import { duskCurtainLight, duskCurtainShadow } from '../../shapes/ambient-dusk-curtain-depth.ts';

const step = (t: number) => ease.smooth(Math.max(0, Math.min(1, t)));

// The window stands over a floor at the effect origin: its lower pane edge (shape uv -0.88) rests a sill above the
// floor, so the upright scene stays above its floor marks in 3D. The effect's centre rises with it, keeping the 2D
// projection the picture it was.
const SILL = 0.06;
const PANE_BOTTOM = 0.88;
const CENTER_Y = PANE_BOTTOM * 1.63 + SILL;
// Floor marks lie on the ground in front of the wall base (z = 0): a strip 0.5 units deep toward the room.
const FLOOR_Z = -0.23;
const FLOOR_D = 0.25;

export default defineEffect({
  id: 'ambient.dusk-curtain', category: 'ambient', title: 'Curtain lowering at dusk',
  use: 'Center on a window as evening falls to draw a pleated shade down over the setting sun.',
  find: {
    en: ['lowering fabric edge in dusk', 'curtain lowering at sunset', 'drape settling over evening hills', 'window shade coming down', 'twilight cloth hem'],
    zh: ['黄昏时缓缓垂下的布边', '夕阳下放下窗帘', '暮色中的帘摆', '落日余晖被布帘遮住'],
  },
  events: ['scene.change'], timing: 'once', duration: 2.6,
  kind: 'peel', objects: ['horizon', 'velvet', 'braid', 'drops'], extent: 2, extentMax: 2.5, center: [0, CENTER_Y],
  params: {
    span: { default: 2, min: 1.4, max: 2.5, about: 'Half-width of the window in units.' },
    height: { default: 1.63, min: 1.25, max: 2.1, about: 'Half-height of the sunset and hanging cloth in units.' },
    depth: { default: 1.04, min: 0.68, max: 1.11, about: 'Distance the lower edge travels in window half-heights.' },
    descent: { default: 0.62, min: 0.39, max: 0.71, about: 'Fraction of the play spent lowering the shade.' },
    folds: { default: 5, min: 3, max: 8, about: 'Number of gathered pleats and hanging drops.' },
    sag: { default: 0.135, min: 0.045, max: 0.185, about: 'Depth of the scallops in the loose cloth.' },
    braid: { default: 0.12, min: 0.075, max: 0.19, about: 'Width of the woven hem in window half-heights.' },
    radius: { default: 0.235, min: 0.14, max: 0.31, about: 'Radius of the setting sun relative to the window half-height.' },
  },
  variants: {
    lastLight: { about: 'A broad wine-red drape falls slowly over a large amber sun.', colors: ['#bd4260', '#361939', '#ff994c', '#fff5bd'], params: { span: 2.42, folds: 3, radius: 0.31, descent: 0.71 }, speed: 0.78 },
    blueHour: { about: 'Narrow indigo folds and a silver border screen a small cold sun.', colors: ['#5864c2', '#131840', '#93dbeb', '#edfcff'], params: { height: 2.05, span: 1.52, folds: 7, radius: 0.15, braid: 0.18 } },
    plainShade: { about: 'A taut unfringed shade drops quickly over an existing view.', parts: { horizon: { off: true }, drops: { off: true } }, params: { sag: 0.05, descent: 0.4, braid: 0.08, folds: 4, depth: 1.1 } },
  },
  build(fx) {
    const { span, height, depth, descent, folds, sag, braid, radius } = fx.p as Record<
      'span' | 'height' | 'depth' | 'descent' | 'folds' | 'sag' | 'braid' | 'radius', number>;
    const phase = fx.rand.angle();
    const sun = fx.rand.range(-0.41, 0.41);
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const travel = (u: number) => (calm ? 0.39 : 0) + (calm ? 0.61 : 1) * step((u - 0.055) / descent);
    const gust = (u: number) => calm ? 0 : 0.035 * Math.sin(phase + 9 * u) * (1 - 0.78 * travel(u));
    const close = (u: number) => step((u - 0.77) / 0.21);
    const lift = PANE_BOTTOM * height * k + SILL;
    const panel = {
      dur: fx.duration, glow: 0,
      size: [(u: number) => span * k * (1 - close(u) ** 3), (u: number) => height * k * (1 - close(u))] as const,
      facing: 'upright' as const,
      pos: (u: number) => [0, lift - height * k * 0.72 * close(u), 0] as const,
    };
    // The shade hangs off the pane and leans out into the room. Billow follows
    // the same gust as the hem; the stitched edge stays on the raised folds.
    const drape = (offset: number) => ({
      ...panel,
      facing: [0, 0.085, 1] as const,
      pos: (u: number) => [0, panel.pos(u)[1], panel.size[1](u) * (0.12 + gust(u) + offset)] as const,
    });
    const p = { phase, travel, gust, sun, radius, aspect: span / height, depth, folds: Math.round(folds), sag, braid };
    fx.shape(duskCurtain, { ...panel, name: 'horizon', color: 'secondary', color2: 'accent', color3: 'core', p });
    // The sunset spilled onto the floor through the open pane under the shade: a ground-space mark of the horizon
    // part, narrowing toward the wall as the hem comes down and closing with the window.
    const ground = [
      (u: number) => span * k * 0.97 * Math.max(0, 1 - close(u) / 0.9),
      (u: number) => FLOOR_D * Math.max(0, 1 - close(u) / 0.9),
    ] as const;
    fx.shape(duskCurtainLight, {
      name: 'horizon', space: 'ground', pos: [0, FLOOR_Z], size: ground,
      color: 'secondary', color2: 'accent', color3: 'core', glow: 0.35,
      p: { travel, close, depth, sag, folds: Math.round(folds), phase, gust, sun, radius, aspect: span / height },
    });
    // The lowering shade casts its pleated shadow and a wall-base contact shade onto that floor: a ground-space
    // mark of the velvet part, advancing over the light as the hem drops.
    fx.shape(duskCurtainShadow, {
      name: 'velvet', space: 'ground', pos: [0, FLOOR_Z], size: ground,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { travel, close, depth, sag, folds: Math.round(folds), phase, gust },
    });
    const velvet = { name: 'velvet', color: 'secondary', color2: 'primary', color3: 'accent' } as const;
    fx.shape(duskCurtain, { ...drape(0), ...velvet, p: { ...p, layer: 1 } });
    fx.shape(duskCurtain, { ...drape(0.045), ...velvet, p: { ...p, layer: 1.25 } });
    fx.shape(duskCurtain, { ...drape(0.05), name: 'braid', color: 'accent', color2: 'secondary', color3: 'core', p: { ...p, layer: 2 } });
    fx.shape(duskCurtain, { ...drape(0.055), name: 'drops', color: 'accent', color2: 'core', p: { ...p, layer: 3 } });
    // Last-light motes drifting through the air in front of the glass: 3D births across the window's thickness,
    // falling with the game's gravity and drifting with its wind.
    const moteFade = fade(0.16, calm ? 0.3 : 0.45);
    fx.field({
      name: 'horizon', sprite: 'mote', at: 0.1, emit: 0.9,
      count: Math.max(1, Math.round(26 * fx.intensity)),
      life: [0.8, 1.4],
      from3d: { shape: 'box', at: [0, lift, 0.16], w: span * k * 1.6, h: height * k * 1.35, d: 0.42 },
      speed: [0.02, 0.1], drag: 0.6, gravity: 0.12,
      flow: { strength: calm ? 0.03 : 0.08, scale: 0.5, scroll: 0.9, z: calm ? 0.02 : 0.05 },
      size: [0.014 * k, 0.03 * k],
      sizeOver: keys([0, 0], [0.16, 1], [0.75, 0.85], [1, 0]),
      alphaOver: (u: number) => 0.78 * moteFade(u),
      color: ['core', 'accent', 'secondary'], glow: 0.6,
    });
    fx.sound('whoosh', { at: 0.32 * descent * fx.duration, pitch: 0.72, volume: 0.13 });
  },
});
