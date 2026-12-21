import { defineEffect } from '../../core/index.ts';

const duration = 1.5;
const smooth = (v: number) => {
  const t = Math.max(0, Math.min(1, v));
  return t * t * (3 - 2 * t);
};

const draw = (quiet: boolean): Parameters<typeof defineEffect>[0]['build'] => fx => {
  const { span, rise, bend, posts, gauge, height, streak, flare, travel } = fx.p as Record<'span' | 'rise' | 'bend' | 'posts' | 'gauge' | 'height' | 'streak' | 'flare' | 'travel', number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const show = (u: number) => smooth(u / 0.12) * smooth((0.9 - u) / 0.13);
  const exposure = (u: number) => show(u) * smooth((u - 0.045) / 0.14) * smooth((0.94 - u) / 0.15);
  const phase = (u: number) => Math.min(1, Math.max(0, (u - 0.085) / travel));
  const front = (u: number) => {
    const t = phase(u);
    return quiet ? 0.52 + 0.1 * smooth(t) : 0.025 + 0.95 * (0.56 * t + 0.44 * smooth(t));
  };
  // The landing flattens at either end; all reflections use the same surface normal.
  // Sweep smoothly in depth (z) while keeping both landings anchored at z = 0.
  function rail(s: number, offset = 0, out = 0): [number, number, number] {
    const a = Math.PI * 2 * s;
    const slope = rise * (1 - bend * Math.cos(a)) / span;
    const dy = offset / Math.hypot(1, slope);
    const curveZ = span * 0.16 * bend * Math.sin(a);
    return [k * (span * (s - 0.5) - slope * dy),
      k * (height * 0.43 + rise * (s - 0.5 - bend * Math.sin(a) / (2 * Math.PI)) + dy),
      k * (curveZ + out)];
  }
  const width = (w: number) => (u: number) => k * gauge * w * show(u);
  const n = Math.round(posts);
  for (let i = 0; i < n; i++) {
    const t = 0.055 + 0.89 * i / (n - 1);
    const [x, y, z] = rail(t);
    const weight = (i === 0 || i === n - 1 ? 0.92 : 0.65) * (flat ? 1.28 : 1);
    const leg = (u: number) => height * k * Math.sqrt(show(u));
    fx.ribbon({ name: 'posts', dur: duration, segments: 8, alpha: show, width: width(weight), color: 'secondary', glow: 0,
      path: (s, u) => [x, y - leg(u) * s, z], taper: s => 1 + 0.65 * smooth((s - 0.88) / 0.1) });
    fx.ribbon({ name: 'posts', dur: duration, segments: 8, alpha: show, width: width(weight * 0.35), color: 'accent', glow: 0,
      path: (s, u) => [x - width(weight * 0.14)(u), y - leg(u) * s * 0.92, z + width(weight * 0.08)(u)] });
    fx.ribbon({ name: 'posts', dur: duration, segments: 8, alpha: show, width: width(0.36), color: 'primary', glow: 0,
      path: (s, u) => [x + (s - 0.5) * width(2.5 * weight)(u), y - leg(u), z] });
  }
  fx.ribbon({ name: 'rail', dur: duration, alpha: show, width: width(1.12), path: s => rail(s),
    color: 'secondary', glow: 0 });
  fx.ribbon({ name: 'rail', dur: duration, alpha: show, width: width(0.68), path: (s, u) => rail(s, gauge * 0.13 * show(u), gauge * 0.16 * show(u)),
    color: ['primary', 'accent', 'primary'], glow: 0 });
  fx.ribbon({ name: 'rail', dur: duration, alpha: show, width: width(0.17), path: (s, u) => rail(s, gauge * 0.33 * show(u), gauge * 0.3 * show(u)),
    color: ['accent', 'primary', 'accent'], glow: 0 });

  // Parameterise the illuminated section locally so its taper travels with the glint.
  function sweep(length: number, thickness: number, offset: number, hot: boolean) {
    fx.ribbon({ name: 'reflection', dur: duration, color: hot ? 'core' : ['accent', 'primary', 'accent'],
      path: (s, u) => {
        const tip = front(u);
        const start = Math.max(0, tip - streak * length * 0.78);
        const end = Math.min(1, tip + streak * length * 0.22);
        return rail(start + s * (end - start), gauge * offset, gauge * (hot ? 0.36 : 0.24));
      },
      width: u => k * gauge * thickness * exposure(u), taper: s => 4 * s * (1 - s),
      glow: hot ? 0.95 : 0.55, alpha: u => exposure(u) * (hot || flat ? 1 : 0.55) });
  }
  sweep(1, flat ? 1.25 : 1.9, 0.12, false);
  sweep(0.8, 0.66, 0.18, true);

  const tilt = fx.rand.range(-0.18, 0.18);
  function ray(angle: number, radius: number, breadth: number, hot: boolean, depthTilt = 0) {
    fx.ribbon({ name: 'glint', dur: duration, segments: 16, alpha: exposure, color: hot ? 'core' : 'accent', glow: hot ? 1 : 0.5,
      path: (s, u) => {
        const [x, y, z] = rail(front(u), gauge * 0.2, gauge * 0.42);
        const a = angle + tilt + (quiet ? 0 : phase(u) * 0.26);
        const size = quiet ? 0.68 : 0.8 + 0.2 * Math.cos(phase(u) * Math.PI * 4);
        const d = (2 * s - 1) * radius * k * flare * size * exposure(u);
        return [x + d * Math.cos(a), y + d * Math.sin(a), z + d * depthTilt];
      },
      width: u => k * flare * breadth * exposure(u), taper: s => Math.pow(1 - Math.abs(2 * s - 1), 1.65) });
  }
  ray(0, 0.82, 0.57, false);
  ray(Math.PI / 2, 1, 0.57, false);
  ray(Math.PI / 4, 0.52, 0.27, true, 0.45);
  ray(-Math.PI / 4, 0.52, 0.27, true, -0.45);
  ray(0, 0.77, 0.34, true);
  ray(Math.PI / 2, 0.92, 0.34, true);
  fx.sound('chime' as Parameters<typeof fx.sound>[0]);
};

