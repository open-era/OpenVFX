import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { rotaryPlate } from '../../shapes/rotary-plate.ts';

const duration = 1.6;
const stop = 0.74;

// The spring picks up speed after release, then brakes against the pawl.
function travel(u: number, release: number) {
  if (u < release) return ease.smooth(Math.max(0, (u - 0.04) / (release - 0.04)));
  if (u < stop) {
    const t = (u - release) / (stop - release);
    return 1 - t * t * (2.6 - 1.6 * t);
  }
  const t = Math.min(1, (u - stop) / 0.085);
  return -0.035 * Math.sin(Math.PI * t) * (1 - t);
}

function polar3(radius: number, angle: number, z: number): [number, number, number] {
  return [radius * Math.cos(angle), radius * Math.sin(angle), z];
}

function rotary(calm: boolean) {
  return function build(fx: Fx) {
    const { radius, width, count, bore, sweep, release, marker, track } = fx.p as Record<
      'radius' | 'width' | 'count' | 'bore' | 'sweep' | 'release' | 'marker' | 'track', number>;
    const home = Math.PI / 2 + fx.rand.range(-0.16, 0.16);
    const arc = sweep * (calm ? 0.105 : 1);
    const size = radius * Math.sqrt(fx.intensity) / 0.71;
    const show = keys([0, 0.53], [0.07, 1], [0.82, 1], [0.89, 0.66], [0.95, 0], [1, 0]);
    const scale = (u: number) => size * show(u);
    const angle = (u: number) => home - arc * travel(u, release);
    const inside = 0.71 - width / 2 - 0.08;
    const common = { dur: duration, glow: 0.15 };

    // Three flush upright wheel slices give the perforated dial plate real machined thickness through the finger holes.
    for (const [zStep, wGlow] of [[-0.14, 0], [-0.07, 0], [0, 0.15]] as const) {
      fx.shape(rotaryPlate, {
        ...common, glow: wGlow, name: 'wheel', facing: 'upright',
        pos: u => [0, 0, zStep * radius * show(u)],
        size: scale, rot: angle, color: 'primary', color2: 'secondary', color3: 'accent',
        p: { count: Math.round(count), width, bore },
      });
    }
    const markers = { ...common, alpha: keys([0, 1], [0.82, 1], [0.95, 0], [1, 0]) };
    // The arc shows the actual angle still to be undone, not a free-running spinner.
    fx.ribbon({
      ...markers, name: 'returnArc', segments: 44, color: ['secondary', 'accent', 'core'],
      path: (s, u) => polar3(inside * scale(u), home - arc * s * Math.max(0.001, travel(u, release)), 0.035 * radius * show(u)),
      width: u => scale(u) * track * Math.min(1, Math.max(0, travel(u, release)) * 7),
      taper: s => 0.65 + 0.35 * s,
    });
    fx.ribbon({
      ...markers, name: 'stop', color: ['core', 'accent'], segments: 4,
      path: (s, u) => polar3((0.71 + width / 2 + 0.018 + 0.135 * s) * scale(u), home, 0.065 * radius * show(u)),
      width: u => scale(u) * marker * 2.05, taper: s => 0.12 + s,
    });
    fx.shape(disc, {
      ...common, name: 'pin', facing: 'upright', pos: u => polar3(0.71 * scale(u), angle(u), 0.055 * radius * show(u)),
      size: u => marker * scale(u), color: 'secondary', color2: 'core', p: { radius: 0.92, hole: -0.1, bloom: 0.25 },
    });
    fx.ribbon({
      ...markers, name: 'pin', segments: 4, color: ['core', 'accent'],
      path: (s, u) => polar3((0.71 - width / 2 - 0.17 + s * 0.18) * scale(u), angle(u), 0.06 * radius * show(u)),
      width: u => scale(u) * marker * 1.7, taper: s => 0.04 + s,
    });
    fx.shape(ring, {
      name: 'catch', at: duration * stop, dur: 0.21, facing: 'upright', pos: polar3(0.71 * size, home, 0.08 * radius),
      size: u => size * marker * (1.25 + (calm ? 0.55 : 2.1) * ease.out(u)),
      color: 'core', color2: 'primary', glow: 0.48,
      p: { radius: 0.69, width: u => 0.28 * (1 - u * u), bloom: 0.35 }, alpha: u => 1 - u * u,
    });
    fx.sound('tick', { at: release * duration, volume: 0.4 });
    fx.sound('tick', { at: stop * duration, volume: 0.85 });
  };
}

export default defineEffect({
  id: 'ui.rotary-ring-return',
  title: 'Rotary ring spinning back',
  category: 'ui',
  use: 'Centre on a dial or ability icon when a selection winds up and springs back to its starting notch.',
  find: {
    en: ['rotary ring spinning back', 'spring return dial', 'rotary phone dial rewind', 'selector wheel snaps back', 'reverse spin to home'],
    zh: ['旋转环回转', '拨号盘回弹', '转盘反转复位', '旋钮自动回位', '老式电话拨盘回转'],
  },
  events: ['ui.select', 'ui.ready'], timing: 'once', duration,
  extent: 2.15, extentMax: 3.12, kind: 'rings', objects: [], elemental: true,
  params: {
    radius: { default: 1.4, min: 0.92, max: 2, about: 'Radius of the path through the finger holes.' },
    width: { default: 0.28, min: 0.2, max: 0.34, about: 'Depth of the perforated band across the dial face.' },
    count: { default: 10, min: 6, max: 14, about: 'Number of sockets including the solid index socket.' },
    bore: { default: 0.61, min: 0.32, max: 0.73, about: 'Fraction of the band drilled away at each socket.' },
    sweep: { default: 4.45, min: 1.5, max: 5.75, about: 'Radians wound clockwise before the dial spins back.' },
    release: { default: 0.31, min: 0.23, max: 0.45, about: 'Fraction of the play spent winding up before the spring is released.' },
    marker: { default: 0.115, min: 0.075, max: 0.15, about: 'Size of the moving pin and matching stop.' },
    track: { default: 0.096, min: 0.04, max: 0.12, about: 'Width of the path traced inside the wheel.' },
  },
  variants: {
    fineDial: { about: 'A precise short return for small menu steps.', speed: 1.4, params: { width: 0.2, count: 14, sweep: 1.75, track: 0.045 } },
    brassLock: { about: 'A heavy brass wheel takes a long turn before dropping into its notch.', colors: ['#e69642', '#713e35', '#ffdb79'], speed: 0.79, params: { count: 6, width: 0.34, marker: 0.15, release: 0.43, bore: 0.37 } },
    longReturn: { about: 'A cool blue dial pays out almost a full turn of bright ribbon before resetting.', colors: ['#50c6ff', '#5144ae', '#68ffce'], params: { sweep: 5.7, track: 0.12, release: 0.24, bore: 0.72 } },
  },
  build: rotary(false),
  reduced: rotary(true),
});
