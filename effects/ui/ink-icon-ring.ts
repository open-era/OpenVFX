import { defineEffect } from '../../core/index.ts';

type Builder = Parameters<typeof defineEffect>[0]['build'];
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const duration = 1.25;

const brush = (calm: boolean): Builder => function build(fx) {
  const { radius, weight, drawTime, startAngle, overrun, flecks, iconSize, grain } = fx.p as Record<
    'radius' | 'weight' | 'drawTime' | 'startAngle' | 'overrun' | 'flecks' | 'iconSize' | 'grain', number>;
  const r = radius * Math.sqrt(fx.intensity);
  const w = r * weight;
  const phase = fx.rand.range(0, 1) * Math.PI * 2;
  const turn = (s: number) => startAngle - (2 * Math.PI + overrun) * s;
  const nib = (s: number) => (0.79 + 0.27 * Math.cos(2 * turn(s) + 1.4) + 0.09 * Math.sin(19 * s + phase))
    * (0.33 + 0.67 * smooth(s / 0.045)) * (1 - smooth((s - 0.81) / 0.19));
  const track = (s: number, offset: number): [number, number] => {
    const a = turn(s);
    const wobble = 0.023 * Math.sin(3 * a + phase) + 0.011 * Math.sin(7 * a) + 0.005 * Math.cos(23 * a + phase);
    const distance = r * (1 + grain * wobble + 0.25 * smooth((s - 0.78) / 0.22)) + w * offset;
    return [distance * Math.cos(a), distance * Math.sin(a) * 0.965];
  };
  // The loop stands upright in the scene facing the viewer. Its depth is authored in world space:
  // the stroke wanders in and out of the plane, the brush belly bows forward at its middle, and
  // each strand rides its own depth so the brush reads as a bundle of hairs rather than a flat card.
  const ringZ = (s: number, offset: number): number => {
    const a = turn(s);
    const radial = w * offset;
    return r * (0.12 * Math.sin(2 * a + phase) + 0.07 * Math.sin(a - 0.7) + 0.03 * Math.cos(3 * a + phase))
      - 0.9 * radial * radial;
  };
  const draw = (u: number) => {
    const t = clamp(u * duration / drawTime);
    return t + 0.22 * t * (1 - t) - 0.026 * Math.sin(t * 2 * Math.PI);
  };
  const lift = (u: number) => smooth((u - 0.67) / 0.25);
  const press = (u: number) => (calm ? smooth(u / 0.18) : 1) * (1 - lift(u));

  // The heel stays on the paper while the outer hairs fan out and overshoot the join.
  const strand = (name: string, color: 'primary' | 'secondary' | 'accent', offset: number, width: number, lag: number, zOff: number) => {
    fx.ribbon({ name, color, dur: duration, glow: 0,
      path: (s): [number, number, number] => {
        const o = offset * (0.6 + 0.4 * nib(s)) + grain * 0.039 * Math.sin(39 * s + 7 * offset);
        const [x, y] = track(s, o);
        return [x, y, ringZ(s, o) + zOff];
      },
      head: u => calm ? 1 : clamp(draw(u) * (1 + lag) - lag),
      tail: u => calm ? 0 : lift(u),
      width: u => w * width * press(u),
      taper: s => nib(s) * (1 + grain * (0.11 * Math.sin(51 * s + phase + offset) + 0.06 * Math.cos(93 * s))),
    });
  };
  strand('stroke', 'secondary', 0, 1.08, 0, -0.07);
  strand('wash', 'primary', -0.1, 0.68, 0.012, 0.04);
  strand('bristles', 'accent', 0.33, 0.18, 0.026, 0.13);
  strand('bristles', 'primary', 0.77, 0.17, 0.042, 0);
  strand('bristles', 'secondary', -0.72, 0.13, 0.022, -0.12);

  // Ink drops hang in space around the loop at varied depths, each streak tilted into the scene.
  for (let i = 0; i < Math.round(flecks); i++) {
    const s = (i % 3 === 0 ? 0.06 : i % 3 === 1 ? 0.48 : 0.84) + fx.rand.range(0, 1) * 0.105;
    const [x, y] = track(s, 0.75 + 0.77 * fx.rand.range(0, 1) - 0.48 * smooth((s - 0.78) / 0.22));
    const a = turn(s) - 0.94 + fx.rand.range(0, 1) * 0.48;
    const drop = w * fx.rand.range(0.16, 0.42);
    const length = drop * (1.1 + fx.rand.range(0, 1) * 1.3);
    const z = ringZ(s, 0.2) + w * 1.1 * Math.sin(1.7 + i * 2.13 + phase);
    const tilt = 1.15 * Math.cos(0.9 + i * 1.37 + phase);
    const at = calm ? 0.08 : s * drawTime;
    const size = (u: number) => smooth(u / 0.14) * (1 - smooth((u - 0.57) / 0.4));
    fx.ribbon({ name: 'flecks', color: i % 3 === 0 ? 'accent' : 'secondary', at, dur: duration * 0.92 - at, glow: 0,
      path: (t, u): [number, number, number] => [x + (t - 0.5) * length * Math.cos(a) * size(u), y + (t - 0.5) * length * Math.sin(a) * size(u),
        z + (t - 0.5) * length * tilt * size(u)],
      width: u => drop * size(u), taper: t => 2 * Math.sqrt(t * (1 - t)) * (0.55 + t),
    });
  }

  // A four-point selection glyph standing in front of the loop, its core proud of the outer facet
  // and its top leaning back into the scene.
  const icon = (u: number) => r * iconSize * (0.82 + 0.18 * smooth(u / 0.12)
    + (calm ? 0 : 0.12 * Math.exp(-(((u * duration - drawTime) / 0.075) ** 2)))) * (1 - smooth((u - 0.65) / 0.28));
  for (const inset of [false, true]) {
    const span = inset ? 0.51 : 1;
    fx.ribbon({ name: 'icon', dur: duration, color: inset ? 'core' : ['secondary', 'accent', 'primary'], glow: 0,
      path: (s, u): [number, number, number] => {
        const q = 2 * s - 1;
        return [0, q * icon(u) * span, (inset ? 0.15 : 0.04) + 0.06 * (1 - q * q) - 0.1 * q];
      },
      width: u => 1.74 * icon(u) * span,
      taper: s => (1 - Math.abs(2 * s - 1) ** 0.62) ** 1.55,
    });
  }
  fx.sound('hit', { at: drawTime, volume: 0.24 });
};

