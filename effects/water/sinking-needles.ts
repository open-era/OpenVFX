import { defineEffect, fade, keys } from '../../core/index.ts';

type Builder = Parameters<typeof defineEffect>[0]['build'];

function drift(fx: Parameters<Builder>[0], calm: boolean) {
  const { count, width, length, sink, sway, silt, haze } = fx.p as Record<'count' | 'width' | 'length' | 'sink' | 'sway' | 'silt' | 'haze', number>;
  const flat = fx.look.solid > 0;
  const motion = calm ? 0.32 : 1;
  const close = { size: keys([0, 1], [0.18, 0.62], [0.36, 0], [1, 0]) };
  const envelope = keys([0, 0], [0.18, 1], [0.72, 1], [0.96, 0], [1, 0]);

  // Drag arrests the sideways current while gravity keeps the suspended matter settling.
  fx.sprites({
    name: 'veil', sprite: flat ? 'mote' : 'glow', rate: 6 * fx.intensity, life: [2.6, 4],
    dir: 0, spread: 0.45, speed: [-width, width], drag: 1.18, gravity: 0.46 * sink * motion,
    size: flat ? [0.075, 0.13] : [0.34, 0.61], aspect: [1.2, 1.8], rot: [-0.32, 0.14],
    color: ['secondary', 'primary', 'secondary'], alpha: haze, alphaOver: fade(0.28, 0.36),
    sizeOver: envelope, glow: 0.18, close,
  });
  fx.sprites({
    name: 'silt', sprite: 'mote', rate: silt * fx.intensity, life: [2.7, 4],
    dir: 0, spread: 0.42, speed: [-width * 1.2, width * 1.2], drag: 1.24, gravity: 0.82 * sink * motion,
    size: [0.055, 0.096], sizeOver: envelope, color: ['secondary', 'accent', 'primary'],
    alpha: 0.82, alphaOver: fade(0.16, 0.26), glow: 0.36, close,
  });

  // The nearer slivers are heavier and catch a brighter highlight as they turn.
  for (const near of [false, true]) {
    const radius = (near ? 0.079 : 0.058) / (flat ? 1.28 : 1);
    fx.sprites({
      name: near ? 'needles' : 'splinters', sprite: 'spark', rate: count * fx.intensity * (near ? 0.43 : 0.57),
      life: [3.2, 4], gravity: (near ? 1.28 : 1.05) * sink * motion,
      dir: 0, spread: 0.24, speed: [-width * 1.24, width * 1.24], drag: 1.34,
      size: [radius * 0.8, radius * 1.21], aspect: [length * 0.7, length * 1.2],
      rot: [-2.16, -1.08], spin: [-sway * motion, sway * motion], sizeOver: envelope, alphaOver: fade(0.13, 0.25),
      color: near ? ['accent', 'core', 'primary', 'accent'] : ['secondary', 'primary', 'secondary'],
      glow: near ? 0.55 : 0.18, close,
    });
  }
  fx.sprites({
    name: 'bubbles', sprite: 'ring', rate: 2.5 * fx.intensity, life: [1.35, 2],
    dir: 0, spread: 0, speed: [-width, width], drag: 1.5,
    gravity: -2.1 * motion, size: [0.062, 0.128], sizeOver: envelope,
    color: ['primary', 'accent', 'core'], alphaOver: fade(0.12, 0.24), glow: 0.28, close,
  });
  fx.sound('bubble' as Parameters<typeof fx.sound>[0], { loop: true, volume: 0.12 });
}

export default defineEffect({
  id: 'water.sinking-needles', title: 'Underwater needles drifting down', category: 'water',
  use: 'Centre this slow fall of glinting slivers in a submerged passage or below a disturbed surface.',
  find: {
    en: ['underwater needles drifting down', 'submerged sinking slivers', 'needle rain underwater', 'sharp drifting particles'],
    zh: ['水下针状物飘落', '水中下沉的细针', '水下漂浮碎屑'],
  },
  events: ['ambient.dust'], kind: 'motes', objects: [],
  timing: 'loop', duration: 4, release: 0.85, extent: 2.95, extentMax: 4.15,
  params: {
    count: { default: 10, min: 5, max: 18, about: 'How many needles enter the current each second.' },
    width: { default: 2.15, min: 1.1, max: 3, about: 'How widely the current fans out the sinking field.' },
    length: { default: 5.4, min: 2.8, max: 7.2, about: 'Length of each needle relative to its girth.' },
    sink: { default: 1, min: 0.56, max: 1.24, about: 'Weight pulling the slivers and fine sediment down.' },
    sway: { default: 0.63, min: 0.16, max: 1.15, about: 'How fast the needles tumble in the current.' },
    silt: { default: 13, min: 5, max: 34, about: 'Fine grains drifting through the gaps per second.' },
    haze: { default: 0.22, min: 0.09, max: 0.56, about: 'Strength of the diffuse light caught in suspended dust.' },
  },
  variants: {
    sandHaze: {
      about: 'Warm clouds of fine underwater sand drift above a disturbed bed.',
      colors: ['#d5ac65', '#9a7651', '#ffe3a1'], params: { silt: 34, haze: 0.54, sink: 0.61 },
      parts: { needles: { off: true }, splinters: { off: true } },
    },
    deepIce: {
      about: 'Sparse long blue spines turn very slowly under deep ice.',
      colors: ['#74cfff', '#4068b7', '#b1fff9'], params: { count: 6, length: 7, sway: 0.22, silt: 6 }, speed: 0.73,
    },
    kelp: {
      about: 'Short green splinters flutter in a narrow eddy among kelp.',
      colors: ['#81ce7a', '#287e73', '#dce878'], params: { width: 1.23, length: 3.4, sway: 1.12, count: 14 },
    },
    quiver: {
      about: 'Dense pale steel needles tremble in place, their tips flashing white glints with no sinking drift.',
      colors: ['#c9d9ee', '#4f6b8f', '#ffdd66'],
      gravity: 0, glow: 1.35, speed: 1.2,
      params: { count: 16, width: 2.8, length: 6.6, sink: 0.56, sway: 1.15, silt: 7, haze: 0.09 },
      parts: { veil: { off: true }, bubbles: { off: true } },
    },
  },
  build(fx) { drift(fx, false); },
  reduced(fx) { drift(fx, true); },
});
