import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Param = 'count' | 'span' | 'drift' | 'length' | 'curl' | 'width' | 'spray' | 'burst';

const build = (calm: boolean) => (fx: Fx<Param>) => {
  const { count, span, drift, length, curl, width, spray, burst } = fx.p as Record<Param, number>;
  const flat = fx.look.solid > 0;
  const weight = Math.sqrt(fx.intensity);
  const reach = span / 2 + drift / 2;
  const bend = curl * (calm ? 0.45 : 1);
  const phase = fx.rand.range(-0.45, 0.45);

  // The leading edge scoops down, then rolls up and back over itself.
  for (let i = 0; i < (calm ? 2 : 3); ++i) {
    const y = 1.18 - i * 1.01 + fx.rand.range(-0.12, 0.12);
    const r = bend * (i === 1 ? 1 : 0.62);
    const sign = i === 2 ? -1 : 1;
    const end = reach * (i === 1 ? 0.81 : fx.rand.range(0.4, 0.68));
    const start = -reach * fx.rand.range(0.83, 1);
    const w = width * weight * (i === 1 ? 1.48 : 1.04);
    fx.ribbon({
      name: 'gust', at: i * 0.087, dur: 0.42 + burst * 0.42,
      path(s, u) {
        const t = Math.min(1, s / 0.7);
        const angle = Math.max(0, s - 0.7) * 18;
        const sweep = calm ? 0 : 0.38 * (u - 0.5);
        const dip = Math.sin(Math.PI * t) ** 2 * (0.41 + 0.18 * Math.cos(5 * t + phase + u * 3));
        return [start + (end - start) * t + sweep + r * Math.sin(angle),
          y + sign * (r * (1 - Math.cos(angle)) - dip) - 0.24 * t];
      },
      head: calm ? 1 : ramp(0, 1, ease.outCubic),
      tail: calm ? 0 : keys([0, 0], [0.21, 0], [0.77, 0.78], [1, 1]),
      width: keys([0, 0], [0.18, w], [0.58, w * 0.85], [1, 0]),
      taper: s => Math.sin(Math.PI * s) ** 0.58, segments: 44,
      color: ['secondary', 'accent', 'primary'], glow: 0.38,
    });
  }

  // A moving curtain rather than a continuous emitter. Each lane empties
  // into its own patch of spray one flight time after the front reaches it.
  const flight = calm ? 0.46 : 0.34;
  const height = calm ? 2.6 : 4.1;
  const push = drift * (calm ? 0.52 : 1);
  const vx = push / flight;
  const vy = -0.68 * height / flight * fx.look.gravity;
  const lanes = 5;
  for (let i = 0; i < lanes; ++i) {
    const x = span * ((i + 0.5) / lanes - 0.5);
    const at = 0.035 + (calm ? 0 : i * 0.044) + fx.rand.range(0, 0.025);
    const emit = burst * (i === 2 ? 1 : 0.84);
    for (const near of [false, true]) {
      const size = (near ? 0.092 : 0.067) * (fx.look.theme.pixel > 0 ? 0.48 : flat ? 0.85 : 1) * Math.sqrt(weight);
      fx.sprites({
        name: near ? 'rain' : 'fineRain', sprite: 'spark', at: at + (near ? 0.046 : 0),
        count: count * fx.intensity * (near ? 0.42 : 0.58) / lanes, emit, life: flight,
        from: { shape: 'box', w: span * 1.22 / lanes, h: 0.28, at: [x - push / 2, height / 2] },
        dir: Math.atan2(vy, vx), spread: 0.055, speed: Math.hypot(vx, vy),
        gravity: 0.64 * height / (flight * flight),
        size: [size * 0.78, size * 1.2], aspect: [length * 0.7, length * 1.15],
        sizeOver: keys([0, 0], [0.14, 0.86], [0.77, 1], [1, 0]),
        color: near ? ['primary', 'core', 'primary'] : ['secondary', 'secondary', 'primary'],
        alpha: near || flat ? 1 : 0.78, glow: near ? 0.48 : 0.22,
      });
    }
    fx.sprites({
      name: 'spray', sprite: 'mote', at: at + flight - 0.023, emit,
      count: spray * fx.intensity / lanes, life: [0.14, 0.26],
      from: { shape: 'box', w: span / lanes, h: 0.19, at: [x + push / 2, -height / 2] },
      dir: 1.19, spread: 0.93, speed: [2.8, 5.9], gravity: 38,
      size: [0.058, 0.11], sizeOver: fade(0.08, 0.67), color: ['primary', 'accent', 'secondary'], glow: 0.32,
    });
    fx.sprites({
      name: 'spray', sprite: 'spark', at: at + flight, emit: emit * 0.9,
      count: spray * fx.intensity * 0.6 / lanes, life: [0.12, 0.19],
      from: { shape: 'point', at: [x + push / 2, -height / 2] },
      dir: 1.32, spread: 1.16, speed: [2.7, 5], gravity: 32,
      size: [0.045, 0.076], aspect: [2.3, 3.5], sizeOver: fade(0.09, 0.87), color: ['accent', 'primary'], glow: 0.4,
    });
  }
  fx.sound('whoosh', { volume: 0.66, pitch: 0.91 });
  fx.sound('rain', { at: 0.09, volume: 0.74 });
};

