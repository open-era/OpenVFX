import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/types.ts';
import { cellCup, cellMorsel } from '../../shapes/cell-engulf.ts';

const duration = 1.6;

export default defineEffect({
  id: 'nature.cell-engulf',
  title: 'Cell membrane engulfing a target',
  category: 'nature',
  use: 'Play at the centre of a captured target as a cell folds around it and draws it inside.',
  find: {
    en: ['cell membrane wrapping around target', 'amoeba engulfing prey', 'phagocytosis', 'pseudopods closing', 'cell absorption'],
    zh: ['细胞膜包裹目标', '变形虫吞噬', '细胞吞噬作用', '伪足合拢', '胞吞'],
  },
  events: ['hit.light'],
  timing: 'once', duration, elemental: true,
  extent: 1.6, extentMax: 2.12,
  kind: 'deform', objects: ['target'],
  params: {
    radius: { default: 0.96, min: 0.66, max: 1.27, about: 'Distance from the target to the middle of the membrane in units.' },
    thickness: { default: 0.16, min: 0.11, max: 0.2, about: 'Thickness of the gel between the inner and outer skins.' },
    ripple: { default: 0.055, min: 0.012, max: 0.1, about: 'Depth of the travelling folds in the cell wall.' },
    count: { default: 16, min: 8, max: 24, about: 'Number of vesicles suspended in the sealed membrane.' },
    targetSize: { default: 0.37, min: 0.23, max: 0.44, about: 'Size of the morsel relative to the enclosing cell.' },
    seal: { default: 0.96, min: 0.68, max: 1.12, about: 'Seconds until the two lips touch above the target.' },
  },
  variants: {
    gulp: { about: 'A small cell takes a quick bite with thick, smooth lips.', speed: 1.25, params: { radius: 0.72, seal: 0.7, thickness: 0.19, ripple: 0.02, count: 10 } },
    amoeba: { about: 'A large green amoeba slowly closes its wrinkled wall around a golden morsel.', colors: ['#8aeca4', '#167787', '#ffb441', '#fffcda'], params: { radius: 1.2, ripple: 0.1, seal: 1.1, targetSize: 0.3 } },
    capsule: { about: 'A delicate violet capsule with a fine string of vesicles seals over the game’s own target.', colors: ['#c49bff', '#714fc0', '#75ffdc'], objects: false, params: { thickness: 0.115, count: 24, ripple: 0.015 } },
    shimmer: { about: 'A luminous aqua cell whose white rim highlights ripple quickly along the membrane as it seals a small morsel.', colors: ['#8ef6ff', '#0a4a5c', '#ffe7a6', '#ffffff'], speed: 1.35, glow: 1.5, params: { ripple: 0.095, thickness: 0.13, targetSize: 0.27, seal: 0.85, count: 9 } },
  },
  build(fx) {
    const { radius, thickness, ripple, count, targetSize, seal } = fx.p as Record<'radius' | 'thickness' | 'ripple' | 'count' | 'targetSize' | 'seal', number>;
    const phase = fx.rand.next() * TAU;
    const tilt = (fx.rand.next() - 0.5) * 0.76;
    const calm = fx.reduced;
    const R = radius * Math.sqrt(fx.intensity) / 0.6;
    const progress = (u: number) => clamp01(u * duration / seal);
    const fold = (u: number) => ease.smooth(clamp01((u * duration - seal) / 0.23));
    const vanish = (u: number) => 1 - ease.smooth(clamp01((u - 0.74) / 0.23));
    const size = (u: number) => R * vanish(u) * (1 - (calm ? 0.12 : 0.32) * fold(u));
    const wall = {
      thickness: (u: number) => thickness * ease.outCubic(clamp01(u / 0.16)) + 0.001,
      ripple: (u: number) => ripple * (calm ? 0.3 : 1 - 0.56 * fold(u)),
      phase: (u: number) => phase + (calm ? 0 : 3.5 * u),
      reach: (u: number) => Math.PI * ((calm ? 0.76 : 0.095) + (calm ? 0.24 : 0.905) * (0.5 * progress(u) + 0.5 * ease.smooth(progress(u)))),
      count: Math.round(count),
    };
    // 3D-first: the cell is a bowl standing in space, its ring turned about the vertical
    // axis and leaning back at the top, so the orbiting camera sees the lips wrap in depth.
    // The wall plane sweeps forward past the morsel as the lips close, the vesicles sit
    // proud on its front skin, and the morsel rests inside the cup, turned the other way.
    // Only z and facing are added: flat hosts read x and y alone and draw the same sheet.
    const facing = (yaw: number, pitch: number): Vec3 => {
      const c = Math.cos(pitch);
      return [Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c];
    };
    const atZ = (z: number): Vec3 => [0, 0, z];
    const wallFacing = facing(-0.31 + 0.14 * tilt, 0.22);
    const targetFacing = facing(0.08, -0.06);
    const wallZ = (u: number) => 0.1 * size(u) * (2 * progress(u) - 1);
    const targetZ = (u: number) => size(u) * (-0.02 - 0.04 * fold(u));
    fx.shape(cellMorsel, {
      name: 'target', color: 'accent', color2: 'secondary', color3: 'core',
      pos: u => atZ(targetZ(u)), facing: targetFacing,
      size: u => targetSize * R * vanish(u) * ease.outCubic(clamp01(u / 0.12)) * (1 - 0.08 * fold(u)),
      rot: u => tilt + (calm ? 0 : 0.7 * fold(u)), p: { phase },
    });
    fx.shape(cellCup, {
      name: 'membrane', pos: u => atZ(wallZ(u)), facing: wallFacing,
      size, rot: tilt, color: 'primary', color2: 'secondary', color3: 'core', p: wall,
    });
    fx.shape(cellCup, {
      name: 'vesicles', pos: u => atZ(wallZ(u) + 0.025 * size(u)), facing: wallFacing,
      size, rot: tilt, color: 'secondary', color2: 'accent', color3: 'core', p: { ...wall, beads: 1 },
    });
    fx.sound('hit', { at: seal, volume: 0.32 });
    fx.signal('sealed', seal);
  },
});
