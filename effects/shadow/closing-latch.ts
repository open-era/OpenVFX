import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { latchShadow } from '../../shapes/closing-latch.ts';

type Params = 'doorHeight' | 'slide' | 'length' | 'breadth' | 'sweep' | 'stretch' | 'glint' | 'sparks' | 'sparkSpeed';

// Timing of the play in seconds. The bolt slams shut at CLOSE, the latch flashes a moment before, and the cast shadows
// stretch away until the last third of the play, then draw back and the door dissolves before the end.
const DUR = 2.4;
const CLOSE = 0.34;
const FLASH_AT = 0.32;
const FADE_START = 1.82;
const FADE_END = 2.2;
const ERR_START = 2.06;
const ERR_END = 2.2;

// Door and latch dimensions in effect units at default size. The latch sits on the right stile of the door.
const DOOR_X0 = -1.02;
const DOOR_X1 = 0.5;
const DOOR_H = 2.02;
const FRAME_X1 = 0.86;
const FRAME_H = 2.24;
const STRIKE_X = 0.72;
const BOLT_HALF = 0.3;
const LATCH_H = 1.08;
// Foot of the cast shadow on the floor, in ground axes (x right, y toward the viewer).
const BASE_DOOR: readonly [number, number] = [0.4, -0.1];
const BASE_BOLT: readonly [number, number] = [0.5, -0.06];

