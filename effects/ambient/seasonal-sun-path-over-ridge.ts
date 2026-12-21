import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { solsticeRays, solsticeRidge } from '../../shapes/solstice-ridge.ts';

type Control = 'span' | 'winter' | 'tilt' | 'radius' | 'rays' | 'trail' | 'relief' | 'daylight';
const turn = Math.PI * 2;

function build(fx: Fx<Control>) {
  const { span, winter, tilt, radius, rays, trail, relief, daylight } = fx.p as Record<Control, number>;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced;
  const notch = (fx.rand.next() - 0.5) * 0.12;
  const phase = fx.rand.next() * turn;
  const close = { size: keys([0, 1], [0.65, 0.12], [0.87, 0]) };
  // Start at winter noon. Each new day takes a different route, changing tracks below the skyline.
  const clock = (u: number) => u * 4 + 0.5;
  const year = (u: number) => 0.5 - 0.5 * Math.cos(turn * u);
  const season = (u: number) => calm ? year(u) : 0.5 - 0.5 * Math.cos(Math.floor(clock(u)) * Math.PI / 2);
  const progress = (u: number) => calm ? 0.5 : clamp01(0.5 + (clock(u) % 1 - 0.5) / daylight);
  const arch = (s: number, elevation: number): Vec2 => {
    const t = s * 2 - 1;
    return [span * k * t * (0.64 + 0.26 * elevation), k * (-1.42 + (winter + tilt * elevation) * (1 - t * t) - 0.32 * t ** 8)];
  };
  const pos = (u: number) => arch(progress(u), season(u));
  const light = (u: number) => Math.sin(Math.PI * progress(u));
  const size = (u: number) => k * radius * clamp01(5 * light(u));

  const endTrack = { size: close.size, alpha: keys([0, 1], [0.24, 0.85], [0.57, 0]) };
  // Keep both solstices visible, giving the track nearest the current season more weight.
  for (const elevation of [0, 0.5, 1]) {
    fx.ribbon({ name: 'paths', path: s => arch(s, elevation), segments: 56, close: endTrack,
      width: u => k * trail * (0.59 + 0.46 * (1 - Math.abs(elevation - year(u)))),
      taper: s => 0.55 + 0.45 * Math.sin(Math.PI * s),
      color: elevation === 1 ? 'accent' : elevation === 0.5 ? 'primary' : 'secondary', glow: 0.24 });
  }
  fx.ribbon({ name: 'sunTrail', path: (s, u) => arch(s, season(u)), segments: 48, close: endTrack,
    width: u => k * trail * (calm ? 1 : 1.55 * clamp01(4 * (1 - progress(u)))),
    head: u => progress(u), tail: u => Math.max(0, progress(u) - 0.47),
    taper: s => 0.32 + 0.68 * s, color: ['primary', 'accent', 'accent', 'core'], glow: 0.62 });
  if (fx.look.solid === 0) {
    fx.shape(glow, { name: 'corona', pos, size: u => size(u) * 3.3, color: 'accent', color2: 'core',
      alpha: 0.68, glow: 0.8, close });
  }
  fx.shape(solsticeRays, { name: 'corona', pos, size: u => size(u) * (2 + 0.17 * light(u)),
    rot: u => phase + (calm ? 0 : turn * u), p: { rays: 2 * Math.round(rays / 2) },
    color: 'accent', color2: 'primary', close, glow: 0.35 });
  fx.shape(disc, { name: 'sun', pos, size: u => size(u) * 1.14, p: { radius: 0.8, hole: -0.1 },
    color: 'accent', color2: 'core', glow: 0.28, close });
  fx.shape(solsticeRidge, { name: 'ridge', pos: [0, -1.21 * k], size: [span * k, 0.88 * k],
    color: 'secondary', color2: 'primary', color3: 'core', close,
    p: { relief, notch, sun: u => pos(u)[0] / (span * k) * light(u),
      snow: u => 0.93 - 1.48 * year(u), light: u => 0.32 + 0.68 * light(u) } });
  fx.sound('wind', { volume: 0.16, loop: true });
}

export default defineEffect({
  id: 'ambient.seasonal-sun-path-over-ridge',
  title: 'Seasonal sun path over ridge', category: 'ambient', kind: 'sky', objects: ['ridge'],
  use: 'Place above a mountain valley to show a year passing from a low winter sun to long summer days and back.',
  find: {
    en: ['seasonal sun path over ridge', 'summer and winter solstice arcs', 'sunrise over mountains', 'solar altitude through the seasons', 'year time lapse'],
    zh: ['山脊上空四季太阳轨迹', '冬至夏至日照弧线', '山间日出日落', '太阳高度季节变化'],
  },
  events: ['level.start'], timing: 'loop', duration: 12, release: 0.6, extent: 2.85, extentMax: 3.65,
  params: {
    span: { default: 2.65, min: 2.1, max: 3.35, about: 'Half width of the mountain range and its sky.' },
    winter: { default: 1.72, min: 1.48, max: 1.96, about: 'Height of the winter noon sun above the horizon.' },
    tilt: { default: 1.58, min: 0.9, max: 1.94, about: 'Extra height of the summer arc above the winter arc.' },
    radius: { default: 0.29, min: 0.2, max: 0.4, about: 'Size of the solar disc and its crown.' },
    rays: { default: 12, min: 6, max: 18, about: 'Number of sun rays rounded to long and short pairs.' },
    trail: { default: 0.125, min: 0.085, max: 0.2, about: 'Width of the luminous track left across the sky.' },
    relief: { default: 0.94, min: 0.74, max: 1.03, about: 'Height of the crags above the valley floor.' },
    daylight: { default: 0.94, min: 0.72, max: 1, about: 'Fraction of each day spent crossing the sky.' },
  },
  variants: {
    alpine: { about: 'A small sun climbs steeply over high blue crags.', params: { radius: 0.21, relief: 1.03, tilt: 1.94, span: 2.25 }, colors: ['#6ca9cc', '#21365e', '#ffbb5b', '#fff3d4'] },
    desert: { about: 'A broad amber sun crosses low red foothills.', params: { radius: 0.4, relief: 0.74, tilt: 1.06, rays: 8, span: 3.25 }, colors: ['#e58248', '#793344', '#ffba36', '#fff3be'] },
    timeLapse: { about: 'A fast year with broad tracks and short nights.', speed: 1.65, params: { trail: 0.16, rays: 16, daylight: 1, winter: 1.96 } },
  },
  build, reduced: build,
});
