import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { threadCarrier, threadLight } from '../../shapes/thread-carrier.ts';

type Param = 'count' | 'length' | 'sway' | 'slack' | 'width' | 'radius' | 'passes' | 'wings';
const period = 4;

function stringLights(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const gaps = Math.round(p.count) - 1;
  const phase = fx.rand.range(0, TAU);
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const width = p.width * k * (soft ? 1 : 1.25);
  const wings = Math.round(p.wings);
  const close = { size: keys([0, 1], [0.18, 1.08], [0.72, 0], [1, 0]) };
  const passes = calm ? 1 : Math.round(p.passes);
  const sweep = (u: number) => 0.5 - 0.5 * Math.cos(TAU * u * passes);
  const front = (u: number) => calm ? 0.48 + sweep(u) * 0.04 : sweep(u);

  // The moving row and every span use the same clock. Slack vanishes exactly
  // at the eyelets, even when the pulse is halfway through a change of course.
  function pin(s: number, u: number): Vec2 {
    const t = u * TAU;
    const a = phase + s * TAU * 1.12;
    const motion = calm ? 0.06 : 1;
    const x = (s - 0.5) * p.length + motion * (0.17 * Math.sin(t + phase) + 0.055 * Math.cos(a + t));
    const y = p.sway * ((1 - motion) * Math.sin(a) + motion * (Math.sin(a - t) + 0.21 * Math.cos(t * 2 + s * 4)));
    return [x, y];
  }
  function thread(s: number, u: number): Vec2 {
    const z = s * gaps;
    const i = Math.min(gaps - 1, Math.floor(z));
    const f = z - i;
    const a = pin(i / gaps, u), b = pin((i + 1) / gaps, u);
    const belly = p.slack * 4 * f * (1 - f) * (1 + (calm ? 0.02 : 0.22) * Math.sin(phase + TAU * (s - u)));
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - belly];
  }
  const line = {
    path: thread, dur: period, segments: gaps * 10,
    close: {
      size: keys([0, 1], [0.14, 1.04], [0.55, 0], [1, 0]),
      alpha: keys([0, 1], [0.4, 1], [0.55, 0], [1, 0]),
    },
  };
  fx.ribbon({ ...line, name: 'radiance', width: width * (soft ? 4.4 : 1.8), color: ['secondary', 'primary', 'secondary'], alpha: soft ? 0.28 : 1, glow: 0.65 });
  fx.ribbon({ ...line, name: 'thread', width: width * 1.24, color: ['primary', 'accent', 'primary'], glow: 0.4 });
  fx.ribbon({ ...line, name: 'thread', width: width * 0.46, color: 'core', glow: 0.82 });
  fx.ribbon({
    ...line, name: 'pulse', segments: 16, width: width * 1.9,
    tail: u => Math.max(0, front(u) - 0.095), head: u => Math.min(1, front(u) + 0.095),
    color: 'accent', taper: s => Math.sin(s * Math.PI), glow: 0.95,
  });
  for (let i = 0; i <= gaps; i++) {
    const s = i / gaps;
    const pos = (u: number) => pin(s, u);
    const contact = (u: number) => Math.exp(-190 * (s - front(u)) ** 2);
    const size = Math.min(p.radius * (1 + 0.61 * wings), 0.47 * p.length / gaps) * k;
    fx.shape(threadCarrier, {
      name: 'clasps', dur: period, pos, size, close,
      color: 'primary', color2: 'secondary', color3: 'accent',
      rot: u => (calm ? 0.025 : 0.16) * Math.cos(phase + s * 5 - u * TAU),
      p: { wings, spin: u => calm ? 0 : u * TAU * 16 },
    });
    fx.shape(threadLight, {
      name: 'pins', dur: period, pos, close,
      size: u => size * (wings ? 0.46 : 0.84) * (1 + 0.4 * contact(u)),
      p: { flare: u => 0.46 + 0.34 * contact(u) }, color: 'accent', color2: 'core', glow: 0.66,
    });
  }
  fx.shape(threadLight, {
    name: 'pulse', dur: period, pos: u => thread(front(u), u), close,
    size: u => k * p.radius * (0.91 + 0.19 * Math.sin(TAU * passes * u) ** 2),
    p: { flare: 0.82 }, color: 'accent', color2: 'core', glow: 0.86,
  });
  fx.sound('sparkle', { volume: 0.24, pitch: 1.15 });
}

