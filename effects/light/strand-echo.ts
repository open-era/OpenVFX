import { defineEffect, fade, keys } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'light.strand-echo',
  title: 'Strand flash with a dim echo',
  category: 'light',
  use: 'Center on a charged strand to send a bright flash along it followed by a weaker flash in the same direction.',
  find: {
    en: ['dim secondary flash along strand', 'faint follow-up pulse on a wire', 'double flash down a thread', 'filament light echo'],
    zh: ['沿丝线的微弱二次闪光', '光脉冲沿线连续闪两次', '纤维上的余闪', '导线上的回光'],
  },
  events: ['hit.light'],
  kind: 'pathpulse', objects: [], elemental: true,
  timing: 'once', duration: 1.32, extent: 2.45, extentMax: 3.35,
  params: {
    span: { default: 4.2, min: 2.6, max: 5.6, about: 'Distance between the two ends of the strand.' },
    sag: { default: 0.55, min: 0.04, max: 1.1, about: 'Depth of the bow below the line joining the ends.' },
    width: { default: 0.092, min: 0.048, max: 0.12, about: 'Thickness of the resting filament.' },
    train: { default: 0.42, min: 0.23, max: 0.64, about: 'Fraction of the strand lit behind a passing flash.' },
    radius: { default: 0.32, min: 0.19, max: 0.47, about: 'Reach of the rays at the front of the flash.' },
    delay: { default: 0.55, min: 0.39, max: 0.64, about: 'Seconds between the first and second launches.' },
    echo: { default: 0.53, min: 0.34, max: 0.76, about: 'Strength of the second flash relative to the first.' },
  },
  variants: {
    tripwire: { about: 'Two quick, narrow pulses race down a taut tripwire.', params: { sag: 0.04, span: 5.4, width: 0.078, train: 0.29, delay: 0.4 }, speed: 1.24 },
    goldenSilk: { about: 'A short strand of gold silk dips deeply and catches a late glimmer.', colors: ['#ffc13a', '#a44416', '#fff09c'], params: { span: 2.9, sag: 1, width: 0.108, radius: 0.39, delay: 0.63, echo: 0.4 }, speed: 0.82 },
    liveCable: { about: 'A heavy cable carries a broad flare and a strong afterpulse.', params: { width: 0.118, train: 0.62, radius: 0.46, echo: 0.73 }, hue: 85 },
    rapidPulse: { about: 'One bright white-cyan pulse races quickly down a long shallow strand like light rushing through whitewater.', colors: ['#dffbff', '#17698f', '#72f2e6'], speed: 1.28, params: { span: 4.8, sag: 0.3, width: 0.066, train: 0.64, radius: 0.44, delay: 0.39, echo: 0.34 }, parts: { echo: { off: true } } },
    redThenWhite: { about: 'A broad red alarm flash sweeps the strand, then its strong echo washes it stark white.', colors: ['#f02222', '#ff8a8a'], speed: 1.1, params: { span: 5, sag: 0.38, width: 0.108, train: 0.64, radius: 0.47, delay: 0.5, echo: 0.76 }, parts: { flash: { colors: ['#ff2020', '#d01010', '#ff5a3a', '#ff8a6a'] }, echo: { colors: ['#ffffff', '#e8eef8', '#ffffff', '#ffffff'] }, glint: { colors: ['#ffe0e0', '#ffbdbd', '#fff0f0'], size: 0.78 } } },
    silverTaut: { about: 'A fine silver strand pulls dead taut and snaps a bright metallic pulse along its length.', colors: ['#c2cfdf', '#5b6e85', '#eef6ff', '#ffffff'], speed: 1.18, params: { span: 5.2, sag: 0.04, width: 0.072, train: 0.58, radius: 0.38, delay: 0.39, echo: 0.42 } },
  },
  build(fx) {
    const { span, sag, width, train, radius, delay, echo } = fx.p as Record<
      'span' | 'sag' | 'width' | 'train' | 'radius' | 'delay' | 'echo', number>;
    const flat = fx.look.solid > 0;
    const k = Math.sqrt(fx.intensity);
    const slope = fx.rand.range(0.11, 0.25);
    const twist = fx.rand.range(-0.22, 0.22);
    const phase = fx.rand.range(0, Math.PI * 2);
    const pixelated = fx.look.theme.pixel > 0;
    const thread = width * (flat || pixelated ? 1.32 : 1) * k;
    const zSkew = -0.2 * span;
    const zBow = sag * 0.72;
    const point = (s: number): [number, number, number] => {
      const x = s - 0.5;
      return [
        x * span,
        slope * x * span + sag * (4 * x * x - 0.56 + twist * Math.sin(2 * Math.PI * s)),
        zSkew * x + zBow * (0.5 - 4 * x * x) + sag * twist * Math.cos(2 * Math.PI * s) * 0.55,
      ];
    };
    const settle = keys([0, 0.38], [0.07, 1], [delay + 0.52, 1], [delay + 0.66, 0]);
    const retreat = (u: number) => fx.reduced ? 0 : Math.max(0, Math.min(1, (u * fx.duration - delay - 0.35) / 0.27));
    const resting = (u: number) => thread * settle(u * fx.duration);
    const ends = (s: number) => Math.min(1, 0.22 + 9 * Math.min(s, 1 - s));
    const solidEdge = flat || pixelated;
    if (!solidEdge) {
      fx.ribbon({ name: 'strand', dur: fx.duration, path: point, segments: 48, head: 1, tail: retreat,
        taper: ends, width: u => resting(u) * 2.1, color: 'primary', alpha: 0.21, glow: 0.48 });
    }
    fx.ribbon({ name: 'strand', dur: fx.duration, path: point, segments: 48, head: 1, tail: retreat,
      taper: ends, width: resting, color: 'secondary', glow: 0.08 });
    fx.ribbon({ name: 'strand', dur: fx.duration, segments: 80, head: 1, tail: retreat,
      path: (s, u) => {
        const [x, y, z] = point(s);
        const r = resting(u) * 0.3;
        return [x, y + r * Math.sin(phase + 46 * s), z + r * Math.cos(phase + 46 * s)];
      }, taper: ends, width: u => resting(u) * 0.36, color: 'primary', glow: 0.22 });

    // Each pulse samples the same piece of thread, including its wake, even on a steep bend.
    for (const second of [false, true]) {
      const at = second ? delay : 0;
      const dur = second ? 0.57 : 0.5;
      const name = second ? 'echo' : 'flash';
      const power = (second ? echo : 1) * (fx.reduced ? 0.82 : 1);
      const breadth = Math.sqrt(power);
      const front = (u: number) => fx.reduced ? 0.6 : Math.min(1, 1.35 * u - 0.32 * u * u);
      const reach = train * (second ? 0.62 + 0.38 * echo : 1);
      const path = (s: number, u: number) => {
        const h = front(u);
        return point(h - Math.min(h, reach) * (1 - s));
      };
      const envelope = fade(0.12, 0.26);
      const band = (u: number) => (thread + radius * k * 0.54) * breadth * envelope(u);
      const taper = (s: number) => s * (1 + 0.45 * Math.sin(Math.PI * s));
      fx.ribbon({ name, at, dur, path, taper, segments: 28, head: 1, tail: 0,
        width: u => band(u) * (flat ? 1.25 : 1.6), color: ['secondary', 'primary', 'accent'],
        alpha: solidEdge ? 1 : 0.56 * power, glow: 0.76 });
      fx.ribbon({ name, at, dur, path, taper, segments: 28, head: 1, tail: 0,
        width: u => band(u) * 0.58, color: second ? ['secondary', 'primary', 'accent'] : ['primary', 'accent', 'core'],
        alpha: solidEdge ? 1 : power, glow: 0.9 });
      const ray = (u: number) => radius * k * breadth * envelope(u) * (1.15 - 0.24 * u);
      fx.shape(burst, { name: 'glint', at, dur, pos: u => point(front(u)), size: [ray, u => ray(u) * 1.36],
        rot: slope, color: second ? 'accent' : 'core', color2: second ? 'primary' : 'accent',
        p: { spikes: 4, inner: 0.25, sharp: 2, jitter: 0 }, glow: 0.92, alpha: solidEdge ? 1 : breadth });
      fx.sound('chime', { at, pitch: second ? 1.14 : 1.38, volume: second ? 0.28 * echo : 0.36 });
    }
  },
});
