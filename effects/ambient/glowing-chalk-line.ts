import { defineEffect, keys, fall } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/types.ts';
import { disc } from '../../shapes/basic.ts';
import { chalkIncline } from '../../shapes/chalk-incline.ts';

// One cursive stroke: close the bowl, loop under the baseline and join the o.
const writing: Vec2[] = [
  [-0.13, 0.18], [-0.29, 0.3], [-0.52, 0.25], [-0.66, 0.04], [-0.63, -0.12],
  [-0.45, -0.14], [-0.24, 0.02], [-0.1, 0.26], [-0.2, -0.12], [-0.34, -0.49],
  [-0.53, -0.6], [-0.62, -0.49], [-0.43, -0.31], [-0.08, -0.14], [0.12, 0.04],
  [0.33, 0.29], [0.51, 0.24], [0.53, 0.04], [0.38, -0.13], [0.18, -0.15],
  [0.12, 0.03], [0.25, 0.24], [0.4, 0.29], [0.53, 0.16], [0.67, 0.12], [0.81, 0.22],
];

function pen(s: number): Vec2 {
  const u = s * (writing.length - 1);
  const i = Math.min(writing.length - 2, Math.floor(u));
  const t = u - i;
  const a = writing[Math.max(0, i - 1)]!, b = writing[i]!, c = writing[i + 1]!;
  const d = writing[Math.min(i + 2, writing.length - 1)]!;
  function axis(j: 0 | 1) {
    const v = c[j] - b[j], m = (c[j] - a[j]) / 2, n = (d[j] - b[j]) / 2;
    return b[j] + t * (m + t * (3 * v - 2 * m - n + t * (m + n - 2 * v)));
  }
  return [axis(0), axis(1) + 0.1];
}

const duration = 2.4;
function draw(fx: Fx, calm: boolean) {
  const { length, slope, width, depth, dust, drawTime, script, bloom } = fx.p as Record<'length' | 'slope' | 'width' | 'depth' | 'dust' | 'drawTime' | 'script' | 'bloom', number>;
  const k = Math.sqrt(fx.intensity), span = length * k / 2;
  const flat = fx.look.solid > 0, cursive = script >= 0.5;
  const phase = fx.rand.angle();
  const deck = cursive ? 0.4 + 0.6 * depth : depth;
  const rise = cursive ? slope * 0.5 : slope;
  const travel = drawTime / duration;
  const head = (u: number) => {
    if (calm) return 1;
    const t = Math.max(0, Math.min(1, (u - 0.04) / travel));
    return t + 0.052 * Math.sin(2 * Math.PI * t);
  };
  // Keep the ramp deck and chalk stroke aligned in depth: upright layers build deck thickness,
  // while the cursive trace sweeps across z when the ramp is hidden.
  const deckFront = 0.28 * k;
  function path(s: number, offset = 0, zExtra = 0): Vec3 {
    const [x, y] = cursive ? pen(s) : [1.58 * s - 0.79, 0];
    const rough = 0.11 * Math.sin(39 * s + phase) + 0.07 * Math.sin(121 * s - phase);
    const lift = cursive ? (y + 0.04) * deck * 1.07 : 0;
    const along = x + lift * 0.14 / deck;
    const z = cursive ? 0.34 * span * x + 0.24 * span * y : deckFront - 0.04 * k * (s - 0.5);
    return [along * span, span * (rise * along + lift) + width * k * (rough + offset) * (cursive ? 1.4 : 1), z + zExtra];
  }
  const press = keys([0, 0], [0.04, 0], [0.09, 1], [0.68, 1], [0.81, 0.76], [0.89, 0]);
  const open = keys([0, 0], [0.04, 1], [0.89, 1], [0.965, 0]);
  const rampOpen = (u: number): number => open(u * 0.965);
  for (const [z, yShift] of [[-0.42 * k, 0.055 * deck * span], [-0.08 * k, 0.028 * deck * span]] as const) {
    fx.shape(chalkIncline, {
      name: 'ramp', dur: duration * 0.965, pos: [0, yShift, z], facing: 'upright', size: span,
      color: 'secondary', color2: 'secondary', color3: 'primary',
      glow: 0, p: { rise, depth: deck, open: rampOpen },
    });
  }
  fx.shape(chalkIncline, {
    name: 'ramp', dur: duration * 0.965, pos: [0, 0, 0.24 * k], facing: 'upright', size: span,
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: 0, p: { rise, depth: deck, open: rampOpen },
  });
  const weight = (s: number) => 0.92 + 0.18 * Math.sin(27 * s + phase) + 0.16 * Math.sin(153 * s - phase);
  const steps = cursive ? 84 : 72;
  const stroke = { dur: duration * 0.89, head: (u: number) => head(u * 0.89), segments: steps };
  const pressure = (u: number) => press(u * 0.89);
  fx.ribbon({
    name: 'radiance', ...stroke, path: s => path(s, 0, -0.015 * k),
    width: u => width * k * bloom * (flat ? 1.6 : 3.9) * pressure(u),
    color: ['secondary', 'primary', 'secondary'], glow: 1, alpha: flat ? 1 : 0.32,
  });
  fx.ribbon({
    name: 'chalk', ...stroke, path: s => path(s, 0, 0.01 * k), taper: weight,
    width: u => width * k * pressure(u), color: ['primary', 'accent', 'primary'], glow: 0.45,
  });
  // Parallel dry streaks skip over the grain instead of moving with the tip.
  for (const side of [-1, 0, 1]) {
    const seed = fx.rand.angle();
    fx.ribbon({
      name: 'grain', ...stroke, color: side === 1 ? 'accent' : 'core', glow: 0.65,
      path: s => path(s, side * 0.46 + 0.09 * Math.sin(s * 87 + seed), (0.025 + side * 0.015) * k),
      taper: s => Math.max(0, 0.64 + 0.49 * Math.sin(s * 165 + seed) + 0.35 * Math.sin(71 * s + phase)),
      width: u => width * k * (side ? 0.26 : 0.56) * pressure(u),
    });
  }
  const tip = keys([0, 0], [0.04, 0], [0.09, 1], [0.04 + travel, 1], [0.14 + travel, 0]);
  fx.shape(disc, {
    name: 'tip', dur: duration, pos: u => path(head(u), 0, 0.05 * k), facing: 'upright', size: u => width * k * tip(u) * (calm ? 1.2 : 2.2),
    color: 'primary', color2: 'core', glow: 0.9, p: { radius: 0.39, hole: -0.1, bloom: 1 },
  });
  for (let i = 0; i < 12; i++) {
    const t = (i + 0.5) / 12;
    const start = 0.04 + travel * t;
    const pt = path(calm ? t : head(start), 0, 0.04 * k);
    fx.sprites({
      name: 'powder', sprite: 'mote', at: duration * start, from: { shape: 'point', at: [pt[0], pt[1]] },
      count: dust * fx.intensity / 12, life: [0.19, 0.44], dir: Math.PI / 2 + slope, spread: 1.45,
      speed: calm ? [0.06, 0.18] : [0.8, 2.25], drag: 1.7, gravity: calm ? 0.25 : 2.8,
      size: [0.035 * k, 0.082 * k], sizeOver: fall(0.18), color: ['core', 'accent', 'primary'], glow: 0.72,
      depthOffset: (p) => pt[2] + (p.r[3] - 0.5) * 0.7 * k,
    });
  }
  fx.sound('sweep', { at: 0.09, volume: 0.33, pitch: 1.4 / drawTime });
  fx.sound('whoosh', { at: 0.096 + drawTime, volume: 0.15, pitch: 1.65 });
}

