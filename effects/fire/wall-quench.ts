import { defineEffect, ease, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { kilnFace } from '../../shapes/wall-quench.ts';

export default defineEffect({
  id: 'fire.wall-quench', title: 'Wall cooling from the top', category: 'fire',
  use: 'Place at the foot of a hot wall as its orange glow dies away from the top course to the ground.',
  find: {
    en: ['wall cools from orange downward', 'hot bricks cooling top to bottom', 'quench furnace wall', 'orange heat fading down masonry', 'kiln wall goes dark'],
    zh: ['橙红色墙体自上而下冷却', '炉墙降温', '砖墙余热消退', '火光从上往下熄灭'],
  },
  events: ['spell.cast'], timing: 'once', duration: 2.6, elemental: true,
  extent: 2.55, extentMax: 3.35, center: [0, 1.55], kind: 'creep', objects: ['masonry'],
  params: {
    span: { default: 2.24, min: 1.42, max: 2.95, about: 'Half-width of the wall at the base.' },
    height: { default: 3.05, min: 2.1, max: 3.8, about: 'Height from the floor to the top course.' },
    rows: { default: 7, min: 4, max: 10, about: 'Number of staggered courses of brick.' },
    cooling: { default: 1.78, min: 1.28, max: 2.04, about: 'Seconds for the cooling front to pass the wall.' },
    band: { default: 0.17, min: 0.07, max: 0.3, about: 'Depth of the red afterheat as a fraction of wall height.' },
    roughness: { default: 0.095, min: 0.025, max: 0.16, about: 'Unevenness of the front where bricks retain heat.' },
    flecks: { default: 36, min: 16, max: 72, about: 'Number of cinders released across the courses.' },
    spill: { default: 0.52, min: 0.24, max: 0.84, about: 'Depth of the light reflected across the floor.' },
  },
  variants: {
    blastDoor: { about: 'Large courses cool quickly across a low, wide furnace door.', params: { height: 2.18, span: 2.8, rows: 4, band: 0.08, cooling: 1.32, flecks: 64 } },
    chimney: { about: 'A tall narrow stack loses heat slowly through many fine joints.', params: { span: 1.45, height: 3.73, rows: 10, cooling: 2, roughness: 0.04, spill: 0.31 } },
    blueSlag: { about: 'A ragged band of electric blue slag darkens to violet stone.', colors: ['#29cbff', '#5838a4', '#c2fcff'], params: { roughness: 0.155, band: 0.28, flecks: 55, spill: 0.78 } },
  },
  build(fx) {
    const { span, height, rows, cooling, band, roughness, flecks, spill } = fx.p as Record<
      'span' | 'height' | 'rows' | 'cooling' | 'band' | 'roughness' | 'flecks' | 'spill', number>;
    const k = Math.sqrt(fx.intensity);
    const w = span * k, h = height * k;
    const courses = Math.round(rows);
    const phase = fx.rand.range(0.5, 16);
    const warm = (name: string) => fx.look.element !== null || fx.recoloured(name);
    const gold = (name: string) => warm(name) ? 'primary' : 'gold';
    const ember = (name: string) => warm(name) ? 'secondary' : 'bad';
    const dur = 2.48;
    const front = (u: number) => -0.19 + 1.53 * Math.min(1, u * dur / cooling);
    const p = { rows: courses, columns: Math.max(2, Math.round(span * courses / height)),
      phase, front, roughness, band, clear: keys([0, 0], [0.63, 0], [0.97, 1], [1, 1]) };
    const face = { dur, pos: [0, h / 2] as const, size: [1.04 * w, 0.52 * h] as const,
      alpha: keys([0, 1], [0.94, 1], [0.99, 0], [1, 0]) };

    fx.shape(disc, {
      name: 'reflection', space: 'ground', dur: cooling, size: [w * 1.09, spill * k * 0.61],
      color: ember('reflection'), color2: gold('reflection'), glow: 0.55,
      alpha: u => 0.72 * (1 - ease.smooth(Math.min(1, u * 1.1))), p: { radius: 0.79, hole: -0.2 },
    });
    fx.shape(kilnFace, { name: 'masonry', ...face, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { ...p, tinted: fx.recoloured('masonry') ? 1 : 0 } });
    fx.shape(kilnFace, { name: 'heat', ...face, color: gold('heat'), color2: ember('heat'), color3: 'accent', glow: 0.12,
      p: { ...p, layer: 1, tinted: fx.recoloured('heat') ? 1 : 0 } });

    // Each course sheds its trapped cinders just as its face loses incandescence.
    for (let i = 0; i < courses; i++) {
      const depth = (i + 0.5) / courses;
      const x = (i % 2 === 0 ? 1 : -1) * fx.rand.range(0.12, 0.56) * w;
      const y = h * (1 - depth);
      fx.sprites({
        name: 'cinders', sprite: 'spark', count: Math.max(1, Math.round(flecks * fx.intensity / courses)),
        at: cooling * (depth + 0.1) / 1.53, emit: cooling * 0.6 / courses,
        from: { shape: 'box', w: 0.84 * w, h: h * 0.62 / courses, at: [x, y] },
        flight: { from3d: { shape: 'sphere', r: 0.18 * k, at: [x, y, 0.17 * k] }, tilt: 0.72, dragZ: 0.9 },
        life: [0.26, 0.53], speed: [0.12 * k, 0.64 * k], drag: 1.3,
        gravity: -(fx.reduced ? 0.68 : 2.9) * k, size: [0.055 * k, 0.09 * k], aspect: [1.1, 1.65],
        sizeOver: keys([0, 0], [0.16, 1], [0.54, 0.8], [1, 0]),
        color: ['core', gold('cinders'), ember('cinders')], glow: 0.85,
      });
    }
    fx.sound('hit', { at: cooling * 0.14, volume: 0.16, pitch: 0.68 });
  },
});
