import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { lionBody, lionLegs, pawStamp } from '../../shapes/lion-legs-rhythm.ts';

type Params = 'size' | 'hop' | 'tuck' | 'extend' | 'sway' | 'dust' | 'puffs' | 'grit' | 'ringReach' | 'glints';

const PERIOD = 2;
const RELEASE = 0.5;
// Three hops per period: each beat is 2/3 s, a whole number of drawings at 12 and 15 frames a second.
const BEAT = PERIOD / 3;
// Where the paw soles sit in the leg card's uv space; the card is lifted so they touch y = 0.
const SOLES_UV = 0.672;

function make(fx: Fx<Params>, calm: boolean): void {
  const { size, hop, tuck, extend, sway, dust, puffs, grit, ringReach, glints } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const S = size * k;
  const soft = fx.look.edge > 0.2;
  const motion = calm ? 0.55 : 1;
  const phase = fx.rand.range(0, TAU);
  const beatPhase = fx.rand.range(0, TAU);

  const HW = 1.0 * S;
  const HH = 0.92 * S;
  const DEPTH = 0.42 * S;

  // ---- Rhythm: three bounces per loop, each slightly different so the loop never feels mechanical.
  const beatFrac = (u: number): number => {
    const t = u * 3;
    return t - Math.floor(t);
  };
  const hopArc = (u: number): number => Math.sin(Math.PI * beatFrac(u)) ** 2;
  const squash = (u: number): number => 1 - hopArc(u);
  const hopAmp = (u: number): number => 1 + 0.13 * Math.sin(TAU * u + 0.9 + 0.15 * Math.sin(phase));
  const liftY = (u: number): number => hop * S * motion * hopArc(u) * hopAmp(u);
  const driftX = (u: number): number => 0.07 * S * sway * motion * Math.sin(TAU * u + phase);

  // Springy squash on each landing while the paw soles stay planted on the floor.
  const sizeX = (u: number): number => HW * (1 + 0.028 * squash(u));
  const sizeY = (u: number): number => HH * (1 - 0.06 * squash(u) * motion);
  const lionY = (u: number): number => SOLES_UV * sizeY(u) + liftY(u);
  const lionPos = (z: number) => (u: number): Vec3 => [driftX(u), lionY(u), z];
  const rock = (u: number): number => 0.045 * sway * motion * Math.sin(TAU * 3 * u + beatPhase);
  const nod = (u: number): number => 0.55 * sway * motion * Math.sin(TAU * 3 * u + beatPhase + 0.9) - 0.25 * motion * squash(u);
  const tail = (u: number): number => 0.54 * sway * motion * Math.sin(TAU * 3 * u + beatPhase + 0.4) + 0.25 * sway * Math.sin(TAU * u + phase);
  const mane = (u: number): number => 0.35 + 0.45 * hopArc(u) * motion;
  const legTuck = (u: number): number => tuck * motion * hopArc(u) * hopAmp(u);
  const legReach = (u: number): number => extend * (0.2 + 0.8 * squash(u));
  const birth = keys([0, 1], [0.62, 0], [1, 0]);
  const fadeClose = keys([0, 1], [0.45, 0], [1, 0]);

  // ---- 1. The lion itself, built as upright cards at three depths: far legs behind the body, near legs in front.
  fx.shape(lionLegs, {
    name: 'lion', dur: PERIOD, facing: 'upright', pos: lionPos(-DEPTH), rot: rock,
    size: [sizeX, sizeY], color: 'secondary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { near: 0, tuck: legTuck, reach: legReach }, close: { size: birth },
  });
  fx.shape(lionBody, {
    name: 'lion', dur: PERIOD, facing: 'upright', pos: lionPos(0), rot: rock,
    size: [sizeX, sizeY], color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.06 : 0,
    p: { nod, tail, mane }, close: { size: birth },
  });
  fx.shape(lionLegs, {
    name: 'lion', dur: PERIOD, facing: 'upright', pos: lionPos(DEPTH), rot: rock,
    size: [sizeX, sizeY], color: 'primary', color2: 'secondary', color3: 'core', glow: soft ? 0.05 : 0,
    p: { near: 1, tuck: legTuck, reach: legReach }, close: { size: birth },
  });

  // ---- 2. Contact shadow pooled on the floor and tightening while the lion is airborne.
  const shadowShrink = (u: number): number => 1 - 0.26 * hopArc(u) * motion;
  const shadowX = (u: number): Vec3 => [driftX(u) + 0.02 * S, 0, 0.004];
  if (soft) {
    fx.shape(glow, {
      name: 'shadow', space: 'ground', dur: PERIOD, pos: shadowX,
      size: [(u: number) => 1.02 * S * shadowShrink(u), (u: number) => 0.38 * S * shadowShrink(u)],
      color: 'dark', color2: 'dark', alpha: (u: number) => 0.56 - 0.24 * hopArc(u) * motion, glow: 0,
      p: { radius: 0.95, power: 1.35 },
      close: { size: keys([0, 1], [0.6, 0], [1, 0]), alpha: keys([0, 1], [0.6, 0], [1, 0]) },
    });
  } else {
    fx.shape(disc, {
      name: 'shadow', space: 'ground', dur: PERIOD, pos: shadowX,
      size: [(u: number) => 0.96 * S * shadowShrink(u), (u: number) => 0.35 * S * shadowShrink(u)],
      color: 'dark', color2: 'dark', alpha: 1, glow: 0,
      p: { radius: 0.9, hole: -0.1, bloom: 0 },
      close: { size: keys([0, 1], [0.6, 0], [1, 0]) },
    });
  }

  // ---- 3. The beat: one ground ring and four paw prints stamped at every landing.
  const ringR = 1.35 * ringReach * S;
  const pawX = 0.38 * S;
  const pawZ = 0.38 * S;
  fx.shape(pawStamp, {
    name: 'beats', space: 'ground', dur: BEAT, pos: [0, 0, 0.008], size: ringR,
    color: 'primary', color2: 'core', color3: 'accent',
    alpha: soft ? keys([0, 0], [0.05, 0.9], [0.12, 1], [0.52, 0.85], [0.76, 0.25], [0.84, 0], [1, 0]) : 1,
    glow: soft ? 0.78 : 0,
    p: {
      radius: ramp(0.12, 0.74, ease.outCubic),
      width: keys([0, 0], [0.06, 0.14], [0.12, 0.13], [0.5, 0.08], [0.72, 0.04], [0.82, 0], [1, 0]),
      stamp: keys([0, 0], [0.06, 1], [0.52, 1], [0.86, 0], [1, 0]),
      px: pawX / ringR,
      pz: pawZ / ringR,
      bloom: soft ? 1 : 0,
    },
    close: { size: keys([0, 1], [0.55, 0], [1, 0]) },
  });

  // ---- 4. Dust puffs kicked out from all four paws on each landing, in a 3D box over the print rectangle.
  const dustCount = Math.max(1, Math.round(puffs * fx.intensity * (calm ? 0.55 : 1)));
  fx.field({
    name: 'dust', sprite: 'puff', dur: BEAT, at: 0.02, emit: 0.07, count: dustCount,
    life: [0.28, 0.52],
    from: { shape: 'box', at: [0, 0.06 * S], w: 0.86 * S, h: 0.12 * S },
    from3d: { shape: 'box', at: [0, 0.07 * S, 0], w: 0.86 * S, h: 0.12 * S, d: 0.62 * S },
    speed: [0.45 * S, 1.45 * S], gravity: 1.3, drag: 3.6, dragZ: 1.6, tilt: 0.22,
    size: [0.075 * dust * S, 0.145 * dust * S],
    sizeOver: keys([0, 0.4], [0.24, 1], [0.66, 0.86], [1, 0]),
    alphaOver: soft ? fade(0.06, 0.34) : fade(0.05, 0.1),
    color: ['secondary', 'primary', 'accent'], glow: soft ? 0.12 : 0,
    close: { size: fadeClose },
  });

  // ---- 5. Solid pebbles tumbling through space off the paws on each beat.
  const gritCount = Math.max(1, Math.round(grit * fx.intensity * (calm ? 0.55 : 1)));
  fx.mesh({
    name: 'grit', dur: BEAT, at: 0.02, geometry: 'chunks', count: gritCount,
    pos: [0, 0, 0.06 * S], radius: 0.42 * S,
    size: (u: number) => 0.062 * dust * S * (0.8 + 0.35 * (1 - u)) * keys([0, 1], [0.68, 1], [0.94, 0], [1, 0])(u),
    speed: 1.35 * S, lift: 2.5 * S * motion, gravity: 8.5, drag: 0.5,
    variation: 0.42, spin: 9,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.35, emissive: 0.08,
    fallback: 'none',
    close: { size: fadeClose },
  });

  // ---- 6. Golden glints and padded motes popping off the beat in space.
  const glintCount = Math.max(0, Math.round(glints * fx.intensity * (calm ? 0.7 : 1)));
  fx.field({
    name: 'glints', sprite: 'flare', dur: BEAT, at: 0.04, emit: 0.06, count: glintCount,
    life: [0.30, 0.52],
    from: { shape: 'disc', r: 0.52 * S, at: [0, 0.26 * S] },
    from3d: { shape: 'sphere', at: [0, 0.26 * S, 0], r: 0.52 * S },
    speed: [0.55 * S, 1.55 * S], gravity: -0.55, drag: 2.4, dragZ: 1.5,
    size: [0.055 * S, 0.10 * S],
    sizeOver: keys([0, 0.32], [0.28, 1], [0.72, 0.82], [1, 0]),
    alphaOver: soft ? fade(0.06, 0.35) : fade(0.05, 0.08),
    rot: [0, TAU], spin: calm ? [0, 0] : [-5, 5],
    color: ['core', 'accent', 'primary'], glow: soft ? 0.95 : 0.55,
    close: { size: fadeClose },
  });

  // ---- 7. A soft three-beat paw cadence, high-high-low, with a bright shimmer on the accent beats.
  fx.sound('step', { at: 0, pitch: 0.84, volume: 0.62 });
  fx.sound('step', { at: BEAT, pitch: 0.72, volume: 0.46 });
  fx.sound('step', { at: 2 * BEAT, pitch: 0.88, volume: 0.58 });
  fx.sound('sparkle', { at: 0.03, pitch: 1.35, volume: 0.22 });
  fx.sound('sparkle', { at: 2 * BEAT + 0.03, pitch: 1.12, volume: 0.18 });
}

