import { defineEffect, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { contactRing, gearWheel, sealLatch, springTooth } from '../../shapes/gear-tooth-rebound.ts';

type Params = 'radius' | 'teeth' | 'amplitude' | 'frequency' | 'damping' | 'shudder' | 'sparks' | 'ping' | 'latch';

// One slap and recoil per second: 15 drawings in toon and 12 in pixel, so the loop joins cleanly.
const PERIOD = 1;
// Tip shear (quad units) at full press, and the wheel quad half-size per unit of `radius`.
const LEAN = 0.16;
const SIZE = 1.42;
// Part of the period spent winding the tooth back into the stop after the spring-back has settled.
const WIND = 0.45;
// Small delay after the boundary so the burst starts inside the period and the loop seam stays clean.
const SLAP = 0.03;

/** Shared builder for the full play and the calm reduced-motion version (`calm`). */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, teeth, amplitude, frequency, damping, shudder, sparks, ping, latch } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const S = SIZE * radius * k;
  const n = Math.round(teeth);
  const cycles = calm ? 1 : Math.max(1, Math.round(frequency));
  const amp = amplitude * (calm ? 0.62 : 1);
  const dmp = damping * (calm ? 1.8 : 1);
  const shud = shudder * (calm ? 0.16 : 1);

  // Tooth deflection over the period: 1 = jammed against the pawl at the boundary. It springs back with a
  // damped wobble, settles, then strains forward again to full press at u = 1.
  const pressAt = (u: number): number => {
    const tail = u <= 1 - WIND ? 0 : ((u - (1 - WIND)) / WIND) ** 2;
    const recoil = Math.exp(-dmp * u) * Math.cos(TAU * cycles * u);
    return recoil * (1 - tail) + tail;
  };
  // Whole-wheel shudder: a jolt decaying from the slap, then a faint strain while winding up again.
  const joltAt = (u: number): number => {
    const jolt = 0.09 * Math.exp(-5 * u) * Math.sin(TAU * 3 * u);
    const strain = 0.010 * Math.sin(TAU * 3 * u) * Math.max(0, (u - 0.55) / 0.45) ** 2;
    return shud * (jolt + strain);
  };
  const heatAt = (u: number): number => Math.min(1, Math.max(0, pressAt(u)));

  const contact: Vec2 = [0.19 * S, 0.77 * S];
  const close = { size: keys([0, 1], [0.12, 1.05], [0.55, 0.42], [0.72, 0]) };

  // ---- 1. The cog wheel (object): rim, teeth, spokes and hub under the stopping pawl.
  fx.shape(gearWheel, {
    name: 'wheel', size: S, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.22,
    p: { turn: (u) => joltAt(u), teeth: n },
    close,
  });

  // ---- 2. The springy tooth (effect): bends into the pawl, springs back and wobbles.
  fx.shape(springTooth, {
    name: 'tooth', size: S, color: 'accent', color2: 'core', color3: 'secondary', glow: 0.4,
    p: { turn: (u) => joltAt(u), lean: (u) => LEAN * amp * pressAt(u) },
    close,
  });

  // ---- 3. The fixed seal pawl (object) sitting in the next tooth gap, drawn over the tooth's tip.
  fx.shape(sealLatch, {
    name: 'latch', size: S, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.28,
    p: { teeth: n, latch, heat: (u) => heatAt(u) },
    close,
  });

  // ---- 4. Contact flash (`ping`): a quick starburst plus a thin expanding ring at the pawl face.
  const pingSize = 0.38 * S * ping;
  fx.shape(burst, {
    name: 'ping', at: SLAP, pos: contact, size: pingSize,
    color: 'core', color2: 'accent', glow: 0.6,
    p: {
      radius: keys([0, 0.0], [0.07, 1.0], [0.20, 0.55], [0.35, 0.0], [1, 0.0]),
      spikes: 7, sharp: 1.45, inner: 0.2, jitter: 0.35,
    },
    close: { size: keys([0, 1], [0.28, 0]) },
  });
  fx.shape(contactRing, {
    name: 'ping', at: SLAP, pos: contact, size: 0.42 * S * ping,
    color: 'accent', color2: 'core', glow: 0.45,
    p: {
      radius: keys([0, 0.0], [0.06, 0.32], [0.48, 0.98], [1, 0.98]),
      width: keys([0, 0.0], [0.05, 0.13], [0.30, 0.055], [0.48, 0.0], [1, 0.0]),
      bloom: 0.85,
    },
    close: { size: keys([0, 1], [0.28, 0]) },
  });

  // ---- 5. Sparks kicked off the pawl face, falling under the game's gravity.
  const sparkCount = Math.max(1, Math.round(sparks * fx.intensity * (calm ? 0.6 : 1)));
  fx.sprites({
    name: 'sparks', at: SLAP, sprite: 'spark', count: sparkCount, emit: 0.06,
    from: { shape: 'point', at: contact }, dir: 0.42, spread: 1.35,
    speed: [1.5, 3.4], gravity: 4.2, drag: 2.2,
    life: [0.25, 0.5], size: [0.035 * radius * k, 0.075 * radius * k],
    aspect: [1.5, 3.0], rot: 'velocity',
    color: ['core', 'accent', 'primary'], alphaOver: fall(0.25), glow: 0.85,
    close: { size: keys([0, 1], [0.35, 0]) },
  });

  // ---- Sound and camera feel on each slap.
  fx.sound('click', { at: SLAP, volume: 0.34, pitch: 0.62 });
  fx.feel({ at: SLAP, shake: 0.1 });
}

