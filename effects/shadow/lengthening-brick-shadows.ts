import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { eveningBond, fenceShade } from '../../shapes/lengthening-brick-shadows.ts';

export default defineEffect({
  id: 'shadow.lengthening-brick-shadows',
  title: 'Lengthening shadows across brick rows',
  category: 'shadow',
  use: 'Centre on a brick wall at dusk to stretch the shadows of iron railings up the courses as the sun sets.',
  find: {
    en: ['lengthening shadows across brick rows', 'iron fence shadows growing longer on brickwork', 'sunset shadows climbing a brick wall', 'evening shade stretching across masonry'],
    zh: ['砖墙上逐渐拉长的影子', '夕阳下的铁栏杆投影', '沿砖缝向上延伸的阴影'],
  },
  events: ['checkpoint'],
  timing: 'once', duration: 4, extent: 2.6,
  kind: 'shadow', objects: ['mortar', 'bricks'],
  params: {
    rows: { default: 8, min: 5, max: 11, about: 'Number of staggered courses across the height of the wall.' },
    joint: { default: 0.011, min: 0.006, max: 0.021, about: 'Half the thickness of the mortar seams in wall radii.' },
    bars: { default: 5, min: 3, max: 7, about: 'Number of iron pickets casting shadows along the foot of the wall.' },
    breadth: { default: 0.18, min: 0.12, max: 0.25, about: 'Width of each shaft as a fraction of the picket spacing.' },
    reach: { default: 1.38, min: 0.95, max: 1.5, about: 'Height reached by the tallest finial in wall radii.' },
    lean: { default: 0.3, min: -0.42, max: 0.45, about: 'Sideways travel per unit of shadow height, positive to the right.' },
    sunset: { default: 0.67, min: 0.38, max: 0.77, about: 'Fraction of the play over which the sun descends.' },
    depth: { default: 0.8, min: 0.54, max: 0.94, about: 'Fraction of direct light lost inside the cast shadows.' },
  },
  variants: {
    foundry: { about: 'Heavy bars cross coarse red brick in the last orange light.', colors: ['#db6339', '#702d30', '#ffc06a'], params: { bars: 3, breadth: 0.25, rows: 5, lean: -0.35 } },
    moonrise: { about: 'Fine blue railings stretch almost straight up a tightly laid wall.', colors: ['#729abe', '#373755', '#d3f5ff'], params: { rows: 11, bars: 7, breadth: 0.13, lean: 0.07, reach: 1.5 }, speed: 0.72 },
    courtyard: { about: 'Short, sloping shadows spread quickly over pale courtyard stone.', colors: ['#e9bd82', '#965742', '#fff3be'], params: { bars: 4, joint: 0.018, depth: 0.61, sunset: 0.41, lean: 0.45, reach: 1.05 } },
  },
  build(fx) {
    const { rows, joint, bars, breadth, reach, lean, sunset, depth } = fx.p as Record<
      'rows' | 'joint' | 'bars' | 'breadth' | 'reach' | 'lean' | 'sunset' | 'depth', number>;
    const radius = 2.6 * Math.sqrt(fx.intensity);
    const size = (u: number) => radius * ease.out(clamp01(u / 0.1)) * ease.smooth(clamp01((0.99 - u) / 0.18));
    const dusk = (u: number) => ease.smooth(clamp01((u - 0.06) / sunset));
    const projection = (u: number) => reach * (fx.reduced ? 0.63 + 0.16 * dusk(u) : 0.17 + 0.83 * dusk(u));
    const bond = { rows: Math.round(rows), joint, grain: fx.rand.range(1, 48), dusk };
    const paint = { size, dur: fx.duration, glow: 0, color: 'primary', color2: 'secondary', color3: 'accent' } as const;
    fx.shape(eveningBond, { ...paint, name: 'mortar', p: { ...bond, face: 0 } });
    fx.shape(eveningBond, { ...paint, name: 'bricks', p: { ...bond, face: 1 } });
    fx.shape(fenceShade, { ...paint, name: 'shadows', p: { ...bond, bars: Math.round(bars), breadth, lean,
      reach: projection, depth, shift: fx.rand.range(-0.11, 0.11) } });
    fx.sound('whoosh', { at: fx.duration * sunset * 0.44, volume: 0.1, pitch: 0.55 });
  },
});
