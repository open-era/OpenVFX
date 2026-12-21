import { clamp01, defineEffect, ease, lerp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';

type Param = 'reach' | 'arch' | 'slack' | 'knot' | 'width' | 'pullTime' | 'glints';
const duration = 1.8;
const smooth = (n: number) => ease.smooth(clamp01(n));

// An open trefoil in 3D. Cut through the crown and turn the two cut ends out into long tails.
function loop(t: number, r: number): Vec3 {
  return [r * (2 * Math.sin(2 * t) - Math.sin(t)) / 3,
    r * ((2 * Math.cos(2 * t) + Math.cos(t)) / 3 + 0.16),
    -r * 0.62 * Math.sin(3 * t)];
}

function build(fx: Fx<Param>) {
  const { reach, arch, slack, knot, width, pullTime, glints } = fx.p as Record<Param, number>;
  const calm = fx.reduced;
  const lean = fx.rand.range(-0.16, 0.16);
  const skew = fx.rand.range(-0.13, 0.13);
  const zGain = fx.rand.range(0.85, 1.18);
  const soft = fx.look.edge > 0.2;
  const weight = width * Math.sqrt(fx.intensity);
  const lock = 0.42 + pullTime;
  const pull = (u: number) => smooth((u - 0.42) / pullTime);
  const tied = (u: number) => calm ? 1 : smooth((u - 0.12) / 0.29);
  const end = (u: number) => smooth((u - 0.78) / 0.19);
  const strength = (u: number) => smooth(u / 0.095) * (1 - end(u));
  const gauge = (u: number) => weight * (soft ? strength(u) : smooth(u / 0.095) * (1 - end(u) ** 3))
    * (1 + 0.18 * pull(u));
  const point = (s: number, u: number): Vec3 => {
    const tension = pull(u);
    const r = lerp(calm ? knot * 1.22 : slack, knot, tension);
    const side = s < 0.5 ? -1 : 1;
    const distance = Math.abs(s - 0.5);
    const tail = clamp01((distance - 0.3) / 0.2);
    const a = (Math.PI - 0.64) * Math.min(1, distance / 0.3);
    const [bx, by, bz] = loop(Math.PI - side * a, r);
    const span = reach * (calm ? 0.94 : 0.81 + 0.19 * tension);
    const bow = arch * (1 - tension) * (calm ? 0.04 : 0.28);
    const bend = 1 - (1 - tail) ** 6;
    const x = lerp(bx, side * span, lerp(tail * tail, tail * bend, tension));
    const y = by + tension * r * 0.24 * bend + bow * Math.sin(Math.PI * tail) - (1 - tension) * 0.54 * r * tail * tail;
    const z = lerp(bz, side * r * 0.38 * Math.sin(Math.PI * tail), tail) * zGain;
    const q = s * 2 - 1;
    const px = lerp(q * reach, x, tied(u));
    const py = lerp(arch * (0.78 - 1.16 * q * q), y, tied(u));
    const pz = lerp(0.55 * arch * q * zGain, z, tied(u));
    const shrink = 1 - 0.76 * end(u);
    return [(px + skew * py) * shrink, (py + lean * px) * shrink, pz * shrink];
  };

  const head = (u: number) => calm ? 1 : ease.out(clamp01(u / 0.23));
  const taper = (s: number) => 0.18 + 0.82 * smooth(Math.min(s, 1 - s) * 9);
  const fade = (u: number) => 1 - smooth((u - 0.87) / 0.08);
  const thread = { dur: duration, path: point, head, taper, alpha: fade, segments: 100 };
  fx.ribbon({ ...thread, name: 'selvedge', width: u => gauge(u) * (soft ? 2.2 : 1.5),
    color: 'secondary', alpha: u => (soft ? 0.48 : 1) * fade(u), glow: soft ? 0.45 : 0 });
  fx.ribbon({ ...thread, name: 'cord', width: gauge, color: ['accent', 'primary', 'secondary', 'primary', 'accent'], glow: 0.12 });
  fx.ribbon({ ...thread, name: 'silk', width: u => 0.41 * gauge(u), color: ['primary', 'core', 'accent', 'core', 'primary'], glow: 0.32 });

  // Lift alternating half-turns over the back strand, with a coloured lip at each crossing.
  for (let i = 0; i < 3; i++) {
    const crossing = Math.acos(0.25) + i * TAU / 3;
    const breadth = 0.084;
    const start = 0.5 + (Math.PI - crossing) * 0.3 / (Math.PI - 0.64) - breadth / 2;
    const front = {
      dur: duration, segments: 12, alpha: fade,
      path: (s: number, u: number): Vec3 => {
        const [x, y, z] = point(start + s * breadth, u);
        return [x, y, z + 0.03];
      },
      taper: (s: number) => smooth(Math.min(s, 1 - s) * 6),
    };
    const lift = (u: number) => gauge(u) * smooth((tied(u) - 0.55) / 0.45);
    fx.ribbon({ ...front, name: 'cord', width: u => 1.52 * lift(u), color: 'secondary', glow: 0 });
    fx.ribbon({ ...front, name: 'silk', width: u => 0.88 * lift(u), color: ['primary', 'accent', 'primary'], glow: 0.12 });
    fx.ribbon({ ...front, name: 'silk', width: u => 0.33 * lift(u), color: 'core', glow: 0.28 });
  }

  // The travelling point of light gives way to tiny catches of light on the taut ends.
  fx.shape(burst, { name: 'glints', dur: duration, pos: u => point(head(u), u),
    size: u => calm ? 0 : 2.6 * weight * strength(u) * (1 - smooth((u - 0.22) / 0.08)),
    color: 'core', glow: 0.55, p: { spikes: 4, inner: 0.25, jitter: 0, sharp: 2.5 } });
  for (let i = 0; i < Math.round(glints); i++) {
    const s = (i + fx.rand.range(0.22, 0.78)) / Math.round(glints);
    const peak = lock - 0.07 + Math.abs(s - 0.5) * 0.28;
    const size = fx.rand.range(1.45, 2.45) * weight;
    fx.shape(burst, { name: 'glints', dur: duration, pos: u => point(s, u),
      size: u => size * strength(u) * smooth(1 - Math.abs(u - peak) / 0.095) * (calm ? 0.55 : 1),
      color: i % 2 ? 'accent' : 'core', glow: 0.5, p: { spikes: 4, inner: 0.18, jitter: 0, sharp: 2.4 } });
  }
  fx.sound('sweep', { volume: 0.22, pitch: 1.4 });
  fx.sound('hit', { at: lock * duration, volume: 0.16, pitch: 1.65 });
}

export default defineEffect({
  id: 'light.thread-cinch', title: 'Arcing thread tightening into a knot', category: 'light',
  use: 'Play at the binding point of a spell or stitch as a bright strand curls over itself and pulls tight.',
  find: {
    en: ['arcing thread tightening into knot', 'cinching an overhand knot', 'thread pulled taut', 'tying a glowing string', 'binding spell knot'],
    zh: ['弧形丝线收紧成结', '系紧绳结', '光丝打结', '拉紧丝线', '束缚法术'],
  },
  events: ['spell.cast'], timing: 'once', duration, extent: 2.65, extentMax: 3.35,
  kind: 'trace', objects: [], elemental: true,
  params: {
    reach: { default: 2.32, min: 1.85, max: 2.95, about: 'Distance from the knot to each pulled tip.' },
    arch: { default: 1.42, min: 0.65, max: 1.95, about: 'Height of the first arc and the bow in each slack end.' },
    slack: { default: 1.64, min: 1.24, max: 1.95, about: 'Size of the open weave before the pull.' },
    knot: { default: 0.68, min: 0.5, max: 0.92, about: 'Size of the knot left between the taut ends.' },
    width: { default: 0.115, min: 0.075, max: 0.16, about: 'Thickness of the luminous strand.' },
    pullTime: { default: 0.24, min: 0.14, max: 0.32, about: 'Share of the play spent pulling out the slack.' },
    glints: { default: 7, min: 3, max: 12, about: 'Number of highlights caught in the silk as it tightens.' },
  },
  variants: {
    hairline: { about: 'A long, fine silver thread ties a tiny knot in a hurry.', speed: 1.22,
      colors: ['#bdeaff', '#596fa7', '#efffff'], params: { reach: 2.85, width: 0.078, knot: 0.52, pullTime: 0.15, glints: 3 } },
    bindingCord: { about: 'A thick red cord draws a broad knot around a sealed target.',
      colors: ['#ff493d', '#881844', '#ffbf52'], params: { reach: 1.95, knot: 0.92, width: 0.155, arch: 0.85 } },
    moonSilk: { about: 'A high violet arc settles slowly into a sparkling silver weave.', speed: 0.78,
      colors: ['#be7dff', '#4d30af', '#73fff1'], params: { arch: 1.95, slack: 1.93, pullTime: 0.31, glints: 12 } },
  },
  build, reduced: build,
});
