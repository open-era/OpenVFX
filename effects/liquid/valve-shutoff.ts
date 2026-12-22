import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { arrestedStream, shutoffPipe, valveGate, valveWheel } from '../../shapes/valve-shutoff.ts';

type Controls = 'reach' | 'bore' | 'wheel' | 'arrival' | 'ripples' | 'bubbles' | 'turns';
const duration = 2.4;

function shutoff(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { reach, bore, wheel, arrival, ripples, bubbles, turns } = fx.p as Record<Controls, number>;
    const phase = fx.rand.angle();
    const hub = bore + 0.14 + wheel * 0.88;
    const scale = reach * Math.sqrt(fx.intensity);
    const size = (u: number) => scale * (0.55 + 0.45 * ease.outCubic(clamp01(u / 0.09)))
      * (1 - ease.in(clamp01((u - 0.72) / 0.18)));
    const travel = (u: number) => clamp01(u * duration / arrival);
    const shut = (u: number) => ease.in(clamp01((travel(u) - 0.43) / 0.57));
    const seal = (u: number) => ease.in(clamp01((travel(u) - 0.85) / 0.15));
    const flow = {
      bore, froth: Math.round(bubbles), seal,
      front: (u: number) => -0.066 - (calm ? 0.28 : 0.73) * (1 - travel(u)),
      phase: (u: number) => phase + travel(u) * (calm ? 1.4 : 11),
      ripple: (u: number) => ripples * (calm ? 0.33 : 1) * (1 - 0.92 * seal(u)),
      pressure: (u: number) => 0.07 + (calm ? 0.12 : 1.16) * clamp01((u * duration - arrival) / 0.59),
    };
    // Give the glowing liquid round bore thickness, framed by 3D pipe flange hoops and layered gate/wheel solids.
    for (const [t, g, a] of [[-0.68, 0.08, 0.72], [0.68, 0.08, 0.72], [0, 0.38, 1]] as const) {
      fx.shape(arrestedStream, {
        name: 'liquid', dur: duration, facing: 'upright',
        pos: u => [0, 0, t * bore * size(u)],
        size: t === 0 ? size : [size, u => size(u) * Math.sqrt(1 - t * t)],
        color: 'primary', color2: 'secondary', color3: 'core',
        alpha: a, glow: g, p: flow,
      });
    }
    fx.shape(arrestedStream, {
      name: 'bubbles', dur: duration, facing: 'upright',
      pos: u => [0, 0, 0.32 * bore * size(u)], size,
      color: 'core', color2: 'accent', glow: 0.42,
      p: { ...flow, bubbles: 1 },
    });
    for (const [xAt, rOff, w] of [[-0.86, 0.055, 0.072], [-0.155, 0.05, 0.064], [0.155, 0.05, 0.064], [0.86, 0.055, 0.072]] as const) {
      fx.ribbon({
        name: 'pipe', dur: duration, segments: 20,
        path: (s, u) => {
          const sc = size(u);
          const rad = (bore + rOff) * sc;
          const ang = s * Math.PI * 2 + 0.06;
          return [xAt * sc, Math.cos(ang) * rad, Math.sin(ang) * rad];
        },
        width: u => w * size(u), taper: () => 1,
        alpha: u => 1 - ease.in(clamp01((u - 0.72) / 0.18)),
        color: ['secondary', 'primary', 'core'], glow: 0.04,
      });
    }
    fx.shape(shutoffPipe, {
      name: 'pipe', dur: duration, facing: 'upright', pos: [0, 0, 0], size,
      color: 'secondary', color2: 'primary', color3: 'core', p: { bore },
    });
    for (const dz of [-0.04, 0, 0.04]) {
      fx.shape(valveGate, {
        name: 'gate', dur: duration, facing: 'upright',
        pos: u => [0, 0, dz * size(u)], size,
        color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
        p: { bore, shut, hub },
      });
    }
    for (const dz of [-0.03, 0, 0.03]) {
      fx.shape(valveWheel, {
        name: 'wheel', dur: duration, facing: 'upright',
        size: u => size(u) * wheel, pos: u => [0, size(u) * hub, dz * size(u)],
        color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
        p: { turn: u => phase + (calm ? 0.45 : 2 * Math.PI * turns) * ease.out(clamp01((travel(u) - 0.26) / 0.74)) },
      });
    }
    fx.sound('hit', { at: arrival, volume: 0.38, pitch: 0.76 });
    fx.signal('closed', arrival);
  };
}

export default defineEffect({
  id: 'liquid.valve-shutoff', title: 'Glowing liquid stops at valve', category: 'liquid',
  use: 'Place at a shutoff valve to show luminous fluid hitting the closed gate from the left and settling behind it.',
  find: {
    en: ['glowing liquid stops at valve', 'pipe flow cut off', 'coolant valve closes', 'luminous fluid blocked by gate', 'water hammer', 'turn off the supply'],
    zh: ['发光液体在阀门处停止', '关闭阀门', '管道断流', '冷却液被截断', '水锤回波'],
  },
  events: ['hit.blocked'], timing: 'once', duration, extent: 2, extentMax: 2.6, elemental: true,
  kind: 'liquid', objects: ['pipe', 'gate', 'wheel'],
  params: {
    reach: { default: 2, min: 1.35, max: 2.6, about: 'Half-length of the pipe and its couplings in effect units.' },
    bore: { default: 0.16, min: 0.11, max: 0.22, about: 'Inside radius of the pipe relative to its reach.' },
    wheel: { default: 0.23, min: 0.16, max: 0.31, about: 'Radius of the handwheel relative to the pipe reach.' },
    arrival: { default: 1.05, min: 0.72, max: 1.36, about: 'Seconds until the gate seats and the liquid stops.' },
    ripples: { default: 0.16, min: 0.045, max: 0.28, about: 'Height of waves on the approaching liquid in bore radii.' },
    bubbles: { default: 6, min: 3, max: 10, about: 'Number of air pockets per unit of normalized pipe length.' },
    turns: { default: 0.66, min: 0.25, max: 1.25, about: 'Revolutions of the handwheel before it locks.' },
  },
  variants: {
    coolant: { about: 'A slim blue coolant feed with a small quick-closing tap.', colors: ['#26e9ed', '#18478c', '#86c9ff'],
      params: { bore: 0.115, wheel: 0.17, arrival: 0.76, turns: 0.38 }, speed: 1.2 },
    molten: { about: 'A wide furnace line traps a slow slug of luminous orange melt.', colors: ['#ff7827', '#8e252c', '#ffc744'],
      params: { bore: 0.215, arrival: 1.32, bubbles: 3, wheel: 0.29, ripples: 0.07 }, speed: 0.82 },
    toxic: { about: 'A short waste pipe shuts against frothing green sludge.', colors: ['#9deb28', '#126058', '#ffe33b'],
      params: { reach: 1.52, wheel: 0.27, ripples: 0.26, bubbles: 10, turns: 1.1 } },
  },
  build: shutoff(false), reduced: shutoff(true),
});
