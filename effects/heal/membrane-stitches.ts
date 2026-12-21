import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { tornFilm } from '../../shapes/membrane-stitches.ts';
import { membranePool } from '../../shapes/heal-membrane-stitches-depth.ts';

const duration = 2.16;
const smooth = (x: number) => ease.smooth(Math.max(0, Math.min(1, x)));

export default defineEffect({
  id: 'heal.membrane-stitches',
  title: 'Glowing membrane stitches',
  category: 'heal',
  use: 'Play on the floor beneath a torn membrane when luminous sutures pull its edges back together.',
  find: {
    en: ['glowing stitches seal torn membrane', 'light thread sutures', 'sew a rip shut', 'mend a wing', 'cross stitches healing a wound'],
    zh: ['发光缝线修复破损薄膜', '光线缝合伤口', '修补翼膜', '交叉缝合裂口'],
  },
  events: ['pickup.health'],
  timing: 'once', duration: 2.3, elemental: true,
  extent: 2.1, extentMax: 3.05, center: [0, 1.55],
  kind: 'trace', objects: ['membrane'],
  params: {
    radius: { default: 1.85, min: 1.32, max: 2.36, about: 'Half the height of the film in units before its rim curls inward.' },
    breadth: { default: 0.69, min: 0.54, max: 0.83, about: 'Width of the stretched membrane relative to its height.' },
    gap: { default: 0.24, min: 0.12, max: 0.32, about: 'Half the width of the open tear in membrane radii.' },
    bend: { default: 0.065, min: 0.015, max: 0.1, about: 'Sideways waviness of the seam in membrane radii.' },
    count: { default: 6, min: 4, max: 9, about: 'Number of pairs of crossing stitches.' },
    thread: { default: 0.034, min: 0.022, max: 0.045, about: 'Thickness of the luminous strands relative to the radius.' },
    travel: { default: 0.88, min: 0.55, max: 1.08, about: 'Seconds for the sewing wave to reach the far tip.' },
    bite: { default: 0.123, min: 0.085, max: 0.17, about: 'How far the needle catches the film on either side of the tear.' },
  },
  variants: {
    silk: { about: 'Fine silver thread knits a narrow split in a blue wing.', colors: ['#5dc3dc', '#263568', '#aefaff'],
      params: { count: 9, gap: 0.14, thread: 0.023, travel: 1.04, breadth: 0.82 } },
    fieldRepair: { about: 'Four stout amber ties snap a wide rent shut in a hurry.', colors: ['#de713b', '#6a243e', '#ffdb59'],
      params: { count: 4, thread: 0.045, travel: 0.59, gap: 0.31, bite: 0.16 }, speed: 1.25 },
    spectral: { about: 'Violet sutures float over an existing wound without drawing the surrounding film.',
      parts: { membrane: { off: true } }, colors: ['#9c6aff', '#5f2ddb', '#74fff1'], params: { bend: 0.09, bite: 0.17 } },
    rainbow: { about: 'Glowing threads sew the tear shut in bands of red, orange, yellow, green, blue and violet.',
      colors: [
        { at: 0, color: '#ff1e3c' },
        { at: 0.18, color: '#ff8a00' },
        { at: 0.36, color: '#ffe600' },
        { at: 0.54, color: '#22e06a' },
        { at: 0.72, color: '#18b6ff' },
        { at: 1, color: '#9d5cff' },
      ],
      params: { count: 8, bend: 0.1, thread: 0.045, travel: 1 },
      parts: { membrane: { colors: ['#8a5cff', '#2e1a8c', '#5ce1ff'] } } },
  },
  build(fx) {
    const { radius, breadth, gap, bend, count, thread, travel, bite } = fx.p as Record<
      'radius' | 'breadth' | 'gap' | 'bend' | 'count' | 'thread' | 'travel' | 'bite', number>;
    const n = Math.round(count);
    const phase = fx.rand.next() * TAU;
    const power = Math.sqrt(fx.intensity);
    // Leave a sliver of film between adjacent crosses even on a coarse pixel grid.
    const strand = thread * Math.min(1, 6 / n) * (fx.look.theme.pixel > 0 ? 0.84 : 1);
    const slack = fx.reduced ? 0.012 : 0.075;
    const opening = gap * (fx.reduced ? 0.62 : 1);
    const size = keys([0, 0], [0.04, 0.84 * radius], [0.085, radius], [0.80, radius], [0.87, radius * 0.78], [0.93, radius * 0.25], [0.97, 0]);
    const front = (u: number) => -0.7 + (u * duration - 0.47) * 1.4 / travel;
    const spine = (y: number) => 0.21 * y + bend * (Math.sin(7 * y + phase) + 0.32 * Math.sin(19 * y - phase));
    const loose = (y: number, u: number) => smooth(1 + (y - front(u)) / 0.32);
    const lip = (y: number, u: number) => opening * Math.max(0, 1 - y * y / 0.49) * loose(y, u)
      * (0.94 + 0.10 * Math.sin(31 * y + phase) + 0.07 * Math.sin(53 * y));
    // The film stands upright on the floor at the effect origin, its lower tip just above the ground.
    const lift = 0.93 * radius;
    const grow = (u: number) => size(u) / radius;
    // Contact pool on the ground: the film's light spills onto the floor beneath it and ripples outward as the seam closes.
    fx.shape(membranePool, {
      name: 'membrane', space: 'ground', dur: duration, size: [u => 1.048 * radius * grow(u), u => 0.307 * radius * grow(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.32,
      p: { radius: 0.72, power: 1.9, rings: 2.4, speed: 1.35, seam: 1 },
    });
    fx.shape(tornFilm, {
      name: 'membrane', pos: [0, lift, 0], facing: 'upright', size, dur: duration, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { gap: opening, phase, bend, breadth, front, softness: 0.32 },
    });
    // As the raw lips meet, the two fine edge lights become one continuous scar.
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'seam', dur: duration, segments: 44, taper: s => Math.sin(Math.PI * s) ** 0.45,
        path: (s, u) => {
          const y = 1.4 * s - 0.7;
          const z = size(u) * (0.035 + (side > 0 ? 0.04 : 0.025) * loose(y, u));
          return [size(u) * (spine(y) + side * lip(y, u)), size(u) * y + lift, z];
        },
        width: u => size(u) * thread * (0.72 + 0.36 * power), color: 'accent', glow: 0.42,
      });
    }
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n;
      const center = 1.30 * (f - 0.5);
      const half = 0.44 / n;
      const start = 0.12 + f * travel;
      const depth = bite * (0.9 + fx.rand.next() * 0.2);
      for (const side of [-1, 1]) {
        const begin = start + (side > 0 ? 0.105 : 0);
        const reach = (u: number) => smooth((u * duration - begin) / 0.18);
        const pin = (end: number, u: number): [number, number] => {
          const y = center + end * half;
          return [spine(y) + side * end * (lip(y, u) + depth), y];
        };
        // A bowed strand catches two punctures before the film contracts under it, arching forward over the seam.
        const arch = side > 0 ? 0.145 : 0.085;
        const path = (s: number, u: number): [number, number, number] => {
          const [x0, y0] = pin(-1, u);
          const [x1, y1] = pin(1, u);
          const bow = slack * loose(center, u) * Math.sin(Math.PI * s);
          const z = size(u) * (0.045 + arch * (0.6 + 0.4 * loose(center, u)) * Math.sin(Math.PI * s));
          return [size(u) * (x0 + s * (x1 - x0)), size(u) * (y0 + s * (y1 - y0) + bow) + lift, z];
        };
        const width = (u: number) => size(u) * strand * power * reach(u) * (1.16 + 0.26 * loose(center, u));
        fx.ribbon({ name: 'stitches', dur: duration, head: reach, width: u => width(u) * 1.85,
          path: (s, u) => { const [x, y, z] = path(s, u); return [x, y, z - 0.008]; },
          segments: 5, taper: () => 1, color: ['secondary', 'primary', 'secondary'], glow: 0 });
        fx.ribbon({ name: 'stitches', dur: duration, head: reach, width,
          path: (s, u) => { const [x, y, z] = path(s, u); return [x, y, z + 0.008]; },
          segments: 5, taper: () => 1, color: ['accent', 'core', 'accent'], glow: 0.84 });
        for (const end of [0, 1]) {
          fx.ribbon({ name: 'knots', dur: duration, segments: 4, head: 1, taper: () => 1,
            path: (s, u) => {
              const [x, y, z] = path(end * reach(u), u);
              const r = width(u) * (0.64 + end * 0.74 * (1 - reach(u)));
              return [x + r * Math.cos(TAU * s), y + r * Math.sin(TAU * s), z + 0.015];
            },
            width: u => width(u) * 0.75, color: ['accent', 'core', 'accent'], glow: 0.62 });
        }
      }
    }
    // The luminous threads shed motes of light into the air around the seam: a real depth slab, so they drift
    // forward and back around the film, rise buoyantly and answer the scene's gravity and wind.
    const blunt = fx.look.solid > 0 ? 0.55 : 1;
    const thinning = fx.look.solid > 0 ? 0.62 : 1;
    fx.field({
      name: 'stitches', sprite: 'mote', at: 0.07, emit: Math.max(0.2, Math.min(travel + 0.34, duration - 0.93)),
      count: Math.max(8, Math.round(68 * fx.intensity * thinning)),
      life: [0.42, 0.84],
      from3d: { shape: 'box', at: [0, lift, 0], w: 0.52 * radius, h: 1.42 * radius, d: 0.8 * radius },
      dir: Math.PI / 2, spread: 0.9, tilt: 0.18,
      speed: [0.16 * radius, 0.5 * radius], gravity: -0.42, drag: 1.5, dragZ: 1.35,
      flow: { strength: 0.18, scale: 0.55, scroll: 1.1, z: 0.3 },
      size: [0.024 * radius * blunt, 0.058 * radius * blunt],
      sizeOver: keys([0, 0], [0.16, 1], [0.66, 0.78], [1, 0]),
      alphaOver: keys([0, 0], [0.14, 1], [0.6, 0.85], [1, 0]),
      color: ['primary', 'accent', 'core'], glow: 0.88,
    });
    // The closed stitches cast their healing light onto the scene around the standing film.
    fx.light({
      name: 'stitches', color: 'accent', pos: [0, lift], radius: 2.1 * radius,
      intensity: keys([0, 0], [0.05, 0.45], [0.36, 1.25], [0.72, 0.85], [0.97, 0]),
    });
    fx.sound('heal', { at: 0.1, volume: 0.47, pitch: 1.12 });
    fx.sound('sparkle', { at: 0.47 + travel, volume: 0.42, pitch: 1.24 });
  },
});
