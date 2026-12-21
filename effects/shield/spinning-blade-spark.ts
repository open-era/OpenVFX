import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';

type Controls = 'radius' | 'blades' | 'reach' | 'breadth' | 'sweep' | 'sparks' | 'throwSpeed' | 'rail';

function polar(angle: number, radius: number): Vec2 {
  return [Math.cos(angle) * radius, Math.sin(angle) * radius];
}

function build(fx: Fx<Controls>): void {
  const { radius, blades, reach, breadth, sweep, sparks, throwSpeed, rail } = fx.p as Record<Controls, number>;
  const n = Math.round(blades);
  const pitch = TAU / n;
  const phase = fx.rand.range(0, TAU);
  const calm = fx.reduced;
  const turn = calm ? 0 : TAU;
  const r = radius * Math.sqrt(fx.intensity);
  const close = { size: keys([0, 1], [0.12, 1.06], [0.65, 0]), alpha: keys([0, 1], [0.38, 1], [0.68, 0]) };
  const plane = { space: 'ground', close } as const;

  // Two races surround the protected space. The inside one stays unbroken between teeth.
  fx.ribbon({ ...plane, name: 'guard', segments: 48, path: s => polar(TAU * s, r * 0.76),
    taper: () => 1, width: u => r * rail * (1 + 0.14 * Math.sin(TAU * u + phase)), color: 'secondary', glow: 0.12 });
  fx.ribbon({ ...plane, name: 'guard', segments: 48, path: (s, u) => polar(TAU * s - turn * u, r * 0.663),
    taper: s => 0.86 + 0.32 * Math.cos(TAU * s * 4), width: r * rail * 0.6, color: ['accent', 'core', 'accent'], glow: 0.48 });

  // Each blade climbs sharply out of its socket, then curves forward to a fine point.
  const bladeRadius = (s: number) => r * (0.76 + reach * (1 - (1 - s) ** 3) - 0.07 * s ** 4);
  const arc = pitch * sweep;
  const shoulder = keys([0, 0.36], [0.16, 0.68], [0.32, 1], [0.57, 0.81], [0.85, 0.32], [1, 0]);
  const width = r * breadth * Math.sqrt(6 / n);
  for (let i = 0; i < n; i++) {
    const base = phase + pitch * i;
    const angle = (s: number, u: number) => base + turn * u + arc * s;
    fx.ribbon({ ...plane, name: 'wake', segments: 7,
      path: (s, u) => polar(angle(0.63, u) - (1 - s) * pitch * 0.83, bladeRadius(0.63) - (1 - s) * r * 0.055),
      width: width * 0.38, taper: s => s, color: ['secondary', 'primary'], glow: 0.52 });
    fx.ribbon({ ...plane, name: 'blades', segments: 15,
      path: (s, u) => polar(angle(s, u), bladeRadius(s)), width, taper: shoulder,
      color: ['secondary', 'primary', 'primary', 'core'], glow: 0.13 });
    fx.ribbon({ ...plane, name: 'bevel', segments: 11,
      path: (s, u) => {
        const t = 0.25 + 0.75 * s;
        return polar(angle(t, u), bladeRadius(t) + width * 0.32 * shoulder(t));
      }, width: width * 0.28, taper: s => Math.min(s * 9, shoulder(0.25 + 0.75 * s)),
      color: ['accent', 'accent', 'core'], glow: 0.55 });
  }

  // Sample a different passing edge for each spray. The jets leave tangentially,
  // lifting above the race in depth rather than remaining on the blade plane.
  const contacts = 16;
  for (let i = 0; i < contacts; i++) {
    const at = (i + fx.rand.range(0, 0.42)) * fx.duration / contacts;
    const tooth = Math.floor(fx.rand.next() * n);
    const a = phase + pitch * tooth + turn * at / fx.duration + arc * 0.7;
    const [x, y] = polar(a, bladeRadius(0.7) + width * 0.24);
    const v = throwSpeed * (calm ? 0.3 : 1);
    fx.sprites({ space: 'ground', name: 'sparks', sprite: 'spark', at, count: sparks * fx.intensity,
      emit: 0.065, life: [0.17, 0.31], from: { shape: 'disc', at: [x, y], r: 0.045 * r },
      flight: { from3d: { shape: 'sphere', at: [x, y, 0.045 * r], r: 0.045 * r }, tilt: fx.rand.range(0.18, 0.58), dragZ: 3 },
      dir: a + 0.92, spread: 1.18, speed: [v * 0.55, v], drag: 2.2, gravity: 1.6,
      size: [0.043, 0.073], aspect: [2.3, 4.4], sizeOver: u => 1 - u ** 3, rot: 'velocity',
      color: ['core', 'accent', 'primary'], glow: 0.86, close: { size: keys([0, 1], [0.32, 0]) } });
  }
  fx.sound('shield');
  fx.sound('pop', { when: 'stop', volume: 0.55 });
}

export default defineEffect({
  id: 'shield.spinning-blade-spark', title: 'Spinning blade spark shield', category: 'shield',
  use: 'Center on a defending character to sweep attackers away with a rotating guard of blades that shed sparks.',
  find: {
    en: ['spinning blade spark shield', 'rotating blade barrier', 'orbiting razor guard', 'spark throwing blade ring', 'defensive saw circle'],
    zh: ['旋转刀刃火花护盾', '环绕刀锋', '飞刃护体', '火花刀环', '旋刃屏障'],
  },
  events: ['shield.on', 'buff.defense'], kind: 'orbit', objects: [], elemental: true,
  timing: 'sustained', duration: 2, attack: 0.14, release: 0.46, extent: 2.45, extentMax: 3.45,
  params: {
    radius: { default: 1.25, min: 0.9, max: 1.6, about: 'Scale of the blade assembly in world units.' },
    blades: { default: 6, min: 4, max: 9, about: 'Number of hooked blades around the guard.' },
    reach: { default: 0.42, min: 0.28, max: 0.57, about: 'How far each blade rises beyond the race in radius units.' },
    breadth: { default: 0.22, min: 0.15, max: 0.3, about: 'Width of each cutting shoulder relative to the radius.' },
    sweep: { default: 0.77, min: 0.52, max: 0.94, about: 'Fraction of a blade spacing covered by each curved tip.' },
    sparks: { default: 8, min: 4, max: 15, about: 'Hot streaks ejected at each contact.' },
    throwSpeed: { default: 4.5, min: 2.5, max: 6.5, about: 'Fastest spark launch in units per second.' },
    rail: { default: 0.086, min: 0.05, max: 0.125, about: 'Thickness of the protective tracks relative to the radius.' },
  },
  variants: {
    cleavers: { about: 'Four broad, slow hooks hold a heavy perimeter.', speed: 0.68, params: { blades: 4, breadth: 0.3, reach: 0.55, sweep: 0.62, rail: 0.12 } },
    saw: { about: 'A tight wheel of small teeth sheds a dense shower of sparks.', params: { blades: 9, reach: 0.29, sparks: 14, sweep: 0.9 }, colors: ['#ff8838', '#a42939', '#ffe977'] },
    razorWire: { about: 'Long thin blades encircle a wide, quiet guard.', params: { blades: 5, radius: 1.55, sweep: 0.94, breadth: 0.15, sparks: 4, rail: 0.05 }, colors: ['#80ffcc', '#2573ac', '#e0ff90'] },
  },
  build, reduced: build,
});
