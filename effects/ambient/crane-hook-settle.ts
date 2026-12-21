import { defineEffect, ease, TAU, type Fx, type Vec2 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { craneSheave } from '../../shapes/crane-hook-settle.ts';

type Param = 'length' | 'throwAngle' | 'swings' | 'braking' | 'size' | 'gauge' | 'stripes';

function hoist(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { length, throwAngle, swings, braking, size, gauge, stripes } = fx.p as Record<Param, number>;
    const release = fx.rand.range(0.89, 1.04) * (fx.rand.range(0, 1) < 0.5 ? -1 : 1);
    const amplitude = release * Math.min(0.69, throwAngle * Math.sqrt(fx.intensity)) * (calm ? 0.14 : 1);
    const beat = TAU * swings * (calm ? 0.57 : 1);
    // Start at a turning point, then bring both angle and velocity to zero before the hold.
    const angle = (u: number) => {
      const t = Math.min(1, u / 0.68);
      const envelope = (1 - t) ** braking;
      return amplitude * envelope * (Math.cos(beat * t) + braking / beat * Math.sin(beat * t));
    };
    // Keep the last pose plumb for a full second before withdrawing the rig into the hoist.
    const keep = (u: number) => 1 - ease.inOut(Math.min(1, Math.max(0, (u - 0.875) / 0.09)));
    const place = (x: number, drop: number, u: number): Vec2 => {
      const a = angle(u), c = Math.cos(a), s = Math.sin(a), k = keep(u);
      return [k * (x * c + drop * s), k * (x * s - drop * c)];
    };
    const wire = { head: 1, tail: 0, taper: () => 1, glow: 0,
      alpha: (u: number) => Math.min(1, 3 * keep(u)) };
    const rope = (fx.look.theme.pixel > 0 ? 0.118 : 0.092) * gauge;
    for (const side of [-1, 1]) {
      const line = (s: number, u: number) => place(side * (0.065 + s * (size * 0.33 - 0.065)), length * s, u);
      fx.ribbon({ ...wire, name: 'cables', segments: 4, path: line,
        width: u => rope * 1.45 * keep(u), color: 'secondary' });
      fx.ribbon({ ...wire, name: 'cables', segments: 4, path: line,
        width: u => rope * 0.67 * keep(u), color: ['primary', 'accent', 'primary'] });
    }
    fx.shape(disc, { name: 'pin', size: u => 0.179 * keep(u), color: 'secondary', color2: 'accent',
      p: { radius: 0.89, hole: -0.1, bloom: 0 }, glow: 0 });

    // The neck curves out to the left heel, then back up to the pointed bill.
    const forge = (s: number, u: number): Vec2 => {
      if (s < 0.12) return place(0, length + size * (0.29 + 2.5 * s), u);
      if (s < 0.4) {
        const t = (s - 0.12) / 0.28;
        return place(-0.365 * size * t * t * (3 - 2 * t), length + size * (0.59 + 0.48 * t), u);
      }
      const a = (s - 0.4) * 5.93;
      return place(-0.365 * size * Math.cos(a), length + size * (1.07 + 0.365 * Math.sin(a)), u);
    };
    const stock = (s: number) => (0.78 + 0.43 * Math.sin(Math.PI * s)) * (1 - 0.96 * s ** 6);
    const width = (u: number) => 0.251 * size * gauge * keep(u);
    fx.ribbon({ ...wire, name: 'hook', segments: 38, path: forge, taper: stock,
      width: u => 1.25 * width(u), color: 'secondary' });
    fx.ribbon({ ...wire, name: 'hook', segments: 38, path: forge, taper: stock,
      width: u => 0.81 * width(u), color: ['primary', 'accent', 'primary', 'accent'] });
    fx.ribbon({ ...wire, name: 'hook', segments: 32, path: forge, taper: stock,
      width: u => width(u) * (0.16 + 0.35 * Math.abs(angle(u))), color: ['accent', 'core', 'accent'] });
    fx.ribbon({ ...wire, name: 'hook', segments: 6,
      path: (s, u) => place(0, length + size * (0.35 + 0.23 * s), u),
      width: u => 0.44 * size * keep(u), taper: s => 1 - 0.25 * s ** 3,
      color: ['secondary', 'secondary', 'accent', 'secondary'] });
    fx.shape(craneSheave, { name: 'block', size: u => size * 0.63 * keep(u), pos: u => place(0, length, u),
      rot: angle, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { stripes: Math.round(stripes), reflection: u => 1 - Math.abs(angle(u)) } });
    fx.sound('hit', { volume: 0.25, pitch: 0.68 });
    fx.signal('settled', fx.duration * 0.68);
  };
}

export default defineEffect({
  id: 'ambient.crane-hook-settle', category: 'ambient', title: 'Crane hook swaying to rest',
  use: 'Place at the overhead pivot when a crane stops so its empty hook swings in shorter arcs and hangs still.',
  find: {
    en: ['crane hook swaying to rest', 'hoist cable stops swinging', 'damped pendulum', 'hanging hook settles vertically', 'crane trolley braking'],
    zh: ['起重机吊钩摆动后静止', '吊钩逐渐停摆', '钢索摇晃减弱', '吊车刹车', '阻尼摆动'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 5.2, kind: 'jolt', objects: ['hook', 'block'],
  center: [0, -1.77], extent: 2.15, extentMax: 3.2,
  params: {
    length: { default: 2.08, min: 1.47, max: 2.54, about: 'Distance from the top pin to the pulley axle.' },
    throwAngle: { default: 0.53, min: 0.19, max: 0.68, about: 'Initial deflection from vertical in radians.' },
    swings: { default: 2.6, min: 1.45, max: 3.7, about: 'Number of pendulum cycles before the vertical hold.' },
    braking: { default: 1.65, min: 1.15, max: 3.6, about: 'How quickly the hoist damps successive swings.' },
    size: { default: 1, min: 0.73, max: 1.21, about: 'Scale of the hook and pulley block together.' },
    gauge: { default: 1, min: 0.76, max: 1.23, about: 'Thickness of the forged steel and lifting cables.' },
    stripes: { default: 4, min: 2, max: 6, about: 'Number of slanted safety stripes across the block.' },
  },
  variants: {
    dockside: { about: 'A heavy yellow dock crane makes a slow wide swing.', colors: ['#ffb928', '#263247', '#ffe6a0'],
      params: { size: 1.2, gauge: 1.19, swings: 1.65, throwAngle: 0.67, stripes: 3 }, speed: 0.82 },
    workshop: { about: 'A compact red shop hoist stops quickly on short cables.', colors: ['#ed4c39', '#362a3b', '#ffce71'],
      params: { size: 0.77, length: 1.51, braking: 2.85, swings: 3.35, stripes: 2 }, speed: 1.28 },
    longLine: { about: 'A slim steel hook rocks gently at the end of a long line.', colors: ['#83acbf', '#243c63', '#e5f6fa'],
      params: { length: 2.53, gauge: 0.79, size: 0.83, throwAngle: 0.27, braking: 1.2, swings: 2 } },
    castShadow: { about: 'A dark cast shadow of the hook and pulley block swings and slows to rest over a surface.',
      colors: ['#3b4354', '#2c323f', '#444f63', '#4c586e'], glow: 0, opacity: 0.88, speed: 0.85 },
  },
  build: hoist(false), reduced: hoist(true),
});
