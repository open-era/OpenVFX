import { defineEffect } from '../../core/index.ts';

const smooth = (t: number) => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};

export default defineEffect({
  id: 'light.mint-ground-threads',
  title: 'Glowing mint ground threads',
  category: 'light',
  use: 'Play at the feet of a healed ally to weave luminous strands across the ground beneath them.',
  find: {
    en: ['glowing mint ground threads', 'mint green healing filaments', 'interwoven floor lights', 'luminous silk underfoot', 'ground weave'],
    zh: ['薄荷绿地面光丝', '脚下交织光线', '治愈光缕', '地面发光丝线'],
  },
  events: ['pickup.health'],
  timing: 'once',
  duration: 1.6,
  extent: 2.2,
  extentMax: 3,
  elemental: true,
  kind: 'trace',
  objects: [],
  params: {
    count: { default: 6, min: 4, max: 8, about: 'Number of threads swept through the weave.' },
    reach: { default: 1.86, min: 1.3, max: 2.6, about: 'Distance from the centre to the outside tips.' },
    spread: { default: 0.78, min: 0.44, max: 1.12, about: 'Depth of the fan across the floor.' },
    curl: { default: 0.36, min: 0.16, max: 0.55, about: 'Sideways bend of each silk strand.' },
    width: { default: 0.052, min: 0.035, max: 0.08, about: 'Thickness of the luminous fibres.' },
    drawTime: { default: 0.45, min: 0.3, max: 0.63, about: 'Share of the weave spent drawing out the threads.' },
    gleam: { default: 0.17, min: 0.09, max: 0.29, about: 'Length of the sliding light along each strand.' },
  },
  variants: {
    mint: { about: 'Cool mint light pools along fresh green strands under a healing spell.', colors: ['#5dfbc6', '#149b82', '#9affdf', '#edfff9'], params: { spread: 0.88, width: 0.066, gleam: 0.24 } },
    spring: { about: 'A loose green and gold weave for a slow restoration.', colors: ['#67ffb7', '#129578', '#ffdc76'], speed: 0.78, params: { count: 4, spread: 1.05, curl: 0.52 } },
    frost: { about: 'Taut blue strands stitch quickly across frozen ground.', colors: ['#84f6ff', '#3973e4', '#b4ceff'], speed: 1.3, params: { curl: 0.17, spread: 0.48, count: 8, drawTime: 0.31 } },
    moonSilk: { about: 'Long violet fibres carry broad silver glints across a shrine.', colors: ['#bc95ff', '#7249be', '#c0f7ff'], params: { reach: 2.5, gleam: 0.28, width: 0.069, count: 5 } },
    fairyFrost: { about: 'Fine pale ice threads weave a glowing window-frost tracery slowly and delicately.', colors: ['#9ceaff', '#4a8cff', '#ffffff', '#f0fdff'], speed: 0.78, glow: 1.7, density: 1.15, params: { count: 8, reach: 2.05, spread: 1.05, curl: 0.44, width: 0.04, drawTime: 0.63, gleam: 0.28 }, parts: { aura: { glow: 1.2 }, silk: { glow: 1.45 }, glints: { size: 1.25, glow: 1.55 }, dew: { size: 1.15, density: 1.55, glow: 1.25 } } },
  },
  build(fx) {
    const { count, reach, spread, curl, width, drawTime, gleam } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const flat = fx.look.solid > 0;
    const w = width * k * (flat ? 1.42 : 1.35);
    const mint = fx.recoloured('silk') ? 'primary' : 'good';
    const fringe = fx.recoloured('aura') ? 'primary' : 'good';
    const shine = fx.recoloured('glints') ? 'primary' : 'good';
    const edge = fx.recoloured('aura') ? 'secondary' : 'good';
    for (let i = 0; i < n; i++) {
      const lane = 2 * i / (n - 1) - 1;
      const side = i % 2 ? -1 : 1;
      const phase = lane * 1.5 + i * 0.28;
      const at = 0.035 * i;
      const dur = 1.29 - 0.013 * i;
      const path = (s: number): [number, number] => {
        const t = (2 * s - 1) * side;
        const x = t * reach * (1 - 0.16 * lane * lane);
        const y = lane * spread * (0.54 + 0.46 * t * t) + curl * Math.sin(4.5 * t + phase) + 0.14 * t;
        return [x * k, y * k];
      };
      const head = (u: number) => 1 - (1 - Math.min(1, u / drawTime)) ** 2;
      const tail = (u: number) => smooth((u - 0.51) / 0.48);
      const taper = (s: number) => 0.12 + 0.88 * Math.sin(Math.PI * s) ** 0.6;
      const body = (u: number) => w * smooth(u / 0.11) * smooth((0.99 - u) / 0.29);
      const band = { space: 'ground' as const, at, dur, path, head, tail, taper, segments: 24 };
      fx.ribbon({ ...band, name: 'aura', color: [edge, edge, fringe, fringe, edge, edge],
        width: u => body(u) * (flat ? 1.65 : 3.9), alpha: flat ? 1 : 0.32, glow: 0.66 });
      fx.ribbon({ ...band, name: 'silk', color: ['accent', mint, mint, mint, 'accent'],
        width: body, glow: 0.38 });
      const lead = (u: number) => Math.min(head(u), smooth(u / 0.83));
      fx.ribbon({ ...band, name: 'glints', segments: 10,
        head: lead, tail: u => Math.max(tail(u), lead(u) - gleam * smooth((0.9 - u) / 0.19)),
        width: u => body(u) * 1.45, color: ['accent', 'core', shine], glow: 0.83 });
    }
    fx.sprites({ name: 'dew', space: 'ground', at: 0.22, emit: 0.62, count: 3 * n * fx.intensity,
      from: { shape: 'disc', r: Math.min(spread, reach * 0.55) * k }, sprite: 'mote',
      speed: [0.12 * k, 0.53 * k], life: [0.32, 0.59], size: [w * 0.72, w * 1.42],
      sizeOver: u => Math.sin(Math.PI * u), color: ['core', 'accent', 'secondary'], glow: 0.78 });
    fx.sound('chime' as Parameters<typeof fx.sound>[0], { at: 0.09 });
  },
});
