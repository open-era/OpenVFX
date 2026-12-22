import { defineEffect, ease, fall, keys, ramp, type Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';

type Control = 'span' | 'flex' | 'gauge' | 'flashSize' | 'dent' | 'fibres' | 'speed' | 'spread';

function strike(fx: Fx<Control>, calm: boolean) {
  const { p } = fx;
  const weight = Math.sqrt(fx.intensity);
  const flex = p.flex * (calm ? 0.18 : 1);
  const tilt = fx.rand.range(0.12, 0.24);
  const zSign = fx.rand.next() < 0.5 ? 1 : -1;
  const zLean = fx.rand.range(0.38, 0.62) * zSign;
  const taper = (s: number) => Math.sin(Math.PI * s) ** 0.65;

  // The ends overrun the contact point around a curved forearm bracer, then the string snaps back in 3D.
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'crease', at: 0.015, dur: 0.24, segments: 22,
      path(s, u) {
        const t = 2 * s - 1;
        const reach = p.dent * (0.26 + 0.74 * ease.outCubic(u));
        const y = t * reach;
        const z = 0.24 - 0.62 * reach * t * t + side * 0.14 * reach * (1 - t * t);
        return [tilt * y + side * reach * (0.46 - 0.38 * t * t), y, z];
      },
      width: ramp(0.14 * weight, 0, ease.in), taper,
      color: ['accent', 'secondary', 'accent'], glow: 0.15,
    });
  }
  fx.ribbon({
    name: 'bowstring', dur: 0.34, segments: 40,
    path(s, u) {
      const t = s * 2 - 1;
      const y = t * p.span * (1 - u ** 3);
      const bend = calm ? -1 : Math.sin(15 * u - Math.hypot(t, 0.13) * 2.4) * (0.21 + 0.79 * Math.abs(t));
      const z = zLean * y + flex * 0.72 * zSign * (1 - u) ** 2 * bend;
      return [tilt * y + flex * (1 - u) ** 2 * bend, y, z];
    },
    width: ramp(p.gauge * weight, 0, ease.in), taper,
    color: ['secondary', 'primary', 'core', 'primary', 'secondary'], glow: 0.45,
  });
  fx.shape(burst, {
    name: 'flash', dur: 0.18, pos: [0, 0, 0.08], facing: [0.28 * zSign, 0.22, 1],
    size: keys([0, 0.45], [0.2, 1], [1, 0]),
    color: 'primary', color2: 'core', glow: 0.78,
    p: { radius: p.flashSize, inner: 0.28, spikes: 6, sharp: 1.8, jitter: 0.3 },
  });
  fx.light({ name: 'flash', dur: 0.14, color: 'primary', intensity: fall(0), radius: 2 * p.flashSize });
  fx.sprites({
    name: 'fibres', sprite: 'shard', at: 0.025, emit: 0.045,
    count: p.fibres * fx.intensity, life: [0.2, 0.39],
    depthOffset: (pt) => (pt.r[3] - 0.5) * (0.45 + 1.55 * pt.u),
    speed: [p.speed * 0.45, p.speed * (calm ? 0.55 : 1)], dir: 2.94, spread: p.spread,
    gravity: 6, drag: 5, size: [0.083, 0.134], aspect: [1.5, 3.2],
    sizeOver: fall(0.36), color: ['accent', 'primary', 'secondary'], glow: 0.38,
  });
  fx.feel({ shake: 0.065, hitstop: 14 });
  fx.sound('hit', { pitch: 1.42, volume: 0.58 });
  fx.sound('pop', { at: 0.027, pitch: 1.65, volume: 0.3 });
}

export default defineEffect({
  id: 'impact.bowstring-slap',
  title: 'Bowstring slap',
  category: 'impact',
  use: 'Place the flash where a released bowstring slaps a leather arm guard, with the string travelling right.',
  find: {
    en: ['bowstring strikes leather flash', 'archery bracer slap', 'bow string recoil', 'leather fibres'],
    zh: ['弓弦击打皮革闪光', '射箭护臂', '弓弦回弹'],
  },
  events: ['hit.light', 'hit.blocked'],
  timing: 'once',
  duration: 0.5,
  extent: 1.5,
  extentMax: 2,
  kind: 'cord',
  objects: ['bowstring'],
  elemental: true,
  params: {
    span: { default: 1.32, min: 0.9, max: 1.8, about: 'Half the visible length of the string in units.' },
    flex: { default: 0.42, min: 0.15, max: 0.65, about: 'How far the string bends on impact.' },
    gauge: { default: 0.135, min: 0.075, max: 0.2, about: 'Thickness of the string at its centre.' },
    flashSize: { default: 0.73, min: 0.4, max: 0.96, about: 'Radius of the contact flash in units.' },
    dent: { default: 0.76, min: 0.48, max: 1.1, about: 'Length of each half of the compression crease.' },
    fibres: { default: 11, min: 4, max: 21, about: 'Number of loose fibres thrown off the guard.' },
    speed: { default: 7.5, min: 4, max: 10, about: 'Top initial speed of the fibres in units per second.' },
    spread: { default: 2.6, min: 1.1, max: 4, about: 'Angle of the fan of fibres in radians.' },
  },
  variants: {
    grazing: { about: 'A glancing touch with a small flash and a few strands.', params: { fibres: 4, flashSize: 0.42, flex: 0.19 }, scale: 0.8 },
    rawhide: { about: 'A dry tan spray from a worn leather guard.', colors: ['#de8a3b', '#7d3521', '#ffde86'], params: { fibres: 21, spread: 3.8, dent: 1 } },
    heavyDraw: { about: 'A thick string whips back after a forceful release.', params: { gauge: 0.15, flex: 0.63, span: 1.7, flashSize: 0.95 }, speed: 0.82 },
  },
  build(fx) { strike(fx, false); },
  reduced(fx) { strike(fx, true); },
});
