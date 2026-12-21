import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { wakeKoi } from '../../shapes/fish-wakes.ts';

type Param = 'count' | 'radius' | 'tilt' | 'length' | 'linger' | 'width' | 'fan' | 'sway';

function build(fx: Fx<Param>) {
  const { count, radius, tilt, length, linger, width, fan, sway } = fx.p as Record<Param, number>;
  const calm = fx.reduced;
  const soft = fx.look.edge > 0.2;
  const n = Math.round(count);
  const start = fx.rand.range(0, TAU);
  const strength = Math.sqrt(fx.intensity);
  const close = { size: (v: number) => Math.max(0, 1 - v * 1.36) ** 2 };
  const fadeWake = { ...close, alpha: (v: number) => Math.max(0, 1 - (1.3*v)**3) };
  const swimmers = Array.from({ length: n }, (_, i) => {
    const offset = start + TAU * (i + fx.rand.range(-0.04, 0.04)) / n;
    const phase = fx.rand.range(0, TAU);
    const lane = radius * (1 - 0.12 * (i % 2) + fx.rand.range(-0.035, 0.035));
    const size = length * fx.rand.range(0.89, 1.04);
    const clock = (u: number) => calm ? 0.014 * Math.sin(TAU*u) : u;
    const point = (time: number): Vec2 => {
      const a = offset + TAU * time + 0.055 * Math.sin(phase + 2 * TAU * time);
      const r = lane + sway * Math.sin(phase + 3*a);
      return [r * Math.cos(a), tilt * r * Math.sin(a)];
    };
    const rot = (u: number) => {
      const time = clock(u);
      const [ax, ay] = point(time - 0.001);
      const [bx, by] = point(time + 0.001);
      return Math.atan2(by - ay, bx - ax);
    };
    // Sample the same lane backwards in time, including its changes of pace.
    const path = (s: number, u: number) => point(clock(u) - (1 - s) * linger / fx.duration);
    const pulse = (u: number) => 0.5 + 0.5 * Math.cos(phase + TAU * u * (calm ? 1 : 3));
    const band = (u: number) => width * strength * (0.87 + 0.19 * pulse(u));
    const taper = (s: number) => Math.sin(2.25*s) * (1 - 0.79*s**5);
    fx.ribbon({ name: 'radiance', path, segments: 24, close: fadeWake, taper,
      width: u => band(u) * (soft ? 2.45 : 1.38), alpha: soft ? 0.24 : 1,
      color: ['secondary', 'secondary', 'primary'], glow: 0.85 });
    fx.ribbon({ name: 'wake', path, segments: 24, close: fadeWake, taper, width: band,
      color: ['secondary', 'primary', 'accent'], glow: 0.55 });
    fx.ribbon({ name: 'wake', path, segments: 24, close: fadeWake, taper: s => taper(s) * s,
      width: u => band(u) * 0.44, color: ['primary', 'accent', 'core'], glow: 0.86 });
    // Little broken reflections on alternating banks of the wake.
    for (let j = 0; j < 3; j++) {
      const side = (j % 2 ? -1 : 1) * width * fx.rand.range(0.73, 1.07);
      const lag = 0.13 + 0.19 * j + fx.rand.range(-0.046, 0.046);
      const shimmer = (u: number) => 0.5 + 0.5*Math.sin(phase + j*2 + u*TAU*(calm ? 1 : 4));
      fx.ribbon({ name: 'glints', close: fadeWake, segments: 4, color: ['primary', 'accent', 'core'], glow: 0.92,
        width: u => width * strength * (0.19 + 0.27*shimmer(u)) * (soft ? 1 : 1.32), taper: s => Math.sin(Math.PI*s),
        path: (s, u) => {
          const [x, y] = path(lag + 0.085*s + 0.04*shimmer(u), u);
          const spread = side / Math.hypot(x, y);
          return [x + x*spread, y + y*spread];
        } });
    }
    return { rot, size, phase, pulse, pos: (u: number) => point(clock(u)) };
  });
  // All swimmers sit above the wakes, including where two lanes cross.
  for (const { rot, size, phase, pulse, pos } of swimmers) {
    fx.shape(wakeKoi, { name: 'fish', pos, rot, size, close,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.15,
      p: { fan, gleam: pulse, bend: u => (calm ? 0.046 : 0.22) * Math.sin(phase + TAU*u*(calm ? 2 : 11)) } });
  }
  fx.sound('chime', { volume: 0.18 });
}

