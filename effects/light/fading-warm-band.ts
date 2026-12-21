import { defineEffect, ease } from '../../core/index.ts';

export default defineEffect({
  id: 'light.fading-warm-band',
  title: 'Warm light band fading',
  category: 'light',
  use: 'Place at the centre of a sunlit strip as a doorway closes or the glow of a reward dies away.',
  find: {
    en: ['warm light band fading', 'golden strip of light', 'sunbeam dimming', 'horizontal amber afterglow'],
    zh: ['暖光带渐隐', '金色光带消退', '横向余晖', '阳光逐渐变暗'],
  },
  events: ['pickup.coin'],
  timing: 'once',
  duration: 1.5,
  extent: 2.6,
  extentMax: 3.85,
  kind: 'glow',
  objects: [],
  params: {
    span: { default: 2.35, min: 1.4, max: 3, about: 'Half the length of the illuminated strip.' },
    width: { default: 0.54, min: 0.28, max: 0.88, about: 'Thickness of the gold band at its brightest.' },
    spill: { default: 1.8, min: 1.3, max: 2.4, about: 'How far the soft light spreads beyond the band.' },
    decay: { default: 1.4, min: 0.7, max: 2.8, about: 'Higher values cool the light to a thread sooner.' },
    rise: { default: 0, min: 0, max: 2.3, about: 'Upward travel over the fade, or 0 to stay level.' },
    level: { default: 0, min: -1.65, max: 0.45, about: 'Height of the band at the start of the fade.' },
    depth: { default: 0, min: 0, max: 1, about: 'Turn the strip into a receding aisle, with 0 for a horizontal band.' },
    slivers: { default: 5, min: 2, max: 9, about: 'Number of small streaks catching the last light.' },
  },
  variants: {
    rising: {
      about: 'A broad band of morning light lifts upwards and fades in the air.',
      params: { rise: 2.3, level: -1.14, width: 0.68, decay: 0.8, slivers: 8 },
      colors: ['#ffb331', '#ff7122', '#ffe78a', '#fff9d7'],
    },
    aisle: {
      about: 'A tapering shaft of sunlight fades from the near end of an aisle into the distance.',
      params: { depth: 1, width: 0.86, span: 2.15, spill: 1.48, decay: 0.9 },
      colors: ['#ffc266', '#ce5c24', '#ffdf89', '#fff3c7'], speed: 0.8,
    },
    coolingEdge: {
      about: 'A low amber bar cools quickly to a fine copper line below the action.',
      params: { level: -1.58, width: 0.4, spill: 1.45, decay: 2.6, slivers: 2 },
      colors: ['#ff9d39', '#a04632', '#e56233', '#ffe7a3'], parts: { slivers: { off: true } },
    },
  },
  build(fx) {
    const { span, width, spill, decay, rise, level, depth, slivers } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const angle = depth * Math.PI / 2;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const end = (u: number) => Math.max(0, 1 - u / 0.94);
    const heat = (u: number) => end(u) ** decay;
    const finish = (u: number) => Math.min(1, end(u) * 3);
    const perspective = (s: number) => 1 + depth * (0.68 - 1.4 * s);
    const taper = (s: number) => perspective(s) * Math.max(0, 1 - (2 * s - 1) ** 4) ** 0.85;
    const point = (s: number, u: number, offset = 0, zLayer = 0): [number, number, number] => {
      const height = level + rise * ease.out(u);
      const reach = Math.min(span * (0.72 + 0.28 * end(u)), (3.65 - Math.abs(height)) / Math.max(0.1, dy));
      const along = (2 * s - 1) * reach;
      const across = offset * width * perspective(s) * (0.35 + 0.65 * heat(u));
      const z = k * ((0.5 - s) * (0.85 + 1.45 * depth) + offset * 0.24 * (1 + 0.7 * depth) + zLayer);
      return [k * (dx * along - dy * across), k * (height + dy * along + dx * across), z];
    };
    const path = (s: number, u: number) => point(s, u);
    const tail = (u: number) => depth * ease.out(u) * 0.8;
    const tint = (name: string, role: 'primary' | 'secondary' | 'accent') =>
      fx.recoloured(name) ? role : 'gold';
    fx.ribbon({
      name: 'spill', dur: 1.5, path: (s, u) => point(s, u, 0, -0.16), taper, tail, head: 1,
      width: u => k * width * spill * (flat ? heat(u) : Math.sqrt(heat(u))),
      color: tint('spill', 'secondary'), glow: 0.8,
      alpha: flat ? finish : u => 0.48 * heat(u),
    });
    fx.ribbon({
      name: 'band', dur: 1.5, path, taper, tail, head: 1,
      width: u => k * width * heat(u) ** 0.81,
      color: [tint('band', 'primary'), tint('band', 'accent'), tint('band', 'primary')],
      alpha: flat ? finish : u => 0.87 * heat(u) ** 0.7, glow: 0.45,
    });
    fx.ribbon({
      name: 'filament', dur: 1.5, path: (s, u) => point(0.11 + 0.78 * s, u, -0.07, 0.12), taper, tail, head: 1,
      width: u => k * width * 0.4 * end(u) ** (1 + decay * 0.45),
      color: [tint('filament', 'accent'), 'core', tint('filament', 'accent')],
      alpha: flat ? finish : u => 0.94 * end(u), glow: 0.65,
    });
    for (let i = 0; i < Math.round(slivers); i++) {
      const start = fx.rand.range(0.04, 0.66);
      const length = fx.rand.range(0.1, 0.23);
      const offset = (i % 2 ? 1 : -1) * fx.rand.range(0.48 * spill, 0.48 * spill + 0.61);
      const life = fx.rand.range(0.45, 0.91);
      const zSliver = (i % 2 ? 0.22 : -0.22) + fx.rand.range(-0.14, 0.14);
      fx.ribbon({
        name: 'slivers', dur: 1.5, head: 1, tail: 0,
        path: (s, u) => point(tail(u) + (1 - tail(u)) * (start + length * s + 0.1 * u), u, offset, zSliver),
        taper: s => Math.sin(Math.PI * s) ** 0.5,
        width: u => k * width * 0.16 * Math.max(0, 1 - u / life),
        color: [tint('slivers', 'accent'), 'core', tint('slivers', 'primary')], glow: 0.55,
        alpha: flat ? finish : u => 0.86 * end(u),
      });
    }
    fx.sound('chime' as Parameters<typeof fx.sound>[0], { volume: 0.23, pitch: 0.8 });
  },
});
