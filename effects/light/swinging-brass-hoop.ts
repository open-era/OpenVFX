import { defineEffect } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'light.swinging-brass-hoop',
  title: 'Swinging brass hoop flash',
  category: 'light',
  use: 'Place the origin at the hinge when a hanging hoop is knocked aside and catches the light on its return swing.',
  find: {
    en: ['swinging hoop brass flash', 'hanging brass ring glint', 'pendulum hoop gleam', 'door knocker swinging', 'swaying gold hoop earring'],
    zh: ['摆动的黄铜环闪光', '悬挂铜环反光', '晃动的金耳环', '门环摆动'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.8,
  center: [0, -1.05], extent: 2, extentMax: 2.75,
  kind: 'glints', objects: ['hinge', 'hoop'],
  params: {
    radius: { default: 0.82, min: 0.55, max: 1.02, about: 'Radius of the hollow hoop.' },
    gauge: { default: 0.21, min: 0.13, max: 0.31, about: 'Thickness of the polished brass stock.' },
    drop: { default: 0.46, min: 0.24, max: 0.76, about: 'Length of the link between pin and hoop.' },
    swing: { default: 0.92, min: 0.32, max: 1.23, about: 'Release angle from the vertical in radians.' },
    twist: { default: 0.76, min: 0.18, max: 1.08, about: 'Turn of the hoop about its hanging link in radians.' },
    cycles: { default: 1.58, min: 1.12, max: 2.05, about: 'Number of pendulum swings before the hoop disappears.' },
    flash: { default: 0.54, min: 0.3, max: 0.76, about: 'Reach of the reflected star on the rim.' },
    count: { default: 6, min: 2, max: 12, about: 'Flecks of light scattered by the first pass.' },
  },
  variants: {
    earring: { about: 'A slim gold wire swings quickly beneath a long clasp.', params: { radius: 0.58, gauge: 0.13, drop: 0.73, cycles: 2, flash: 0.35 } },
    knocker: { about: 'A heavy, broad door ring moves slowly on a short hinge.', params: { gauge: 0.31, drop: 0.25, radius: 1, cycles: 1.15, swing: 0.5, twist: 0.24 } },
    silver: { about: 'A cool silver hoop turns almost edge on and throws a long reflection.', colors: ['#c5ddeb', '#405980', '#81ddff', '#ffffff'], params: { twist: 1.06, flash: 0.75, count: 10 } },
  },
  build(fx) {
    const { radius, gauge, drop, swing, twist, cycles, flash, count } = fx.p as Record<
      'radius' | 'gauge' | 'drop' | 'swing' | 'twist' | 'cycles' | 'flash' | 'count', number>;
    const tau = Math.PI * 2;
    const side = fx.rand.sign();
    const slant = fx.rand.range(0.12, 0.36) * fx.rand.sign();
    const offset = fx.rand.range(-0.16, 0.16);
    const power = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const face = fx.recoloured('hoop') ? 'primary' : 'gold';
    const pin = fx.recoloured('hinge') ? 'primary' : 'gold';
    const phase = (u: number) => tau * cycles * u;
    const angle = (u: number) => side * swing * (calm ? 0.16 : 1) * Math.cos(phase(u)) * Math.exp(-1.55 * u);
    const turn = (u: number) => twist * (calm ? 0.28 : 1) * Math.sin(phase(u) + 0.42) * Math.exp(-0.74 * u);
    const finish = (u: number) => {
      const t = Math.min(1, Math.max(0, (0.97 - u) / 0.2));
      return t * t * (3 - 2 * t);
    };

    // Rotate a hoop about its link, swing the link, then yaw the whole swing plane.
    // Ribbons take the xy projection; loose reflections leave the actual xyz rim.
    function point(u: number, a: number, r = radius, reach = drop + radius) {
      const b = angle(u), c = turn(u);
      const across = r * Math.sin(a) * Math.cos(c), depth = r * Math.sin(a) * Math.sin(c);
      const down = reach - r * Math.cos(a);
      const x = down * Math.sin(b) + across * Math.cos(b);
      const k = finish(u);
      return [k * (x * Math.cos(slant) - depth * Math.sin(slant)), k * (across * Math.sin(b) - down * Math.cos(b)),
        k * (depth * Math.cos(slant) + x * Math.sin(slant))] as const;
    }
    function view(u: number, a: number, r = radius, reach = drop + radius) {
      const [x, y] = point(u, a, r, reach);
      return [x, y] as const;
    }
    const width = (w: number) => (u: number) => w * gauge * finish(u);
    const full = () => 1;
    const lens = (s: number) => Math.sin(Math.PI * s) ** 0.65;
    const rim = (s: number, u: number) => view(u, tau * s);
    const link = (s: number, u: number) => view(u, 0, 0, s * drop);
    fx.ribbon({ alpha: finish, name: 'hinge', path: link, width: width(0.76), taper: full, color: 'secondary', segments: 3, glow: 0 });
    fx.ribbon({ alpha: finish, name: 'hinge', path: link, width: width(0.42), taper: full, color: [pin, 'core', pin], segments: 4, glow: 0 });
    fx.ribbon({ alpha: finish, name: 'hoop', path: rim, width: width(1.16), taper: full, segments: 64, color: 'secondary', glow: 0 });
    fx.ribbon({ alpha: finish, name: 'hoop', path: rim, width: width(0.89), taper: full, segments: 64, glow: 0,
      color: [face, face, 'core', face, face, face, 'core', face, face] });
    fx.ribbon({ alpha: finish, name: 'hoop', path: (s, u) => view(u, tau * s, radius - gauge * 0.23),
      width: width(0.3), taper: full, segments: 64, glow: 0, color: 'accent' });
    fx.shape(disc, { name: 'hinge', size: width(1.24), color: 'secondary', color2: pin, glow: 0, p: { radius: 0.62, hole: -0.15, bloom: 0 } });
    fx.shape(disc, { name: 'hinge', size: width(0.89), color: pin, color2: pin, glow: 0, p: { radius: 0.62, hole: -0.15, bloom: 0 } });
    fx.shape(disc, { name: 'hinge', pos: u => [-0.19 * gauge * finish(u), 0.2 * gauge * finish(u)],
      size: width(0.35), color: 'core', color2: 'core', glow: 0, p: { radius: 0.62, hole: -0.15, bloom: 0 } });
    fx.shape(disc, { name: 'hinge', pos: u => link(0.91, u), size: [width(0.93), width(0.61)],
      rot: angle, color: pin, color2: 'core', glow: 0, p: { radius: 0.62, hole: -0.15, bloom: 0 } });

    // A fixed bank of light slides across opposite facets as the hoop turns.
    const reflection = (u: number) => 2.2 + offset + angle(u) * 0.78 + turn(u) * 0.54;
    for (const a of [0, Math.PI]) {
      fx.ribbon({ alpha: finish, name: 'polish', path: (s, u) => view(u, reflection(u) + a + (s - 0.5) * 1.47),
        width: width(0.56), taper: lens, segments: 20, color: ['accent', 'core', 'core', 'accent'], glow: 0.28 });
    }
    for (let i = 0; i < 2; i++) {
      const peak = (0.25 + i * 0.5) / cycles;
      const span = 0.15 / cycles;
      const time = (v: number) => peak + (v * 2 - 1) * span;
      const a = (u: number) => reflection(u) + i * Math.PI;
      const pos = (v: number) => view(time(v), a(time(v)));
      const size = (v: number) => flash * (calm ? 0.42 : power) * (1 - i * 0.3) * Math.sin(Math.PI * v) ** 1.65;
      const timing = { name: 'flash', at: time(0) * fx.duration, dur: span * 2 * fx.duration, pos };
      if (fx.look.edge > 0.2) {
        fx.shape(glow, { ...timing, size: v => size(v) * 1.48, color: 'accent', color2: 'core', glow: 0.9 });
      }
      fx.shape(burst, { ...timing, size: [size, v => 1.24 * size(v)], color: 'core', color2: 'accent',
        p: { spikes: 4, sharp: 2.5, inner: 0.23, jitter: 0 }, glow: 0.66 });
      const at = peak * fx.duration;
      const origin = point(peak, a(peak));
      fx.field({ name: 'flecks', at, count: Math.ceil(count * fx.intensity * (1 - i * 0.45)),
        from3d: { shape: 'sphere', r: gauge * 0.36, at: origin }, sprite: 'mote',
        speed: calm ? 0.32 : [flash * 1.8, flash * 5.2], drag: 2.6, gravity: 2,
        size: [0.055, 0.095], life: [0.12, 0.23], sizeOver: v => (1 - v) ** 1.3,
        color: ['core', 'accent', 'secondary'], glow: 0.68 });
      fx.sound('chime', { at, pitch: 1.15 - 0.23 * i, volume: 0.22 - 0.1 * i });
    }
  },
});
