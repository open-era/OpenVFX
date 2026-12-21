import { defineEffect, ease, fall, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';

type Control = 'length' | 'bladeWidth' | 'radius' | 'turns' | 'width' | 'count' | 'throw' | 'travel' | 'angle';
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const diamond = (s: number) => 1 - Math.abs(2 * s - 1);
const lit = keys([0, 0], [0.1, 1], [0.68, 1], [0.86, 0.58], [1, 0]);

function enchant(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { length, bladeWidth, radius, turns, width, count, throw: scatter, travel, angle } = fx.p as Record<Control, number>;
    const cx = Math.cos(angle), cy = Math.sin(angle);
    const plane = (x: number, y: number): [number, number] => [x * cx - y * cy, x * cy + y * cx];
    const strength = Math.sqrt(fx.intensity);
    const start = 0.085, finish = start + travel;
    const dur = finish + 0.47;
    const soft = fx.look.edge > 0.2;
    const phase = TAU * fx.rand.next();
    const flank = fx.rand.next() < 0.5 ? -1 : 1;
    const coil = (t: number): [number, number, number] => {
      const a = t * turns * TAU - Math.PI / 2;
      const r = radius * (0.56 + 0.44 * Math.sin(Math.PI * t)) * (1 - t ** 9);
      const z = r * Math.cos(a);
      // A slight foreshortening opens up the front crossing in the flat view.
      const [x, y] = plane(length * t - 0.32 * z, flank * r * Math.sin(a));
      return [x, y, z];
    };
    const arrival = (t: number) => start + travel * (calm ? 0.33 + 0.34 * t : t);

    // Each half-turn ends at a tangent. Draw the far ones before the blade and the near ones after it.
    const wind = (front: boolean) => {
      for (let i = front ? 0 : 1; i < 2 * turns; i += 2) {
        const lo = i / (2 * turns), hi = Math.min(1, (i + 1) / (2 * turns));
        const span = hi - lo;
        const path = (s: number): [number, number] => {
          const [x, y] = coil(lo + span * s);
          return [x, y];
        };
        const band = { name: 'coil', dur, path, segments: 10,
          head: (u: number) => calm ? 1 : clamp((u * dur - arrival(lo)) / (arrival(hi) - arrival(lo))),
          tail: (u: number) => calm ? 0 : clamp(((u * dur - finish - 0.04) / 0.34 - lo) / span),
          taper: (s: number) => 0.7 + 0.3 * Math.sin(Math.PI * s) };
        const fadeLine = fall(0.76);
        const line = (u: number) => width * (front ? 1.32 : 0.92) * (soft ? 1 : 1.32) * strength * fadeLine(u) * (calm ? clamp(u * 5) : 1);
        if (soft) fx.ribbon({ ...band, width: u => 3.4 * line(u), alpha: 0.22, color: 'primary', glow: 1 });
        fx.ribbon({ ...band, width: line, color: front ? ['primary', 'accent', 'primary'] : 'secondary', glow: 0.52 });
        fx.ribbon({ ...band, width: u => 0.38 * line(u), color: front ? 'core' : 'primary', glow: 0.9 });
      }

      // A row of short-lived discharges follows the same spatial curve as the travelling filament.
      const sites = Math.ceil(10 * turns);
      const glints: Array<() => void> = [];
      const discharge = (i: number) => {
        const t = (i + 0.5 + 0.19 * Math.sin(phase + i * 7.2)) / sites;
        const [x, y, z] = coil(t);
        if ((z > 0) !== front) return;
        const at = arrival(t);
        const speed = scatter * (calm ? 0.23 : 1);
        const size = (0.065 + 0.41 * width) / Math.sqrt(fx.look.chunk);
        const quota = count * fx.intensity / sites;
        fx.sprites({ name: 'sparks', sprite: 'spark', at, count: Math.round((i + 1) * quota) - Math.round(i * quota),
          from: { shape: 'disc', at: [x, y], r: width * 0.64 }, emit: 0.06,
          flight: { from3d: { shape: 'sphere', at: [x, y, z], r: width * 0.64 } },
          speed: [0.3 * speed, speed], drag: 3.3, gravity: calm ? 0.35 : 2.1, life: [0.16, 0.37],
          size: [0.58 * size, 1.2 * size], aspect: [1.2, 2.3], rot: 'velocity', sizeOver: fall(0.08),
          color: ['core', 'accent', 'primary'], glow: 0.86 });
        if (i % 3 === 1) {
          const ray = width * (1.9 + 1.2 * fx.rand.next());
          for (let j = 0; j < 2; j++) {
            const a = phase + 0.34 * i + j * Math.PI / 2;
            glints.push(() => fx.ribbon({ name: 'glints', at: at - 0.025, dur: 0.46, segments: 6, head: 1, tail: 0,
              path: (s, u) => {
                const d = (2 * s - 1) * ray * (j ? 0.62 : 1) * lit(u);
                return [x + Math.cos(a) * d, y + Math.sin(a) * d];
              }, taper: s => diamond(s) ** 2, width: u => 1.55 * width * lit(u), color: ['accent', 'core', 'accent'], glow: 1 }));
          }
        }
      };
      for (let i = 0; i < sites; i++) discharge(i);
      for (const draw of glints) draw();
    };
    wind(false);

    const retract = fall(0.9, u => u * u);
    const steel = { name: 'sword', dur, head: 1, tail: 0, glow: 0, taper: () => 1 };
    const thin = fall(0.82);
    const reveal = (u: number) => ease.outCubic(clamp(u * dur / 0.2)) * thin(u);
    const profile = (s: number) => Math.min(0.83 + 0.17 * clamp(s * 12), 1.06 - 0.28 * s, (1 - s) * 5.4);
    // Facets meet along a bright ridge. The quillons bend toward the point at their tips.
    fx.ribbon({ ...steel, segments: 26, path: (s, u) => plane(s * length * retract(u), 0), taper: profile,
      width: u => bladeWidth * reveal(u), color: 'secondary' });
    fx.ribbon({ ...steel, segments: 26, path: (s, u) => plane(s * length * retract(u), 0.235 * bladeWidth * profile(s) * reveal(u)), taper: profile,
      width: u => 0.48 * bladeWidth * reveal(u), color: ['primary', 'accent', 'core'] });
    fx.ribbon({ ...steel, segments: 20, path: (s, u) => plane(s * length * retract(u), 0), taper: profile,
      width: u => 0.085 * bladeWidth * reveal(u), color: 'core' });
    fx.ribbon({ ...steel, segments: 3, path: s => plane(-0.83 * s, 0), width: u => 0.57 * bladeWidth * reveal(u), color: 'secondary' });
    for (let j = 0; j < 4; j++) {
      fx.ribbon({ ...steel, segments: 2, path: (s, u) => plane(-0.22 - 0.15 * j + 0.062 * s, (s - 0.5) * bladeWidth * 0.57 * reveal(u)),
        width: u => 0.15 * bladeWidth * reveal(u), color: 'primary' });
    }
    fx.ribbon({ ...steel, segments: 6, path: s => plane(-0.63 - 0.39 * s, 0), taper: diamond,
      width: u => 1.07 * bladeWidth * reveal(u), color: ['secondary', 'accent', 'primary'] });
    fx.ribbon({ ...steel, segments: 18, path: s => plane(0.22 * (2 * s - 1) ** 2, (s - 0.5) * (1 + bladeWidth)),
      taper: s => 1 - (2 * s - 1) ** 6, width: u => 0.59 * bladeWidth * reveal(u), color: ['primary', 'secondary', 'primary'] });
    fx.ribbon({ ...steel, segments: 6, path: s => plane(0.24 * (2 * s - 1), 0), taper: diamond,
      width: u => 1.25 * bladeWidth * reveal(u), color: ['accent', 'core', 'accent'] });
    wind(true);

    const tip = plane(length, 0);
    const flare = keys([0, 0], [0.18, 1], [0.46, 0.48], [1, 0]);
    if (soft) fx.shape(glow, { name: 'tip', pos: tip, at: finish - 0.07, dur: 0.42,
      size: u => (0.36 + radius) * flare(u), color: 'primary', color2: 'core', glow: 0.97 });
    for (let i = 0; i < 3; i++) {
      const a = angle + i * Math.PI / 3;
      fx.ribbon({ name: 'tip', at: finish - 0.06, dur: 0.44, head: 1, tail: 0, segments: 10,
        path: (s, u) => {
          const d = (2 * s - 1) * (i ? 0.7 : 1.15) * radius * flare(u);
          return [tip[0] + d * Math.cos(a), tip[1] + d * Math.sin(a)];
        }, width: u => 2.4 * width * flare(u), taper: s => diamond(s) ** 2, color: ['primary', 'core', 'accent'], glow: 0.94 });
    }
    fx.sound('charge', { volume: 0.35, pitch: 1.08 });
    fx.sound('sparkle', { at: finish, volume: 0.52 });
    fx.signal('enchanted', finish);
  };
}