export default defineEffect({
  id: 'weather.rain-squall', title: 'Rain squall', category: 'weather',
  use: 'Center on an exposed patch of ground as a sudden gust drives a sheet of rain across it and kicks up spray.',
  find: {
    en: ['sudden wind and rain burst', 'rain squall', 'gust of sideways rain', 'short wind-driven downpour', 'driving rain shower'],
    zh: ['突发风雨', '狂风骤雨', '一阵斜雨', '疾风暴雨', '短时强降雨'],
  },
  events: ['spell.cast'], timing: 'once', duration: 1.26,
  extent: 4.25, extentMax: 5.65, kind: 'drops', objects: [],
  params: {
    count: { default: 112, min: 60, max: 190, about: 'Number of drops carried by the squall.' },
    span: { default: 4.6, min: 3, max: 6, about: 'Width of the rain curtain before the wind pushes it.' },
    drift: { default: 2.9, min: 1.3, max: 4.2, about: 'Horizontal travel of a drop during its fall.' },
    length: { default: 8, min: 4, max: 11, about: 'Length of the rain streaks relative to their thickness.' },
    curl: { default: 0.38, min: 0.17, max: 0.63, about: 'Radius of the rolling tips of the gust.' },
    width: { default: 0.14, min: 0.08, max: 0.24, about: 'Thickness of the main wind stroke.' },
    spray: { default: 54, min: 20, max: 100, about: 'Number of beads that scatter on landing.' },
    burst: { default: 0.35, min: 0.18, max: 0.47, about: 'Seconds of rainfall at the center of the passing front.' },
  },
  variants: {
    crosswind: { about: 'A fast crosswind drives long rain streaks almost sideways.', speed: 1.25, params: { drift: 4.2, length: 11, width: 0.21, burst: 0.21 } },
    sunShower: { about: 'Golden gusts push a curtain of blue drops through the sunlight.', colors: ['#22a1c7', '#355bbb', '#efa325'], params: { count: 102, drift: 1.5, length: 7, spray: 42, width: 0.19, curl: 0.5 }, speed: 0.84 },
    deluge: { about: 'A broad wall of blue rain lands in a dense burst of spray.', colors: ['#5bdcff', '#4968cd', '#92fbed'], params: { count: 186, span: 5.8, spray: 94, burst: 0.46, curl: 0.55 } },
    waterSquall: {
      about: 'A sea-green squall sweeps low across open water, breaking into a wide field of bright foam ripples where the rain lands.',
      colors: ['#63ead8', '#0f6f8f', '#d9fff7'],
      params: { count: 176, span: 5.9, drift: 4.1, length: 9.5, curl: 0.17, width: 0.11, spray: 100, burst: 0.46 },
      parts: { spray: { size: 1.9, glow: 0.7 } },
      speed: 0.95,
    },
  },
  build: build(false), reduced: build(true),
});
