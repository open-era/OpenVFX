import { defineEffect } from '../../core/index.ts';
import { bathysphereBell, undertowVeil } from '../../shapes/diving-bell-wake.ts';

export default defineEffect({
  id: 'shadow.diving-bell-wake', category: 'shadow', title: 'Diving bell wake',
  use: 'Place midway down a dive as a tethered bell sinks and a column of darkness closes over its path.',
  find: {
    en: ['darkness follows sinking diving bell', 'deep sea descent', 'dark underwater wake', 'diving bell sinking into the abyss', 'trailing shadow and air bubbles'],
    zh: ['潜水钟下沉', '黑暗紧随潜水钟', '深海下潜', '水下暗流尾迹', '上浮的气泡'],
  },
  events: ['water.splash'], timing: 'once', duration: 2.6, extent: 2.4, extentMax: 3.1,
  elemental: true, kind: 'shadow', objects: ['cable', 'bell'],
  params: {
    depth: { default: 2.65, min: 1.65, max: 3.6, about: 'Distance the winch pays out during the descent.' },
    radius: { default: 0.83, min: 0.62, max: 1.03, about: 'Size of the diving bell and its ballast rim.' },
    width: { default: 1.28, min: 0.88, max: 1.65, about: 'Half-width of the water disturbed by the bell.' },
    eddy: { default: 0.14, min: 0.04, max: 0.23, about: 'Curl of the water along the edges of the wake.' },
    density: { default: 0.9, min: 0.58, max: 1, about: 'How much light the deep water absorbs.' },
    count: { default: 24, min: 10, max: 48, about: 'Number of escaping air bubbles along the dive.' },
    pace: { default: 1.2, min: 0.75, max: 1.8, about: 'How gradually the winch reaches full speed.' },
    port: { default: 0.31, min: 0.22, max: 0.39, about: 'Radius of the lit window relative to the bell.' },
  },
  variants: {
    trench: { about: 'A small survey bell sinks far into a broad black trench.', params: { depth: 3.6, radius: 0.64, density: 1, width: 1.6, count: 13 } },
    shallows: { about: 'A large bell hangs just underwater in a quiet shaft of filtered light.', params: { radius: 1, depth: 1.7, density: 0.59, eddy: 0.05, port: 0.38 }, speed: 0.8 },
    freeDive: { about: 'A rapid untethered plunge sheds a busy stream of bubbles.', parts: { cable: { off: true } }, params: { count: 47, pace: 0.78, eddy: 0.22, width: 0.98 }, speed: 1.36 },
    faintOutline: {
      about: 'A small pale bell shrinks down its descent and lingers as a faint outline with no dark plume behind it.',
      intensity: 0.68, opacity: 0.5, outline: 0.5, edge: 0.12,
      colors: { primary: '#0d1e33', secondary: '#071426', accent: '#142b47', core: '#8fc4ff', ink: '#dff0ff' },
      params: { radius: 1.03 },
      parts: { wake: { off: true }, bubbles: { off: true }, cable: { colors: '#b8dcff', opacity: 0.5, size: 0.8 } },
    },
  },
  build(fx) {
    const { depth, radius, width, eddy, density, count, pace, port } = fx.p as Record<
      'depth' | 'radius' | 'width' | 'eddy' | 'density' | 'count' | 'pace' | 'port', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const travel = depth * (fx.reduced ? 0.42 : 1);
    const sway = fx.reduced ? 0.025 : 0.14;
    const x = (u: number) => sway * Math.sin(phase + u * 5);
    const y = (u: number) => travel * (0.44 - Math.pow(Math.min(1, u / 0.94), pace));
    const smooth = (v: number) => {
      const f = Math.min(1, Math.max(0, v));
      return f * f * (3 - 2 * f);
    };
    const open = (u: number) => smooth(u / 0.12);
    const body = (u: number) => radius * k * open(u) * smooth((0.94 - u) / 0.23);
    const close = (u: number) => smooth((0.99 - u) / 0.27);
    const height = (u: number) => (0.44 * travel - y(u) + 0.93 * radius * k) * close(u) * open(u);
    const span = (u: number) => width * k * (0.58 + 0.42 * smooth((0.44 * travel - y(u)) / radius));
    const dur = fx.duration;

    fx.shape(undertowVeil, {
      name: 'wake', dur, pos: u => [x(u), y(u) + 0.38 * height(u)],
      size: [u => span(u) * open(u) * Math.sqrt(close(u)), u => 0.6 * height(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { phase: u => phase + u * (fx.reduced ? 1 : 5), density: fx.recoloured('wake') ? density * 0.22 : density, eddy,
        drift: u => (x(0) - x(u)) / (width * k) },
    });
    fx.ribbon({
      name: 'cable', dur: dur * 0.94, width: t => 0.078 * body(t * 0.94), segments: 12,
      path: (s, t) => {
        const u = t * 0.94;
        return [x(u) + (x(0) - x(u)) * s * close(u), y(u) + 0.8 * body(u) + s * Math.max(0, 0.84 * height(u) - 0.8 * body(u))];
      },
      color: ['accent', 'secondary'], glow: 0, taper: s => 1 - s * s,
    });
    fx.shape(bathysphereBell, {
      name: 'bell', dur, pos: u => [x(u), y(u)], size: body,
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { port, lamp: u => 1 - 0.72 * smooth((u - 0.47) / 0.37) },
    });

    // Release air at successive positions of the moving skirt; only detached air is buoyant.
    for (let i = 0; i < 12; i++) {
      const u = 0.105 + 0.047 * i;
      const side = i % 2 ? 1 : -1;
      const r = body(u);
      fx.sprites({
        name: 'bubbles', at: u * dur, emit: 0.16, count: count * fx.intensity / 12,
        sprite: 'ring', from: { shape: 'point', at: [x(u) + side * 0.71 * r, y(u) - 0.36 * r] },
        life: [0.44, 0.75], gravity: fx.reduced ? -1.4 : -3.7, drag: 0.7,
        dir: side === 1 ? 0 : Math.PI, spread: 0.42, speed: [0.14, 0.65],
        size: [0.075 * k, 0.157 * k], sizeOver: t => Math.sin(Math.PI * t) ** 0.65,
        color: ['core', 'accent', 'primary'], glow: 0.15,
      });
    }
    fx.sound('whoosh', { at: 0.1, pitch: 0.53, volume: 0.48 });
    fx.sound('hit', { at: 0.36, pitch: 0.58, volume: 0.22 });
  },
});
