import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { laundryBasket, hamperVeil } from '../../shapes/hamper-mist.ts';
import { dampFoot } from '../../shapes/ambient-hamper-mist-depth.ts';

type Param = 'width' | 'columns' | 'towel' | 'thickness' | 'curl' | 'speed' | 'spread' | 'count';
// Local height of the floor in the effect's own space: the hamper stands on it and the mist pools on it.
const FLOOR = 1.34;

export default defineEffect({
  id: 'ambient.hamper-mist', title: 'Damp mist spilling from a hamper', category: 'ambient',
  use: 'Center on a laundry hamper as wet clothes give off a bank of cold fog that pours over the lip and pools below.',
  find: {
    en: ['damp mist spilling from hamper', 'cold fog rolling over laundry basket rim', 'wet laundry vapor', 'mist cascading down a clothes bin', 'heavy steam flowing out of a hamper'],
    zh: ['湿雾从洗衣篮中溢出', '脏衣篓边缘倾泻的冷雾', '湿衣物冒出水汽', '沿洗衣筐下沉的雾气'],
  },
  events: ['level.start'], kind: 'fog', objects: ['hamper'], elemental: true,
  timing: 'once', duration: 3.6, center: [0, -0.2 + FLOOR], extent: 2.25, extentMax: 2.9,
  params: {
    width: { default: 1.65, min: 1.32, max: 1.95, about: 'Half width of the hamper and separation of the two spills.' },
    columns: { default: 8, min: 5, max: 11, about: 'Number of ventilation slots across the basket.' },
    towel: { default: 0.62, min: 0.36, max: 0.93, about: 'Length of the towel hanging over the front rim.' },
    thickness: { default: 0.48, min: 0.32, max: 0.56, about: 'Thickness of the rolling fog at the rim and down the sides.' },
    curl: { default: 0.16, min: 0.04, max: 0.26, about: 'Sideways bend of each descending fold of mist.' },
    speed: { default: 1, min: 0.72, max: 1.38, about: 'Rate at which the fog rolls over the lip and reaches the floor.' },
    spread: { default: 1.14, min: 0.74, max: 1.5, about: 'Distance the fog fans out from the foot of the main spill.' },
    count: { default: 34, min: 14, max: 62, about: 'Number of loose wisps released into the air below the rim.' },
  },
  variants: {
    chilled: { about: 'Dense blue fog rolls slowly from a wide basket of chilled linens.',
      colors: ['#79bcdc', '#324777', '#abfafa', '#efffff'], params: { width: 1.9, thickness: 0.56, speed: 0.76, spread: 1.42 } },
    musty: { about: 'A sour green vapor twists around a long towel on a neglected hamper.',
      colors: ['#8aac66', '#484263', '#e2df76', '#f6ffbd'], params: { curl: 0.26, columns: 5, towel: 0.91, count: 52 } },
    fresh: { about: 'A small load of fresh washing releases a brief veil of lavender mist.',
      colors: ['#af97ed', '#655399', '#fdbbd7', '#fff4ee'], speed: 1.23, params: { width: 1.33, thickness: 0.34, count: 16, spread: 0.81, speed: 1.29 } },
  },
  build(fx) {
    const { width, columns, towel, thickness, curl, speed, spread, count } = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const lift = FLOOR * k;
    const calm = fx.reduced;
    const phase = fx.rand.range(0, 6.28);
    const lip = width * fx.rand.range(0.29, 0.41);
    const cover = keys([0, 0], [0.115, 1], [0.78, 1], [0.965, 0], [1, 0]);
    const open = (u: number) => ease.smooth(cover(u));

    // The floor mark under the hamper: cold condensation that grounds the basket on the floor.
    fx.shape(dampFoot, {
      name: 'pool', space: 'ground', pos: [0, 0.04 * k],
      size: [u => width * 0.58 * k * open(u), u => width * 0.34 * k * open(u)],
      color: 'secondary', color2: 'primary', color3: 'core', alpha: (u) => 0.46 * open(u), glow: 0,
      p: { phase, wet: 1 },
    });
    fx.shape(laundryBasket, {
      name: 'hamper', pos: (u): [number, number] => [0, 1.335 * k * open(u)], size: [u => k * width * open(u), u => 1.55 * k * open(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { columns: Math.round(columns), fold: towel },
    });

    // In local coordinates the veil runs from top to bottom. Turn it across the mouth, down the sides and along
    // the floor. The rolling mist is a procedural steam volume with the veil shape as its 2D fallback; the pool
    // lies on the floor.
    function roll(name: string, x: number, y: number, radius: number, length: number, turn: number, start: number, offset: number) {
      const pool = name === 'pool';
      const depth = pool ? 0.18 : 0.31;
      const grow = (u: number) => ease.smooth(clamp01((u - start) * speed / depth));
      const fade = (u: number) => ease.smooth(clamp01((u - (pool ? 0.68 : 0.61)) / 0.17));
      const envelope = (u: number) => ease.smooth(clamp01((u - start) * 12)) * (1 - fade(u));
      const pos: [number, number] = [x * k, y * k + lift];
      const size: [number | ((u: number) => number), number | ((u: number) => number)] = [
        (u: number) => radius * k * envelope(u),
        (u: number) => length * k * (pool ? (calm ? 1 : grow(u)) * (1 - fade(u)) : 1),
      ];
      const p = { phase: (u: number) => phase + offset + u * speed * (calm ? 1.2 : 15), bend: pool ? curl * 0.26 : curl, thickness,
        front: (u: number) => calm || pool ? 0.93 : 0.14 + 0.79 * grow(u), tail: (u: number) => pool ? 0.07 : 0.06 + 0.63 * fade(u) };
      if (pool) {
        fx.shape(hamperVeil, {
          name, space: 'ground', pos, rot: turn, size,
          color: 'accent', color2: 'primary', color3: 'core', glow: 0, p,
        });
      } else {
        fx.volume({
          name, material: 'water', fallback: hamperVeil, pos, rot: turn, size,
          color: 'accent', color2: 'primary', color3: 'core', glow: 0,
          thickness: Math.min(1.25, 0.42 / radius), density: 1.15, turbulence: 0.72, flow: 0.55, p,
        });
      }
    }
    roll('rimMist', 0, 0.79, 0.57, width * 0.93, Math.PI / 2, 0.07, 0);
    roll('spill', -width * 0.79, -0.17, 0.52, 1.29, 0.14, 0.22, 2.7);
    roll('spill', lip, -0.25, 0.92, 1.39, -0.15, 0.13, 1.2);
    roll('pool', lip + 0.08, -1.32, 0.68, spread, Math.PI / 2, 0.13 + 0.21 / speed, 4.5);
    const flat = fx.look.solid > 0;
    const wisp = k * (flat ? 0.32 : 1);
    fx.sprites({
      name: 'wisps', sprite: flat ? 'mote' : 'puff', count: count * fx.intensity, at: 0.57, emit: 1.23,
      from: { shape: 'box', w: 0.52 * k, h: 0.19 * k, at: [lip * k, 0.59 * k + lift] },
      flight: { from3d: { shape: 'sphere', at: [lip * k, 0.59 * k + lift, 0.02 * k], r: 0.25 * k }, tilt: 0.18, dragZ: 1.2, flowZ: 0.12 * k },
      life: [0.73, 0.96], dir: 0, spread: 0.64, speed: [0.1 * k, 0.52 * k], gravity: (calm ? 0.74 : 3.7) * k,
      size: [0.16 * wisp, 0.42 * wisp], alpha: 0.48, glow: 0, color: ['core', 'accent', 'primary'],
      sizeOver: keys([0, 0], [0.36, 0.78], [0.69, 1], [1, 0]),
    });
    fx.sound('whoosh', { at: 0.34, pitch: 0.56, volume: 0.18 });
  },
});
