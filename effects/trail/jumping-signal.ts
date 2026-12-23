import { defineEffect } from '../../core/index.ts';

const flight = 1.14;
const duration = 1.65;
const traceTime = 1.56;
const pulseTime = 1.48;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const round = (s: number) => Math.sqrt(Math.max(0, 4 * s * (1 - s)));

// Express time in hops so the emitter, the trace and each relay agree at the cusps.
function point(t: number, count: number, reach: number, height: number): [number, number] {
  const hop = Math.min(count - 1, Math.floor(t));
  const phase = t - hop;
  return [reach * t / count, height * (1 - 0.12 * hop) * 4 * phase * (1 - phase)];
}

export default defineEffect({
  id: 'trail.jumping-signal',
  title: 'Jumping glowing signal trail',
  category: 'trail',
  use: 'Place at the sender to show a signal hopping right from relay to relay, leaving a luminous trail.',
  find: {
    en: ['jumping glowing signal trail', 'bouncing pulse', 'network relay hop', 'arcing data packet', 'radio ping trail'],
    zh: ['跳跃发光信号轨迹', '弹跳光尾', '信号接力', '数据包跳跃', '无线电脉冲'],
  },
  events: ['jump'],
  timing: 'once',
  duration,
  extent: 2.95,
  extentMax: 4.12,
  center: [2.25, 0.6],
  kind: 'trail',
  objects: [],
  elemental: true,
  params: {
    hops: { default: 3, min: 2, max: 4, about: 'Number of jumps between the sender and the receiver.' },
    reach: { default: 4.5, min: 3.4, max: 5.4, about: 'Distance from the sender to the last relay.' },
    height: { default: 1.37, min: 0.72, max: 1.9, about: 'Height of the first arc before the jumps get lower.' },
    width: { default: 0.16, min: 0.09, max: 0.24, about: 'Breadth of the luminous trace.' },
    length: { default: 0.44, min: 0.25, max: 0.61, about: 'Fraction of the route retained behind the pulse.' },
    radius: { default: 0.18, min: 0.12, max: 0.25, about: 'Radius of the moving signal bead and its broadcast arcs.' },
    echo: { default: 0.44, min: 0.27, max: 0.63, about: 'Reach of each contact ripple at a relay.' },
  },
  variants: {
    express: { about: 'A quick blue double jump with a bold wake for a direct link.', speed: 1.32, colors: ['#1568de', '#312484', '#19a9d7'], params: { hops: 2, width: 0.21, length: 0.46, radius: 0.2 } },
    repeater: { about: 'Four low amber hops with broad echoes for a busy relay chain.', colors: ['#ffad23', '#e83916', '#ffea71'], params: { hops: 4, height: 0.8, echo: 0.6, radius: 0.14 } },
    beacon: { about: 'A slow violet beacon with a tall arc and a long afterimage for a distant receiver.', speed: 0.8, colors: ['#bb69ff', '#5533be', '#ff83c7'], params: { height: 1.82, length: 0.6, width: 0.22, radius: 0.23 } },
    sporeHop: { about: 'A pale green glowing spore hops low between small mite relays without radio arcs or landing rings, for organic or fungal signals.', colors: ['#93ff6e', '#2f7d4a', '#f2ffd0'], glow: 1.35, intensity: 1.2, params: { hops: 4, height: 1.05, width: 0.2, length: 0.44, radius: 0.22 }, parts: { broadcast: { off: true }, echoes: { off: true }, relays: { size: 2.1, brightness: 1.15, glow: 1.25 } } },
    budHop: { about: 'A bold icy-white light streak makes one short low hop between two earbuds with no relay marks, landing rings or radio arcs.', speed: 1.42, colors: ['#eafbff', '#35d6ff', '#b6fff1'], glow: 1.6, intensity: 1.24, density: 0.9, params: { hops: 2, reach: 3.5, height: 0.82, width: 0.23, length: 0.58, radius: 0.2, echo: 0.32 }, parts: { broadcast: { off: true }, echoes: { off: true }, relays: { off: true }, trace: { size: 1.25 }, wake: { size: 1.3 }, pulse: { size: 1.2 } } },
    linkChain: { about: 'Four bold hot-pink hops keep each glowing link lit behind the pulse, chaining the relays together into a visible link with every jump.', speed: 0.94, colors: ['#ff2d7a', '#7a1045', '#ffe38a'], glow: 1.3, intensity: 1.18, density: 1.15, params: { hops: 4, height: 1.18, width: 0.24, length: 0.61, radius: 0.25, echo: 0.63 }, parts: { trace: { size: 1.16, brightness: 1.1 }, wake: { size: 1.1 }, relays: { size: 1.28, brightness: 1.15, glow: 1.3 }, echoes: { size: 1.12 } } },
  },
  build(fx) {
    const { hops, reach, height, width, length, radius, echo } = fx.p as Record<'hops' | 'reach' | 'height' | 'width' | 'length' | 'radius' | 'echo', number>;
    const n = Math.round(hops);
    const k = Math.sqrt(fx.intensity);
    const dying = (u: number) => clamp((1 - u) * traceTime / (traceTime - flight));
    const position = (u: number) => point(n * clamp(u * pulseTime / flight), n, reach, height);
    const trail = (s: number, u: number) => {
      const end = clamp(u * traceTime / flight);
      return point(n * (end - (1 - s) * Math.min(end, length * dying(u))), n, reach, height);
    };
    const flat = fx.look.solid > 0;
    fx.ribbon({ name: 'wake', dur: traceTime, path: trail, segments: 64,
      width: u => width * k * (flat ? 1.4 : 2.2) * dying(u), taper: s => Math.sqrt(s),
      color: 'secondary', alpha: flat ? 1 : 0.36, glow: 0.55 });
    fx.ribbon({ name: 'trace', dur: traceTime, path: trail, segments: 64,
      width: u => width * k * dying(u), taper: s => Math.sqrt(s),
      color: ['secondary', 'primary', 'accent'], glow: 0.76 });
    fx.ribbon({ name: 'trace', dur: traceTime, path: trail, segments: 64,
      width: u => 0.34 * width * k * dying(u), taper: s => s,
      color: ['primary', 'accent', 'core'], glow: 0.85 });

    for (let i = 0; i <= n; i++) {
      const x = reach * i / n;
      const at = flight * i / n;
      fx.ribbon({ name: 'echoes', at, dur: i === n ? 0.34 : 0.4,
        path: (s, u) => {
          const angle = 2 * Math.PI * s;
          const r = echo * k * (1 - 0.85 * (1 - u) ** 3);
          return [x + Math.cos(angle) * r, 0.48 * Math.sin(angle) * r];
        }, width: u => echo * k * 0.35 * (1 - u * u) ** 1.5, color: 'accent', glow: 0.75 });
      fx.ribbon({ name: 'relays', at, dur: Math.min(0.64, 1.55 - at),
        path: (s, u) => [x + (2 * s - 1) * radius * k * (1 - u * u), 0],
        width: u => radius * k * 1.42 * (1 - u * u), taper: round, color: 'primary', glow: 0.72 });
    }
    const size = (u: number) => radius * k * clamp((1 - u) * pulseTime / 0.28);
    if (!flat) {
      fx.ribbon({ name: 'pulse', dur: pulseTime,
        path: (s, u) => {
          const [x, y] = position(u);
          return [x + (2 * s - 1) * 2.15 * size(u), y];
        }, width: u => 5.5 * size(u), taper: round, color: 'primary', alpha: 0.23, glow: 1 });
    }
    for (const [factor, color] of [[1.24, 'primary'], [0.76, 'core']] as const) {
      fx.ribbon({ name: 'pulse', dur: pulseTime,
        path: (s, u) => {
          const [x, y] = position(u);
          return [x + (2 * s - 1) * factor * size(u), y];
        }, width: u => 2.52 * factor * size(u), taper: round, color, glow: 0.88 });
    }
    for (let i = 0; i < 2; i++) {
      fx.ribbon({ name: 'broadcast', dur: pulseTime,
        path: (s, u) => {
          const [x, y] = position(u);
          const angle = 0.15 + 1.32 * s;
          const r = size(u) * (2.15 + 1.04 * i);
          return [x + r * Math.cos(angle), y + r * Math.sin(angle)];
        }, width: u => 0.72 * size(u), taper: round, color: i ? 'primary' : 'accent', glow: 0.78 });
    }
    fx.sprites({ name: 'sparks', sprite: 'spark', count: 12 * fx.intensity, emit: 0.34, life: [0.24, 0.5],
      speed: [1.2, 2.8], drag: 5, size: [0.05, 0.09], aspect: [1.3, 2.4], sizeOver: u => 1 - u,
      color: ['accent', 'primary'], glow: 0.72 });
    fx.sound('hit', { at: flight });
  },
  reduced(fx) {
    const { hops, reach, height, width, radius } = fx.p as Record<'hops' | 'reach' | 'height' | 'width' | 'radius', number>;
    const n = Math.round(hops);
    const weight = (u: number) => Math.sqrt(fx.intensity) * clamp(u * 6) * clamp((1 - u) * 4);
    fx.ribbon({ name: 'trace', dur: traceTime, segments: 72,
      path: s => point(n * s, n, reach, height), width: u => width * 0.65 * weight(u),
      color: ['secondary', 'primary', 'accent'], glow: 0.45 });
    for (let i = 0; i <= n; i++) {
      fx.ribbon({ name: 'relays', dur: traceTime,
        path: (s, u) => [reach * i / n + (2 * s - 1) * radius * weight(u), 0],
        width: u => 2 * radius * weight(u), taper: round, color: i === n ? 'core' : 'accent', glow: 0.6 });
    }
    fx.sound('hit', { at: flight });
  },
});
