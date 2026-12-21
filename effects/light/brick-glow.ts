import { defineEffect } from '../../core/index.ts';
import { kilnFace } from '../../shapes/kiln-face.ts';
import { kilnBricks } from '../../shapes/kiln-bricks.ts';

export default defineEffect({
  id: 'light.brick-glow', category: 'light', title: 'Red glow spreading through bricks',
  use: 'Place at a hot spot on a wall to light the mortar and then the bricks in successive courses.',
  find: {
    en: ['red glow spreading through bricks', 'glowing mortar joints', 'brick wall heating up', 'heat spreading through masonry'],
    zh: ['红光沿砖墙蔓延', '砖缝发光', '砖墙逐渐烧红', '热量向四周扩散'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 2.4, extent: 2.6, extentMax: 3.5, center: [0, 2.36],
  kind: 'glow', objects: ['masonry'],
  params: {
    radius: { default: 2.5, min: 1.4, max: 3.4, about: 'Half width of the illuminated patch in units.' },
    courses: { default: 7, min: 5, max: 10, about: 'Number of brick courses or bands of ash grain.' },
    bond: { default: 2.15, min: 1.55, max: 2.9, about: 'Brick length relative to its height.' },
    gap: { default: 0.055, min: 0.032, max: 0.105, about: 'Half width of the luminous seams in course heights.' },
    grain: { default: 0.76, min: 0.15, max: 1.3, about: 'Surface grit and chipping along the joints.' },
    spread: { default: 0.62, min: 0.35, max: 0.78, about: 'Fraction of the play taken to heat the outer courses.' },
    reach: { default: 0.98, min: 0.62, max: 1.22, about: 'How far the heat travels across the wall.' },
    soak: { default: 0.19, min: 0.06, max: 0.43, about: 'How deeply the light penetrates the faces from the seams.' },
    ash: { default: 0, min: 0, max: 1, about: 'Use winding veins in ash instead of mortar at values above half.' },
  },
  variants: {
    ashVeins: {
      about: 'Branching red veins advance beneath a bed of powdery ash.',
      colors: ['#ed1915', '#5a4842', '#ff431d', '#ffbb72'],
      params: { ash: 1, grain: 1.2, courses: 6, gap: 0.043, soak: 0.08, spread: 0.72 },
    },
    furnace: {
      about: 'Broad kiln bricks heat rapidly to an orange blaze across the full wall.',
      colors: ['#ff610c', '#87230b', '#ffba25', '#fff6b7'],
      params: { courses: 5, bond: 2.45, gap: 0.083, soak: 0.4, spread: 0.38, reach: 1.18 },
    },
    frostSeal: {
      about: 'Cold blue light creeps through narrow stonework around a small frozen seal.',
      colors: ['#248cff', '#20396a', '#53d8ff', '#d9ffff'], speed: 0.78,
      params: { courses: 9, bond: 1.68, reach: 0.74, gap: 0.04, spread: 0.76, grain: 0.35 },
    },
  },
  build(fx) {
    const { radius, courses, bond, gap, grain, spread, reach, soak, ash } = fx.p as Record<
      'radius' | 'courses' | 'bond' | 'gap' | 'grain' | 'spread' | 'reach' | 'soak' | 'ash', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const salt = fx.rand.range(0, 37);
    const front = (u: number) => 1.1 * (1 - Math.pow(1 - Math.min(1, u / spread), 1.3));
    const heat = (u: number) => Math.min(1, (1 - u) * 4.2) * Math.sqrt(fx.intensity);
    const p = { course: courses, bond, gap, grain, salt, front, reach, ash: ash > 0.5 ? 1 : 0, heat, soak };
    const alpha = (u: number) => Math.max(0, Math.min(1, 12 * u, (0.945 - u) * 5));
    // The masonry stands as a solid patch of relief bricks in space: real thickness above the
    // recessed painted wall bed, with the heat and vein passes riding the brick faces just in
    // front, so the 2D view stays the exact projection of the same staggered courses.
    const liftY = 0.945 * size;
    const soft = fx.look.theme.pixel > 0 ? 0 : fx.look.edge;
    // Flat themes turn the fade into shrinking, exactly as the shape layers do, so no ghost outline is left.
    const solid = fx.look.solid ?? 0;
    const level = (u: number): number => { const l = alpha(u); return l <= 0.003 ? 0 : l; };
    const meshSize = solid > 0 ? (u: number) => (level(u) > 0 ? size * Math.pow(level(u), solid * 0.5) : 0) : size;
    const meshAlpha = solid > 0 ? (u: number) => (level(u) > 0 ? Math.pow(level(u), 1 - solid) : 0) : alpha;
    const zFace = 0.075 * size;
    const zBed = -0.004 * size;
    const zHeat = zFace + 0.006;
    const zVeins = zHeat + 0.008;
    fx.mesh({
      name: 'masonry', size: meshSize, dur: 2.4, pos: [0, 0, liftY],
      geometry: kilnBricks({ course: courses, bond, gap, grain, salt, ash, inset: 0.02 + 0.0204 * soft }),
      color: 'secondary', color2: 'primary', color3: 'primary',
      rim: 0.4, emissive: 0.05, alpha: meshAlpha,
      fallback: 'none',
    });
    fx.shape(kilnFace, {
      name: 'masonry', size, dur: 2.4, pos: [0, liftY, zBed], facing: 'upright',
      color: 'secondary', color2: 'primary', alpha, glow: 0,
      p: { ...p, pass: 0, painted: fx.recoloured('masonry') ? 1 : 0 },
    });
    fx.shape(kilnFace, {
      name: 'heat', size, dur: 2.4, pos: [0, liftY, zHeat], facing: 'upright',
      color: fx.recoloured('heat') ? 'primary' : 'bad',
      color2: fx.recoloured('heat') ? 'accent' : 'bad', color3: 'secondary',
      alpha, glow: 0.2, p: { ...p, pass: 1 },
    });
    fx.shape(kilnFace, {
      name: 'veins', size, dur: 2.4, pos: [0, liftY, zVeins], facing: 'upright',
      color: fx.recoloured('veins') ? 'accent' : 'bad', color2: 'core',
      alpha, glow: 0.62, p: { ...p, pass: 2 },
    });
    fx.sound('hit', { volume: 0.32 });
  },
});
