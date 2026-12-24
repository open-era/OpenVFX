import { defineEffect, ease, fall } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { runnerCopy } from '../../shapes/buff-afterimage.ts';

type Params = 'copies' | 'spacing' | 'fadeSteps' | 'stretch' | 'hold' | 'size' | 'stride' | 'gait' | 'streaks' | 'dust';

/** One loop. A whole number of seconds is a whole number of drawings in the stepped themes. */
const PERIOD = 2;
/** Where in a copy's life it is fully wiped away, so nothing is left to pop at the wrap. */
const GONE = 0.96;
/** The share of a copy's life it takes to be drawn out of the runner. */
const BIRTH = 0.08;

/** Both versions share one builder; `calm` is the reduced-motion one: the copies stand where they are and dissolve in place. */
function make(fx: Fx<Params>, calm: boolean): void {
  const n = Math.round(fx.p.copies);
  const steps = Math.max(1, Math.round(fx.p.fadeSteps));
  const gait = Math.max(1, Math.round(fx.p.gait));
  const reach = n * fx.p.spacing;
  const S = fx.p.size;
  const hold = fx.p.hold;
  // The figure's feet, in units below the origin.
  const feet = 0.7 * S;
  const soft = fx.look.solid === 0;
  // Build in space: the afterimages are upright vertical cards along a wake that slants through depth (older copies
  // nearer the viewer), each turned a little so the trail reads as separate planes; the speed lines and dust fan out
  // through the same depth as they stream back.
  const SLANT = 0.36;
  const yawOf = (i: number): number => (n > 1 ? i / (n - 1) - 0.5 : 0) * 0.5;

  // How far through its wipe a copy is, 0 while it holds its pose, 1 when it is gone.
  const cutOf = (v: number): number => {
    // Born as a sliver at the front that the runner leaves behind, so nothing pops in at the loop's seam.
    if (v < BIRTH) return 1 - ease.out(v / BIRTH);
    if (v <= hold) return 0;
    return ease.in(Math.min(1, (v - hold) / (GONE - hold)));
  };

  // ---- The copies. Each one is born on the runner, holds one frozen stride while it slides back along the track at the
  // runner's pace, then wipes away tail first. They are spread evenly round the loop, so the trail is always full.
  for (let i = 0; i < n; i++) {
    const off = i / n;
    const life = (u: number): number => (u + off) % 1;
    // The stride at the moment of birth: each copy is a step further on than the one before it.
    const phase = (((-i * gait) / n) % 1 + 1) % 1;
    fx.shape(runnerCopy, {
      name: 'copies',
      pos: (u): Vec3 => {
        const x = calm ? -(i + 1) * fx.p.spacing : -reach * life(u);
        return [x, 0, -SLANT * x];
      },
      facing: [Math.sin(yawOf(i)), 0, Math.cos(yawOf(i))],
      // The box shrinks to nothing as a copy is born and as it is gone (it is wiped bare by then), so a copy never jumps
      // from the end of the track back to the runner while its box still counts.
      size: (u) => {
        const v = life(u);
        return S * Math.min(1, v / 0.03, (1 - v) / (1 - GONE));
      },
      glow: 0.65,
      color: 'primary', color2: 'secondary', color3: 'accent',
      // In soft themes the copy also steps down in brightness; flat themes turn a dimmer shape into a smaller one, so
      // they keep the wipe and the colour steps alone.
      alpha: soft
        ? (u) => {
          const v = life(u);
          if (v <= hold) return 1;
          return 1 - Math.floor(((v - hold) / (1 - hold)) * steps) / (steps + 1);
        }
        : 1,
      p: {
        phase,
        lean: 0.3,
        swing: 0.8 * fx.p.stride,
        steps,
        stretch: calm ? fx.p.stretch * 0.6 : fx.p.stretch,
        tone: (u) => life(u),
        cut: (u) => cutOf(life(u)),
      },
      close: { size: (e: number) => 1 - ease.in(Math.min(1, e / 0.7)) },
    });
  }

  // ---- Speed lines streaming back past the runner.
  fx.sprites({
    name: 'streaks', sprite: 'spark', rate: fx.p.streaks * fx.intensity, life: [0.25, 0.5], dur: 0.5,
    from: { shape: 'box', w: 1.2, h: 1.8 * S, at: [0.2, 0] },
    dir: Math.PI, spread: 0.04, speed: calm ? [1, 2] : [4, 8], drag: 1.2,
    size: [0.05, 0.09], aspect: [5, 9], rot: 0, sizeOver: fall(0.6),
    depthOffset: (p) => (p.r[3] - 0.5) * 0.9 * S * p.u,
    color: ['core', 'primary', 'accent'], glow: 1, close: { size: fall(0, ease.in) },
  });

  // ---- Dust and motes lifted off the track where the copies break up.
  fx.sprites({
    name: 'dust', sprite: 'mote', rate: fx.p.dust * fx.intensity, life: [0.5, 1], dur: 1,
    from: { shape: 'line', from: [0, -feet], to: [-reach, -feet] },
    dir: Math.PI, spread: 1.2, speed: [0.3, 1.2], drag: 1.5, gravity: -0.8,
    size: [0.05, 0.1], sizeOver: fall(0.2), color: ['secondary', 'accent', 'core'], glow: 0.8,
    depthOffset: (p) => (p.r[3] - 0.5) * 1.1 * S * p.u,
    close: { size: fall(0, ease.in) },
  });

  fx.sound('whoosh', { volume: 0.35, loop: true });
}

