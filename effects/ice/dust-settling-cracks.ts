import { defineEffect, ease } from '../../core/index.ts';

type Point = [number, number];

// The landing sites and the fracture lips sample the same broken line.
function along(points: Point[], s: number): Point {
  const t = Math.max(0, Math.min(1, s)) * (points.length - 1);
  const i = Math.min(points.length - 2, Math.floor(t));
  const [x, y] = points[i]!;
  const [a, b] = points[i + 1]!;
  return [x + (a - x) * (t - i), y + (b - y) * (t - i)];
}

function smooth(t: number) {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}

export default defineEffect({
  id: 'ice.dust-settling-cracks',
  title: 'Ice dust settling in cracks',
  category: 'ice',
  use: 'Place at a fracture in frozen ground as loose ice powder falls into the grooves and leaves a glittering frost line.',
  find: {
    en: ['ice dust settling cracks', 'ice powder filling fissures', 'snow sifting into split ice', 'frost settling on fractured ground', 'icy crevices'],
    zh: ['冰尘落入裂缝', '冰粉沉积', '冰面裂纹积雪', '细雪填满冰缝', '冰晶飘落'],
  },
  events: ['hit.heavy'],
  kind: 'grains',
  objects: [],
  elemental: true,
  timing: 'once',
  duration: 1.85,
  center: [0, 0.24],
  extent: 1.85,
  extentMax: 2.55,
  params: {
    reach: { default: 1.55, min: 0.95, max: 2.15, about: 'Distance from the split to the longest tip.' },
    depth: { default: 0.82, min: 0.45, max: 1.2, about: 'Front to back spread of the branching cracks.' },
    width: { default: 0.115, min: 0.075, max: 0.18, about: 'Width of the fractured lips at the split.' },
    count: { default: 8, min: 3, max: 15, about: 'Grains falling into each pocket of the fracture.' },
    grainSize: { default: 0.045, min: 0.028, max: 0.074, about: 'Radius of the largest airborne ice crystals.' },
    height: { default: 0.86, min: 0.4, max: 1.25, about: 'Height of the powder above its landing sites.' },
    fallTime: { default: 0.59, min: 0.36, max: 0.78, about: 'Seconds for a grain to reach the fissure.' },
    buildup: { default: 0.08, min: 0.035, max: 0.14, about: 'Thickness of crusted powder left on the edges.' },
  },
  variants: {
    hairline: { about: 'A shallow, fast split catches bright silver powder under a passing footstep.', speed: 1.32, colors: ['#46adf5', '#4056b0', '#92edff'], params: { reach: 1.89, width: 0.095, depth: 0.5, count: 9, grainSize: 0.054, height: 0.48, buildup: 0.084 } },
    snowdrift: { about: 'Heavy, slow powder buries the lips of a wide break in packed snow.', speed: 0.78, params: { count: 14, grainSize: 0.064, fallTime: 0.76, buildup: 0.136, width: 0.17 } },
    permafrost: { about: 'Deep blue forks spread across an old ice sheet and catch a few coarse crystals.', colors: ['#53caff', '#28439a', '#a4ffed'], params: { reach: 2.08, depth: 1.13, count: 5, height: 0.57, grainSize: 0.07 } },
    boneKnit: {
      about: 'Pink islands of new tissue swell along a hairline fracture between ivory bone edges.',
      colors: ['#f4dec0', '#732d37', '#ec7981'], speed: 0.74, glow: 0.08,
      params: { reach: 1.59, depth: 0.46, width: 0.085, fallTime: 0.48, buildup: 0.078 },
      parts: {
        dust: { off: true },
        cracks: { speed: 1.18 },
        lip: { size: 1.8, colors: ['#fff1d1', '#edcfac', '#ffefd6'] },
        drifts: { colors: ['#a93d52', '#ed777e', '#ffae99'] },
      },
    },
    underIce: {
      about: 'Deep blue flakes drift slowly down below a dim fracture and sink into the ice instead of brightening its edge.',
      colors: ['#3f9be6', '#163a8a', '#a9f0ff'],
      speed: 0.78,
      glow: 0.28,
      params: { reach: 1.9, depth: 1.06, width: 0.095, count: 12, grainSize: 0.058, height: 1.02, fallTime: 0.78, buildup: 0.04 },
      parts: {
        lip: { off: true },
        cracks: { colors: ['#2f7fd6', '#163a8a', '#6fc6ff'], brightness: 0.85 },
        drifts: { opacity: 0.5, brightness: 0.72 },
        dust: { offset: [0, -0.11], delay: 0.07, speed: 0.82, size: 1.18, colors: ['#b8f2ff', '#4ba4ea', '#e6fbff'] },
      },
    },
    paleFootstep: {
      about: 'One heavy footfall splits pale white ice into a tight, bright web of cracks dusted with fine frost.',
      colors: ['#e2f6ff', '#6d9fbd', '#b8ebff', '#ffffff'],
      speed: 1.18,
      glow: 0.15,
      params: { reach: 1.34, depth: 0.62, width: 0.17, count: 5, grainSize: 0.034, height: 0.4, fallTime: 0.38, buildup: 0.13 },
      parts: {
        cracks: { size: 1.06 },
        lip: { size: 1.35, colors: ['#ffffff', '#e2f6ff', '#f4fdff'] },
        drifts: { colors: ['#e8f7ff', '#b4dcf0', '#f8feff'] },
        dust: { size: 0.92, colors: ['#eaf9ff', '#aee6ff', '#ffffff'] },
      },
    },
  },
  build(fx) {
    const { reach, depth, width, count, grainSize, height, fallTime, buildup } = fx.p as Record<
      'reach' | 'depth' | 'width' | 'count' | 'grainSize' | 'height' | 'fallTime' | 'buildup', number>;
    const k = Math.sqrt(fx.intensity);
    const routes: Point[][] = [
      [[0, 0], [-0.15, 0.13], [-0.28, 0.09], [-0.5, 0.33], [-0.61, 0.26], [-0.78, 0.47], [-1, 0.5]],
      [[0, 0], [0.16, -0.19], [0.31, -0.14], [0.42, -0.35], [0.65, -0.27], [0.72, -0.38], [0.96, -0.31]],
      [[0, 0], [0.08, 0.27], [0.26, 0.39], [0.27, 0.64], [0.49, 0.85]],
      [[0, 0], [-0.14, -0.16], [-0.12, -0.42], [-0.32, -0.58], [-0.39, -0.93]],
      [[0, 0], [-0.37, -0.17], [-0.61, -0.25], [-0.71, -0.48]],
      [[0, 0], [0.5, 0.04], [0.66, 0.05], [0.79, 0.29]],
    ];
    for (const line of routes) {
      for (const point of line.slice(1)) {
        point[0] = (point[0] + fx.rand.range(-0.035, 0.035)) * reach * k;
        point[1] = (point[1] + fx.rand.range(-0.064, 0.064)) * depth * k;
      }
    }
    routes[4]![0] = routes[0]![2]!;
    routes[5]![0] = routes[1]![3]!;
    const pockets: { x: number; y: number; lift: number; fall: number; at: number; radius: number; chip: boolean }[] = [];
    for (const [j, line] of routes.entries()) {
      const start = j >= 4 ? 0.1 : 0.014 * j;
      const w = width * k * (j < 2 ? 1 : j < 4 ? 0.77 : 0.55);
      const path = (s: number) => along(line, s);
      const open = (u: number) => ease.outCubic(Math.min(1, u * 6));
      const taper = (s: number) => (1 - s ** 1.65) * (0.88 + 0.12 * Math.cos(s * 27));
      const timing = { at: start, dur: 1.78 - start, segments: (line.length - 1) * 5, head: open, taper };
      fx.ribbon({ ...timing, name: 'cracks', path, color: j < 2 ? 'secondary' : ['secondary', 'primary', 'secondary'],
        width: u => w * (1 - smooth((u - 0.63) / 0.35)), glow: 0.06 });
      if (j < 2) fx.ribbon({ ...timing, name: 'lip', path: s => {
        const [x, y] = path(s);
        return [x, y + w * 0.34 * (1 - s)];
      }, width: u => 0.48 * w * (1 - smooth((u - 0.56) / 0.41)), color: ['core', 'primary', 'primary'], glow: 0.38 });

      const sites = j < 2 ? 5 : j < 4 ? 3 : 2;
      const banks: { s: number; span: number; bank: number }[] = [];
      let first = 1.5;
      for (let i = 0; i < sites; i++) {
        const s = (i + fx.rand.range(0.32, 0.68)) / sites;
        const [x, y] = path(s);
        const lift = height * k * fx.rand.range(0.64, 1.06);
        const fall = fallTime * fx.rand.range(0.79, 1.06);
        const at = start + s * 0.16 + fx.rand.range(0, 0.13);
        const radius = grainSize * k * fx.rand.range(0.84, 1.24) * (1 + 0.48 * fx.look.edge);
        pockets.push({ x, y, lift, fall, at, radius, chip: i % 2 === 1 });
        first = Math.min(first, at + fall * 0.91);
        banks.push({ s, bank: fx.rand.range(1.24, 2.02), span: fx.rand.range(0.32, 0.53) / sites });
      }
      // One band per fork, pinched to zero in the gaps between deposits.
      fx.ribbon({ name: 'drifts', at: first, dur: 1.79 - start - first, segments: 12 * sites, path,
        width: u => buildup * k * smooth(u * 3.1) * (1 - smooth((u - 0.5) / 0.46)),
        taper: s => {
          let profile = 0;
          for (const b of banks) {
            const t = (s - b.s) / b.span;
            if (Math.abs(t) < 1) profile = Math.max(profile, b.bank * Math.cos(t * Math.PI / 2) * (0.84 + 0.16 * Math.cos(13 * t)));
          }
          return profile * smooth(s * 20) * smooth((1 - s) * 20);
        }, color: ['primary', 'accent', 'accent', 'core'], glow: 0.32 });
    }
    for (const { x, y, lift, fall, at, radius, chip } of pockets) {
      fx.sprites({ name: 'dust', at, count: count * fx.intensity, emit: 0.29, life: fall,
        sprite: chip ? 'shard' : 'mote', from: { shape: 'box', w: 0.18 * k + 2.8 * radius, h: 0.26 * lift, at: [x, y + lift] },
        gravity: 2 * lift / (fall * fall), speed: [0, 0.085 * k], rot: [0, 3.14], spin: [-3, 3],
        size: [radius * 0.48, radius], aspect: [1, 1.48], sizeOver: u => smooth(u * 6) * (1 - smooth((u - 0.86) / 0.14)),
        color: ['primary', 'core', 'accent'], glow: 0.54 });
    }
    fx.sound('hit', { volume: 0.22 });
  },
});
