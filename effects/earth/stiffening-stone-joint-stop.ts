import { defineEffect, ease, fall, ramp } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { jointSocket, jointStone } from '../../shapes/stiffening-stone-joint-stop.ts';

const unit = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => unit(t) ** 2 * (3 - 2 * unit(t));

export default defineEffect({
  id: 'earth.stiffening-stone-joint-stop',
  title: 'Stiffening stone joint stop',
  category: 'earth',
  use: 'Play at a golem’s elbow as a stone joint seizes halfway through a swing.',
  find: {
    en: ['stiffening stone joint stop', 'stone elbow locks mid swing', 'petrified arm freezes', 'golem joint seizes', 'bending limb turns rigid'],
    zh: ['石化关节僵停', '石巨人手肘卡死', '手臂弯曲中途定住', '石化僵直'],
  },
  events: ['hit.heavy'],
  kind: 'figure', objects: ['upperArm', 'forearm', 'socket'],
  timing: 'once', duration: 1.6, extent: 2.15, extentMax: 2.75,
  params: {
    reach: { default: 1.68, min: 1.25, max: 2.08, about: 'Length from the hinge to the wrist.' },
    thickness: { default: 0.39, min: 0.28, max: 0.5, about: 'Half thickness of the stone blocks.' },
    radius: { default: 0.54, min: 0.39, max: 0.68, about: 'Size of the locking socket.' },
    bend: { default: 1.46, min: 0.8, max: 1.93, about: 'Angle swept by the moving block in radians.' },
    stop: { default: 0.66, min: 0.48, max: 0.82, about: 'Seconds before the two jaws bite.' },
    count: { default: 22, min: 9, max: 40, about: 'Number of stone splinters cast off at the stop.' },
    speed: { default: 2.8, min: 1.6, max: 3.7, about: 'Launch speed of the splinters.' },
  },
  variants: {
    basalt: { about: 'A massive charcoal joint jams early with a shower of hot chips.',
      colors: ['#827973', '#342c39', '#ff9745', '#fff2ba'], params: { thickness: 0.49, radius: 0.66, stop: 0.51, count: 38 } },
    jade: { about: 'A slender jade arm sweeps a long arc before the mineral sets.',
      colors: ['#42cfa0', '#18516a', '#caf49f', '#ffffe6'], params: { reach: 2, thickness: 0.29, bend: 1.86, stop: 0.8 } },
    chalk: { about: 'A short pale elbow arrests a small motion with a brittle scatter.',
      colors: ['#ecd4ac', '#856759', '#fff1dc', '#fffefa'], params: { reach: 1.3, bend: 0.86, radius: 0.42, speed: 3.6, count: 32 } },
  },
  build(fx) {
    const { reach, thickness, radius, bend, stop, count, speed } = fx.p as Record<
      'reach' | 'thickness' | 'radius' | 'bend' | 'stop' | 'count' | 'speed', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced === true;
    const lock = stop / fx.duration;
    const finalAngle = 1.12 + 0.14 * (fx.rand.next() - 0.5);
    const travel = bend * (calm ? 0.2 : 1);
    const span = (u: number) => k * (0.62 + 0.38 * smooth(u / 0.1)) * (1 - smooth((u - 0.69) / 0.27));
    // The early stroke travels freely. Two short catches interrupt it before a hard stop.
    const angle = (u: number) => {
      const t = unit(u / lock);
      const stroke = t * (1.35 - 0.35 * t) + 0.035 * Math.sin(4 * Math.PI * t) * t * (1 - t);
      return finalAngle - travel * (1 - stroke);
    };
    const seat = (u: number) => smooth((u - lock + 0.18) / 0.18);
    const pin = fx.rand.next() * 0.38 - 0.19;
    const slant = 0.21 + fx.rand.next() * 0.17;
    // Project the wrist out of the hinge plane; the near end of the stroke is foreshortened.
    const length = (a: number) => reach * Math.cos(slant * Math.sin(a - finalAngle));
    for (const ratio of [0.78, 1.03]) {
      fx.ribbon({ name: 'swing', dur: stop + 0.16, segments: 22,
        path: (s, u) => {
          const t = u * (stop + 0.16) / fx.duration;
          const a = angle(Math.max(0, t - (1 - s) * lock * 0.44));
          const r = ratio * length(a) * span(t);
          return [r * Math.cos(a), r * Math.sin(a)];
        },
        width: u => (calm ? 0.025 : 0.105) * k * Math.sin(Math.PI * u), taper: s => Math.sqrt(s),
        color: ['secondary', 'primary', 'accent'], glow: 0.26 });
    }
    for (const moving of [false, true]) {
      const a = moving ? angle : () => Math.PI + 0.31;
      const half = (u: number) => span(u) * (moving ? length(a(u)) : reach * 0.92) * 0.5;
      fx.shape(jointStone, { name: moving ? 'forearm' : 'upperArm',
        pos: u => [half(u) * Math.cos(a(u)), half(u) * Math.sin(a(u))], rot: a,
        size: [u => 1.16 * half(u), u => 1.16 * span(u) * thickness * (moving ? 1 : 1.13)],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { grain: fx.rand.next(), flip: moving ? 1 : -1,
          set: u => 2.4 * smooth((u - lock + (moving ? 0.02 : 0.29)) / 0.29) - 1.2 } });
    }
    fx.field({ name: 'chips', sprite: 'shard', at: stop, count: Math.round(count * fx.intensity),
      from3d: { shape: 'sphere', r: radius * 0.95 * k }, emit: 0.035, life: [0.35, 0.59],
      speed: [speed * 0.75 * k, speed * k], spin: [-9, 9], gravity: 3.2, drag: 1.5,
      size: [0.075 * k, 0.14 * k], aspect: [1, 1.85], sizeOver: fall(0.43),
      color: ['core', 'accent', 'primary', 'secondary'], glow: 0.06 });
    fx.mesh({ name: 'socket', geometry: 'chunks', count: 1, size: u => radius * span(u) * 0.95,
      speed: 0, lift: 0, gravity: 0, spin: 0, rot: angle, tilt: slant, variation: 0.1,
      color: 'secondary', color2: 'primary', color3: 'accent', fallback: 'none' });
    fx.shape(jointSocket, { name: 'socket', size: u => span(u) * radius * (1.18 - 0.13 * seat(u)),
      rot: u => pin + 0.5 * (angle(u) - finalAngle),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { gap: u => 0.16 - 0.145 * seat(u), heat: u => 1 - unit(Math.abs(u - lock) * 7) } });
    fx.shape(ring, { name: 'snap', at: stop, dur: 0.3, size: radius * k * (calm ? 1.65 : 2.45),
      color: 'accent', color2: 'core', glow: 0.35, alpha: fall(0.26),
      p: { radius: ramp(0.31, 0.89, ease.outCubic), width: ramp(0.105, 0.012, ease.outCubic) } });
    fx.mesh({ name: 'chips', geometry: 'shards', at: stop, dur: 0.53,
      count: Math.round(count * 0.26 * fx.intensity), radius: radius * 0.82 * k,
      size: u => k * 0.13 * (1 - smooth((u - 0.18) / 0.72)), speed: speed * k * 0.58,
      lift: speed * 0.42 * k, gravity: 7, spin: 9, drag: 1.4, variation: 0.9,
      color: 'accent', color2: 'secondary', color3: 'core', fallback: 'none' });
    fx.signal('locked', stop);
    fx.feel({ at: stop, shake: 0.14, hitstop: 42 });
    fx.sound('hit', { at: stop, volume: 0.76, pitch: 0.67 });
  },
});
