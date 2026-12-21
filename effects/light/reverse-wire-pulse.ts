import { clamp01, defineEffect, fade, type Fx } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';

type Control = 'span' | 'drop' | 'gauge' | 'travel' | 'trail' | 'radius' | 'bands';

function makeBuild(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { span, drop, gauge, travel, trail, radius, bands } = fx.p as Record<Control, number>;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid;
    const weight = k * (1 + 0.24 * flat);
    const skew = fx.rand.range(-0.32, 0.32);
    const zSign = fx.rand.sign();
    const zSpan = span * 0.24 * zSign;
    const zBow = Math.max(0.55, drop * 0.95) * fx.rand.range(0.85, 1.15) * -zSign;
    const arrive = 0.075 + travel;
    const envelope = fade(0.07, 0.17);
    const show = (u: number) => envelope(clamp01(u / 0.905));
    const lit = (u: number) => show(u) * (1 - clamp01((u - arrive) / 0.13));
    const progress = (u: number) => clamp01((u - 0.075) / travel);
    // Distance starts at the right socket. Skew shifts the low point, never the contacts; z arcs the cable through space.
    const point = (s: number): [number, number, number] => [
      span * (0.5 - s),
      -4 * drop * s * (1 - s) * (1 + skew * (s - 0.5)),
      zSpan * (0.5 - s) + 4 * zBow * s * (1 - s),
    ];
    const front = (u: number) => calm ? 0.58 : progress(u);
    const center = (u: number) => point(front(u));
    const jacket = (u: number) => gauge * weight * show(u);
    const bead = { radius: 0.46, hole: -0.2, bloom: 0 };

    fx.ribbon({ name: 'wire', alpha: show, path: point, segments: 48, width: jacket, color: 'secondary', glow: 0, taper: () => 1 });
    fx.ribbon({ name: 'wire', alpha: show, segments: 48, width: u => jacket(u) * 0.28, color: 'primary', glow: 0.15,
      path: (s, u) => {
        const [x, y, z] = point(s);
        return [x, y + jacket(u) * 0.24, z];
      }, taper: () => 1 });
    for (const end of [0, 1]) {
      const pos = point(end);
      fx.shape(ring, { name: 'sockets', pos, facing: 'upright', size: u => 2.6 * jacket(u), color: 'accent', color2: 'secondary',
        p: { radius: 0.44, width: 0.28, bloom: 0 }, glow: 0.15 });
    }
    // Bands on the insulation catch the return signal in sequence.
    const count = Math.round(bands);
    for (let i = 0; i < count; i++) {
      const s = (i + 1 + fx.rand.range(-0.15, 0.15)) / (count + 1);
      const [x, y, z] = point(s);
      const slope = Math.atan2(point(s - 0.01)[1] - point(s + 0.01)[1], span * 0.02);
      const catchLight = (u: number) => calm ? 0.4 : Math.max(0, 1 - Math.abs(front(u) - s - 0.05) / 0.15);
      fx.shape(disc, { name: 'bands', pos: [x, y, z], facing: 'upright', rot: slope, color: 'accent', color2: 'core', p: bead,
        size: [u => 0.78 * jacket(u), u => (1.8 + 1.6 * catchLight(u)) * jacket(u)], glow: 0.28 });
    }

    // The wake runs back towards the sender, contracting into the receiver after arrival.
    const tail = (u: number) => Math.min(front(u), trail * (1 - clamp01((u - arrive) / 0.12)));
    const wake = (s: number, u: number) => point(front(u) - (1 - s) * tail(u));
    fx.ribbon({ name: 'wake', alpha: lit, path: wake, segments: 32, color: ['secondary', 'accent', 'primary'], glow: 0.55,
      width: u => radius * weight * lit(u) * 0.87, taper: s => Math.sqrt(s) });
    fx.ribbon({ name: 'wake', alpha: lit, path: wake, segments: 32, color: ['primary', 'primary', 'core'], glow: 0.74,
      width: u => radius * weight * lit(u) * 0.36, taper: s => s });
    const head = (u: number) => radius * weight * lit(u);
    if (!flat) fx.shape(glow, { name: 'pulse', pos: center, size: u => head(u) * 2.1,
      color: 'primary', color2: 'accent', glow: 1, alpha: 0.85 });
    fx.shape(disc, { name: 'pulse', pos: center, facing: 'upright', size: u => 0.76 * head(u), color: 'primary', color2: 'core', p: bead, glow: 0.36 });
    // Two swept fins make the return direction legible even in a still frame.
    for (const sign of [-1, 1]) {
      fx.ribbon({ name: 'arrow', alpha: lit, segments: 8, glow: 0.7, color: ['accent', 'core', 'core'],
        width: u => 0.48 * head(u), taper: s => 0.22 + 0.78 * s,
        path: (s, u) => {
          const [x, y, z] = center(u);
          const r = head(u);
          const a = front(u);
          const p0 = point(a - 0.01);
          const p1 = point(a + 0.01);
          const angle = Math.atan2(p0[1] - p1[1], span * 0.02);
          const dzPerDx = (p1[2] - p0[2]) / Math.max(span * 0.02, 1e-4);
          const dx = r * (0.54 - 1.44 * s);
          const dy = sign * r * (1 - s) * 1.38;
          return [
            x + dx * Math.cos(angle) - dy * Math.sin(angle),
            y + dx * Math.sin(angle) + dy * Math.cos(angle),
            z - dx * dzPerDx,
          ];
        } });
    }
    const receive = (u: number) => clamp01((u - arrive + 0.04) / 0.21);
    fx.shape(ring, { name: 'echo', pos: point(1), facing: 'upright', color: 'accent', color2: 'primary', glow: 0.5,
      size: u => radius * weight * (calm ? 1.1 : 2.05) * Math.sin(Math.PI * receive(u)) * show(u),
      p: { radius: 0.66, width: 0.16, bloom: 0.2 } });
    fx.sound('sweep', { volume: 0.22 });
    fx.sound('sparkle', { at: arrive * fx.duration, volume: 0.27 });
  };
}

