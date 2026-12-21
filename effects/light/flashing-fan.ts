import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { fanGrip, fanGuard, fanLamp, fanRotor } from '../../shapes/flashing-fan.ts';

const params = {
  blades: { default: 4, min: 3, max: 6, about: 'Number of spinning paddles.' },
  chord: { default: 0.57, min: 0.38, max: 0.72, about: 'Fraction of each sector filled by its blade.' },
  swing: { default: 0.12, min: 0.02, max: 0.84, about: 'Angle the grip swings to each side in radians.' },
  lamp: { default: 0.95, min: 0.65, max: 1.32, about: 'Reach of the star of light from the hub.' },
  flashes: { default: 3, min: 2, max: 5, about: 'Number of flashes during one two-second wave.' },
  trail: { default: 0.14, min: 0.07, max: 0.32, about: 'Fraction of a wave retained in the light trails.' },
  rim: { default: 0.092, min: 0.06, max: 0.145, about: 'Thickness of the protective hoop.' },
};

function draw(fx: Fx<keyof typeof params>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const count = Math.round(p.blades);
  const angle = (u: number) => (calm ? 0 : p.swing * Math.sin(TAU * u));
  const blink = (u: number) => calm ? 0.4 + 0.12 * Math.sin(TAU * u)
    : Math.pow(0.5 + 0.5 * Math.cos(TAU * Math.round(p.flashes) * u - 1.3), 5);
  // Swing around the bottom of the handle, keeping the light fixed to its axle.
  const point = (u: number, radius: number): [number, number] =>
    [-k * radius * Math.sin(angle(u)), k * (radius * Math.cos(angle(u)) - 1.15)];
  const pos = (u: number) => point(u, 1.15);
  const close = { size: keys([0, 1], [0.18, 1.04], [0.8, 0]) };
  if (!calm) {
    for (const radius of [2.18, 2.04, 1.15]) {
      fx.ribbon({
        name: 'lightTrails', path: (s, u) => point(u - p.trail * (1 - s), radius),
        width: u => k * (0.094 + 0.072 * blink(u)), taper: s => Math.sqrt(s),
        color: ['secondary', 'primary', 'accent', 'core'], glow: 0.55,
        close: { size: keys([0, 1], [0.32, 0]), alpha: keys([0, 1], [0.32, 0]) }, segments: 20,
      });
    }
  }
  fx.shape(fanGrip, {
    name: 'handle', pos, rot: angle, size: 1.64 * k, color: 'primary', color2: 'secondary',
    color3: 'accent', p: { grip: 0.105 }, close,
  });
  fx.shape(fanRotor, {
    name: 'blades', pos, size: k, rot: u => phase + angle(u) + (calm ? 0 : TAU * u),
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { count, chord: p.chord, lit: blink }, close,
  });
  fx.shape(fanGuard, {
    name: 'guard', pos, rot: angle, size: k, color: 'primary', color2: 'secondary', color3: 'accent',
    p: { rim: p.rim, lit: blink }, close,
  });
  fx.shape(disc, {
    name: 'hub', pos, size: 0.31 * k, color: 'secondary', color2: 'accent',
    p: { hole: -0.1, bloom: 0 }, close,
  });
  fx.shape(fanLamp, {
    name: 'flash', pos, size: k * p.lamp, rot: u => angle(u) + 0.2,
    color: 'accent', color2: 'core', glow: 0.42, p: { lit: blink }, close,
  });
  fx.sound('charge', { loop: true, volume: 0.14, pitch: 0.65 });
  fx.sound('pop', { when: 'stop', volume: 0.25, pitch: 1.3 });
}

export default defineEffect({
  id: 'light.flashing-fan',
  title: 'Flashing fan',
  category: 'light',
  use: 'Place the axle of a portable electric fan at the cue point to flash a signal as the blades spin.',
  find: {
    en: ['flashing light on fan', 'blinking fan hub', 'electric fan with LED blades', 'handheld fan waving light streaks'],
    zh: ['风扇闪灯', '发光电风扇', '手持风扇挥舞光轨'],
  },
  events: ['objective', 'ui.target'],
  timing: 'loop',
  duration: 2,
  release: 0.36,
  extent: 2.15,
  extentMax: 3.2,
  center: [0, -0.32],
  kind: 'orbit',
  objects: ['handle', 'blades', 'guard', 'hub'],
  params,
  variants: {
    waving: {
      about: 'A handheld fan swings side to side, trailing long ribbons of light.',
      params: { swing: 0.84, trail: 0.29, flashes: 4, blades: 3 },
      colors: ['#36e3ff', '#5031bd', '#ff70cf'],
    },
    warning: {
      about: 'A heavy orange safety guard surrounds three broad blades and a rapid warning lamp.',
      params: { swing: 0.02, flashes: 5, blades: 3, chord: 0.72, rim: 0.145, lamp: 1.24 },
      colors: ['#ff8826', '#a13236', '#ffdc53'],
    },
    turbine: {
      about: 'A compact six-blade turbine pulses slowly without a handle.',
      parts: { handle: { off: true }, lightTrails: { off: true } },
      params: { blades: 6, flashes: 2, chord: 0.43, swing: 0.02, lamp: 0.7 },
    },
    backspin: {
      about: 'The fan flashes as its blades turn the other way, counter-spinning under the strobe.',
      reverse: true,
      params: { swing: 0.02, flashes: 4, chord: 0.64, trail: 0.07, lamp: 1.06 },
      colors: ['#4fd8ff', '#2f3bd0', '#ffd24a'],
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
