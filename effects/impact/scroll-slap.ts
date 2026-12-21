import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { scrollDesk, scrollLeaf } from '../../shapes/scroll-slap.ts';

export default defineEffect({
  id: 'impact.scroll-slap',
  title: 'Heavy scroll slap',
  category: 'impact',
  use: 'Play at the centre of a table when a heavy scroll is slapped down and springs open flat.',
  find: {
    en: ['heavy scroll slapping table flat', 'parchment slam', 'scroll thump', 'map slapped onto desk', 'unroll a decree'],
    zh: ['卷轴重重拍在桌上', '羊皮纸摊平', '地图拍桌', '展开卷轴'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.1, extent: 2.4, extentMax: 3.2, center: [0, 0.45],
  kind: 'jolt', objects: ['table', 'scroll'],
  params: {
    span: { default: 1.48, min: 1.05, max: 1.85, about: 'Half width of the unfurled scroll including its handles.' },
    depth: { default: 1.05, min: 0.78, max: 1.3, about: 'Front to back scale of the paper and tabletop.' },
    drop: { default: 1.12, min: 0.52, max: 1.55, about: 'Distance the scroll is driven down to the table.' },
    strike: { default: 0.25, min: 0.16, max: 0.36, about: 'Seconds from the first glimpse to contact.' },
    curl: { default: 0.29, min: 0.12, max: 0.39, about: 'How high the stiff ends flex above the centre.' },
    roller: { default: 0.113, min: 0.08, max: 0.145, about: 'Thickness of the two wound paper rolls.' },
    dust: { default: 9, min: 3, max: 17, about: 'Dust flecks kicked out from each end.' },
    sweep: { default: 0.74, min: 0.38, max: 1.04, about: 'Reach of the pressure strokes escaping sideways.' },
  },
  variants: {
    decree: { about: 'A wide gilt proclamation on a mahogany desk with thick rolled ends.',
      colors: ['#e9b869', '#673222', '#ba3820', '#fff2c0'], params: { span: 1.79, roller: 0.14, depth: 1.22, strike: 0.32 } },
    orders: { about: 'A short, brisk dispatch with almost no dust and a shallow bend.',
      speed: 1.24, params: { span: 1.09, depth: 0.8, dust: 3, drop: 0.65, curl: 0.15, strike: 0.18, sweep: 0.45 } },
    warMap: { about: 'A large field map strikes hard, throwing dust far across the table.',
      colors: ['#92d4ae', '#27443e', '#c95b39', '#f6efce'], params: { span: 1.73, drop: 1.5, curl: 0.38, dust: 17, sweep: 1.02 }, shake: 1.4 },
  },
  build(fx) {
    const { span, depth, drop, strike, curl, roller, dust, sweep } = fx.p as Record<
      'span' | 'depth' | 'drop' | 'strike' | 'curl' | 'roller' | 'dust' | 'sweep', number>;
    const k = Math.sqrt(fx.intensity);
    const travel = fx.reduced ? 0.24 : 1;
    const lean = 0.14 * Math.sin(fx.rand.angle()) * travel;
    const dur = 1.02;
    const flatten = (u: number) => Math.min(1, u * dur / strike) ** 2;
    const after = (u: number) => Math.max(0, u * dur - strike);
    const bounce = (u: number) => Math.sin(Math.min(1, after(u) / 0.18) * Math.PI) * travel;
    const leave = keys([0, 1], [0.69, 1], [0.83, 0.85], [0.96, 0.08], [1, 0]);
    const size = (u: number) => k * leave(u);
    const open = (u: number) => 1 - travel * (0.42 * (1 - flatten(u)) + 0.13 * (1 - ease.outCubic(Math.min(1, after(u) / 0.095))));
    const half = span / (0.71 + roller);
    fx.shape(scrollDesk, {
      name: 'table', dur, size: [u => (span + 0.57) * size(u), u => depth * 1.28 * size(u)],
      pos: u => [0, -0.058 * bounce(u) * k],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { contact: flatten, span: u => span * open(u) / (span + 0.57), depth: 0.37 },
    });
    fx.shape(scrollLeaf, {
      name: 'scroll', dur, size: [u => half * size(u), u => 1.21 * depth * (1 + 0.10 * (1 - flatten(u))) * size(u)],
      pos: u => [0, k * (drop * travel * (1 - flatten(u)) + 0.055 * bounce(u))],
      color: 'core', color2: 'primary', color3: 'accent', glow: 0,
      p: {
        span: u => 0.68 * open(u), radius: roller,
        skew: u => lean * (1 - flatten(u)),
        bow: u => curl * (travel * (1 - flatten(u)) + 0.56 * bounce(u)),
      },
    });
    // The first contact squeezes air out sideways; the stiffer rolls land a beat later.
    for (const side of [-1, 1]) {
      for (let i = -1; i <= 1; i++) {
        const reach = sweep * (i === 0 ? 1 : 0.64) * (0.93 + 0.08 * Math.sin(fx.rand.angle()));
        fx.ribbon({
          name: 'slap', at: strike + 0.012 * (i + 1), dur: 0.23,
          path: (s, u) => [side * k * (span * 0.90 + reach * (0.78 * s + 0.50 * ease.outCubic(u))),
            k * (i * depth * (0.23 + s * 0.33) + 0.06 * u)],
          width: u => 0.155 * k * (1 - u * u), taper: s => Math.sin(Math.PI * s) ** 0.55,
          color: ['accent', 'core', 'primary'], glow: 0.25,
        });
      }
      fx.sprites({
        name: 'dust', at: strike + 0.035, emit: 0.055, sprite: 'puff', count: dust * fx.intensity,
        from: { shape: 'point', at: [side * span * 0.96 * k, -0.15 * depth * k] },
        dir: side > 0 ? 0.49 : Math.PI - 0.49, spread: 1.85, speed: [1.35 * sweep * k, 4.6 * sweep * k],
        drag: 3.7, gravity: 3.4, life: [0.25, 0.49], size: [0.068 * k, 0.145 * k],
        sizeOver: keys([0, 0.38], [0.24, 1], [1, 0]), alphaOver: fall(0.3),
        color: ['core', 'primary', 'secondary'], glow: 0,
      });
    }
    fx.feel({ at: strike, shake: 0.19, hitstop: 32 });
    fx.sound('hit', { at: strike, pitch: 0.7, volume: 0.95 });
    fx.sound('hit', { at: strike + 0.082, pitch: 1.18, volume: 0.28 });
  },
});