function buildLatch(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const S = Math.sqrt(fx.intensity);
  const hs = p.doorHeight;
  const at = (u: number): number => u * DUR;
  // Outline point in world size: x right, y up (height scaled by the door height).
  const pt = (x: number, y: number): [number, number] => [x * S, y * hs * S];

  const shutAt = (time: number): number => (calm ? 1 : ease.outCubic(clamp01(time / CLOSE)));
  const growAt = (time: number): number => {
    if (calm) return 1;
    return 0.24 + 0.76 * ease.outCubic(clamp01((time - (CLOSE - 0.05)) / Math.max(0.2, p.stretch)));
  };
  const growBoltAt = (time: number): number => {
    if (calm) return 1;
    return 0.16 + 0.84 * ease.outCubic(clamp01((time - (CLOSE - 0.03)) / Math.max(0.2, p.stretch * 0.86)));
  };
  const sweepAt = (time: number): number => {
    if (calm) return 0.86;
    return 0.08 + 0.92 * ease.smooth(clamp01((time - (CLOSE - 0.04)) / Math.max(0.2, p.stretch * 0.95)));
  };
  const recedeAt = (time: number, lead: number): number =>
    1 - ease.inOut(clamp01((time - (FADE_START + lead)) / Math.max(0.05, FADE_END - FADE_START - lead)));
  const sweepAngle = (time: number): number => -p.sweep * sweepAt(time);
  const boltAngle = (time: number): number => -p.sweep * 0.72 * sweepAt(time);
  const halfDoor = (time: number): number => p.length * 0.5 * S * growAt(time) * recedeAt(time, 0);
  const halfBolt = (time: number): number => p.length * 0.6 * S * growBoltAt(time) * recedeAt(time, 0.04);
  const baseD: readonly [number, number] = [BASE_DOOR[0] * S, BASE_DOOR[1] * S];
  const baseB: readonly [number, number] = [BASE_BOLT[0] * S, BASE_BOLT[1] * S];

  // The door resting flat in the floor and dissolving away at the end of the play.
  const erode = (u: number): number => ease.inOut(clamp01((at(u) - ERR_START) / (ERR_END - ERR_START)));
  const doorOutline = [[DOOR_X0, 0], [DOOR_X1, 0], [DOOR_X1, DOOR_H], [DOOR_X0, DOOR_H]].map(([x, y]) => pt(x as number, y as number));
  const panelOutline = [[-0.84, 0.16], [0.32, 0.16], [0.32, 1.86], [-0.84, 1.86]].map(([x, y]) => pt(x as number, y as number));
  const frameOutline = [[0.5, 0], [0.86, 0], [0.86, 2.24], [-1.1, 2.24], [-1.1, 2.02], [0.5, 2.02]].map(([x, y]) => pt(x as number, y as number));

  // The cast floor shadows: the broad door shadow and the slimmer, crisper latch-bolt shadow that stretches with it.
  const toneD = fx.recoloured('doorShadow');
  const toneB = fx.recoloured('boltShadow');
  const grainA = fx.rand.range(6, 14);
  const grainB = fx.rand.range(6, 14);
  fx.shape(latchShadow, {
    name: 'doorShadow', space: 'ground', dur: DUR, glow: 0,
    pos: (u) => {
      const time = at(u);
      const a = sweepAngle(time);
      const h = halfDoor(time);
      return [baseD[0] + h * Math.cos(a), baseD[1] + h * Math.sin(a), 0.012 * S];
    },
    rot: (u) => sweepAngle(at(u)),
    size: [(u) => Math.max(0.0001, halfDoor(at(u))), p.breadth * S],
    color: toneD ? 'secondary' : 'dark',
    color2: toneD ? 'primary' : 'secondary',
    color3: 'accent',
    p: { reach: 0.94, width: 0.86, knob: 0, knobAt: 0.12, soft: 1.15, grain: grainA, taper: 0.72 },
  });
  fx.shape(latchShadow, {
    name: 'boltShadow', space: 'ground', dur: DUR, glow: 0,
    pos: (u) => {
      const time = at(u);
      const a = boltAngle(time);
      const h = halfBolt(time);
      return [baseB[0] + h * Math.cos(a), baseB[1] + h * Math.sin(a), 0.016 * S];
    },
    rot: (u) => boltAngle(at(u)),
    size: [(u) => Math.max(0.0001, halfBolt(at(u))), p.breadth * 0.5 * S],
    color: toneB ? 'secondary' : 'dark',
    color2: toneB ? 'primary' : 'secondary',
    color3: 'accent',
    p: { reach: 0.95, width: 0.56, knob: 0.4, knobAt: (u) => 0.08 + 0.14 * shutAt(at(u)), soft: 0.32, grain: grainB, taper: 0.88 },
  });

  // The door leaf, its raised panel and the door frame: solid upright props on the floor. The frame is baked into the
  // door object so a game with its own doorway switches both off together.
  fx.mesh({
    name: 'door', geometry: { kind: 'extrude', outline: doorOutline, depth: 0.1 * S, bevel: 0.02 * S },
    dur: DUR, size: 1, count: 1, variation: 0, pos: [0, 0, 0],
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.36, emissive: 0.08, erode, fallback: 'none',
  });
  fx.mesh({
    name: 'door', geometry: { kind: 'extrude', outline: panelOutline, depth: 0.13 * S, bevel: 0.02 * S },
    dur: DUR, size: 1, count: 1, variation: 0, pos: [0, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.46, emissive: 0.1, erode, fallback: 'none',
  });
  fx.mesh({
    name: 'door', geometry: { kind: 'extrude', outline: frameOutline, depth: 0.16 * S, bevel: 0.02 * S },
    dur: DUR, size: 1, count: 1, variation: 0, pos: [0, 0, 0],
    color: 'accent', color2: 'secondary', color3: 'primary', rim: 0.34, emissive: 0.06, erode, fallback: 'none',
  });

  // The latch: a sliding bolt with a pull handle hanging from it, and the keeper plate it shoots into.
  const boltOutline = [
    [-0.3, -0.075], [-0.125, -0.075], [-0.125, -0.35], [-0.112, -0.39], [-0.07, -0.42], [-0.025, -0.42],
    [0.018, -0.39], [0.03, -0.35], [0.03, -0.075], [0.3, -0.075], [0.3, 0.075], [-0.3, 0.075],
  ].map(([x, y]) => pt(x as number, y as number));
  const plateOutline = [
    [-0.085, -0.16], [0.085, -0.16], [0.1, -0.13], [0.1, 0.13], [0.085, 0.16], [-0.085, 0.16], [-0.1, 0.13], [-0.1, -0.13],
  ].map(([x, y]) => pt(x as number, y as number));
  const closedX = STRIKE_X - BOLT_HALF;
  fx.mesh({
    name: 'latch', geometry: { kind: 'extrude', outline: boltOutline, depth: 0.08 * S, bevel: 0.014 * S },
    dur: DUR, size: 1, count: 1, variation: 0,
    pos: (u) => [(closedX - p.slide * (1 - shutAt(at(u)))) * S, -0.095 * S, LATCH_H * hs * S],
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.55, emissive: 0.42, erode, fallback: 'none',
  });
  fx.mesh({
    name: 'latch', geometry: { kind: 'extrude', outline: plateOutline, depth: 0.045 * S, bevel: 0.011 * S },
    dur: DUR, size: 1, count: 1, variation: 0,
    pos: [STRIKE_X * S, -0.09 * S, LATCH_H * hs * S],
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.2, erode, fallback: 'none',
  });

  // The flash at the latch: a sharp starburst of light where the bolt meets the keeper.
  const latchX = 0.44 * S;
  const latchY = LATCH_H * hs * S;
  const spikes = 7 + Math.floor(fx.rand.next() * 3);
  const tilt = fx.rand.range(-0.45, 0.45);
  const flashPos: readonly [number, number, number] = [latchX, latchY, 0.16 * S];
  if (calm) {
    const hold = (u: number): number => 1 - ease.inOut(clamp01((at(u) - FADE_START) / (FADE_END - FADE_START)));
    fx.shape(burst, {
      name: 'flash', dur: DUR, pos: flashPos, rot: tilt, glow: 0.5,
      size: (u) => Math.max(0.00001, 0.56 * p.glint * S * hold(u)),
      color: 'accent', color2: 'core',
      p: { radius: 0.9, spikes, sharp: 1.75, inner: 0.2, jitter: 0.4 },
    });
    fx.light({
      name: 'flash', dur: DUR, color: 'core', radius: 1.9 * S, pos: [latchX, latchY, 0.25 * S],
      intensity: (u) => 0.5 * hold(u),
    });
  } else {
    const flashDur = 0.36;
    fx.shape(burst, {
      name: 'flash', at: FLASH_AT, dur: flashDur, pos: flashPos, rot: tilt, glow: 0.55,
      size: (u) => {
        const time = u * flashDur;
        const grow = ease.outCubic(clamp01(time / 0.07));
        const die = ease.inCubic(clamp01((time - 0.07) / 0.27));
        return Math.max(0.00001, (0.1 + 0.72 * grow * (1 - die)) * p.glint * S);
      },
      color: 'accent', color2: 'core',
      p: { radius: 0.9, spikes, sharp: 1.75, inner: 0.2, jitter: 0.4 },
    });
    fx.light({
      name: 'flash', at: FLASH_AT, dur: 0.34, color: 'core', radius: 1.9 * S, pos: [latchX, latchY, 0.25 * S],
      intensity: (u) => 1.6 * (1 - u) * (1 - u),
    });
    // Sparks thrown off the latch, launched in a small sphere around it and pulled down by gravity.
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: FLASH_AT + 0.01, emit: 0.05,
      count: Math.max(1, Math.round(p.sparks * fx.intensity)),
      life: [0.26, 0.54],
      from: { shape: 'point', at: [latchX, latchY] },
      flight: { from3d: { shape: 'sphere', at: [latchX, latchY, 0.16 * S], r: 0.05 * S }, tilt: 0.25, dragZ: 1.5 },
      speed: [0.35 * p.sparkSpeed * S, p.sparkSpeed * S],
      gravity: 4.8, drag: 2.2,
      size: [0.046 * S, 0.085 * S], aspect: [1.7, 2.8],
      velocityStretch: { amount: 0.45, max: 3.2 },
      color: ['core', 'accent', 'primary'],
      alphaOver: keys([0, 0], [0.08, 1], [0.5, 0.95], [1, 0]),
      glow: 1,
      depthOffset: (part) => (part.r[3] - 0.5) * 0.5 * S,
    });
  }

  fx.feel({ at: CLOSE, shake: 0.14, hitstop: 18, zoom: 0.015 });
  fx.sound('whoosh', { volume: 0.26, pitch: 0.62 });
  fx.sound('whoosh', { at: CLOSE - 0.04, volume: 0.2, pitch: 0.9 });
  fx.sound('click', { at: CLOSE, volume: 0.55, pitch: 0.9 });
  fx.sound('zap', { at: CLOSE + 0.01, volume: 0.22, pitch: 1.15 });
}

