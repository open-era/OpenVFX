import { clamp01, defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';

type Params = 'letterSize' | 'drop' | 'stagger' | 'drift' | 'count' | 'spread' | 'grain';

function draw(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const motion = calm ? 0.22 : 1;
  const flat = fx.look.solid > 0;
  const letters = Array.from(fx.label.trim() || 'DUST');
  const cells = letters.map(c => /[ilI .!]/.test(c) ? 0.63 : /[MW@]|[^ -~]/.test(c) ? 1.42 : 1.08);
  const width = cells.reduce((a, b) => a + b, 0);
  const size = p.letterSize * Math.min(1, 4.35 / width);
  const grain = p.grain * (fx.look.edge > 0.65 ? 1.48 : 1);
  const grains = fx.intensity * p.count * (fx.look.theme.pixel > 0 ? 0.68 : 1)
    / Math.max(3, letters.length);
  const distance = motion * p.drop;
  const arc = motion * p.drift;
  const speed = p.spread * (calm ? 0.4 : 1);
  let left = -width * size / 2;

  letters.forEach((text, i) => {
    const advance = size * cells[i]!;
    const x = left + advance / 2;
    left += advance;
    if (text === ' ') return;
    const phase = i / Math.max(1, letters.length - 1);
    const start = 0.32 + phase * p.stagger;
    const flight = 0.57;
    const land = start + flight;
    const at = phase * 0.09;
    const dur = land - at;
    const sway = fx.rand.range(0.75, 1.15) * (i % 2 === 0 ? 1 : -1);
    const path = (v: number): [number, number] => [
      x + arc * sway * Math.sin(v * Math.PI),
      distance * (0.47 - v * v) + arc * Math.sin(v * Math.PI) * 0.64,
    ];
    const travel = (u: number) => clamp01((u * dur + at - start) / flight);
    const pos = (u: number) => path(travel(u));
    const scale = (u: number) => size * ease.outCubic(clamp01(u * dur / 0.15))
      * (1 - ease.inCubic(clamp01((travel(u) - 0.62) / 0.38)));
    const rot = (u: number) => sway * arc * travel(u);
    const face = i % 2 === 0 ? 'primary' : 'accent';
    if (flat) {
      fx.shape(burst, {
        name: 'radiance', at, dur, pos, rot, size: u => scale(u) * 0.86,
        color: 'secondary', color2: face,
        p: { spikes: 8, inner: 0.61, jitter: 0.12, sharp: 2.2 },
      });
    } else {
      fx.shape(glow, {
        name: 'radiance', at, dur, pos, size: u => scale(u) * 1.22,
        color: 'secondary', color2: face, glow: 1, alpha: 0.72,
      });
    }
    if (!flat) fx.text({
      name: 'radiance', text, at, dur, rot, size: u => scale(u) * 1.06,
      pos: u => [pos(u)[0], pos(u)[1] - scale(u) * 0.085], color: 'secondary',
    });
    fx.text({ name: 'letters', at, dur, text, pos, size: scale, rot, color: face });

    // Shed grains from successive points on the travelling glyph. Once loose,
    // each grain responds independently to the game's wind and gravity.
    for (const v of [0.08, 0.32, 0.55, 0.74, 0.87]) {
      fx.sprites({
        name: 'trail', sprite: 'mote', at: start + flight * v, emit: 0.085,
        from: { shape: 'disc', r: 0.38 * size, at: path(v) },
        count: Math.max(1, Math.round(grains / 4)), life: [0.31, 0.54], gravity: 2.2 * motion,
        speed: [0.12 * speed, 0.45 * speed], size: [0.058 * grain, 0.12 * grain],
        sizeOver: fall(0.26), color: ['core', face, 'secondary'], glow: 0.8,
      });
    }
    const foot = path(1);
    fx.sprites({
      name: 'powder', at: land - 0.075, sprite: 'puff', count: Math.ceil(grains * 0.45),
      from: { shape: 'box', at: foot, w: 0.54 * size, h: 0.16 * size },
      speed: [0.4 * speed, 1.2 * speed], gravity: 1.4 * motion, drag: 3.5,
      life: [0.32, 0.61], color: [face, 'secondary'], alpha: flat ? 0.77 : 0.65,
      size: [0.14 * grain, 0.26 * grain], sizeOver: keys([0, 0.2], [0.32, 1], [1, 0]),
      spin: [-2, 2], alphaOver: fall(0.22),
    });
    fx.sprites({
      name: 'dust', sprite: 'mote', at: land - 0.07, emit: 0.1, count: Math.ceil(grains),
      from: { shape: 'disc', at: foot, r: 0.21 * size }, dir: Math.PI / 2, spread: 3.65,
      speed: [0.54 * speed, 1.77 * speed], gravity: 5.2 * motion, drag: 2,
      life: [0.38, 0.77], size: [0.054 * grain, 0.125 * grain], sizeOver: fall(0.16),
      color: ['core', 'accent', 'primary'], glow: 0.78,
    });
  });
  fx.sound('sparkle', { volume: 0.48, pitch: 1.18 });
  fx.sound('sweep', { at: 0.77, volume: 0.46, pitch: 0.82 });
}

export default defineEffect({
  id: 'text.letters-to-dust',
  title: 'Glowing letters dropping into dust',
  category: 'text',
  kind: 'grains',
  objects: [],
  use: 'Centre a short label over a scene as its glowing letters tumble in sequence and scatter into dust.',
  find: {
    en: ['glowing letters dropping into dust', 'falling text', 'word crumbles', 'letters dissolve into particles', 'text disintegration'],
    zh: ['发光字母落下化成灰尘', '文字下落', '文字粒子消散', '字母粉碎'],
  },
  needs: ['text'],
  events: ['level.complete', 'victory'],
  timing: 'once',
  duration: 2.32,
  extent: 3.1,
  extentMax: 4.1,
  params: {
    letterSize: { default: 1.14, min: 0.7, max: 1.36, about: 'Letter height before fitting the word into the frame.' },
    drop: { default: 2.32, min: -1.35, max: 3.15, about: 'Vertical travel in units, negative to float upward.' },
    stagger: { default: 0.42, min: 0.08, max: 0.57, about: 'Seconds between the first and last letters starting to move.' },
    drift: { default: 0.23, min: 0.04, max: 0.53, about: 'Sideways swing and tilt of each letter in flight.' },
    count: { default: 60, min: 24, max: 104, about: 'Grains scattered across the word on impact.' },
    spread: { default: 1.65, min: 0.82, max: 2.25, about: 'Speed of the spreading dust in units per second.' },
    grain: { default: 1, min: 0.58, max: 1.36, about: 'Scale of the powder clouds and individual grains.' },
  },
  variants: {
    floating: {
      about: 'Letters drift upward trailing luminous blue dust for a magical farewell.',
      colors: ['#71eaff', '#5358d5', '#f9d2ff'], speed: 0.74,
      params: { drop: -1.25, drift: 0.4, spread: 1.1, count: 70, grain: 0.76 }, parts: { powder: { off: true } },
    },
    promptRise: {
      about: 'A readable dialogue prompt stays almost upright as its letters break into fine rising dust.',
      colors: ['#f7fbff', '#6fc8ff', '#ffd9a0'], speed: 0.85, glow: 1.3,
      params: { letterSize: 1.2, drop: -1.32, stagger: 0.44, drift: 0.05, count: 96, spread: 1.15, grain: 0.82 },
    },
    cinders: {
      about: 'Amber lettering falls quickly and throws wide fans of hot embers.',
      colors: ['#ff943c', '#9e3043', '#ffdf70'], speed: 1.28,
      params: { stagger: 0.15, drop: 2.85, spread: 2.2, grain: 1.22 },
    },
    chalk: {
      about: 'A small pale inscription sinks into fine chalk powder.',
      colors: ['#d0fff1', '#497c92', '#fafde1'],
      params: { drop: 1.1, letterSize: 0.7, grain: 0.72, count: 94, drift: 0.05 },
    },
    liftOff: {
      about: 'Warm golden letters lift gently off the page, shedding fine glowing motes as they fade away.',
      colors: ['#ffe9a8', '#e89a36', '#fff8dc'], speed: 0.62, glow: 1.35,
      params: { drop: -1.35, drift: 0.18, stagger: 0.5, spread: 0.82, count: 46, grain: 0.68, letterSize: 1.06 },
      parts: { powder: { off: true }, dust: { off: true }, radiance: { size: 0.92, opacity: 0.88 } },
    },
    inkFloat: {
      about: 'Deep blue ink numbers lift free of the page and float upward, trailing thin wet blots of ink.',
      colors: ['#4560e0', '#1b2466', '#c4dcff'],
      speed: 0.82, glow: 0.6,
      params: { drop: -1.35, drift: 0.17, stagger: 0.36, spread: 0.95, count: 60, grain: 0.8, letterSize: 1.12 },
      parts: { powder: { off: true }, dust: { off: true }, radiance: { size: 0.82, opacity: 0.66 } },
    },
    sparkGather: {
      about: 'Played backwards, bright firework sparks and dust gather upward into glowing readable lettering before lifting away.',
      reverse: true, speed: 0.82, glow: 1.5,
      colors: ['#ffd45c', '#ff5fa8', '#8ff0ff'],
      params: { letterSize: 1.28, drop: 2.15, stagger: 0.08, drift: 0.1, count: 100, spread: 2.05, grain: 0.82 },
      parts: { radiance: { size: 1.08, opacity: 0.95 } },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
