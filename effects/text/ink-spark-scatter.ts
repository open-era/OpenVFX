import { defineEffect, ease, keys } from '../../core/index.ts';

export default defineEffect({
  id: 'text.ink-spark-scatter',
  title: 'Ink text spark scatter',
  category: 'text',
  use: 'Play at the centre of a critical hit callout to stamp a word across wet brush ink and scatter sparks from its edges.',
  find: {
    en: ['ink text sparks scattering', 'ink splash lettering', 'brush stroke critical hit', 'calligraphy spark spray', 'splattered word'],
    zh: ['水墨文字火花飞散', '泼墨字效', '毛笔暴击字', '墨滴飞溅', '书法火星'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.35, extent: 3.45, extentMax: 4.6,
  kind: 'glyph', objects: [], needs: ['text'],
  params: {
    size: { default: 1.16, min: 0.82, max: 1.48, about: 'Letter height before fitting long labels to the stroke.' },
    width: { default: 2.42, min: 1.85, max: 3.05, about: 'Half the reach of the loaded brush in units.' },
    pressure: { default: 1.15, min: 0.76, max: 1.56, about: 'Thickness of the wet stroke and spacing of its bristles.' },
    tilt: { default: 0.12, min: -0.18, max: 0.28, about: 'Slope of the brush and lettering in radians.' },
    count: { default: 38, min: 14, max: 72, about: 'Number of hot sparks tossed off the lettering.' },
    speed: { default: 8, min: 4.5, max: 11, about: 'Launch speed of sparks and ink beads in units per second.' },
    drops: { default: 21, min: 8, max: 40, about: 'Wet flecks that separate from the loaded brush.' },
    hold: { default: 0.63, min: 0.32, max: 0.78, about: 'Seconds the word stays legible between the stamp and withdrawal.' },
  },
  variants: {
    vermilion: {
      about: 'A red seal with thick lacquer, pale lettering and a short golden spray.',
      colors: ['#ea3621', '#8b1421', '#ffbf48', '#fff4ce'],
      params: { pressure: 1.52, speed: 5, drops: 34, tilt: -0.09 },
    },
    dryBrush: {
      about: 'A quick, narrow blue ink flick with few droplets and scattered silver tips.',
      colors: ['#375880', '#172038', '#81ccff', '#e4f7ff'],
      params: { pressure: 0.8, width: 2.9, drops: 8, hold: 0.36, count: 17 },
    },
    firework: {
      about: 'A steep violet flourish throws a dense fan of fast pink sparks for a finisher.',
      colors: ['#b352ff', '#461583', '#ff6ba7', '#fff6e8'],
      params: { tilt: 0.26, count: 70, speed: 10.6, size: 1.4, hold: 0.74 },
    },
    brushGrade: {
      about: 'A slow, thick red grading brush swipe carries a large lone letter grade and holds it long with only a few sparks.',
      colors: ['#e22a1c', '#6a130f', '#ffb24d', '#fff5df'],
      speed: 0.6,
      params: { pressure: 1.56, width: 2.85, size: 1.48, tilt: 0.06, count: 14, drops: 8, speed: 4.5, hold: 0.78 },
    },
  },
  build(fx) {
    const { size, width, pressure, tilt, count, speed, drops, hold } = fx.p as Record<
      'size' | 'width' | 'pressure' | 'tilt' | 'count' | 'speed' | 'drops' | 'hold', number>;
    const label = fx.label || 'INK';
    const units = Array.from(label).reduce((n, ch) => n + (ch.charCodeAt(0) > 255 ? 1.2 : /[0-9]/.test(ch) ? 0.69 : 0.88), 0);
    const cap = Math.min(size, 1.65 * width / Math.max(1, units));
    const duration = hold + 0.44;
    const c = Math.cos(tilt), s = Math.sin(tilt);
    const point = (x: number, y: number): readonly [number, number] => [x * c - y * s, y * c + x * s];
    const close = (duration - 0.26) / duration;
    const head = (u: number) => ease.outCubic(Math.min(1, u * duration / 0.22));
    const tail = (u: number) => u < close ? 0 : ease.inOut((u - close) / (1 - close));
    const weight = keys([0, 0.28], [0.13, 1.06], [0.26, 1], [close, 1], [1, 0]);
    const sparkScale = fx.look.solid > 0 ? 1 : 1.55;
    const phase = fx.rand.range(0, 6.28);

    // A loaded brush splits into distinct tines as the pressure comes off the tip.
    for (let i = 0; i < 9; i++) {
      const mid = i === 0;
      const side = i % 2 ? -1 : 1;
      const offset = mid ? 0 : side * (0.31 + 0.042 * i);
      const start = mid ? -0.96 : fx.rand.range(-1.08, -0.57);
      const end = mid ? 0.93 : fx.rand.range(0.63, 1.13);
      const bow = fx.rand.range(0.08, 0.25);
      const thick = mid ? 1 : fx.rand.range(0.075, 0.19);
      fx.ribbon({
        name: mid ? 'ink' : 'bristles', dur: duration, head, tail, segments: 32,
        path: (t, u) => point(width * (start + (end - start) * t),
          pressure * (offset * weight(u) * (1 - 0.55 * t * t) + bow * t * (t - 1) + 0.11 * t ** 5)),
        width: u => thick * pressure * weight(u),
        taper: t => (0.9 + 0.15 * Math.sin(4.7 * t) + (mid ? 0.055 : 0.36) * Math.sin(41 * t + phase + i))
          * Math.min(1, 0.35 + 10 * t) * (1 - t ** (mid ? 5 : 3)),
        color: mid ? ['primary', 'secondary', 'secondary', 'primary'] : i % 3 ? 'primary' : 'accent', glow: 0,
      });
    }

    // Separate wet beads from the faster luminous streaks, keeping the word on top.
    for (const side of [-1, 1]) {
      const dir = tilt + side * Math.PI / 2;
      const from = { shape: 'line' as const, from: point(-0.68 * width, side * pressure * 0.3),
        to: point(0.68 * width, side * pressure * 0.3) };
      fx.sprites({
        name: 'droplets', sprite: 'mote', from, at: 0.055, emit: 0.13, count: drops * 0.5 * fx.intensity,
        dir, spread: 2.65, speed: [speed * 0.26, speed * 0.71], gravity: 4, drag: 4.5,
        size: [0.052, 0.155], sizeOver: keys([0, 0.5], [0.13, 1], [0.5, 0.86], [1, 0]),
        life: [0.46, 0.85], color: ['primary', 'secondary'], glow: 0,
      });
      fx.sprites({
        name: 'sparks', sprite: 'spark', from, at: 0.1, emit: 0.16, count: count * 0.5 * fx.intensity,
        dir, spread: 2.36, speed: [speed * 0.62, speed * 1.15], drag: 4.4, gravity: 2.6,
        life: [0.36, 0.77], size: [0.045 * sparkScale, 0.096 * sparkScale], velocityStretch: { amount: 0.74, max: 5 },
        sizeOver: keys([0, 0.65], [0.12, 1], [0.48, 0.8], [1, 0]), color: ['core', 'accent', 'primary'], glow: 0.78,
      });
    }
    const stamp = keys([0, 0], [0.11, 1.12], [0.21, 1], [1 - 0.26 / (duration - 0.08), 1], [0.97, 0], [1, 0]);
    fx.text({ name: 'word', text: label, at: 0.08, dur: duration - 0.08, rot: tilt,
      pos: u => point(width * 0.78 * tail((0.08 + u * (duration - 0.08)) / duration), 0),
      size: u => cap * stamp(u), color: fx.recoloured('word', true) ? 'primary' : 'core' });
    fx.sound('sweep', { volume: 0.52, pitch: 1.28 });
    fx.sound('hit', { at: 0.1, volume: 0.45, pitch: 1.45 });
  },
});
