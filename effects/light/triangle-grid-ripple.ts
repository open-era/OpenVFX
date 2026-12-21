import { defineEffect, ease, keys } from '../../core/index.ts';
import { triangleWave } from '../../shapes/triangle-wave.ts';

export default defineEffect({
  id: 'light.triangle-grid-ripple',
  title: 'Outward ripple through a triangle grid',
  category: 'light',
  use: 'Place at a floor impact to send a luminous ripple through a flexible mesh of triangular cells.',
  find: {
    en: ['outward ripple through triangle grid', 'triangular mesh wave', 'radiating triangular lattice', 'triangulated floor pulse', 'rippling triangle tiles'],
    zh: ['三角网格向外扩散的波纹', '三角形网格涟漪', '三角网格冲击波', '地面三角光波'],
  },
  events: ['hit.light', 'bullet.impact'],
  timing: 'once', duration: 1.4, extent: 2.7, extentMax: 3.6,
  kind: 'wave', objects: [], elemental: true,
  params: {
    radius: { default: 2.7, min: 1.8, max: 3.6, about: 'Outer radius of the triangular net in world units.' },
    divisions: { default: 4, min: 3, max: 6, about: 'Number of triangle sides that span one radius.' },
    band: { default: 0.22, min: 0.16, max: 0.31, about: 'Depth of the moving band as a fraction of the radius.' },
    strain: { default: 0.048, min: 0.012, max: 0.078, about: 'Outward displacement of the junctions relative to the radius.' },
    wire: { default: 0.052, min: 0.032, max: 0.088, about: 'Half the seam width relative to the height of a cell.' },
    plate: { default: 0.74, min: 0.46, max: 0.88, about: 'Fraction of a triangle side filled by the lit face at the crest.' },
    travel: { default: 1.24, min: 1, max: 1.65, about: 'Initial speed of the wave relative to its average speed.' },
  },
  variants: {
    plates: { about: 'Broad amber triangles buckle like heavy pressure plates.', colors: ['#ff9836', '#a43a32', '#ffdd64'], params: { divisions: 3, plate: 0.88, strain: 0.078, band: 0.29 }, speed: 0.8 },
    fineScan: { about: 'A quick mint scan picks out fine seams in a dense net.', colors: ['#49facc', '#3187da', '#c3ff88'], params: { divisions: 6, wire: 0.035, band: 0.17, strain: 0.018 }, speed: 1.35 },
    violetEcho: { about: 'A slow violet swell leaves a wide echo across the floor without sparks.', colors: ['#bf71ff', '#6343d6', '#ff72b4'], params: { radius: 3.5, band: 0.31, travel: 1.05 }, parts: { sparks: { off: true } }, speed: 0.68 },
  },
  build(fx) {
    const { radius, divisions, band, strain, wire, plate, travel } = fx.p as Record<'radius' | 'divisions' | 'band' | 'strain' | 'wire' | 'plate' | 'travel', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const rot = fx.rand.range(-0.18, 0.18);
    const calm = fx.reduced;
    const front = (u: number) => calm ? 0.38 + 0.2 * ease.smooth(u) : 1.56 * (1 - (1 - u) ** travel);
    const alpha = keys([0, 0], [calm ? 0.28 : 0.065, 1], [0.65, 1], [0.95, 0]);
    const sheet = { space: 'ground', size, rot, alpha, dur: fx.duration } as const;
    const p = { divisions, front, band, strain: calm ? strain * 0.2 : strain, wire, plate };
    fx.shape(triangleWave, { ...sheet, name: 'seams', color: 'secondary', color2: 'primary', glow: 0.38, p: { ...p, layer: 0 } });
    fx.shape(triangleWave, { ...sheet, name: 'facets', color: 'primary', color2: 'accent', color3: 'core', glow: 0.56, p: { ...p, layer: 1 } });
    fx.shape(triangleWave, { ...sheet, name: 'junctions', color: 'accent', color2: 'core', glow: 0.88, p: { ...p, layer: 2 } });

    // Invert the crest's travel curve to fire each pin at the displaced vertex.
    if (!calm) {
      for (let i = 0; i < 6; i++) {
        const angle = rot + i * Math.PI / 3;
        const distance = (1 + i % 2) / divisions + strain;
        const at = fx.duration * (1 - (1 - distance / 1.56) ** (1 / travel));
        fx.field({ name: 'sparks', at, space: 'ground', sprite: 'mote', count: 3 * fx.intensity,
          from3d: { shape: 'sphere', r: size * 0.018, at: [size * distance * Math.cos(angle), size * distance * Math.sin(angle), 0.01] },
          tilt: 1.15, dir: angle, spread: 2.2, speed: [size * 0.42, size * 0.86], gravityZ: -size * 2.2,
          life: [0.2, 0.36], size: [size * 0.018, size * 0.035], sizeOver: u => 1 - u * u,
          color: ['core', 'accent', 'primary'], glow: 0.82 });
      }
    }
    fx.sound('hit', { volume: 0.24 });
  },
});