export default defineEffect({
  id: 'light.handrail-gleam',
  title: 'Gleam climbing a curved handrail',
  category: 'light',
  use: 'Center on a stair railing to guide the eye up its curved grip with a travelling glint.',
  find: {
    en: ['bright gleam climbing curved handrail', 'glint running up a banister', 'stair railing reflection', 'polished rail shine'],
    zh: ['弯曲扶手上攀升的亮光', '楼梯扶手反光', '沿栏杆向上移动的闪光'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration, extent: 2.65, extentMax: 3.45,
  kind: 'pathpulse', objects: ['posts', 'rail'],
  params: {
    span: { default: 4.2, min: 3, max: 5.2, about: 'Horizontal distance between the ends of the rail.' },
    rise: { default: 2.1, min: 1.1, max: 2.8, about: 'Climb between the two landings.' },
    bend: { default: 0.92, min: 0.35, max: 1, about: 'How strongly the grip curves into level ends.' },
    posts: { default: 5, min: 3, max: 7, about: 'Number of upright supports under the grip.' },
    gauge: { default: 0.23, min: 0.17, max: 0.3, about: 'Thickness of the grip and its fittings.' },
    height: { default: 1.14, min: 0.72, max: 1.6, about: 'Distance from the feet of the posts to the grip.' },
    streak: { default: 0.38, min: 0.18, max: 0.62, about: 'Fraction of the rail lit by the passing reflection.' },
    flare: { default: 0.63, min: 0.4, max: 0.95, about: 'Reach of the star at the leading edge of the gleam.' },
    travel: { default: 0.76, min: 0.56, max: 0.85, about: 'Share of the play spent climbing the handrail.' },
  },
  variants: {
    brass: { about: 'A long warm reflection glides up a heavy brass balustrade.', colors: ['#eba140', '#713548', '#ffdb73', '#fff9cf'], params: { gauge: 0.24, posts: 7, streak: 0.57 }, speed: 0.76 },
    switchback: { about: 'A quick pin of light climbs a short, steep stair.', params: { rise: 2.75, span: 3.1, posts: 4, travel: 0.62, streak: 0.2 }, speed: 1.28 },
    moonlight: { about: 'A broad silver glint crosses a low arched promenade rail.', colors: ['#77b8ed', '#464784', '#9fffff', '#fcffff'], params: { span: 5, rise: 1.2, height: 0.9, flare: 0.92, posts: 3 } },
    archedNeck: { about: 'A soft porcelain highlight traces the long curved sweep of an arched neck, with no railing posts.', colors: ['#e0a08f', '#c08088', '#ffe6d0', '#fffaf2'], params: { span: 3.15, rise: 2.65, bend: 0.92, gauge: 0.21, height: 0.78, streak: 0.54, flare: 0.62, travel: 0.82 }, parts: { posts: { off: true } }, speed: 0.88 },
    steelCable: { about: 'A taut steel cable retracts with bright sparkles running back along it.', colors: ['#8fb0cc', '#2f3d4c', '#dff1ff', '#ffffff'], params: { span: 4.9, rise: 2.3, bend: 0.35, gauge: 0.17, height: 1, streak: 0.62, flare: 0.68, travel: 0.82 }, parts: { posts: { off: true } }, reverse: true, speed: 1.3 },
  },
  build: draw(false),
  reduced: draw(true),
});
