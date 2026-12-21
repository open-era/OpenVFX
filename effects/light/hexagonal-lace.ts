import { clamp01, defineEffect, ease, TAU, type Vec3 } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';

type Control = 'radius' | 'thread' | 'spacing' | 'loops' | 'scallop' | 'weave' | 'shuttle';
const smooth = (x: number) => ease.smooth(clamp01(x));
const sixth = TAU / 6;

export default defineEffect({
  id: 'light.hexagonal-lace', title: 'Self-weaving hexagonal lace', category: 'light',
  use: 'Centre on a crafting slot or spell seal as threads knit an open honeycomb rosette from the inside out.',
  find: {
    en: ['hexagonal lace weaving itself', 'self weaving honeycomb lace', 'open hexagon mesh stitching itself', 'crochet rosette forming', 'scalloped thread embroidery'],
    zh: ['自动编织的六角蕾丝', '蜂巢状镂空花边', '六边形花纹逐渐织成', '钩针编织花朵'],
  },
  events: ['spell.cast', 'ui.confirm'], elemental: true, kind: 'trace', objects: [],
  timing: 'once', duration: 2.6, extent: 2.8, extentMax: 3.75,
  params: {
    radius: { default: 0.9, min: 0.64, max: 1.16, about: 'Distance from a cell centre to each corner in units.' },
    thread: { default: 0.125, min: 0.085, max: 0.16, about: 'Width of the main cord relative to a cell side.' },
    spacing: { default: 0.17, min: 0.1, max: 0.24, about: 'Distance the return thread bows into each opening.' },
    loops: { default: 2, min: 1, max: 3, about: 'Number of scalloped loops on each exposed edge.' },
    scallop: { default: 0.29, min: 0.16, max: 0.4, about: 'Depth of the looped edging relative to a cell side.' },
    weave: { default: 0.64, min: 0.46, max: 0.74, about: 'Share of the play spent stitching the seven cells.' },
    shuttle: { default: 0.22, min: 0.14, max: 0.32, about: 'Size of the glint at each working thread tip.' },
  },
  variants: {
    snowflake: { about: 'Long icy points and fine blue cords form a frost seal.', colors: ['#7deaff', '#4f8ddd', '#e2fcff'], params: { loops: 1, scallop: 0.4, thread: 0.09, spacing: 0.22 } },
    brocade: { about: 'A dense gold and ruby border closes slowly for a rare craft.', colors: ['#ffcc64', '#c93d67', '#ff8561'], params: { loops: 3, thread: 0.1, scallop: 0.21, weave: 0.73 }, speed: 0.8 },
    quickStitch: { about: 'A compact knot with a wide braid and short fringe for quick confirmations.', params: { radius: 0.67, weave: 0.48, thread: 0.11, loops: 1, scallop: 0.17, shuttle: 0.28 }, speed: 1.45 },
  },
  build(fx) {
    const { radius, thread, spacing, loops, scallop, weave, shuttle } = fx.p as Record<Control, number>;
    const r = radius * Math.sqrt(fx.intensity), count = Math.round(loops);
    const tilt = fx.rand.range(-0.14, 0.14), first = Math.floor(fx.rand.range(0, 6));
    const calm = fx.reduced, pixel = fx.look.theme.pixel > 0;
    const dur = fx.duration * 0.97;
    for (let i = -1; i < 6; i++) {
      const centre = i < 0;
      const angle = tilt + (centre ? first : first + i) * sixth;
      const cx = centre ? 0 : Math.sqrt(3) * Math.cos(angle);
      const cy = centre ? 0 : Math.sqrt(3) * Math.sin(angle);
      // Each petal begins at the inner hexagon's corner and leaves its shared side in place.
      const origin = angle + (centre ? -0.5 : 3.5) * sixth;
      const sides = centre ? 6 : 5;
      const start = centre ? 0 : (0.09 + i * 0.069) * weave;
      const span = weave * (centre ? 0.42 : 0.47);
      const release = centre ? 0.82 : 0.73 + i * 0.012;
      const progress = (u: number) => clamp01((u - start) / span);
      const end = (u: number) => smooth((0.99 - u) / ((0.99 - release) * (calm ? 1 : 0.64)));
      const width = (u: number) => r * thread * (pixel ? 1.32 : 1) * end(u) * smooth(progress(u) / (calm ? 0.65 : 0.12));
      const head = (u: number) => calm ? 1 : progress(u);
      const tail = (u: number) => calm ? 0 : smooth((u - release) / (0.995 - release));
      // Edge-local coordinates keep the cord and the loops pinned to the same six vertices.
      const point = (s: number, lane: number): Vec3 => {
        const edge = Math.min(sides - 1, Math.floor(s)), t = s - edge;
        const a = origin + sixth * (edge + 0.5);
        const turn = TAU * t * count;
        let along = t - 0.5, out = Math.sqrt(3) / 2;
        if (lane === 1) out -= spacing * Math.sin(Math.PI * t) * (0.64 - 0.36 * Math.cos(TAU * t));
        if (lane === 2) {
          along -= 0.105 * Math.sin(turn) / count;
          out += (centre ? -1 : 1) * scallop * (1 - Math.cos(turn)) * 0.5;
        }
        const px = cx + out * Math.cos(a) - along * Math.sin(a);
        const py = cy + out * Math.sin(a) + along * Math.cos(a);
        // Depth: the rosette is a shallow woven bowl in space, its crown toward the viewer and its
        // scalloped rim swept back. The braid arches over the dome between corners while the loops
        // curl toward the viewer, so every thread carries its own relief out of the plane.
        const q = Math.hypot(px, py);
        let depth = 0.85 - 0.13 * q * q;
        if (lane === 1) depth += 0.04 + 0.16 * Math.sin(Math.PI * t);
        if (lane === 2) depth += 0.08 + 0.2 * (1 - Math.cos(turn)) * 0.5;
        return [r * px, r * py, r * depth];
      };
      // Clamp samples to the moving ends so the corners stay on exact vertices
      // even when only part of a side has been stitched.
      const cord = { dur, taper: () => 1, segments: sides, glow: 0.24 };
      const clip = (s: number, u: number, lag: number) => Math.max(tail(u), Math.min(s, head(u - lag)));
      fx.ribbon({ ...cord, name: 'cord', path: (s, u) => point(clip(s, u, 0) * sides, 0), color: 'primary', width });
      fx.ribbon({ ...cord, name: 'braid', segments: sides * 4, path: (s, u) => point(clip(s, u, 0.025) * sides, 1),
        color: 'secondary', width: u => width(u) * 0.84 });
      const border = centre ? 6 : 3;
      const onBorder = (s: number) => clamp01((s * sides - (centre ? 0 : 1)) / border);
      fx.ribbon({ ...cord, name: 'scallops', segments: border * (count === 1 ? 8 : 12),
        path: (s, u) => point(Math.max(onBorder(tail(u)), Math.min(s, onBorder(head(u - 0.046)))) * border + (centre ? 0 : 1), 2),
        color: 'accent', width: u => width(u) * 0.73 });
      fx.shape(burst, { name: 'shuttles', dur, pos: u => {
        const tip = point(head(u) * sides, 0);
        return [tip[0], tip[1], tip[2] + r * 0.12];
      },
        size: u => r * shuttle * smooth(progress(u) / 0.09) * smooth((start + span + 0.043 - u) / 0.072) * end(u) * (calm ? 0.45 : 1),
        color: 'accent', color2: 'core', glow: 0.76, p: { spikes: 4, inner: 0.34, sharp: 1.65, jitter: 0 } });
    }
    fx.sound('sweep', { at: 0.04, volume: 0.24, pitch: 1.35 });
    fx.sound('sweep', { at: dur * weave * 0.48, volume: 0.16, pitch: 1.68 });
  },
});