export default defineEffect({
  id: 'ambient.glowing-chalk-line',
  title: 'Glowing chalk line on a ramp',
  category: 'ambient',
  use: 'Place at the middle of an incline to draw a luminous chalk guide up the ramp before a jump.',
  find: {
    en: ['glowing chalk line on ramp', 'luminous chalk streak', 'draw jump guide', 'powdery slope marking'],
    zh: ['斜坡上的发光粉笔线', '粉笔划痕', '跳台引导线', '夜光粉笔轨迹'],
  },
  events: ['level.start', 'checkpoint', 'ui.ready'],
  timing: 'once', duration, extent: 2.35, extentMax: 3,
  kind: 'trace', objects: ['ramp'],
  params: {
    length: { default: 4.2, min: 3.2, max: 5.4, about: 'Width of the ramp and the chalk run in game units.' },
    slope: { default: 0.4, min: 0, max: 0.65, about: 'Rise per unit across the deck, with 0 for level ground.' },
    width: { default: 0.16, min: 0.08, max: 0.21, about: 'Thickness of the chalk pressed against the surface.' },
    depth: { default: 0.27, min: 0.18, max: 0.33, about: 'Projected depth of the ramp deck and its striped lip.' },
    dust: { default: 48, min: 12, max: 108, about: 'Number of loose chalk grains kicked up by the stroke.' },
    drawTime: { default: 1.08, min: 0.58, max: 1.43, about: 'Seconds the chalk takes to reach the end.' },
    bloom: { default: 1, min: 0.72, max: 1.7, about: 'Width of the light cast around the chalk.' },
    script: { default: 0, min: 0, max: 1, about: 'Use a straight guide below 0.5 or a cursive go mark above it.' },
  },
  variants: {
    nightWriting: {
      about: 'Write a glowing mint green cursive go in the dark, with a curl of loose chalk.',
      colors: ['#56ffd7', '#137b88', '#b5ff95'], params: { script: 1, slope: 0, drawTime: 1.39, width: 0.11 },
      parts: { ramp: { off: true } },
    },
    launch: {
      about: 'A short hot orange stroke marks a steep takeoff with a heavy spray of powder.',
      colors: ['#ff914b', '#8f2958', '#ffe55b'], params: { slope: 0.63, width: 0.19, drawTime: 0.61, dust: 96, length: 3.5 },
    },
    finishLine: {
      about: 'Lay a broad violet chalk stripe across a level finish deck.',
      colors: ['#c08fff', '#5126ae', '#ff83ce'], params: { slope: 0, depth: 0.32, width: 0.2, dust: 24, bloom: 1.42 },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
