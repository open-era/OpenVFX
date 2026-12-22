import { defineEffect, ease, fade, keys, type Role } from '../../core/index.ts';
import { paperFoot } from '../../shapes/ambient-paper-ages-by-line-depth.ts';
import { leaf, patina, mildew, penmanship } from '../../shapes/paper-ages-by-line.ts';

const duration = 3.6;
// The sheet stands upright on the floor: its drawn foot sits at 0.9 of the quad's half-size, so the default page
// is centred at 0.9 * 2.15 above the floor. The effect's centre rises with it, keeping the 2D framing as it was.
const PAGE_FOOT = 0.9;
const FLOOR = PAGE_FOOT * 2.15;
const GROUND_SPAN = 0.9;
const GROUND_DEPTH = 0.13;

export default defineEffect({
  id: 'ambient.paper-ages-by-line',
  title: 'Paper ages line by line',
  category: 'ambient',
  use: 'Centre on a letter or diary entry to show years passing as each row of paper yellows and frays.',
  find: {
    en: ['paper ages line by line', 'parchment yellows in rows', 'letter turning old', 'paper foxing spreads down a page'],
    zh: ['纸张逐行老化', '信纸一行行泛黄', '羊皮纸变旧', '纸页逐行出现霉斑'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration, extent: 2.15, extentMax: 2.8, center: [0, FLOOR],
  kind: 'creep', objects: ['paper'],
  params: {
    size: { default: 2.15, min: 1.45, max: 2.8, about: 'Half-height of the page including the breathing room around its edges.' },
    breadth: { default: 0.66, min: 0.49, max: 0.82, about: 'Half-width of the sheet as a fraction of its frame.' },
    rows: { default: 7, min: 4, max: 11, about: 'Number of lines that age in succession from the top.' },
    time: { default: 2.15, min: 1.35, max: 2.48, about: 'Seconds it takes the discoloration to cross all the lines.' },
    wear: { default: 0.75, min: 0.22, max: 1.2, about: 'Depth of nicks and dark weathering at the edges.' },
    foxing: { default: 0.68, min: 0.15, max: 1, about: 'Density of rust spots and water stains on the aged fibres.' },
    nib: { default: 1, min: 0.55, max: 1.6, about: 'Weight of the pen strokes in each line of writing.' },
    fold: { default: 0.24, min: 0.12, max: 0.36, about: 'Width of the dog-ear turned down at the top right.' },
  },
  variants: {
    receipt: { about: 'A narrow receipt with many fine lines turns yellow in quick succession.', params: { breadth: 0.49, rows: 11, nib: 0.67, time: 1.5, fold: 0.14 } },
    heirloom: { about: 'A broad, heavily spotted family letter crumbles slowly at the edges.', params: { breadth: 0.8, rows: 5, wear: 1.2, foxing: 1, time: 2.48, nib: 1.42 } },
    blueMould: { about: 'A damp journal develops blue-green stains along its creases.', colors: ['#80b6ab', '#193d51', '#4e8589', '#f1e9cd'], params: { fold: 0.35, wear: 0.94, foxing: 0.93, rows: 6 } },
    brownSpots: { about: 'A broad parchment map ages slowly into dense brown foxing spots with dark sepia lines.', colors: ['#99552b', '#5e3315', '#dcc08a', '#f4e8cc'], params: { size: 2.3, breadth: 0.82, rows: 5, time: 2.48, wear: 0.86, foxing: 1, nib: 0.6, fold: 0.12 } },
  },
  build(fx) {
    const { size, breadth, rows, time, wear, foxing, nib, fold } = fx.p as Record<
      'size' | 'breadth' | 'rows' | 'time' | 'wear' | 'foxing' | 'nib' | 'fold', number>;
    const count = Math.round(rows);
    const seed = fx.rand.range(1, 24);
    const rot = fx.rand.range(-0.087, -0.027);
    const radius = size * Math.sqrt(fx.intensity);
    const progress = (u: number) => (u * duration - 0.23) * count / time;
    const envelope = (u: number) => ease.smooth(Math.min(1, u / 0.065, Math.max(0, (0.985 - u) / 0.16)));
    // The sheet stands on the floor: its centre rises with its own half-height so its foot stays on the ground.
    const stand = (u: number) => PAGE_FOOT * radius * envelope(u);
    const aged = (u: number) => Math.min(1, Math.max(0, progress(u) / count));
    const weatherGold: Role = fx.recoloured('weathering') ? 'primary' : 'gold';
    const stainsGold: Role = fx.recoloured('stains') ? 'primary' : 'gold';
    // The ground contact mark lies on the floor at the sheet's foot (space: 'ground'): its soft shadow and the warm
    // light of the ageing rows pooling across the floor in front of it.
    fx.shape(paperFoot, {
      name: 'weathering', space: 'ground', dur: duration, pos: [0, -0.005],
      size: [u => radius * GROUND_SPAN * envelope(u), u => radius * GROUND_DEPTH * envelope(u)],
      color: weatherGold, color2: 'secondary', color3: 'accent', glow: 0.16,
      p: { breadth, rows: count, seed, wear, progress, sweep: fx.reduced ? 0 : 1, foxing, span: GROUND_SPAN },
    });
    // The painted sheet is an upright card standing a little in front of a thin solid page with a raised dog-ear.
    // A solid mesh is drawn in flat hosts as seen from 30 degrees above, so its centre sits `inset` behind the
    // card's: both project to the same 2D centre, and the card's x/y stay exactly as they were.
    const scale = (u: number) => radius * envelope(u);
    const inset = 2 - Math.sqrt(3);
    const face = (z: number) => (u: number): [number, number, number] => [0, stand(u), z * scale(u) - inset * stand(u)];
    const common = { dur: duration, size: scale, rot, glow: 0, facing: 'upright' } as const;
    const paper = { name: 'paper', dur: duration, size: scale, tilt: -rot,
      pos: (u: number): [number, number, number] => [0, inset * stand(u), stand(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', emissive: 0.04, variation: 0, fallback: 'none' } as const;
    // The irregular outer fibres are drawn beyond the solid interior so nicks remain open.
    const margin = 0.045 + wear * 0.1;
    const w = breadth - margin, h = 0.9 - margin;
    fx.mesh({ ...paper, geometry: { kind: 'extrude', depth: 0.022,
      outline: [[-w, -h], [w, -h], [w, h - fold], [w - fold, h], [-w, h]] } });
    const x = breadth - fold, y = 0.9 - fold;
    fx.mesh({ ...paper, color: 'secondary', color2: 'primary', geometry: { kind: 'extrude', depth: 0.14 * fold, bevel: 0.012 * fold,
      outline: [[x, y], [x + 0.8 * fold, y], [x, y + 0.8 * fold]] } });
    const page = { breadth, rows: count, seed, wear, fold, progress, sweep: fx.reduced ? 0 : 1 };
    const dyed = fx.recoloured('paper');
    fx.shape(leaf, { ...common, pos: face(0.012), name: 'paper', color: dyed ? 'accent' : 'core', color2: 'primary', color3: dyed ? 'core' : 'accent', p: page });
    fx.shape(patina, { ...common, pos: face(0.013), name: 'weathering', color: fx.recoloured('weathering') ? 'primary' : 'gold',
      color2: 'secondary', color3: 'accent', p: page });
    fx.shape(mildew, { ...common, pos: face(0.014), name: 'stains', color: 'secondary', color2: fx.recoloured('stains') ? 'primary' : 'gold',
      p: { ...page, foxing, tinted: fx.recoloured('stains') ? 1 : 0 } });
    const tinted = fx.recoloured('writing');
    fx.shape(penmanship, { ...common, pos: face(0.015), name: 'writing', color: 'secondary', color2: 'primary', color3: 'accent',
      p: { ...page, nib, tinted: tinted ? 1 : 0 } });
    // Loose dry fibres and rust foxing specks lift off the ageing sheet into the air across its depth, settling with
    // the scene's gravity and drifting with its wind.
    const mid = PAGE_FOOT * radius;
    const emit = Math.min(2.45, 0.28 + time);
    fx.field({
      name: 'weathering', sprite: 'mote', at: 0.08, emit,
      count: Math.max(1, Math.round(54 * fx.intensity)),
      life: [0.45, 1.0],
      from3d: { shape: 'box', at: [0, mid, 0.18], w: 1.62 * breadth * radius, h: 1.25 * radius, d: 0.72 * radius },
      speed: [0.045 * radius, 0.22 * radius], drag: 1.7, dragZ: 1.5, tilt: 0.12,
      gravity: 0.16, flow: { strength: 0.11 * radius, z: 0.14 * radius, scale: 0.55, scroll: 1.1 },
      size: [0.026 * radius, 0.056 * radius],
      sizeOver: keys([0, 0], [0.16, 1], [0.72, 0.82], [1, 0]),
      alphaOver: fade(0.12, 0.45),
      color: [weatherGold, 'accent'], glow: 0.18,
    });
    fx.field({
      name: 'stains', sprite: 'mote', at: 0.08, emit,
      count: Math.max(1, Math.round(34 * fx.intensity)),
      life: [0.42, 0.9],
      from3d: { shape: 'box', at: [0, mid, 0.12], w: 1.5 * breadth * radius, h: 1.15 * radius, d: 0.56 * radius },
      speed: [0.04 * radius, 0.2 * radius], drag: 1.9, dragZ: 1.6, tilt: 0.1,
      gravity: -0.06, flow: { strength: 0.09 * radius, z: 0.12 * radius, scale: 0.5, scroll: 1.35 },
      size: [0.017 * radius, 0.04 * radius],
      sizeOver: keys([0, 0], [0.14, 1], [0.74, 0.78], [1, 0]),
      alphaOver: fade(0.1, 0.4),
      color: ['secondary', stainsGold], glow: 0.4,
    });
    // The ageing rows warm the scene around the sheet as they yellow.
    fx.light({ name: 'weathering', color: weatherGold, pos: [0, mid], radius: radius * 2.3, intensity: (u: number) => 0.2 + 0.85 * aged(u) });
    fx.sound('whoosh', { at: 0.08, volume: 0.13, pitch: 1.36 });
    fx.sound('whoosh', { at: time + 0.14, volume: 0.09, pitch: 0.82 });
  },
});