export default defineEffect({
  id: 'light.moving-thread',
  title: 'Glowing thread linking a moving line',
  category: 'light', kind: 'cord', objects: ['clasps'],
  use: 'Centre this on a moving formation to keep a glowing thread strung between its members until they break ranks.',
  find: {
    en: ['glowing thread linking moving line', 'light string between moving points', 'linked formation', 'swaying filament', 'luminous tether'],
    zh: ['发光丝线连接移动队列', '移动光点连线', '摇曳光丝', '发光牵引线'],
  },
  events: ['charge.gather'],
  timing: 'loop', duration: period, release: 0.4, elemental: true,
  extent: 3.05, extentMax: 3.95,
  params: {
    count: { default: 6, min: 3, max: 7, about: 'Number of moving attachment points along the thread.' },
    length: { default: 4.9, min: 3.8, max: 6.25, about: 'End to end span of the moving row.' },
    sway: { default: 0.68, min: 0.18, max: 1.18, about: 'Height of the wave passing through the formation.' },
    slack: { default: 0.16, min: 0.015, max: 0.35, about: 'Depth of the bow in each hanging span.' },
    width: { default: 0.087, min: 0.055, max: 0.125, about: 'Thickness of the luminous filament.' },
    radius: { default: 0.29, min: 0.19, max: 0.36, about: 'Size of the light pins and their travelling pulse.' },
    passes: { default: 2, min: 1, max: 3, about: 'Round trips the pulse makes each cycle.' },
    wings: { default: 0, min: 0, max: 1, about: 'Set to 1 to unfold rotor arms, or 0 for plain clasps.' },
  },
  variants: {
    flyingDrones: {
      about: 'A taut cyan link joins a patrol of four flying drones.',
      colors: ['#30dfff', '#234ab0', '#ffba50', '#edffff'],
      params: { count: 4, wings: 1, radius: 0.32, slack: 0.015, sway: 0.84, passes: 1 },
    },
    garland: {
      about: 'Warm drops of light hang on deep gold loops for a festive garland.',
      colors: ['#ffb538', '#bf4521', '#ffec84'], speed: 0.62,
      params: { count: 7, slack: 0.34, sway: 0.2, radius: 0.29, width: 0.06 },
    },
    surge: {
      about: 'A fast violet charge leaps between three widely spaced knots of light.',
      colors: ['#ba78ff', '#6336de', '#ff59bf'],
      params: { count: 3, passes: 3, sway: 1.05, length: 5.5, width: 0.1, radius: 0.31 },
    },
    lockedHands: {
      about: 'Thin silver filaments pull taut between a steady row of clasped points.',
      colors: ['#8794a4', '#3b4552', '#f5f9ff', '#ffffff'], speed: 0.88,
      params: { count: 5, slack: 0.03, sway: 0.24, width: 0.105, radius: 0.27, length: 4.8 },
    },
    flockingBirds: {
      about: 'Glowing threads link a swift flock of winged shapes sweeping in a wide wave.',
      colors: ['#e6f7ff', '#16305e', '#ffd27d', '#ffffff'], speed: 1.5, glow: 1.3,
      params: { count: 7, wings: 1, slack: 0.015, sway: 1.18, length: 5.2, radius: 0.29, width: 0.072, passes: 2 },
    },
    harborLanterns: {
      about: 'Warm amber lanterns sway slowly on sagging cords strung between dark boat hulls.',
      colors: ['#ffd36e', '#a5521c', '#fff5cc', '#fffdf7'], speed: 0.5, glow: 1.28,
      params: { count: 6, length: 5.8, sway: 0.44, slack: 0.3, width: 0.076, radius: 0.36, passes: 1, wings: 0 },
      parts: { clasps: { colors: ['#ffd36e', '#1d3557', '#fff5cc'], size: 1.35 } },
    },
  },
  build(fx) { stringLights(fx, false); },
  reduced(fx) { stringLights(fx, true); },
});