export default defineEffect({
  id: 'tech.gear-tooth-rebound',
  title: 'Rebounding gear tooth',
  category: 'tech',
  use: 'Place on a jammed cogwheel or mechanism where one stubborn tooth keeps slapping against its stop.',
  find: {
    en: ['gear tooth keeps bouncing back', 'jammed gear tooth spring back', 'stuck cog tooth recoil', 'seized gear wheel shudder'],
    zh: ['齿轮齿反复弹回', '卡住的齿轮弹回', '齿轮抖动卡滞', '机械齿撞击回弹'],
  },
  events: ['objective'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.35,
  attack: 0.01,
  extent: 1.8,
  extentMax: 2.6,
  kind: 'jolt',
  objects: ['wheel', 'latch'],
  params: {
    radius: { default: 1, min: 0.72, max: 1.3, about: 'Radius of the whole wheel, tooth and pawl.' },
    teeth: { default: 12, min: 8, max: 16, about: 'Number of teeth around the wheel, rounded to a whole number.' },
    amplitude: { default: 1, min: 0.65, max: 1.55, about: 'How far the tooth bends into the pawl and springs back.' },
    frequency: { default: 2, min: 1, max: 4, about: 'Spring-back wobbles per second, rounded to a whole number.' },
    damping: { default: 2.4, min: 1.2, max: 5.5, about: 'How quickly the spring-back wobble dies away.' },
    shudder: { default: 0.8, min: 0.1, max: 1.5, about: 'How hard the whole wheel shudders on each slap.' },
    sparks: { default: 10, min: 2, max: 24, about: 'Sparks thrown off the pawl face on each slap.' },
    ping: { default: 1, min: 0.5, max: 1.4, about: 'Size of the contact starburst and ring.' },
    latch: { default: 1, min: 0.6, max: 1.1, about: 'Size of the fixed pawl block.' },
  },
  variants: {
    brass: {
      about: 'A warm brass watch gear with many fine teeth and a bright pale contact flash.',
      colors: ['#f0b449', '#7a3a14', '#ff8a3c', '#fff2c2'],
      params: { teeth: 16, amplitude: 0.85, latch: 0.85, ping: 1.15, sparks: 8 },
    },
    heavy: {
      about: 'A big slow iron drive wheel with few teeth, a heavy shudder and fewer sparks.',
      colors: ['#93a8b8', '#273142', '#c9d8e2', '#f2ffff'],
      speed: 0.72,
      params: { radius: 1.14, teeth: 8, amplitude: 1.15, damping: 1.8, shudder: 1.35, sparks: 4, ping: 0.8, latch: 1.1 },
    },
    loose: {
      about: 'The seal pawl is gone and the freed tooth flails back with many hot sparks.',
      colors: ['#ff5d3a', '#7a1e12', '#ffd166', '#fff6e0'],
      speed: 1.25, glow: 1.15,
      params: { amplitude: 1.5, frequency: 3, damping: 1.3, sparks: 22, ping: 1.35 },
      parts: { latch: { off: true } },
    },
    tiny: {
      about: 'A small fast eight-tooth cog for a handheld trinket or tiny mechanism.',
      colors: ['#5ce1c4', '#145252', '#b9ffe9', '#f2fffa'],
      scale: 0.78, speed: 1.4,
      params: { radius: 0.85, teeth: 8, amplitude: 0.8, frequency: 3, damping: 3.4, sparks: 6, ping: 0.75, latch: 0.8 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
