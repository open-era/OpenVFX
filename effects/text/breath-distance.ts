import { defineEffect, ease, keys } from '../../core/index.ts';
import { breathBank } from '../../shapes/breath-bank.ts';

export default defineEffect({
  id: 'text.breath-distance',
  title: 'Distance digits in breath',
  category: 'text',
  kind: 'hud',
  objects: [],
  use: 'Place at a runner’s mouth facing right at a checkpoint and pass the distance as text; bare numbers read as metres.',
  find: {
    en: ['distance digits in breath', 'metres in an exhaled cloud', 'cold breath distance counter', 'running checkpoint readout', 'numbers in mist'],
    zh: ['呼气显示距离', '寒气中的米数', '跑步里程提示', '雾气数字'],
  },
  events: ['checkpoint', 'score.gain'],
  needs: ['text'],
  timing: 'once',
  duration: 1.8,
  center: [1.68, 0.35],
  extent: 2.35,
  extentMax: 3.25,
  params: {
    reach: { default: 2.05, min: 1.58, max: 2.55, about: 'How far the exhale carries the reading from the mouth.' },
    radius: { default: 1, min: 0.78, max: 1.23, about: 'Width and depth of the spreading breath cloud.' },
    curl: { default: 1, min: 0.35, max: 1.45, about: 'Turbulence along the edges and bend of the inlet streams.' },
    digitSize: { default: 0.74, min: 0.46, max: 0.91, about: 'Cap height of the distance before fitting a long reading.' },
    count: { default: 20, min: 8, max: 40, about: 'Number of condensation beads shed from the breath.' },
    reveal: { default: 0.28, min: 0.16, max: 0.5, about: 'Seconds the breath gathers before the digits condense.' },
    drift: { default: 0.57, min: 0.2, max: 0.95, about: 'Upward bend of the plume and its reading as it disperses.' },
  },
  variants: {
    sprint: { about: 'A quick narrow jet marks a split during a sprint.', speed: 1.38, params: { reach: 2.5, radius: 0.81, reveal: 0.17, drift: 0.25, count: 12 } },
    deepFreeze: { about: 'A thick blue exhale hangs in the air after a long climb.', colors: ['#87daff', '#4056ba', '#b2fff5'], speed: 0.8, params: { radius: 1.2, count: 38, curl: 1.4, drift: 0.87 } },
    lastMile: { about: 'A short amber breath carries a large finish distance without loose droplets.', colors: ['#ffb554', '#a3375c', '#ffe98f'], params: { reach: 1.68, digitSize: 0.77, reveal: 0.43 }, parts: { beads: { off: true } } },
  },
  build(fx) {
    const { reach, radius, curl, digitSize, count, reveal, drift } = fx.p as Record<'reach' | 'radius' | 'curl' | 'digitSize' | 'count' | 'reveal' | 'drift', number>;
    const k = Math.sqrt(fx.intensity);
    const r = radius * (0.75 + 0.25 * k);
    const flat = fx.look.solid > 0;
    const raw = fx.label.trim() || '42';
    const label = /^[+−-]?[\d.,]+$/.test(raw) ? `${raw} m` : raw;
    const span = Array.from(label).reduce((n, ch) => n + (ch === ' ' ? 0.36 : ch === 'm' ? 1.13 : /[+−\d.,-]/.test(ch) ? 0.74 : 1.44), 0);
    const height = Math.min(digitSize, (1.72 + 1.56 * r) / span) * (0.85 + 0.15 * k);
    const centre = (u: number): [number, number] => [
      reach * (0.1 + 0.81 * ease.outQuint(u) + 0.17 * u),
      drift * (0.34 * ease.outCubic(u) + 0.8 * u * u),
    ];
    const grow = keys([0, 0.06], [0.12, 0.58], [0.3, 0.96], [0.6, 1.04], [0.85, 1.1], [1, 0.8]);
    const life = 1.68;
    const phase = fx.rand.range(-0.65, 0.65);

    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'exhale', dur: 0.87, segments: 28,
        path: (s, u) => {
          const [x, y] = centre(u * 0.87 / life);
          const bend = Math.sin(s * 6.2 - u * 4.5 + side + phase) * 0.088 * curl;
          return [s * x, s * (y + bend + side * r * (0.08 + 0.21 * s))];
        },
        width: u => r * 0.32 * Math.sin(Math.PI * u),
        taper: s => (0.51 + s) * Math.sin(Math.PI * s),
        tail: u => ease.inCubic(u), color: side < 0 ? ['secondary', 'primary'] : ['primary', 'accent'],
        alpha: flat ? 1 : 0.6, glow: 0.18,
      });
    }
    fx.sprites({
      name: 'wisps', sprite: 'puff', count: 18 * fx.intensity, emit: 0.42, life: [0.76, 1.2],
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.065 * r }, tilt: phase * 0.14, dragZ: 2.35, flowZ: 0.32 * curl },
      dir: 0.04, spread: 0.61, speed: [1.7 * reach, 2.8 * reach], drag: 2.35, gravity: -1.5 * drift,
      size: [0.22 * r, 0.5 * r], sizeOver: keys([0, 0.1], [0.44, 0.94], [0.76, 1.1], [1, 0]),
      alpha: flat ? 0.85 : 0.5, alphaOver: keys([0, 0], [0.22, 1], [0.62, 0.86], [1, 0]),
      color: ['primary', 'secondary', 'accent'], spin: [-2, 2], glow: 0.18,
    });
    fx.volume({
      name: 'cloud', material: 'smoke', fallback: breathBank, dur: life, pos: centre,
      thickness: u => 0.38 + 0.24 * ease.outCubic(u), density: 1.12,
      turbulence: curl, flow: 0.24 + 0.44 * drift,
      size: [u => 1.97 * r * grow(u), u => 1.13 * r * grow(u)],
      alpha: keys([0, 0], [0.13, 1], [0.66, 1], [0.9, 0.54], [1, 0]),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05, p: { curl },
    });
    fx.sprites({
      name: 'beads', sprite: 'mote', at: 0.34, count: count * fx.intensity, emit: 0.54, life: [0.42, 0.82],
      from: { shape: 'ring', r: 0.52 * r, at: [reach, drift * 0.4] },
      flight: { from3d: { shape: 'sphere', at: [reach, drift * 0.4, 0], r: 0.68 * r }, dragZ: 1.1, flowZ: 0.15 * curl },
      speed: [0.36, 1.24], gravity: -1.1 * drift, drag: 1.1, size: [0.044 * r, 0.09 * r],
      sizeOver: keys([0, 0], [0.19, 1], [0.7, 0.72], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.65,
    });
    const readTime = 1.43 - reveal;
    const appear = keys([0, 0], [0.17, 1], [0.75, 1], [1, 0]);
    fx.text({
      name: 'digits', text: label, at: reveal, dur: readTime,
      pos: u => centre((reveal + readTime * u) / life),
      size: u => height * ease.out(appear(u)), color: 'core', alpha: flat ? 1 : appear,
    });
    fx.sound('whoosh', { volume: 0.28, pitch: 0.83 });
    fx.sound('sparkle', { at: reveal + 0.08, volume: 0.16, pitch: 1.3 });
  },
});
