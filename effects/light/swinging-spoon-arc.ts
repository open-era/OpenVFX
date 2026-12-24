import { defineEffect } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/types.ts';
import { burst, disc } from '../../shapes/basic.ts';
import { swingingUtensil } from '../../shapes/swinging-spoon-arc.ts';

function swing(fx: Fx, calm: boolean) {
  const { radius, angle, breadth, persistence, width, glints, lamp, cadence } = fx.p as Record<'radius' | 'angle' | 'breadth' | 'persistence' | 'width' | 'glints' | 'lamp' | 'cadence', number>;
  const pendant = lamp >= 0.5;
  const k = Math.sqrt(fx.intensity);
  const dur = fx.duration;
  const pivot = radius * 0.56;
  const span = angle * (calm ? 0.23 : pendant ? 0.62 : 1);
  const reversal = 0.5 + cadence;
  const sat = (v: number) => Math.min(1, Math.max(0, v));
  const envelope = (u: number) => Math.min(1, u * 12, sat((0.96 - u) / 0.15));
  const sweep = (u: number) => u < reversal ? -span * Math.cos(Math.PI * u / reversal)
    : span * Math.cos(Math.PI * (u - reversal) / (1 - reversal));
  const point = (a: number, r: number): Vec2 => [r * Math.sin(a), pivot - r * Math.cos(a)];
  const head = (u: number) => point(sweep(u), radius * (pendant ? 1.06 : 1));
  const weight = width * k;
  const flat = fx.look.solid > 0;
  const tip = fx.rand.range(0.94, 1.06);

  if (pendant) {
    const level = pivot - 1.41 * radius;
    const spot = (u: number) => 1.34 * radius * Math.sin(sweep(u) * 0.88);
    const edge = (x: number, u: number) => spot(u) * (1 - envelope(u)) + radius * x * envelope(u);
    const plank = (s: number, u: number): Vec2 => [edge((2 * s - 1) * 1.06, u), level];
    fx.ribbon({ name: 'pendulum', dur, alpha: envelope, path: plank, taper: () => 1, segments: 4,
      width: u => 0.105 * envelope(u), color: ['secondary', 'primary', 'secondary'] });
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'pendulum', dur, alpha: envelope, segments: 3, color: 'secondary', taper: () => 1,
        path: (s, u) => [edge(side * (0.91 - 0.035 * s), u), level - s * 0.32 * envelope(u)],
        width: u => 0.095 * envelope(u) });
    }
    fx.ribbon({ name: 'lightPool', dur, alpha: envelope, color: ['accent', 'core', 'accent'],
      path: (s, u) => [spot(u) + (s - 0.5) * 0.63 * radius * envelope(u), level + 0.05],
      taper: s => Math.sin(Math.PI * s), width: u => 0.095 * envelope(u) * k, glow: 0.6 });
    fx.ribbon({ name: 'lightPool', dur, color: ['core', 'accent'], segments: 6,
      path: (s, u) => {
        const [x, y] = head(u);
        return [x + (spot(u) - x) * s, y + (level + 0.05 - y) * s];
      }, taper: s => 0.24 + 0.76 * s, width: u => radius * 0.47 * envelope(u),
      alpha: u => (flat ? 0.68 : 0.29) * envelope(u), glow: 0.7 });
  }

  // Keep the outgoing stroke alive behind the return instead of folding a ribbon over itself.
  const memory = calm ? 0.37 : persistence;
  for (const [start, end] of [[0, reversal], [reversal, 1]] as const) {
    const at = (s: number, u: number) => {
      const past = Math.max(start, u - memory);
      const now = Math.min(u, end);
      return sweep(past + (now - past) * s);
    };
    const fade = (u: number) => envelope(u) * sat((u - start) * 12) * sat(1 - (u - end) / memory);
    for (const [offset, thick, shine] of [[0, 1, 0.25], [0.06, 0.25, 0.8], [-0.105, 0.12, 0.5]] as const) {
      fx.ribbon({ name: offset === 0 ? 'arc' : 'filaments', dur, segments: 32,
        path: (s, u) => point(at(s, u), radius * ((pendant ? 1.06 : 1) + offset * (1.15 - 0.55 * s))),
        tail: u => 1 - fade(u), alpha: u => sat(2 * fade(u)),
        width: u => weight * thick * fade(u), taper: s => Math.pow(s, 0.68) * (1.4 - 0.58 * s),
        color: offset === 0 ? ['secondary', 'accent', 'primary'] : ['accent', 'core'], glow: shine });
    }
  }

  const contact = pendant ? 1.06 : 1;
  fx.shape(swingingUtensil, { name: 'pendulum', dur,
    pos: u => point(sweep(u), radius * (contact - (contact - 0.57) * envelope(u))),
    size: [u => radius * 0.52 * envelope(u), u => radius * 0.76 * envelope(u)], rot: sweep,
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    p: { breadth, lamp: pendant ? 1 : 0, shine: u => Math.sin(sweep(u) * 3.6) } });
  const spark = (u: number) => 0.46 + 0.54 * Math.pow(Math.cos(sweep(u) * 1.65), 4);
  const rim = (u: number) => point(sweep(u) - (pendant ? 0 : 0.092 * breadth * envelope(u)),
    radius * (contact + (pendant ? 0.03 : 0.08) * envelope(u)));
  if (!flat) fx.shape(disc, { name: 'glint', dur, pos: rim, color: 'accent', color2: 'core',
    size: u => 0.42 * k * envelope(u) * spark(u), alpha: 0.38, glow: 1, p: { hole: -0.1, radius: 0.39 } });
  fx.shape(burst, { name: 'glint', dur, pos: rim, rot: u => sweep(u) * 0.4 + 0.14,
    size: u => 0.41 * tip * k * envelope(u) * spark(u), color: 'core', color2: 'accent', glow: 0.7,
    p: { spikes: 4, sharp: 2.2, inner: 0.21, radius: 0.93 } });
  const count = Math.max(1, Math.round(glints * k));
  for (let i = 0; i < count; ++i) {
    const phase = (i + fx.rand.range(0.2, 0.8)) / count;
    const distance = radius * fx.rand.range(0.86, 1.19);
    const size = fx.rand.range(0.075, 0.155);
    const turn = fx.rand.range(-0.38, 0.38);
    const moment = 0.1 + phase * 0.72;
    fx.shape(burst, { name: 'flecks', dur, pos: point(sweep(moment), distance), rot: turn,
      size: u => size * envelope(u) * sat(1 - Math.abs(u - moment - 0.065) / 0.103),
      color: i % 2 ? 'accent' : 'primary', color2: 'core', glow: 0.62, p: { spikes: 4, sharp: 2, inner: 0.25 } });
  }
  fx.sound('whoosh', { at: dur * reversal * 0.31, pitch: 1.25, volume: 0.26 });
  fx.sound('sparkle', { at: dur * reversal * 0.5, pitch: 1.35, volume: 0.22 });
  fx.sound('whoosh', { at: dur * (reversal + 0.28 * (1 - reversal)), pitch: 1.05, volume: 0.21 });
}