export default defineEffect({
  id: 'light.reverse-wire-pulse',
  title: 'Reverse light pulse on a wire',
  category: 'light',
  kind: 'pathpulse',
  objects: ['wire', 'sockets', 'bands'],
  use: 'Place midway between two contacts to send a return signal from the right socket back to the left.',
  find: {
    en: ['reverse light pulse on wire', 'right to left cable signal', 'backwards current streak', 'return pulse along a wire'],
    zh: ['电线上的反向光脉冲', '从右向左传输的信号', '电缆回传光流', '逆向电流'],
  },
  events: ['charge.release'],
  timing: 'once', duration: 1.3,
  extent: 3.75, extentMax: 5,
  params: {
    span: { default: 5.6, min: 3.8, max: 7.4, about: 'Separation of the two wire sockets.' },
    drop: { default: 0.68, min: 0, max: 1.45, about: 'Depth of the hanging wire, with 0 for a straight run.' },
    gauge: { default: 0.14, min: 0.09, max: 0.21, about: 'Thickness of the insulation and its fittings.' },
    travel: { default: 0.65, min: 0.48, max: 0.72, about: 'Fraction of the play spent crossing to the left socket.' },
    trail: { default: 0.39, min: 0.18, max: 0.62, about: 'Fraction of the wire illuminated behind the pulse.' },
    radius: { default: 0.43, min: 0.3, max: 0.57, about: 'Size of the pulse head, fins and receiving echo.' },
    bands: { default: 5, min: 2, max: 8, about: 'Number of reflective bands spaced along the wire.' },
  },
  variants: {
    fiber: { about: 'A quick cyan reply crosses a taut optical link with a short tail.',
      colors: '#17eaff', params: { drop: 0, gauge: 0.1, trail: 0.21, travel: 0.49, bands: 2 } },
    overload: { about: 'A broad amber surge lights up a heavy power line on its way back.',
      colors: ['#ff922d', '#9b3331', '#ffdf57', '#fff7dc'], params: { radius: 0.56, gauge: 0.2, trail: 0.61, bands: 8 } },
    slack: { about: 'A violet signal glides slowly down and up a deeply slung cable.',
      colors: '#bc67ff', speed: 0.77, params: { span: 4.6, drop: 1.39, travel: 0.71, bands: 3 } },
  },
  build: makeBuild(false),
  reduced: makeBuild(true),
});