export default defineEffect({
  id: 'buff.buffs',
  title: 'Afterimage sprint',
  category: 'buff',
  kind: 'echo',
  objects: [],
  use: 'A character has a speed boost or is sprinting: play it on them while it lasts, facing +x, and stop it when the boost ends.',
  find: {
    en: ['afterimage', 'sprint', 'speed buff', 'haste', 'speed boost', 'ghost trail', 'motion trail', 'dash trail', 'phantom run'],
    zh: ['残影', '冲刺', '加速', '急速', '速度提升', '幻影', '拖影'],
  },
  events: ['buff.speed'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.5,
  extent: 2.9,
  center: [-2.1, 0],
  extentMax: 5.4,
  source: 'buffs/afterimage-sprint',
  params: {
    copies: { default: 4, min: 2, max: 5, about: 'How many afterimages trail the runner at once. Rounded to a whole number.' },
    spacing: { default: 0.95, min: 0.55, max: 1.1, about: 'Distance in units between one copy and the next; 0.55 packs them close, 1.1 spreads them out.' },
    fadeSteps: { default: 3, min: 1, max: 6, about: 'Steps of colour (and of brightness in soft styles) each copy goes down as it ages; 1 keeps it one colour. Rounded to a whole number.' },
    stretch: { default: 0.5, min: 0, max: 1, about: 'How far each copy is smeared back along its run; 0 leaves a plain silhouette.' },
    hold: { default: 0.35, min: 0.1, max: 0.6, about: 'Share of its life each copy holds its pose before it starts to dissolve.' },
    size: { default: 1.25, min: 0.9, max: 1.7, about: 'Size of each copy: the half-size of its box in units; 1.25 is a character about 1.5 units tall.' },
    stride: { default: 1, min: 0.4, max: 1.6, about: 'How wide the legs and arms swing in each frozen stride; 0.4 is a jog, 1.6 a flat-out sprint.' },
    gait: { default: 1, min: 1, max: 3, about: 'Stride cycles the poses of the whole trail go through: 1 steps through one cycle, 3 a busier mix. Rounded to a whole number.' },
    streaks: { default: 10, min: 0, max: 24, about: 'Speed lines a second streaming back past the runner; 0 for none.' },
    dust: { default: 14, min: 0, max: 30, about: 'Motes a second lifted off the track under the copies; 0 for none.' },
  },
  variants: {
    phantom: {
      about: 'Cold blue ghosts, many and close together with long smears, for a spectral or stealthy dash.',
      colors: ['#2f8cff', '#4a3cff', '#7fd8ff'], params: { copies: 5, spacing: 0.6, stretch: 0.9, fadeSteps: 5 }, glow: 0.35,
    },
    comet: {
      about: 'Few widely spaced copies in a hot orange streak with a wide stride, for a short burst of speed.',
      colors: ['#ff7a1a', '#ff2d55', '#ffe27a'], params: { copies: 3, spacing: 1.1, stretch: 1, hold: 0.15, stride: 1.5, streaks: 22 },
    },
    echo: {
      about: 'Slow, long-held copies in two flat steps with no speed lines, for a heavy or deliberate stride.',
      speed: 0.6, params: { copies: 5, hold: 0.6, fadeSteps: 2, streaks: 0, stretch: 0.2 },
    },
    mini: {
      about: 'Small copies close behind a small runner, with fine dust, for a little creature or a distant character.',
      params: { size: 0.9, spacing: 0.55, copies: 4, stride: 1.3, dust: 24 }, volume: 0.6,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
