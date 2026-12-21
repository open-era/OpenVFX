import { defineEffect, ease, fall, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { chalkCircle, chalkEcho, chalkHalo } from '../../shapes/ambient-chalk-ring-glow.ts';

const DUR = 2.4;
const LEAD = 0.08;
const START = 0.68;
// The ring sits at 0.62 of the shape's half-size.
const HALF = 1 / 0.62;
type Params =
  | 'radius' | 'width' | 'grain' | 'write' | 'hold' | 'bloom' | 'crumbs' | 'motes';

export default defineEffect({
  id: 'ambient.chalk-ring-glow',
  title: 'Chalk ring glows when complete',
  category: 'ambient',
  use: 'Place at the centre of a chalk floor circle when the last stroke closes it and the whole mark lights up.',
  find: {
    en: ['chalk ring glows when complete', 'chalk circle lights up when closed', 'floor chalk seal glows', 'drawn chalk circle ignites', 'chalk ward lights up', 'chalk ring completes'],
    zh: ['粉笔圈画完发光', '粉笔圆环闭合亮起', '地面粉笔阵完成', '粉笔封印亮起', '画完粉笔圈'],
  },
  events: ['spell.cast', 'checkpoint', 'ui.ready'],
  timing: 'once', duration: DUR,
  extent: 2.45, extentMax: 3.25,
  kind: 'trace', objects: [],
  params: {
    radius: { default: 1.5, min: 1, max: 2, about: 'Radius of the chalk circle in floor units.' },
    width: { default: 0.15, min: 0.09, max: 0.22, about: 'Chalk stroke width as a share of the radius.' },
    grain: { default: 1, min: 0.35, max: 1.55, about: 'Roughness of the chalk edge and its powder texture.' },
    write: { default: 0.95, min: 0.55, max: 1.35, about: 'Seconds the chalk takes to trace the circle closed.' },
    hold: { default: 0.55, min: 0.25, max: 0.9, about: 'Seconds the completed ring holds its full glow.' },
    bloom: { default: 1, min: 0.45, max: 1.7, about: 'Reach and strength of the light when the ends meet.' },
    crumbs: { default: 40, min: 12, max: 72, about: 'Powder grains shaken off along the drawn line.' },
    motes: { default: 24, min: 8, max: 44, about: 'Sparks thrown off the finished circle.' },
  },
  variants: {
    blackboard: {
      about: 'A broad dusty white chalk ring on a dark board that turns bright as it closes.',
      colors: ['#eef3ea', '#8ea39e', '#fdfbe8'],
      params: { width: 0.2, grain: 1.42, write: 1.15, bloom: 0.85 },
    },
    quickMark: {
      about: 'A small, fine circle signed in a rush that flashes and clears almost at once.',
      speed: 1.2,
      params: { radius: 1.05, width: 0.1, write: 0.56, hold: 0.28, bloom: 0.75, crumbs: 16, motes: 10 },
    },
    grandWard: {
      about: 'A wide golden warding circle drawn slowly that blooms in a broad glow and a shower of sparks.',
      colors: ['#ffd35c', '#c97a1e', '#fff4bd'],
      params: { radius: 1.95, width: 0.2, write: 1.32, hold: 0.88, bloom: 1.6, crumbs: 68, motes: 42 },
    },
  },
  build(fx) {
    buildLayers(fx, false);
  },
  reduced(fx) {
    buildLayers(fx, true);
  },
});

function buildLayers(fx: Fx<Params>, calm: boolean) {
  const { radius: rad, width, grain, write, hold, bloom, crumbs, motes } = fx.p as Record<
    'radius' | 'width' | 'grain' | 'write' | 'hold' | 'bloom' | 'crumbs' | 'motes', number>;
  const r = rad * Math.sqrt(fx.intensity);
  const seed = fx.rand.range(0.5, 6.5);
  const start = START + fx.rand.range(-0.35, 0.35);

  // In reduced motion the circle is already closed and fades in; only the glow plays out.
  const trace = calm ? Math.min(write, 0.22) : write;
  const tDone = LEAD + trace;
  const remain = Math.max(0.5, DUR - tDone);
  const ringDur = DUR - LEAD;
  const drawU = trace / ringDur;
  const rise = Math.min(0.11, remain * 0.22);
  const riseU = rise / remain;
  const peakU = Math.max(riseU + 0.06, Math.min(0.84, (rise + hold) / remain));
  const glowAlpha = (u: number) => {
    if (u <= riseU) return ease.out(Math.min(1, u / Math.max(1e-4, riseU)));
    if (u <= peakU) return 1;
    return 1 - ease.inOut((u - peakU) / Math.max(1e-4, 1 - peakU));
  };
  const lit = keys([0, 0], [drawU, 0], [Math.min(1, drawU + 0.1 / ringDur), 1], [0.84, 0.95], [1, 0.35]);
  const fresh = keys([0, 1], [drawU, 1], [Math.min(0.96, drawU + 0.24 / ringDur), 0.35], [Math.min(0.99, drawU + 0.54 / ringDur), 0]);
  const wear = keys([0, -0.1], [0.79, -0.1], [0.9, 0.55], [1, 1.18]);
  const draw = calm ? 1 : (u: number) => Math.min(1, u / Math.max(1e-4, drawU));

  // The chalk line: traced around the circle, then lit and crumbled away.
  fx.shape(chalkCircle, {
    name: 'ring', space: 'ground', at: LEAD, dur: ringDur, size: HALF * r,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08,
    p: { ring: 0.62, width, grain, seed, start, draw, fresh: calm ? 0 : fresh, lit, wear },
    alpha: calm ? keys([0, 0], [0.1, 1], [0.94, 1], [1, 0]) : keys([0, 1], [0.94, 1], [1, 0]),
  });

  // The chalk nib rides the drawing head, then pops at the seam.
  const tipAt = LEAD + (calm ? trace : 0);
  const tipDur = calm ? 0.9 : Math.min(ringDur, trace + 0.26);
  const tipU = calm ? 1 : trace / tipDur;
  const tipAngle = (u: number) => start + (calm ? 1 : Math.min(1, u / Math.max(1e-4, tipU))) * TAU;
  const tipBase = 1.02 * width * r;
  fx.shape(disc, {
    name: 'tip', space: 'ground', at: tipAt, dur: tipDur,
    pos: u => {
      const a = tipAngle(u);
      return [r * Math.cos(a), r * Math.sin(a)];
    },
    rot: u => tipAngle(u) + Math.PI / 2,
    size: u => {
      const grow = calm ? 1 : 0.7 + 0.3 * Math.min(1, u / Math.max(1e-4, tipU));
      const pop = calm ? 1 + 0.1 * Math.sin(Math.PI * u) : u > tipU ? 1 + 0.22 * (1 - (u - tipU) / Math.max(1e-4, 1 - tipU)) : 1;
      return tipBase * grow * pop;
    },
    color: 'accent', color2: 'core', glow: 1,
    alpha: calm ? keys([0, 0], [0.18, 1], [0.72, 1], [1, 0]) : keys([0, 0], [0.04, 1], [Math.max(0.05, Math.min(0.9, tipU)), 1], [1, 0]),
    p: { radius: 0.72, hole: -0.1, bloom: 0.3 },
  });

  // Powder shaken off the line as the chalk passes.
  const crumbSize = r / Math.sqrt(Math.max(1, fx.look.chunk));
  if (calm) {
    fx.sprites({
      name: 'powder', space: 'ground', sprite: 'mote', count: crumbs * fx.intensity,
      at: LEAD + 0.04, emit: 0.2, life: [0.35, 0.7],
      from: { shape: 'ring', r }, spread: 0.8, speed: [r * 0.1, r * 0.32], drag: 4.5,
      size: [0.028 * crumbSize, 0.056 * crumbSize], sizeOver: u => 1 - u * u,
      color: ['core', 'primary', 'secondary'], glow: 0,
    });
  } else {
    const stations = 12;
    for (let i = 0; i < stations; i += 1) {
      const f = (i + 0.5) / stations;
      const a = start + f * TAU;
      fx.sprites({
        name: 'powder', space: 'ground', sprite: 'mote', count: crumbs * fx.intensity / stations,
        at: LEAD + trace * f * 0.97, emit: 0.06, life: [0.22, 0.5],
        from: { shape: 'disc', at: [r * Math.cos(a), r * Math.sin(a)], r: 0.55 * width * r },
        spread: 1, speed: [r * 0.45, r * 1.4], drag: 5,
        size: [0.028 * crumbSize, 0.058 * crumbSize], sizeOver: u => 1 - u * u,
        color: ['core', 'primary', 'secondary'], glow: 0,
      });
    }
  }

  // The light: a hot band blooming over the finished line.
  fx.shape(chalkHalo, {
    name: 'glow', space: 'ground', at: tDone, dur: remain, size: HALF * r,
    color: 'accent', color2: 'core', color3: 'secondary', glow: 0.75, p: { ring: 0.62, width, seed, bloom },
    alpha: glowAlpha,
  });
  // A thin bright ring runs outward from the seam.
  fx.shape(chalkEcho, {
    name: 'glow', space: 'ground', at: tDone, dur: Math.min(calm ? 0.7 : 0.62, remain),
    size: HALF * r, color: 'accent', color2: 'core', glow: 1,
    p: {
      radius: u => 0.63 + (calm ? 0.09 : 0.15) * ease.outCubic(u),
      width: u => 0.1 * (1 - 0.68 * ease.out(u)),
    },
    alpha: keys([0, 0], [0.1, 1], [0.55, 0.85], [1, 0]),
  });
  fx.light({
    name: 'glow', at: tDone, dur: Math.min(remain, 1.15), pos: [0, 0],
    color: 'core', radius: 1.5 * r,
    intensity: keys([0, 0], [0.12, 1.15 * bloom], [0.5, 0.8 * bloom], [1, 0]),
  });

  // Sparks thrown off the seal when the ends meet.
  const sparkK = (calm ? 0.6 : 1) * fx.intensity;
  fx.sprites({
    name: 'sparks', space: 'ground', sprite: 'mote', at: tDone, count: motes * sparkK,
    from: { shape: 'ring', r }, speed: calm ? [r * 0.2, r * 0.55] : [r * 0.5, r * 1.4], drag: calm ? 3.5 : 3,
    life: [0.36, 0.74], size: [0.048 * crumbSize, 0.095 * crumbSize], sizeOver: fall(0.28),
    color: ['core', 'accent', 'primary'], glow: 0.85,
  });
  fx.sprites({
    name: 'sparks', space: 'ground', sprite: 'spark', at: tDone, count: Math.round(motes * 0.55 * sparkK),
    from: { shape: 'ring', r }, speed: calm ? [r * 0.35, r * 0.9] : [r * 1.1, r * 2.6], drag: calm ? 4 : 4,
    life: [0.16, 0.36], size: [0.042 * crumbSize, 0.078 * crumbSize], aspect: [1.8, 2.8],
    sizeOver: fall(0.15), color: ['core', 'accent', 'primary'], glow: 0.95,
  });

  fx.sound('sweep', { at: LEAD, pitch: Math.max(0.7, Math.min(1.45, 0.82 + 0.35 * (0.95 / Math.max(0.3, write)))), volume: 0.24 });
  fx.sound('chime', { at: tDone, pitch: 1.04, volume: 0.38 });
}
