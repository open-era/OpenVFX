import { defineEffect, ease, fade, fall, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { boardShadow, clackRing, crossingBoard, pegPost } from '../../shapes/crossing-boards.ts';

type Params = 'span' | 'length' | 'width' | 'swing' | 'inset' | 'pulse' | 'dust' | 'glints';

/** One loop of three even beats (2 s: 30 drawings at 15 fps, 24 at 12 fps), one clack on each beat. */
const DURATION = 2;
const BEATS = 3;
const BEAT = DURATION / BEATS;
/** Where the first clack falls, in beats: half a beat in, so no beat lands on the loop seam and the loop closes
 * smoothly while the three clacks stay evenly spaced (at 1/3 s, 1 s and 5/3 s). */
const PHASE0 = 0.5;
const CLACK_AT = PHASE0 * BEAT;
/** Closed-pose half angle of each board off the midline (radians): the two boards always cross in a narrow X. */
const CLOSED = 0.16;
/** Cast-shadow offsets in ground units: the upper board floats higher over the lower one. */
const SHADOW_UPPER: readonly [number, number] = [0.095, -0.145];
const SHADOW_LOWER: readonly [number, number] = [0.028, -0.044];
/** Height of the pegs on the ground and the radius factor of the column mesh (0.22 of its height). */
const PEG_H = 0.56;

/** One builder for the playing loop and the calm reduced-motion still of the crossed boards. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const flatSolid = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;

  const span = p.span;
  const L = p.length;
  const W = p.width;
  const inset = p.inset;
  const openMax = p.swing * (Math.PI / 180);
  const pulse = p.pulse;
  // The hinge sits inset of the board's near end; the board's centre is this far along it from the peg.
  const along = (0.5 - inset) * L;
  const grainA = fx.rand.range(0, 24);
  const grainB = fx.rand.range(0, 24);
  // A tiny per-play pitch of the board width keeps two plays from ever being identical pictures.
  const wobble = fx.rand.range(-0.012, 0.012);

  const closeShut = { size: (e: number): number => Math.max(0, 1 - e) };

  // ---- Motion: the boards swing open between beats and close into a narrow X on each beat. The beat phase runs
  // from 0 on a clack to 1 just before the next, with the first clack PHASE0 beats into the loop.
  const openWave = (u: number): number => 0.5 + 0.5 * Math.cos(TAU * BEATS * u);
  const halfAngle = (u: number): number => (calm ? 0.42 : CLOSED + openMax * openWave(u));
  const beatPhase = (u: number): number => {
    const x = BEATS * u + PHASE0;
    return x - Math.floor(x);
  };
  const flashAt = (u: number): number => {
    if (calm) return 0;
    const x = 1 - beatPhase(u);
    return x * x * x;
  };
  // The clack sheen and ground ring settle from a peak at the beat; flat themes thin them as they fade.
  const ringR = ramp(0.30, 0.92, ease.outCubic);
  const ringW = ramp(0.17, 0.03, ease.out);
  const ringBloom = ramp(1, 0.5);
  const ringTicks = ramp(0.9, 0.2);
  const flashSize = ramp(0.18, 0.46, ease.outCubic);
  const ringAlpha = (u: number): number => {
    const x = 1 - u;
    return x * Math.sqrt(x);
  };
  const flashAlpha = (u: number): number => {
    const x = 1 - u;
    return x * x * x;
  };

  // ---- Clack: a ground shock ring, a hot core flash and a short light, fired on each beat at the centre. They lie
  // on the ground beneath the boards, so the boards hide the middle and the ring spreads out from under them.
  fx.shape(clackRing, {
    name: 'clack', space: 'ground', at: calm ? 0 : CLACK_AT, dur: BEAT, loop: true,
    size: pulse,
    color: 'accent', color2: 'secondary', color3: 'core',
    glow: soft ? 0.55 : 0.1,
    alpha: calm ? 0.85 : ringAlpha,
    p: {
      radius: calm ? 0.72 : ringR,
      width: calm ? 0.09 : ringW,
      bloom: calm ? 0.6 : ringBloom,
      ticks: calm ? 0.35 : ringTicks,
    },
    close: closeShut,
  });
  fx.shape(disc, {
    name: 'clack', space: 'ground', at: calm ? 0 : CLACK_AT, dur: BEAT, loop: true,
    size: (u: number): number => pulse * (calm ? 0.26 : flashSize(u)),
    color: 'core', color2: 'accent', glow: soft ? 0.85 : 0.25,
    alpha: calm ? 0.5 : flashAlpha,
    p: { radius: 0.82, hole: -0.15, bloom: 1 },
    close: closeShut,
  });
  fx.light({
    name: 'clack', at: calm ? 0 : CLACK_AT, dur: BEAT, loop: true,
    color: 'core',
    intensity: (u: number): number => (calm ? 0.35 : 1.5 * (1 - u) * (1 - u)),
    radius: pulse * 2.4, pos: [0, 0.12],
  });

  // ---- Boards: two long wooden boards hinged on pegs left and right of the centre, mirror-symmetric so they
  // cross on the centre line. The left-hinged board is the upper one and casts the longer shadow.
  const drawBoardGroup = (side: -1 | 1, grain: number): void => {
    const pegX = side * span;
    const dirAt = (u: number): number => {
      const a = halfAngle(u);
      return side < 0 ? a : Math.PI - a;
    };
    const centerAt = (u: number): [number, number] => {
      const d = dirAt(u);
      return [pegX + along * Math.cos(d), along * Math.sin(d)];
    };
    const upper = side < 0;
    const shadow = upper ? SHADOW_UPPER : SHADOW_LOWER;

    // Soft styles get a cast shadow on the ground and on the lower board; flat themes skip it (no see-through).
    if (!flatSolid) {
      fx.shape(boardShadow, {
        name: 'boards', space: 'ground', dur: DURATION, loop: true,
        pos: (u: number): [number, number] => {
          const c = centerAt(u);
          return [c[0] + shadow[0], c[1] + shadow[1]];
        },
        rot: dirAt,
        size: [L / 2, W / 2],
        color: 'secondary', color2: 'secondary', glow: 0,
        p: { opacity: upper ? 0.5 : 0.36 },
        close: closeShut,
      });
    }

    fx.shape(crossingBoard, {
      name: 'boards', space: 'ground', dur: DURATION, loop: true,
      pos: centerAt,
      rot: dirAt,
      size: [L / 2, W / 2 + wobble],
      color: 'primary', color2: 'secondary', color3: 'accent',
      glow: soft ? 0.12 : 0.02,
      p: { bolt: inset, flash: flashAt, sweep: beatPhase, ang: dirAt, grain },
      close: closeShut,
    });
  };
  drawBoardGroup(1, grainB);
  drawBoardGroup(-1, grainA);

  // ---- Pegs: turned wooden posts standing on the floor at each hinge, as column meshes with a peg shape fallback.
  const pegR = 0.22 * PEG_H;
  const pegHalf = 0.543 * PEG_H;
  for (const side of [-1, 1] as const) {
    const x = side * span;
    fx.mesh({
      name: 'pegs', geometry: 'column', dur: DURATION, loop: true,
      size: PEG_H, pos: [x, 0, 0], variation: 0,
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.6, emissive: 0.05, alpha: 1,
      close: closeShut,
      fallback: {
        shape: pegPost,
        spec: {
          dur: DURATION, loop: true,
          pos: [x, 0.433 * PEG_H], size: [pegR, pegHalf],
          color: 'primary', color2: 'secondary', color3: 'accent',
          glow: soft ? 0.12 : 0.02,
          p: { aspect: pegR / pegHalf },
          close: closeShut,
        },
      },
    });
  }

  // ---- Dust: pale motes kicked up off the boards along the crossing zone at each clack, filling a shallow 3D
  // volume over the boards and settling under real gravity.
  const dustCount = Math.round(p.dust * fx.intensity);
  if (dustCount > 0 && !calm) {
    fx.field({
      name: 'dust', sprite: 'mote', at: CLACK_AT + 0.03, dur: BEAT, loop: true,
      count: dustCount, emit: 0.06, life: [0.28, 0.6],
      from3d: { shape: 'box', w: span * 2.05, h: 0.12, d: 0.9, at: [0, 0.07, 0] },
      dir: Math.PI / 2, spread: 2.9, speed: [0.6, 1.9],
      gravity: 1.2, drag: 2.3, dragZ: 2.3,
      size: [0.034, 0.082], sizeOver: (u: number): number => 0.7 + 0.9 * ease.outCubic(u),
      alphaOver: fade(0.05, 0.6), color: ['core', 'primary', 'accent'], glow: 0.35,
      close: closeShut,
    });
  }

  // ---- Glints: bright sparks flicked up by the clack, launched in 3D from a small sphere over the crossing.
  const glintCount = Math.round(p.glints * fx.intensity);
  if (glintCount > 0 && !calm) {
    fx.sprites({
      name: 'glints', sprite: 'spark', at: CLACK_AT + 0.02, dur: BEAT, loop: true,
      count: glintCount, emit: 0.04, life: [0.22, 0.5],
      flight: { from3d: { shape: 'sphere', at: [0, 0.1, 0], r: 0.7 * span }, tilt: 0.35, dragZ: 2.0 },
      dir: Math.PI / 2, spread: 2.5, speed: [1.6, 3.8], gravity: 3.2, drag: 2.0,
      size: [0.035, 0.07], aspect: [2.2, 4.0], sizeOver: fall(0.35), alphaOver: fade(0.05, 0.55),
      color: ['core', 'accent', 'primary'], glow: 0.9,
      close: closeShut,
    });
  }

  // A wooden clack on each beat of the first loop.
  fx.sound('tick', { at: CLACK_AT, pitch: 0.82, volume: 0.42 });
  fx.sound('click', { at: CLACK_AT + BEAT, pitch: 0.88, volume: 0.34 });
  fx.sound('tick', { at: CLACK_AT + 2 * BEAT, pitch: 0.84, volume: 0.3 });
}

export default defineEffect({
  id: 'ambient.boards-crossing-rhythm',
  title: 'Boards crossing in rhythm',
  category: 'ambient',
  use: 'Place on a flat floor where two wooden boards hinged on pegs scissor across each other in a steady beat, such as a stage prop, a swing gate or a rhythmic machine.',
  find: {
    en: ['two boards crossing in rhythm', 'boards crossing in rhythm', 'wooden boards clacking in rhythm', 'crossed planks scissoring', 'rhythmic crossing boards'],
    zh: ['两块木板有节奏地交叉', '木板交错摆动', '木板交叉节奏'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: DURATION,
  release: 0.35,
  attack: 0.08,
  extent: 2.05,
  extentMax: 3.1,
  kind: 'orbit',
  objects: ['boards', 'pegs'],
  params: {
    span: { default: 1.0, min: 0.7, max: 1.3, about: 'Half the distance between the two hinge pegs in ground units.' },
    length: { default: 2.7, min: 2.2, max: 3.3, about: 'Length of each wooden board.' },
    width: { default: 0.5, min: 0.34, max: 0.68, about: 'Width of each board across its face.' },
    swing: { default: 36, min: 18, max: 50, about: 'How far the boards open apart between clacks, in degrees.' },
    inset: { default: 0.14, min: 0.08, max: 0.28, about: 'Share of the board length from its near end to the hinge pin.' },
    pulse: { default: 1.05, min: 0.6, max: 1.5, about: 'Reach of the clack ring and flash on the ground.' },
    dust: { default: 16, min: 0, max: 36, about: 'Dust motes kicked up by each clack; 0 for none.' },
    glints: { default: 8, min: 0, max: 18, about: 'Bright sparks flicked up by each clack; 0 for none.' },
  },
  variants: {
    wideSwing: {
      about: 'Long pale maple boards scissoring wide with a big dust burst and more sparks.',
      colors: ['#f0d49a', '#8a5a2e', '#ffe9b8', '#ffffff'],
      params: { span: 1.22, length: 3.15, width: 0.42, swing: 47, pulse: 1.42, dust: 26, glints: 14 },
    },
    heavyOak: {
      about: 'Short thick dark-oak boards with a slow, weighty clap and heavy dust.',
      colors: ['#b07a45', '#4a2e18', '#ffcf8a', '#fff2d6'],
      speed: 0.72,
      params: { span: 0.86, length: 2.45, width: 0.66, swing: 28, inset: 0.17, pulse: 1.2, dust: 22, glints: 3 },
    },
    quietTaps: {
      about: 'Small slim pale boards giving soft light taps with no spark glints.',
      colors: ['#d9e4ee', '#5d6f84', '#ffffff', '#f4fbff'],
      parts: { glints: { off: true } },
      params: { span: 0.74, length: 2.28, width: 0.36, swing: 22, inset: 0.22, pulse: 0.78, dust: 7, glints: 0 },
    },
    briskPulse: {
      about: 'Thin bright boards clapping fast in a glowing pulse with a spray of sparks.',
      colors: ['#ffd166', '#b84a1f', '#fff3c4', '#ffffff'],
      speed: 1.3,
      params: { span: 0.95, length: 2.55, width: 0.4, swing: 42, inset: 0.11, pulse: 1.38, dust: 10, glints: 16 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