export default defineEffect({
  id: 'jump.lion-legs-rhythm',
  title: 'Lion legs jumping in rhythm',
  category: 'jump',
  use: 'Play on the floor under a lion or leaping creature bouncing its legs to a beat: each landing stamps dust, a ground ring and paw prints in rhythm.',
  find: {
    en: ['lion legs jumping in rhythm', 'lion legs rhythm jump', 'lion bouncing to the beat', 'paw stomp rhythm', 'leaping lion legs', 'lion dance legs'],
    zh: ['狮子腿随节奏跳跃', '狮腿踏拍跳跃', '狮子跳节奏', '狮爪踩拍扬尘'],
  },
  events: ['jump', 'footstep'],
  timing: 'loop', duration: PERIOD, release: RELEASE,
  extent: 1.7, extentMax: 2.7, center: [0, 0.45],
  kind: 'figure', objects: ['lion'], elemental: true,
  params: {
    size: { default: 1, min: 0.75, max: 1.3, about: 'Overall size of the lion and the beat around it.' },
    hop: { default: 0.5, min: 0.22, max: 0.85, about: 'Height the lion leaps above the floor on each beat, in units.' },
    tuck: { default: 0.8, min: 0.3, max: 1, about: 'How tightly all four legs tuck up under the body at the peak of each leap.' },
    extend: { default: 0.75, min: 0.25, max: 1, about: 'How far the paws spread out to plant on the floor at each landing.' },
    sway: { default: 0.65, min: 0.2, max: 1.2, about: 'Amount of rhythmic rock, tail swing and head nod to the beat.' },
    dust: { default: 1, min: 0.5, max: 1.6, about: 'Size of the dust puffs and kicked pebbles.' },
    puffs: { default: 16, min: 6, max: 28, about: 'Dust puffs kicked out from the paws on each landing.' },
    grit: { default: 10, min: 4, max: 22, about: 'Tumbling pebbles thrown off the paws on each landing.' },
    ringReach: { default: 0.95, min: 0.55, max: 1.4, about: 'Reach of the ground beat ring stamped at each landing.' },
    glints: { default: 10, min: 0, max: 18, about: 'Golden glints popping off the beat; 0 for none.' },
  },
  variants: {
    cub: {
      about: 'A small cub bouncing high and fast with tiny puffs and bright sparkles.',
      scale: 0.72, speed: 1.25,
      params: { hop: 0.62, tuck: 0.92, extend: 0.6, sway: 0.9, dust: 0.72, puffs: 10, grit: 6, ringReach: 0.82, glints: 13 },
    },
    heavy: {
      about: 'A huge slow-maned lion coming down hard with broad dust clouds and only a few glints.',
      scale: 1.12, speed: 0.78,
      params: { hop: 0.38, tuck: 0.6, extend: 0.95, sway: 0.9, dust: 1.42, puffs: 24, grit: 18, ringReach: 1.34, glints: 5 },
    },
    goldenMane: {
      about: 'A golden-maned show lion springing high in warm amber with a ring of bright sparkles.',
      colors: ['#f4c542', '#a8481b', '#fff0a8', '#fffbe8'],
      params: { hop: 0.66, sway: 1.0, tuck: 0.85, glints: 16, puffs: 18, ringReach: 1.2 },
    },
    moonDrum: {
      about: 'A cool blue moonlit lion leaping long and slow with wide rings and a thin crown of pale glints.',
      colors: ['#8fb4ff', '#2b3a7a', '#e8f1ff', '#ffffff'],
      speed: 0.85,
      params: { hop: 0.7, tuck: 0.9, extend: 0.6, sway: 1.1, dust: 0.8, puffs: 10, grit: 7, ringReach: 0.72, glints: 12 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