export default defineEffect({
  id: 'light.swinging-spoon-arc',
  title: 'Swinging spoon light arc', category: 'light',
  use: 'Place at the centre of a utensil swing to trace the changing reflection on a polished spoon as it swings out and back.',
  find: { en: ['swinging spoon light arc', 'silver spoon glint trail', 'swinging cutlery reflection', 'pendulum light streak'],
    zh: ['汤匙摆动光弧', '勺子反光轨迹', '餐具挥动闪光', '钟摆弧光'] },
  events: ['attack.melee'], timing: 'once', duration: 1.65, extent: 1.85, extentMax: 2.55,
  kind: 'trail', objects: ['pendulum'], elemental: true,
  params: {
    radius: { default: 1.6, min: 1.2, max: 1.94, about: 'Distance from the suspension point to the bowl.' },
    angle: { default: 0.94, min: 0.56, max: 1.12, about: 'Half of the swing in radians, shortened for a hanging lamp.' },
    breadth: { default: 1, min: 0.72, max: 1.34, about: 'Width of the spoon bowl or lampshade.' },
    persistence: { default: 0.27, min: 0.14, max: 0.43, about: 'Fraction of the swing retained by the luminous trail.' },
    width: { default: 0.19, min: 0.09, max: 0.31, about: 'Thickness of the reflected light arc.' },
    glints: { default: 9, min: 3, max: 16, about: 'Number of small glints left hanging along the arc.' },
    cadence: { default: 0, min: -0.14, max: 0.14, about: 'Shift the turning point earlier or later in the swing.' },
    lamp: { default: 0, min: 0, max: 1, about: 'Use a spoon at 0 or a hanging lamp above a table from 0.5 up.' },
  },
  variants: {
    tableLamp: { about: 'A warm pendant lamp sweeps its light back and forth across a table.',
      colors: ['#ffb741', '#884738', '#ffde76', '#fff6db'], speed: 0.72,
      params: { lamp: 1, breadth: 1.12, width: 0.135, persistence: 0.38, glints: 4 } },
    teaspoon: { about: 'A quick little silver teaspoon flicks a narrow line of ice blue light.',
      colors: ['#94daff', '#4563ae', '#c1fcff'], speed: 1.35, params: { radius: 1.23, breadth: 0.78, width: 0.1, angle: 0.72, glints: 5 } },
    servingSpoon: { about: 'A heavy serving spoon drags a broad copper reflection through a wide swing.',
      colors: ['#ff9b52', '#a5374e', '#ffd36b'], speed: 0.81,
      params: { breadth: 1.32, width: 0.29, persistence: 0.4, cadence: 0.1, angle: 1.06, glints: 13 } },
    metalFlecks: { about: 'A bright steel spoon flings a dense sweeping trail of metallic flecks along its curving arc.',
      colors: ['#e9f2fb', '#566a82', '#ffe2a0', '#ffffff'], speed: 0.94,
      params: { radius: 1.74, angle: 1.06, breadth: 1.08, width: 0.15, persistence: 0.36, glints: 16, cadence: 0.04 },
      parts: { flecks: { size: 2.1, brightness: 1.15 }, glint: { size: 1.1 } } },
  },
  build(fx) { swing(fx, false); },
  reduced(fx) { swing(fx, true); },
});