export default defineEffect({
  id: 'ui.ink-icon-ring',
  title: 'Ink ring drawn around an icon',
  category: 'ui',
  use: 'Play at the center of a selected icon to circle it with a brush, using objects: false to keep your own art.',
  find: {
    en: ['ink ring drawn around icon', 'hand drawn selection circle', 'brushstroke around a button', 'ink circle highlight', 'calligraphy icon outline'],
    zh: ['图标周围画墨圈', '毛笔圈选', '手绘选中圆圈', '水墨图标高亮'],
  },
  events: ['ui.confirm'], timing: 'once', duration, extent: 1.75, extentMax: 2.65,
  kind: 'trace', objects: ['icon'],
  params: {
    radius: { default: 1.16, min: 0.72, max: 1.55, about: 'Radius of the circle around the selection.' },
    weight: { default: 0.235, min: 0.13, max: 0.33, about: 'Brush width relative to the circle radius.' },
    drawTime: { default: 0.5, min: 0.28, max: 0.76, about: 'Seconds the brush takes to close the circle.' },
    startAngle: { default: 2.36, min: -3.14, max: 3.14, about: 'Angle in radians where the brush first touches down.' },
    overrun: { default: 0.86, min: 0.35, max: 1.55, about: 'Radians the dry tip sweeps past the join.' },
    flecks: { default: 9, min: 4, max: 12, about: 'Number of tiny ink drops at the bends.' },
    iconSize: { default: 0.52, min: 0.32, max: 0.68, about: 'Height of the center glyph relative to the ring diameter.' },
    grain: { default: 1, min: 0.2, max: 1.65, about: 'Unevenness of the brush edges and hand movement.' },
  },
  variants: {
    finePen: { about: 'A quick fine blue line marks a small menu choice.', colors: ['#468def', '#244599', '#69ddff'], params: { weight: 0.13, grain: 0.25, flecks: 4, drawTime: 0.29 }, parts: { bristles: { off: true } } },
    vermilion: { about: 'A heavy red brush splatters as it circles an important choice.', colors: ['#e64524', '#932131', '#ff9b49'], params: { weight: 0.33, flecks: 12, grain: 1.5, startAngle: -1.3 } },
    dryInk: { about: 'A slow charcoal stroke makes a long dry overlap on a paper menu.', colors: ['#485067', '#202337', '#9598ac'], params: { drawTime: 0.75, overrun: 1.54, grain: 1.6, iconSize: 0.36, startAngle: 0.5 } },
  },
  build: brush(false),
  reduced: brush(true),
});
