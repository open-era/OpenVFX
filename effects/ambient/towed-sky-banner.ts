import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { towedBanner } from '../../shapes/ambient-towed-sky-banner.ts';

type Controls = 'span' | 'height' | 'lead' | 'bow' | 'waves' | 'roll' | 'notch' | 'count';

function tow(motion: number) {
  return function build(fx: Fx<Controls>) {
    const { span, height, lead, bow, waves, roll, notch, count } = fx.p as Record<Controls, number>;
    const start = fx.rand.angle();
    const phase = (u: number) => start + 2 * Math.PI * u;
    const k = Math.sqrt(fx.intensity);
    const half = (span + lead) * 0.5;
    const close = { size: keys([0, 1], [0.18, 0.93], [0.72, 0.08], [0.87, 0], [1, 0]) };
    const cloth = { span, height: height * (0.8 + 0.2 * k), lead, bow, waves, roll, notch, phase, motion };
    const frame = { pos: [-half, 0] as const, size: [half + 0.5, 2.1] as const, close };

    // Airborne flecks slip past both faces of the cloth; the actual rig stays on the hitch.
    if (motion > 0.5) {
      fx.field({ name: 'slipstream', sprite: 'spark', rate: count * fx.intensity, life: 2,
        from3d: { shape: 'box', at: [-lead, 0, 0], w: 0.32, h: 2.65, d: 1.3 },
        dir: Math.PI, spread: 0.12, tilt: 0.08, speed: [span * 0.34, span * 0.49],
        size: [0.013, 0.028], aspect: [3, 6], sizeOver: keys([0, 0], [0.22, 1], [0.72, 0.74], [1, 0]),
        color: ['secondary', 'primary', 'accent'], close: { size: keys([0, 1], [0.28, 0], [1, 0]) } });
    }
    fx.shape(towedBanner, { ...frame, name: 'cloth', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...cloth, panel: 0 } });
    fx.shape(towedBanner, { ...frame, name: 'embroidery', color: 'accent', color2: 'core', color3: 'primary',
      p: { ...cloth, panel: 1 } });
    fx.shape(towedBanner, { ...frame, name: 'bridle', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...cloth, panel: 2 } });
    fx.sound('whoosh', { loop: true, pitch: 0.58, volume: 0.09 });
  };
}

export default defineEffect({
  id: 'ambient.towed-sky-banner', title: 'Towed sky banner', category: 'ambient',
  use: 'Attach the tow point to a craft flying right and set hold to the duration of its victory flypast.',
  find: {
    en: ['towed sky cloth curving slowly', 'aerial banner tow', 'airplane pulling a flag', 'rippling flypast pennant', 'flying cloth streamer'],
    zh: ['空中拖曳横幅', '飞机拉旗', '缓缓弯曲的飘带', '空中庆典旗帜'],
  },
  events: ['victory', 'level.complete'], timing: 'loop', duration: 6, release: 0.72,
  kind: 'deform', objects: ['bridle'], center: [-2.45, 0], extent: 2.7, extentMax: 3.95,
  params: {
    span: { default: 3.65, min: 2.7, max: 4.5, about: 'Length of fabric trailing behind the spar.' },
    height: { default: 1.12, min: 0.68, max: 1.48, about: 'Cloth height at the leading edge.' },
    lead: { default: 1.25, min: 0.8, max: 1.7, about: 'Distance from the towing eye to the spar.' },
    bow: { default: 0.54, min: 0.18, max: 0.86, about: 'Radius of the sweeping bend at the free end.' },
    waves: { default: 1.25, min: 0.63, max: 1.7, about: 'Number of rolling folds along the banner.' },
    roll: { default: 0.68, min: 0.18, max: 1.08, about: 'Maximum twist of the fabric around the tow axis in radians.' },
    notch: { default: 0.38, min: 0, max: 0.78, about: 'Depth of the fork in the tail, or 0 for a straight edge.' },
    count: { default: 7, min: 0, max: 16, about: 'Air flecks passing the banner per second, 0 for none.' },
  },
  variants: {
    parade: { about: 'A broad, slow ceremonial standard with a square end.', colors: ['#c83952', '#65215b', '#ffc850'],
      params: { height: 1.46, notch: 0, waves: 0.8, roll: 0.3, bow: 0.35 }, speed: 0.8 },
    streamer: { about: 'A long narrow streamer with a deep fork and quick ripples.',
      params: { span: 4.4, height: 0.7, waves: 1.6, notch: 0.74, bow: 0.72 }, speed: 1.28 },
    calm: { about: 'A short plain banner pulled taut on a long bridle in still air.',
      params: { lead: 1.65, span: 2.8, bow: 0.2, roll: 0.22, count: 0 }, parts: { embroidery: { off: true } }, speed: 0.68 },
  },
  build: tow(1), reduced: tow(0.12),
});