export default defineEffect({
  id: 'shadow.closing-latch',
  title: 'Closing latch',
  category: 'shadow',
  use: 'Place on a door or gate as its bolt slams shut, so the latch flashes and the door and bolt shadows stretch away across the floor.',
  find: {
    en: ['closing latch shadow stretches away', 'sliding bolt slams shut with flash and long shadow', 'door latch snaps closed shadow sweeps sideways', 'bolt closing cast shadow lengthens'],
    zh: ['闭合的门闩影子拉长', '门闩合上闪光长影', '插销关闭影子扫过地面', '门闩关上拉出长影子'],
  },
  events: ['ui.confirm', 'ui.select'],
  timing: 'once', duration: DUR,
  center: [1.15, -0.05], extent: 2.6, extentMax: 3.2,
  kind: 'shadow', objects: ['door', 'latch'],
  params: {
    doorHeight: { default: 1, min: 0.82, max: 1.16, about: 'Height scale of the door, frame and latch.' },
    slide: { default: 0.22, min: 0.1, max: 0.34, about: 'How far the bolt slides shut into the keeper, in units.' },
    length: { default: 2.6, min: 1.4, max: 3, about: 'How far the cast shadow stretches across the floor, in units.' },
    breadth: { default: 0.9, min: 0.6, max: 1.3, about: 'Width of the cast shadow band, in units.' },
    sweep: { default: 0.52, min: 0.12, max: 0.85, about: 'Sideways angle the door shadow sweeps through, in radians.' },
    stretch: { default: 0.95, min: 0.5, max: 1.3, about: 'Seconds the shadow takes to stretch fully away after the latch shuts.' },
    glint: { default: 1, min: 0.55, max: 1.5, about: 'Size of the flash at the latch.' },
    sparks: { default: 16, min: 4, max: 28, about: 'Sparks thrown off by the latch.' },
    sparkSpeed: { default: 3.2, min: 1.6, max: 5.2, about: 'Speed of the sparks in units per second.' },
  },
  variants: {
    nightGate: {
      about: 'A tall gate in cold moonlight throws a long slow sweeping shadow with a bright glint.',
      colors: ['#8fb8ff', '#22366e', '#d9ecff'], speed: 0.85,
      params: { length: 2.85, breadth: 1.15, sweep: 0.78, stretch: 1.25, glint: 1.25, doorHeight: 1.12, sparks: 18 },
    },
    quickBolt: {
      about: 'A small snappy latch snaps shut fast and its short shadow flicks out with a few sparks.',
      speed: 1.3,
      params: { stretch: 0.55, length: 1.7, breadth: 0.78, sweep: 0.28, glint: 0.8, sparks: 8, slide: 0.14, sparkSpeed: 4.4 },
    },
    emberFlash: {
      about: 'A hot ember-orange flash bursts from the latch as the shadow stretches across a warm doorway.',
      colors: ['#ffb347', '#a81e1e', '#fff2c4'],
      params: { glint: 1.45, sparks: 26, sparkSpeed: 4.6, length: 2.0, sweep: 0.42, stretch: 0.82, breadth: 0.88 },
    },
    longShadow: {
      about: 'A tall door in low light casts an enormous long shadow that swings wide across the floor.',
      params: { length: 2.98, breadth: 1.25, sweep: 0.82, stretch: 1.3, doorHeight: 1.14, glint: 0.7, sparks: 6 },
    },
  },
  build(fx) {
    buildLatch(fx, false);
  },
  reduced(fx) {
    buildLatch(fx, true);
  },
});