export default defineEffect({
  id: 'ambient.fish-wakes', title: 'Circling fish with glowing trails', category: 'ambient',
  use: 'Place at the centre of a pond or lucky charm to send a school of fish around it, each trailing a curved ribbon of light.',
  find: {
    en: ['circling fish leaving glowing trail', 'koi swimming in a circle', 'luminous fish wakes', 'school of fish trailing light', 'bioluminescent pond swirl'],
    zh: ['鱼群绕圈留下发光拖尾', '锦鲤环游', '发光鱼尾迹', '鱼群游动光带'],
  },
  events: ['buff.luck'], kind: 'trail', objects: ['fish'], elemental: true,
  timing: 'loop', duration: 6, release: 0.65, extent: 3.35, extentMax: 4.5,
  params: {
    count: { default: 3, min: 1, max: 5, about: 'Number of fish swimming around the centre.' },
    radius: { default: 2.25, min: 1.8, max: 3.2, about: 'Radius of the outer swimming lane.' },
    tilt: { default: 0.83, min: 0.57, max: 1, about: 'Height of each orbit relative to its width.' },
    length: { default: 0.83, min: 0.55, max: 1.04, about: 'Half the length of a fish from snout to tail tip.' },
    linger: { default: 1.65, min: 0.85, max: 2.65, about: 'Seconds of swimming traced by each wake.' },
    width: { default: 0.22, min: 0.13, max: 0.36, about: 'Width of the ribbon of light inside the halo.' },
    fan: { default: 1, min: 0.65, max: 1.42, about: 'Spread of the paired fins and fork of the tail.' },
    sway: { default: 0.16, min: 0.04, max: 0.32, about: 'How far the fish weave across their lanes.' },
  },
  variants: {
    moonPond: { about: 'A single silver fish draws a long blue crescent across still water.',
      colors: ['#77eaff', '#3347af', '#c1fff5'], speed: 0.7, params: { count: 1, length: 1.04, width: 0.33, linger: 2.65, tilt: 0.68 } },
    luckyPair: { about: 'Two golden koi chase each other around a round pool for a luck charm.',
      colors: ['#ffb636', '#ce3927', '#fff3ac'], params: { count: 2, tilt: 1, fan: 1.38, linger: 2.3, sway: 0.07 } },
    dartingShoal: { about: 'A quick school of little fish leaves short narrow streaks in the shallows.',
      speed: 1.4, params: { count: 5, length: 0.56, width: 0.14, tilt: 0.62, linger: 0.93, sway: 0.25 } },
    paperLantern: { about: 'A single glowing folded-paper fish drifts in a small slow circle, wagging its wide forked tail.',
      colors: ['#ffeec6', '#f0b366', '#c43c28'], speed: 0.3, glow: 1.4,
      params: { count: 1, radius: 1.8, tilt: 1, length: 1.04, linger: 0.85, width: 0.13, fan: 1.42, sway: 0.32 },
      parts: { fish: { size: 1.25 }, radiance: { off: true }, wake: { off: true }, glints: { off: true } } },
    sunlitFan: { about: 'One big golden fish fans its wide forked tail in bright sunlight, trailing broad warm ripples.',
      colors: ['#ffe27a', '#ffa93a', '#fffdf0'], speed: 0.5, glow: 1.25,
      params: { count: 1, radius: 2.6, tilt: 0.9, length: 1.04, linger: 1.4, width: 0.36, fan: 1.42, sway: 0.12 },
      parts: { fish: { size: 1.5, opacity: 0.92 }, glints: { glow: 1.4 } } },
  },
  build, reduced: build,
});
