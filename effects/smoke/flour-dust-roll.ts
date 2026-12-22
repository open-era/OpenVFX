import { defineEffect, ease, keys } from '../../core/index.ts';
import { flourBoard, flourRoll } from '../../shapes/flour-roll.ts';

type Controls = 'travel' | 'height' | 'width' | 'curl' | 'count' | 'grain' | 'depth' | 'pace';

export default defineEffect({
  id: 'smoke.flour-dust-roll',
  title: 'Flour dust rolling across a table',
  category: 'smoke',
  use: 'Place at the middle of a worktop when a slap of dough sends flour rolling from left to right.',
  find: {
    en: ['flour dust rolls across table', 'flour cloud rolling over a worktop', 'kneading board flour puff', 'baking powder billows sideways', 'low drifting flour dust'],
    zh: ['面粉尘滚过桌面', '面粉沿案板翻滚', '揉面扬起粉尘', '面粉云横扫台面'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.75, extent: 2.4, extentMax: 3.05, center: [0, 0.38],
  kind: 'vapour', objects: ['table'],
  params: {
    travel: { default: 3.1, min: 2.2, max: 3.95, about: 'Distance the powder front rolls along the table.' },
    height: { default: 0.76, min: 0.49, max: 1.03, about: 'Height of the rolling crest above the flour line.' },
    width: { default: 0.94, min: 0.71, max: 1.2, about: 'Half width of the billowing folds.' },
    curl: { default: 5.7, min: 2, max: 9, about: 'Turn of the flour inside the leading fold in radians.' },
    count: { default: 92, min: 36, max: 155, about: 'Number of suspended flour grains along the sweep.' },
    grain: { default: 0.035, min: 0.021, max: 0.055, about: 'Size of the loose flour flecks.' },
    depth: { default: 0.28, min: 0.17, max: 0.42, about: 'Apparent depth of the tabletop and scattered dusting.' },
    pace: { default: 1.3, min: 1.06, max: 1.44, about: 'Seconds for the leading cloud to cross and disperse.' },
  },
  variants: {
    lightDusting: { about: 'A quick low sweep of fine flour across a clean board.', speed: 1.23, params: { height: 0.5, count: 48, grain: 0.025, width: 0.76 } },
    doughSlap: { about: 'A thick high curl for a heavy lump of dough thrown down.', params: { height: 1.02, width: 1.16, curl: 8.7, count: 148, grain: 0.046 }, colors: ['#eadcc0', '#94634b', '#fff2da', '#fffdf3'] },
    crossDraft: { about: 'A long shallow drift over an existing kitchen counter.', parts: { table: { off: true } }, params: { travel: 3.94, pace: 1.43, curl: 2.5, height: 0.58 } },
    cobbleSettle: {
      about: 'A slow low veil of fine stone-grey flour drifts and settles over an existing paved floor.',
      colors: ['#c9cdc6', '#5b605a', '#a9b0a6', '#f7f8f3'],
      speed: 0.55,
      scale: 1.18,
      intensity: 1.12,
      gravity: 1.65,
      params: { travel: 2.3, height: 0.49, width: 1.2, curl: 2, count: 155, grain: 0.022, depth: 0.42, pace: 1.44 },
      parts: { table: { off: true } },
    },
  },
  build(fx) {
    const { travel, height, width, curl, count, grain, depth, pace } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const distance = travel * (fx.reduced ? 0.48 : 1);
    const turn = curl * (fx.reduced ? 0.22 : 1);
    const front = (u: number) => distance * (ease.out(Math.min(1, u)) - 0.5);
    const board = keys([0, 1], [0.69, 1], [0.89, 0], [1, 0]);
    fx.shape(flourBoard, {
      name: 'table', dur: fx.duration, pos: [0, -0.15 * depth],
      size: [1.22 * (0.5 * travel + 0.8), u => depth * board(u) ** 1.65],
      color: 'core', color2: 'primary', color3: 'secondary', material: 'earth', glow: 0,
    });

    // Broken parallel swipes lie on the board, uncovered just behind the leading fold.
    for (let i = 0; i < 5; i++) {
      const y = depth * fx.rand.range(-0.32, 0.43);
      const start = fx.rand.range(0.01, 0.19);
      const length = fx.rand.range(0.51, 0.81);
      const phase = fx.rand.angle();
      fx.ribbon({
        name: 'dusting', at: 0.035 + start * pace * 0.55, dur: 1.32, space: 'ground',
        path: s => [distance * (start + length * s - 0.5), y + 0.017 * Math.sin(phase + s * 7)],
        head: u => ease.out(Math.min(1, u * 1.39 / pace)), tail: u => Math.max(0, (u - 0.49) / 0.51) ** 2,
        width: u => grain * 2.08 * k * (1 - u ** 4), taper: s => Math.sin(Math.PI * s) * (0.7 + 0.3 * Math.sin(phase + 31 * s)),
        color: ['primary', 'accent', 'core'], material: 'steam', glow: 0,
      });
    }

    // A sheared bank: rear folds lose momentum sooner and break up behind the rolling nose.
    for (const i of [2, 1, 0]) {
      const scale = (1 - i * 0.2) * fx.rand.range(0.95, 1.05) * k;
      const rise = keys([0, 0.24], [0.16, 0.82], [0.36, 1], [0.63, 0.9], [0.82, 0.7], [1, 0.42]);
      const h = (u: number) => height * scale * rise(u);
      fx.shape(flourRoll, {
        name: i === 0 ? 'crest' : 'wake', at: 0.055 * i, dur: pace * (1 - i * 0.05),
        pos: u => [front(u) - distance * i * 0.17 * ease.out(u), (0.73 - 0.64 * u ** 4) * h(u)],
        size: [u => width * scale * (0.4 + 0.68 * ease.outCubic(u)), h],
        color: 'core', color2: i === 1 ? 'primary' : 'accent', color3: i === 0 ? 'primary' : 'secondary', material: 'steam',
        p: { phase: fx.rand.range(0, 8), turn: u => turn * (1 - 0.12 * i) * ease.out(u), fray: u => Math.max(0, (u - 0.48) / 0.52) ** 1.6 },
        alpha: u => 1 - u ** 5, glow: 0,
      });
    }

    // Locally launched grains leave the lip in small handfuls rather than rising from a single point.
    for (let i = 0; i < 7; i++) {
      const t = 0.02 + i * 0.105;
      const size = k * grain / Math.sqrt(fx.look.chunk);
      const speed = distance * (1 - t) / pace;
      fx.sprites({
        name: 'flour', at: t * pace, emit: 0.098, count: count * fx.intensity / 7,
        sprite: 'mote', from: { shape: 'box', at: [front(t), height * 0.47 * k], w: width * 0.65, h: height * 0.82 * k },
        dir: 0.48, spread: 1.25, speed: [0.36 * speed, 1.52 * speed], drag: 2.5, gravity: 3.8 * k,
        size: [size * 0.49, size * 1.53], life: [0.21, 0.56 - 0.24 * t], sizeOver: u => 1 - u * u,
        color: ['core', 'accent', 'primary'], glow: 0,
      });
    }
    fx.sound('hit', { volume: 0.23, pitch: 0.8 });
  },
});
