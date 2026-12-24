import { defineEffect, keys, type Vec3 } from '../../core/index.ts';
import { valleyNightfall } from '../../shapes/valley-nightfall.ts';

export default defineEffect({
  id: 'nature.valley-nightfall',
  title: 'Evening shade in a valley',
  category: 'nature',
  use: 'Centre on a mountain pass at sundown as shadow fills the river basin and climbs the slopes.',
  find: {
    en: ['dark evening shade creeping valley', 'shadow climbing the mountains', 'valley nightfall', 'dusk spreading over hills', 'sunset over a winding river'],
    zh: ['傍晚阴影爬上山谷', '山谷夜幕降临', '夕阳西下', '暮色笼罩群山', '河谷日落'],
  },
  events: ['checkpoint'],
  timing: 'once',
  duration: 5,
  extent: 3.4,
  extentMax: 4.3,
  kind: 'shadow',
  objects: ['sunset', 'ridges', 'river'],
  params: {
    radius: { default: 3.3, min: 2.3, max: 4.2, about: 'Half width of the valley in world units.' },
    relief: { default: 1, min: 0.65, max: 1.28, about: 'Height of the peaks above the pass.' },
    pines: { default: 19, min: 10, max: 34, about: 'Number of pine crowns along the near ridge.' },
    sun: { default: 0.19, min: 0.12, max: 0.29, about: 'Size of the setting sun relative to the valley.' },
    channel: { default: 1, min: 0.48, max: 1.7, about: 'Width of the river catching the last light.' },
    pace: { default: 1, min: 0.65, max: 1.65, about: 'Rate at which evening overtakes the upper slopes.' },
    tilt: { default: 0.31, min: -0.54, max: 0.6, about: 'Slope of the advancing shade, with negative values shading the right bank first.' },
    depth: { default: 0.72, min: 0.35, max: 0.9, about: 'Darkness of the valley floor after sunset.' },
  },
  variants: {
    alpenglow: { about: 'A high rose ridge holds the last sunlight above a narrow stream.', colors: ['#ffad58', '#943c62', '#ffd98a', '#fff5cc'], params: { relief: 1.22, sun: 0.26, channel: 0.58, pace: 0.8 } },
    blueHour: { about: 'Deep blue shade overtakes a broad silver river from the east.', colors: ['#85b9f1', '#363570', '#dfadff', '#e5faff'], params: { tilt: -0.48, depth: 0.87, pace: 1.35, channel: 1.6 } },
    foothills: { about: 'A small sun slips behind low wooded hills in a long, shallow twilight.', params: { relief: 0.68, sun: 0.13, tilt: 0.08, pines: 32, depth: 0.48 }, speed: 0.78, stretch: [1.18, 0.8] },
    wallDusk: { about: 'Deep blue dusk shade sweeps across steep valley walls and settles the basin into night.', colors: ['#0080ff', '#0a1f52', '#4a9dff', '#e8f3ff'], params: { relief: 1.28, pines: 10, sun: 0.12, channel: 0.48, tilt: 0.6, pace: 1.65, depth: 0.9 }, parts: { sunset: { off: true }, river: { off: true } } },
    goldenGrass: { about: 'Night sweeps across a sun-dried golden meadow of low grassy hills while the last amber light fades.', colors: ['#f8cb55', '#4f6526', '#ffe27e', '#fff9e6'], params: { relief: 0.66, pines: 34, sun: 0.22, channel: 0.48, tilt: 0.15, pace: 1.5, depth: 0.88 }, parts: { river: { off: true } } },
    twilightGrass: { about: 'A continuous blue dusk front sweeps across low grassy hills and settles the meadow into cool night.', colors: ['#0080ff', '#0b1f4d', '#5aa9ff', '#e6f3ff'], params: { relief: 0.66, pines: 34, sun: 0.16, channel: 0.48, tilt: 0.14, pace: 1.1, depth: 0.78 }, parts: { sunset: { off: true }, river: { off: true } }, stretch: [1.2, 0.8] },
  },
  build(fx) {
    const { radius, relief, pines, sun, channel, pace, tilt, depth } = fx.p;
    const spread = radius * Math.sqrt(fx.intensity);
    const open = keys([0, 0], [0.06, 0.84], [0.12, 1], [0.82, 1], [0.9, 0.8], [0.98, 0], [1, 0]);
    const size = (u: number) => spread * open(u);
    const phase = (u: number) => 1 - Math.pow(1 - Math.min(1, u / 0.89), pace);
    const common = { relief, pines: Math.round(pines), sun, channel, phase, tilt, depth };
    // 3D-first: the valley is a deep stage in space. The sunset sky leans far back behind the peaks, the ridge
    // terrain stands just in front of it as the main subject, the advancing dusk shade sweeps in front of the
    // slopes, and the river lies nearest, tilted back like the water surface of the basin. Depth lives in z and
    // facing only, so flat 2D hosts keep the exactly same drawing, placement and timing.
    const at = (z: number) => (u: number): Vec3 => [0, 0, z * size(u)];
    fx.shape(valleyNightfall, {
      name: 'sunset', dur: 5, size, color: 'accent', color2: 'primary', color3: 'core', glow: 0,
      pos: at(-0.04), facing: [0, 0.13, 0.9915],
      p: { ...common, pass: 0 },
    });
    fx.shape(valleyNightfall, {
      name: 'ridges', dur: 5, size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      pos: at(-0.02), facing: [0, 0.07, 0.9975],
      p: { ...common, pass: 1 },
    });
    fx.shape(valleyNightfall, {
      name: 'shade', dur: 5, size, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      pos: at(0.005), facing: [0, 0.075, 0.9972],
      p: { ...common, pass: 3 },
    });
    fx.shape(valleyNightfall, {
      name: 'river', dur: 5, size, color: 'core', color2: 'accent', color3: 'primary', glow: 0,
      pos: at(0.03), facing: [0, 0.10, 0.995],
      p: { ...common, pass: 2 },
    });
    fx.sound('wind' as Parameters<typeof fx.sound>[0]);
  },
});
