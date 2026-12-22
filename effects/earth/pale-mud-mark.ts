import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import { paleMudMark, paleRock } from '../../shapes/pale-mud-mark.ts';

const DURATION = 2.6;

export default defineEffect({
  id: 'earth.pale-mud-mark',
  title: 'Pale mud mark on rock',
  category: 'earth',
  use: 'Place on a stone slab when a rag or hand drags a smear of mud across it and the mark dries pale and chalky.',
  find: {
    en: ['pale mud mark on rock', 'dried mud smear on stone', 'chalky silt streak on slab', 'mud dragged across rock', 'pale clay smear drying'],
    zh: ['岩石上的浅色泥痕', '石板上干了的泥印', '浅色泥浆涂抹石头', '泥巴擦过岩石', '干涸的泥抹痕'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 1.9,
  extentMax: 2.45,
  kind: 'creep',
  objects: ['rock'],
  params: {
    radius: { default: 1.9, min: 1.45, max: 2.4, about: 'Half-size of the rock slab in world units.' },
    length: { default: 0.6, min: 0.36, max: 0.72, about: 'Half-length of the dragged smear as a share of the slab half-width.' },
    breadth: { default: 0.25, min: 0.13, max: 0.35, about: 'Half breadth of the mud smear relative to the slab half-width.' },
    bend: { default: 0.1, min: -0.36, max: 0.36, about: 'Bow of the smear stroke across the slab.' },
    ridges: { default: 5, min: 2, max: 9, about: 'Number of dragged furrows combed along the smear.' },
    angle: { default: 0.16, min: -0.7, max: 0.7, about: 'Angle of the smear across the slab in radians.' },
    spreadTime: { default: 0.34, min: 0.16, max: 0.52, about: 'Share of the play spent dragging the mud on.' },
    dryness: { default: 0.92, min: 0.3, max: 1.3, about: 'How pale and chalky the mark dries, and how fully its cracks open.' },
    crackle: { default: 1, min: 0.3, max: 1.8, about: 'Density and breadth of the hairline cracks in the dried mud.' },
    crumbs: { default: 12, min: 5, max: 22, about: 'Pieces of mud flicked off the cloth as it drags.' },
    grit: { default: 0.072, min: 0.045, max: 0.11, about: 'Size of the flicked mud crumbs.' },
    grain: { default: 1, min: 0.25, max: 1.8, about: 'Roughness of the stone surface and the ragged mud edge.' },
  },
  variants: {
    limeWash: {
      about: 'A pale chalky lime smear dries across weathered grey stone.',
      colors: ['#8f897e', '#48433b', '#ddd3b8', '#fff7e4'],
      params: { dryness: 1.16, crackle: 1.25, ridges: 4, breadth: 0.32 },
    },
    redSandstone: {
      about: 'A rusty clay smear bows across warm red sandstone and dries slowly.',
      colors: ['#9a4e34', '#4a2117', '#e0a077', '#ffe9cf'],
      params: { ridges: 8, bend: 0.34, dryness: 0.68, length: 0.68, angle: -0.28 },
      speed: 0.9,
    },
    quickWipe: {
      about: 'A small hasty smudge is wiped fast across dark slate and barely dries.',
      colors: ['#3f4650', '#1c2026', '#b9b3a0', '#f4efdd'],
      scale: 0.82,
      speed: 1.4,
      params: { radius: 1.55, length: 0.44, breadth: 0.19, spreadTime: 0.18, crumbs: 6, dryness: 0.55, ridges: 3, angle: -0.3 },
    },
    thickCake: {
      about: 'A thick broad cake of pale mud splits deeply as it dries in the sun.',
      params: { breadth: 0.34, dryness: 1.28, crackle: 1.75, ridges: 3, spreadTime: 0.46, crumbs: 21, grit: 0.105, bend: -0.2 },
    },
  },
  build(fx) {
    const { radius, length, breadth, bend, ridges, angle, spreadTime, dryness, crackle, crumbs, grit, grain } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const R = radius * k;
    const slabRot = fx.rand.range(-0.34, 0.34);
    const tilt = angle + fx.rand.range(-0.12, 0.12);

    const show = keys([0, 0], [0.06, 1], [0.84, 1], [0.96, 0]);
    const spread = (u: number) => ease.outCubic(clamp01(u / spreadTime));
    const dry = (u: number) => dryness * ease.smooth(clamp01((u - 0.14) / 0.6));

    // The stone slab the mark is smeared on.
    fx.shape(paleRock, {
      name: 'rock', space: 'ground', pos: [0, 0, 0.02], dur: DURATION, size: R, rot: slabRot, color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: show, glow: 0, p: { grain },
    });

    // The smear itself, the cloth's drag furrows and the dry cracks all share the slab's frame with stepped relief.
    const smear = { space: 'ground', dur: DURATION, size: R, rot: slabRot, alpha: show, glow: 0 } as const;
    const shared = { spread, dry, length, breadth, bend, ridges, angle: tilt, crackle, grain };
    fx.shape(paleMudMark, {
      ...smear, name: 'mark', pos: [0, 0, 0.055], color: 'accent', color2: 'core', color3: 'secondary', p: { ...shared, pass: 0 },
    });
    fx.shape(paleMudMark, {
      ...smear, name: 'furrows', pos: [0, 0, 0.08], color: 'secondary', color2: 'accent', color3: 'core', p: { ...shared, pass: 1 },
    });
    fx.shape(paleMudMark, {
      ...smear, name: 'cracks', pos: [0, 0, 0.1], color: 'secondary', color2: 'core', color3: 'accent', p: { ...shared, pass: 2 },
    });

    // Loose grit flicked off the dragging edge; real gravity lets the game's gravity and wind move it.
    const reach = R * length * 0.85;
    const ex = reach * Math.cos(slabRot + tilt);
    const ey = reach * Math.sin(slabRot + tilt);
    const crumb = grit * k;
    fx.sprites({
      name: 'grit', space: 'ground', sprite: 'shard',
      count: Math.max(1, Math.round(crumbs * fx.intensity)),
      emit: spreadTime * DURATION * 0.85,
      from: { shape: 'line', from: [-ex, -ey], to: [ex, ey] },
      depthOffset: (p) => 0.06 + (0.65 + 0.8 * p.r[3]) * Math.sin(Math.PI * Math.min(1, p.u)) * 0.85 * k,
      dir: Math.PI / 2, spread: 2.2,
      speed: [0.6 * k, 1.9 * k], gravity: 6.5, drag: 1.5,
      life: [0.36, 0.7],
      size: [crumb * 0.7, crumb * 1.4],
      aspect: [1, 1.6], rot: [0, Math.PI * 2], spin: [-9, 9],
      color: ['core', 'accent', 'secondary'],
      alphaOver: fade(0.08, 0.4), glow: 0.15,
    });

    fx.sound('sweep', { at: 0.04, volume: 0.24, pitch: 0.74 });
    fx.sound('hiss', { at: 0.14 + 0.33, volume: 0.12, pitch: 0.9 });
  },
});
