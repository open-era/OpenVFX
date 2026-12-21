import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { countdownWorld, orbitalNumeral } from '../../shapes/orbital-countdown.ts';

type Controls = 'start' | 'turns' | 'radius' | 'tilt' | 'planetSize' | 'digitSize' | 'tube' | 'bands' | 'tail';

function build(fx: Fx<Controls>) {
  const { start, turns, radius, tilt, planetSize, digitSize, tube, bands, tail } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced;
  const first = Math.round(start);
  const phase = fx.rand.range(-0.19, 0.19);
  const drift = fx.rand.range(-2.8, 2.8);
  const end = 5 / fx.duration;
  const clock = (u: number) => Math.min(1, u / end);
  const step = (u: number) => Math.floor(first * clock(u));
  const beat = (u: number) => Math.exp(-7 * (first * u / end - step(u)));
  const scale = keys([0, 0.2], [0.05, 1], [0.87, 1], [0.97, 0]);
  const spin = (u: number) => -TAU / 4 + phase + (calm ? 0 : TAU * turns * (clock(u)-1));
  // The short axis always clears the cloud deck, even with the largest tubes.
  const minor = planetSize + digitSize * 0.84 + radius * tilt;
  const major = planetSize + digitSize * 0.68 + radius;
  const point = (a: number, u: number): [number, number] => {
    const x = k * scale(u) * major * Math.cos(a);
    const y = k * scale(u) * minor * Math.sin(a);
    return [0.96*x - 0.28*y, 0.28*x + 0.96*y];
  };
  fx.shape(countdownWorld, {
    name: 'planet', color: 'secondary', color2: 'primary', color3: 'accent', rot: -0.22,
    size: u => k * planetSize / 0.83 * scale(u), glow: 0,
    p: { drift: u => drift + (calm ? 0 : 2.1*u), bands },
  });
  // Each comet tail stops short of the preceding tube, leaving a reading gap.
  for (let i = 0; i < 3; i++) {
    const angle = (u: number) => spin(u) - i * TAU / 3;
    const present = (u: number) => Math.min(1, Math.max(0, first - u * first / end - i + 1) * 3);
    const visible = (u: number) => i === 0 ? scale(u) : scale(u) * present(u);
    const digit = (u: number) => Math.max(0, first - step(u) - i);
    const weight = i === 0 ? 1 : 0.68;
    const gap = Math.max(0.29, 1.04 * digitSize * weight / minor);
    fx.ribbon({
      name: 'orbit', dur: 5, segments: 40,
      path: (s, u) => point(angle(u*end) - gap - (1-s)*Math.min(tail, TAU/3 - gap - 0.29), u*end),
      width: u => k * 0.115 * visible(u*end) * weight * Math.min(1, (1-u)*16), taper: s => 0.26 + 0.74*s*s,
      color: ['secondary', 'primary', 'accent'], glow: 0.46,
    });
    fx.shape(orbitalNumeral, {
      name: i === 0 ? 'countdown' : 'upcoming', pos: u => point(angle(u), u),
      size: u => k * digitSize * weight * Math.sqrt(visible(u)) * (1 + (calm ? 0 : 0.1*beat(u) - 0.08*Math.sin(angle(u)))),
      alpha: u => visible(u),
      color: i === 0 ? 'accent' : 'primary', color2: i === 0 ? 'core' : 'accent', color3: 'primary',
      p: { digit, tube, light: u => calm ? 0.8 : 0.72 + 0.46*beat(u) }, glow: 0.36,
    });
  }
  // At zero the last digit hangs in front as the finish line draws itself around the planet.
  fx.ribbon({ name: 'finish', at: 5, dur: 1.16, segments: 80,
    path: (s,u) => point(-TAU/4 + phase + 0.31 + (TAU-0.62)*s, (5+1.16*u)/fx.duration),
    head: u => calm ? 1 : ease.outCubic(Math.min(1,u*2.2)),
    width: keys([0,0],[0.16,0.085*k],[0.46,0.045*k],[0.86,0]),
    color: ['accent','core','primary','secondary'], glow: 0.52,
  });
  for (let j = 0; j < first; j++) {
    fx.sound('pop', { at: 5 * j / first, volume: 0.21, pitch: 0.9 + 0.42*j/first });
  }
  fx.sound('sparkle', { at: 5, volume: 0.4, pitch: 1.14 });
  fx.signal('zero', 5);
}

export default defineEffect({
  id: 'cosmic.orbital-countdown', title: 'Glowing countdown digits orbit a planet', category: 'cosmic',
  use: 'Centre on a launch destination to count down to orbital insertion and signal zero after five seconds.',
  find: {
    en: ['glowing countdown digits orbit planet', 'planetary launch countdown', 'orbiting neon numbers', 'gas giant timer', 'space countdown to zero'],
    zh: ['环绕行星的发光倒计时数字', '太空倒计时', '星球发射计时', '轨道数字', '气态巨行星'],
  },
  events: ['level.start'], timing: 'once', duration: 6.4, elemental: true,
  extent: 2.93, extentMax: 3.85, kind: 'orbit', objects: ['planet'],
  params: {
    start: { default: 5, min: 3, max: 9, about: 'First whole digit of the countdown to zero.' },
    turns: { default: 1, min: 0.5, max: 1.65, about: 'Revolutions completed by the last tick.' },
    radius: { default: 0.84, min: 0.58, max: 1.12, about: 'Clearance beyond the planet and digit on the long axis.' },
    tilt: { default: 0.24, min: 0.04, max: 0.84, about: 'Share of the orbital clearance retained on the short axis.' },
    planetSize: { default: 0.94, min: 0.68, max: 1.2, about: 'Radius of the banded planet.' },
    digitSize: { default: 0.65, min: 0.5, max: 0.82, about: 'Half size of the leading luminous numeral.' },
    tube: { default: 0.1, min: 0.078, max: 0.135, about: 'Radius of the glowing strokes in a numeral.' },
    bands: { default: 4.6, min: 2.4, max: 7.6, about: 'Cloud bands across the gas giant.' },
    tail: { default: 1.49, min: 0.65, max: 1.62, about: 'Arc in radians swept behind each number.' },
  },
  variants: {
    launch: { about: 'Three heavy amber numbers sweep low around a red giant before launch.',
      colors: ['#ff753f','#93234e','#ffbe42','#fff2b7'], params: { start: 3, turns: 0.65, planetSize: 1.2, tilt: 0.06, tube: 0.13 } },
    iceMoon: { about: 'Nine blue digits count down around a small moon in a wide orbit.',
      colors: ['#68e5fc','#314399','#b5fbff','#ffffff'], params: { start: 9, radius: 1.1, planetSize: 0.69, tilt: 0.78, bands: 2.6 } },
    sprint: { about: 'A quick, close pass with large digits and short trailing lines.',
      speed: 1.3, params: { turns: 1.55, radius: 0.6, tail: 0.71, digitSize: 0.81 } },
    rivers: { about: 'Three turquoise rivers stream around a deep blue ocean planet with no numbers.',
      colors: ['#2fe0c8','#1746a8','#9affea','#eaffff'],
      glow: 1.35,
      params: { turns: 1.4, radius: 0.8, tilt: 0.84, planetSize: 1.12, digitSize: 0.5, bands: 2.4, tail: 1.62 },
      parts: { countdown: { off: true }, upcoming: { off: true }, orbit: { size: 2.9, glow: 1.6 } } },
  },
  build, reduced: build,
});