export default defineEffect({
  id: 'buff.sword-spark-helix', title: 'Spiral of sparks around a sword', category: 'buff',
  use: 'Anchor at the sword guard when an attack buff winds sparks up the blade and ignites its tip.',
  find: { en: ['spiral of sparks around a sword', 'spark helix winding up a blade', 'coiling sword enchantment', 'weapon buff spark spiral'],
    zh: ['火花螺旋缠绕剑身', '剑刃附魔', '环绕长剑的火星', '剑尖闪光'] },
  events: ['spell.cast', 'charge.release'], elemental: true, timing: 'once', duration: 1.68, kind: 'sweep', objects: ['sword'],
  center: [0.85, 0.85], extent: 2.08, extentMax: 3.35,
  params: {
    length: { default: 3.25, min: 2.55, max: 3.85, about: 'Blade length from the guard to the tip.' },
    bladeWidth: { default: 0.34, min: 0.22, max: 0.48, about: 'Width of the steel below the point.' },
    radius: { default: 0.57, min: 0.36, max: 0.8, about: 'Widest sweep of the orbit around the blade.' },
    turns: { default: 2.5, min: 1.5, max: 3.5, about: 'Number of revolutions from guard to tip.' },
    width: { default: 0.078, min: 0.05, max: 0.115, about: 'Thickness of the spiral and its star points.' },
    count: { default: 125, min: 60, max: 225, about: 'Number of sparks shed along the spiral.' },
    throw: { default: 2.5, min: 1.1, max: 3.7, about: 'Initial speed of escaping sparks in units per second.' },
    travel: { default: 0.88, min: 0.58, max: 1.08, about: 'Seconds for the charge to wind up the blade.' },
    angle: { default: Math.PI / 4, min: 0.38, max: 1.19, about: 'Blade elevation in radians above the horizontal.' },
  },
  variants: {
    rapier: { about: 'A long fine blade with tightly wound frost sparks for a precise strike.', colors: ['#42c7ff', '#3558b6', '#a9fcff'], params: { bladeWidth: 0.22, length: 3.7, radius: 0.38, turns: 3.4, width: 0.055 } },
    forge: { about: 'Heavy steel throws a wide, quick shower of hot sparks.', colors: ['#ff9526', '#bd3625', '#ffdf65'], params: { radius: 0.76, count: 215, throw: 3.6, turns: 1.6, bladeWidth: 0.46, travel: 0.64 } },
    starlight: { about: 'A slow upright charge with large glints and very little scatter.', colors: ['#ddb0ff', '#7130ab', '#ffde93'], params: { angle: 1.16, count: 62, throw: 1.2, width: 0.11, travel: 1.07 } },
  },
  build: enchant(false), reduced: enchant(true),
});
