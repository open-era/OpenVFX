import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/types.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { slapHand } from '../../shapes/rice-slap.ts';

const SLAP = 0.13;

const clamp01 = (u: number) => (u < 0 ? 0 : u > 1 ? 1 : u);

function slide(u: number, a: number, b: number) {
  const t = clamp01((u - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function slapBuilder(calm: boolean) {
  return function build(fx: Fx) {
    const { count, grainSize, speed, spread, handSize, slam, chalk, shock } = fx.p as Readonly<Record<
      'count' | 'grainSize' | 'speed' | 'spread' | 'handSize' | 'slam' | 'chalk' | 'shock', number>>;
    const n = fx.intensity;
    const k = Math.sqrt(n);
    const pixel = fx.look.theme.pixel > 0;
    const g = grainSize * k * (pixel ? 0.93 : 1.5) / Math.sqrt(fx.look.chunk);
    const handDur = 0.58;
    const uA = SLAP / handDur;
    const dropH = slam * (calm ? 0.35 : 1);
    const restX = 0.34 * handSize;
    const restY = 0.52 * handSize;
    const rotStart = -0.34;
    const rotHit = -0.62;
    const tilt = fx.rand.range(-0.08, 0.08);
    const chalkAmt = Math.min(1.2, Math.max(0, chalk));
    const wear = 0.8 - 0.6 * Math.min(1, chalkAmt / 1.2);
    const printSize = handSize * (0.9 + 0.25 * chalkAmt);
    const drop = (u: number) => 1 - ease.in(clamp01(u / uA));
    const lift = (u: number) => slide(u, 0.26, 0.86);
    const handPos = (u: number): Vec2 => {
      const d = drop(u);
      const l = lift(u);
      return [restX + 0.26 * handSize * (1 - d) + (calm ? 0.24 : 0.62) * handSize * l, restY + dropH * d + 0.5 * handSize * l];
    };
    const handRot = (u: number) => rotStart + (rotHit - rotStart) * slide(u, 0, uA) + tilt;
    const handScale = (u: number) => handSize * (1 - 0.32 * slide(u, 0.45, 0.95));
    const handAlpha = (u: number) => 1 - slide(u, 0.74, 0.96);

    // The chalk hand print left on the surface where the palm pressed, still there as the hand lifts.
    fx.shape(slapHand, {
      name: 'print', at: SLAP, dur: fx.duration - SLAP, space: 'ground',
      pos: [0.22 * handSize, 0.24 * handSize], rot: rotHit + tilt, size: printSize,
      color: 'core', color2: 'primary', color3: 'secondary',
      alpha: u => 1 - slide(u, 0.62, 0.96), glow: 0.08,
      p: { print: 1, reach: 1, fan: 1, wear },
    });

    // The ring of disturbed grains and powder running out along the surface.
    fx.shape(ring, {
      name: 'ring', at: SLAP, dur: 0.46, space: 'ground',
      pos: [0, 0.02], size: shock * 1.45,
      color: 'accent', color2: 'primary',
      alpha: fall(0.4, ease.out), glow: 0.45,
      p: { radius: ramp(0.12, 0.92, ease.outCubic), width: keys([0, 0.22], [0.35, 0.11], [1, 0.02]) },
    });

    // Chalky dust puffs and loose flecks kicked up off the surface.
    fx.sprites({
      name: 'dust', sprite: 'puff', at: SLAP, count: Math.max(2, Math.round((6 + 7 * chalkAmt) * n)),
      from: { shape: 'ring', r: 0.24 * handSize, at: [0.04, 0.06] },
      speed: [1.2 * k, 2.7 * k], drag: 2.8, gravity: -0.6,
      emit: 0.05, life: [0.36, 0.6], size: [0.11 * k, 0.22 * k],
      sizeOver: ramp(0.6, 1.35), alphaOver: fade(0.06, 0.68),
      color: ['core', 'primary', 'secondary'], glow: 0.05,
    });
    fx.sprites({
      name: 'dust', sprite: 'mote', at: SLAP, count: Math.max(3, Math.round(14 * Math.max(0.2, chalkAmt) * n)),
      from: { shape: 'disc', r: 0.3 * handSize, at: [0, 0.06] },
      dir: Math.PI / 2 + tilt, spread: 2.7,
      speed: [2.4 * k, 5.6 * k], drag: 3.1, gravity: 6.5,
      life: [0.28, 0.5], size: [g * 0.42, g * 0.8],
      sizeOver: fall(0.55), alphaOver: fall(0.62),
      color: ['core', 'accent', 'primary'], glow: 0.2,
    });

    // Low grains that skid away to either side along the surface.
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'strays', sprite: 'shard', at: SLAP, count: Math.max(1, Math.round(count * 0.22 * n)), emit: 0.03,
        from: { shape: 'disc', r: 0.3 * handSize, at: [0, 0.04] },
        dir: side > 0 ? -0.1 : Math.PI + 0.1, spread: 0.6,
        speed: [4.0 * k, 8.4 * k], drag: 2.9, gravity: 15,
        life: [0.32, 0.55], size: [g * 0.58, g * 0.92], aspect: [1.6, 2.3],
        rot: [0, Math.PI], spin: [-12, 12], sizeOver: fall(0.65), alphaOver: fall(0.72),
        color: ['primary', 'accent', 'secondary'], glow: 0.06,
      });
    }

    // The main fan of rice grains flung out from under the palm.
    fx.sprites({
      name: 'grains', sprite: 'shard', at: SLAP, count: Math.max(4, Math.round(count * n)), emit: 0.04,
      from: { shape: 'disc', r: 0.34 * handSize, at: [0, 0.05] },
      dir: Math.PI / 2 + tilt, spread,
      speed: [speed * 0.38 * k, speed * k], drag: 2.4, gravity: 12.5,
      life: [0.44, 0.66], size: [g * 0.78, g * 1.3], aspect: [1.6, 2.4],
      rot: [0, Math.PI], spin: [-10, 10], sizeOver: fall(0.72), alphaOver: fall(0.78),
      color: ['core', 'primary', 'accent'], glow: 0.1,
    });

    // The hand itself, coming down from above and swinging away after the slap.
    fx.shape(slapHand, {
      name: 'hand', at: 0, dur: handDur,
      pos: handPos, rot: handRot, size: handScale,
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: handAlpha, glow: 0.05,
      p: { reach: 1, fan: 1, print: 0, wear: 0 },
    });

    // The bright pop where the palm meets the grain, in front of the hand.
    fx.shape(burst, {
      name: 'flash', at: SLAP, dur: 0.2,
      pos: [0.0, 0.1], size: ramp(0.36, 1.05, ease.out),
      color: 'core', color2: 'primary',
      alpha: fall(0.2, ease.out), glow: 0.8,
      p: { radius: 0.9, spikes: 9, sharp: 1.5, inner: 0.2, jitter: 0.6 },
    });

    fx.feel({ at: SLAP, shake: calm ? 0.08 : 0.24, hitstop: calm ? 20 : 45, zoom: calm ? 0 : 0.02 });
    fx.sound('hit', { at: SLAP, volume: 0.5, pitch: 0.92 });
    fx.sound('sweep', { at: SLAP + 0.02, volume: 0.2, pitch: 1.4 });
    fx.signal('slap', SLAP);
  };
}

