import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';

const duration = 1.32;
const smooth = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'beam.spiral-lock', title: 'Light spiral locking beam', category: 'beam',
  kind: 'lightcast', objects: [], elemental: true,
  use: 'Play at the emitter facing along +x when a spiral of light focuses into a straight beam and locks onto a target.',
  find: {
    en: ['light spiral locking beam', 'corkscrew laser lock on', 'helix tightens into a straight ray', 'spiraling light focuses on target'],
    zh: ['螺旋光束锁定', '光螺旋收束成激光', '聚焦锁定目标', '螺旋激光瞄准'],
  },
  events: ['spell.cast'], timing: 'once', duration,
  center: [2.35, 0], extent: 3.3, extentMax: 4.6,
  params: {
    length: { default: 4.7, min: 3.4, max: 5.7, about: 'Distance from the emitter to the lock point.' },
    radius: { default: 0.91, min: 0.48, max: 1.28, about: 'Radius of the open light coil.' },
    turns: { default: 3.15, min: 1.9, max: 4.4, about: 'Number of turns around the beam axis.' },
    spin: { default: 0.92, min: 0.32, max: 1.45, about: 'Revolutions of the coil before the lock.' },
    lockTime: { default: 0.74, min: 0.57, max: 0.89, about: 'Seconds until the last turn snaps straight.' },
    width: { default: 0.17, min: 0.105, max: 0.25, about: 'Thickness of the focused beam and its winding strand.' },
    sight: { default: 0.67, min: 0.42, max: 0.91, about: 'Open radius of the four target brackets.' },
    flare: { default: 0.68, min: 0.38, max: 0.96, about: 'Length of the light spikes at contact.' },
  },
  variants: {
    pinpoint: { about: 'A fine red targeting line snaps quickly into a small sight.', colors: '#ff364b', speed: 1.22,
      params: { width: 0.11, radius: 0.52, turns: 2.2, lockTime: 0.58, sight: 0.45, flare: 0.41 } },
    sunLance: { about: 'A broad gold lance builds slowly and locks with a large sunburst.', colors: ['#ffae28', '#ce5016', '#ffed72', '#fffbd7'],
      params: { width: 0.245, radius: 1.22, turns: 2, spin: 0.5, flare: 0.94, lockTime: 0.88 } },
    ionDrill: { about: 'A tightly wound violet drill races into a wide cyan sight.', colors: ['#9b60ff', '#5630ce', '#36f6ff', '#f1fcff'],
      params: { length: 5.55, turns: 4.3, spin: 1.4, sight: 0.86, width: 0.14 } },
  },
  build(fx) {
    const { length, radius, turns, spin, lockTime, width, sight, flare } = fx.p as Record<
      'length' | 'radius' | 'turns' | 'spin' | 'lockTime' | 'width' | 'sight' | 'flare', number>;
    const calm = fx.reduced;
    const soft = fx.look.edge > 0.2;
    const phase = fx.rand.angle();
    const tilt = 0.14 * Math.sin(phase);
    const weight = width * Math.sqrt(fx.intensity) * (1 + 0.16 * fx.look.solid);
    const lock = lockTime / duration;
    const close = (u: number) => 1 - smooth((u - 0.75) / 0.2);
    const focus = (u: number) => smooth((u / lock - 0.58) / 0.42);
    const head = (u: number) => calm ? 1 : 1 - (1 - clamp01(u / lock / 0.54)) ** 2;
    const envelope = (u: number) => smooth(u / 0.085) * close(u);
    const taper = (s: number) => 0.46 + 0.54 * Math.min(1, 12 * s, 12 * (1 - s));

    // A slant along the depth axis makes the turns loop back on themselves in projection.
    // The pinch runs down the coil, so the last turn straightens at the sight, not at the source.
    const coil = (s: number, u: number): [number, number, number] => {
      const t = u / lock;
      const angle = phase + TAU * (turns * s - (calm ? 0 : spin * t));
      const open = 1 - smooth((t - 0.46 - 0.28 * s) / 0.26);
      const profile = (calm ? 0.52 : 1) * open * Math.sin(Math.PI * s) ** 0.45;
      const depth = 0.3 * radius + 0.19 * length / turns;
      return [length * s + depth * profile * Math.cos(angle), radius * profile * Math.sin(angle), radius * profile * Math.cos(angle)];
    };
    const axis = (s: number): [number, number, number] => [s * length, 0, 0];
    const channel = (u: number) => weight * envelope(u) * (0.19 + 0.81 * focus(u));
    const winding = (u: number) => weight * envelope(u) * (1 - smooth((u / lock - 0.81) / 0.19));
    if (soft) {
      fx.shape(glow, { name: 'beam', facing: 'upright', pos: [length / 2, 0, 0], size: [length * 0.58, u => weight * (2.3 + focus(u))],
        color: 'primary', alpha: u => 0.46 * focus(u) * close(u), glow: 0.8, p: { radius: 1, power: 2 } });
    }
    fx.ribbon({ name: 'beam', path: axis, head, taper, alpha: close, width: u => 1.7 * channel(u), segments: 32,
      color: 'secondary', glow: 0.32 });
    fx.ribbon({ name: 'beam', path: axis, head, taper, alpha: close, width: channel, segments: 32,
      color: ['primary', 'accent', 'primary'], glow: 0.66 });
    fx.ribbon({ name: 'filament', path: axis, head, taper, alpha: close, width: u => channel(u) * 0.39, segments: 32,
      color: 'core', glow: 0.9 });
    fx.ribbon({ name: 'coil', path: coil, head, taper, alpha: u => 1 - smooth((u / lock - 0.85) / 0.15), width: u => winding(u) * 1.18, segments: 128,
      color: ['secondary', 'primary', 'secondary', 'primary', 'secondary'], glow: 0.32 });
    fx.ribbon({ name: 'coil', path: coil, head, taper, alpha: u => 1 - smooth((u / lock - 0.85) / 0.15), width: u => winding(u) * 0.52, segments: 128,
      color: ['accent', 'core', 'accent'], glow: 0.8 });

    // Four open jaws settle around the endpoint, leaving a gap for the beam.
    for (let i = 0; i < 4; i++) {
      fx.ribbon({ name: 'sight', segments: 16, alpha: close, color: ['primary', 'accent', 'primary'], glow: 0.62,
        width: u => weight * 0.99 * smooth((u / lock - 0.2) / 0.21) * close(u),
        taper: s => 0.79 + 0.21 * Math.sin(Math.PI * s),
        path: (s, u): [number, number, number] => {
          const f = focus(u);
          const a = (i + 0.5) * TAU / 4 + (s - 0.5) * 1.08 + (calm ? 0 : (1 - f) * 0.72);
          const r = sight * (1 - 0.48 * f) * (1 - 0.45 * (1 - close(u)));
          return [length + r * Math.cos(a), r * Math.sin(a), -r * Math.sin(a) * 0.65];
        },
      });
    }
    const source = (u: number) => envelope(u) * (weight * 1.75 + radius * 0.09 * (1 - focus(u)));
    const origin: [number, number] = [0, 0];
    fx.shape(disc, { name: 'emitter', pos: [origin[0], origin[1], 0], size: source, color: 'primary', color2: 'accent', glow: 0.58,
      p: { radius: 0.78, hole: -0.1, bloom: soft ? 1 : 0 } });
    fx.shape(disc, { name: 'emitter', pos: [origin[0], origin[1], 0], size: u => source(u) * 0.5, color: 'core', glow: 0.84,
      p: { radius: 0.75, hole: -0.1, bloom: 0 } });
    const snap = keys([0, 0], [0.1, calm ? 0.58 : 1.14], [0.29, calm ? 0.5 : 0.92], [0.65, 0.46], [1, 0]);
    const contact = { name: 'contact', at: lockTime - 0.045, dur: duration * 0.94 - lockTime + 0.045,
      pos: [length, 0, 0] as [number, number, number] };
    fx.shape(burst, { ...contact, size: u => flare * snap(u), rot: tilt, color: 'accent', color2: 'core', glow: 0.8,
      p: { radius: 0.94, spikes: 8, sharp: 2.4, inner: 0.24, jitter: 0.26 } });
    fx.shape(disc, { ...contact, size: u => flare * 0.32 * snap(u), color: 'core', glow: 0.86,
      p: { radius: 0.78, hole: -0.1, bloom: 0 } });
    fx.signal('locked', lockTime);
    fx.sound('hit', { at: lockTime, pitch: 1.65, volume: 0.42 });
    fx.feel({ at: lockTime, shake: 0.075 });
  },
});