export default defineEffect({
  id: 'impact.rice-grain-slap',
  title: 'Rice grain slap',
  category: 'impact',
  use: 'Play at the grain tray when an open hand slaps down and flings rice grains outward, leaving a chalky palm print.',
  find: {
    en: ['hand slapping scattering rice grains', 'hand slap rice', 'slap rice grains', 'scatter rice', 'palm slap rice', 'chalk palm print'],
    zh: ['手拍散米粒', '掌击米粒飞散', '拍散米粒', '手拍米饭', '米粒四散', '掌印粉痕'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: 0.9,
  extent: 2.6,
  extentMax: 3.7,
  center: [0, 0.55],
  kind: 'spray',
  objects: ['hand'],
  params: {
    count: { default: 40, min: 16, max: 72, about: 'Number of rice grains in the main scatter.' },
    grainSize: { default: 0.052, min: 0.03, max: 0.07, about: 'Half-width of the larger rice grains.' },
    speed: { default: 6.6, min: 4.2, max: 9.2, about: 'Launch speed of the leading grains.' },
    spread: { default: 2.5, min: 1.5, max: 3.2, about: 'Fan angle in radians of the scattering grains.' },
    handSize: { default: 0.88, min: 0.62, max: 1.15, about: 'Half-height of the slapping hand.' },
    slam: { default: 0.85, min: 0.45, max: 1.6, about: 'Height the hand drops from before the slap.' },
    chalk: { default: 0.8, min: 0.3, max: 1.2, about: 'Strength and coverage of the chalky hand print and dust.' },
    shock: { default: 1, min: 0.5, max: 1.5, about: 'Radius of the shock ring spreading over the surface.' },
  },
  variants: {
    mini: {
      about: 'A light fingertip tap that scatters a small tight pinch of grains with a faint print.',
      scale: 0.9,
      params: { count: 20, grainSize: 0.04, speed: 5.2, spread: 2, handSize: 0.68, slam: 0.52, chalk: 0.6, shock: 0.6 },
    },
    powder: {
      about: 'A heavy chalky slap through a bed of rice flour, with no skidding grains and a dense dusty print.',
      params: { count: 30, grainSize: 0.055, speed: 5.6, spread: 3.05, handSize: 0.92, chalk: 1.2, shock: 0.65 },
      parts: { strays: { off: true } },
    },
    heavy: {
      about: 'A full-palm slam that flings a huge fan of grains and a wide shock ring.',
      params: { count: 68, grainSize: 0.06, speed: 8.8, spread: 3, handSize: 1.15, slam: 1.55, chalk: 1, shock: 1.45 },
    },
    wild: {
      about: 'A wild, long spray of many tiny rice grains with only a faint handprint.',
      params: { count: 70, grainSize: 0.034, speed: 8.8, spread: 3.2, chalk: 0.32, shock: 1.1 },
    },
  },
  build: slapBuilder(false),
  reduced: slapBuilder(true),
});
