import { defineEffect, keys } from '../../core/index.ts';
import type { RibbonSpec } from '../../core/types.ts';

function smooth(t: number) {
  const v = Math.min(1, Math.max(0, t));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'smoke.steam-constellation', title: 'Steam constellation', category: 'smoke',
  use: 'Play at the source of a rising plume when a spell reveals a constellation in the steam.',
  find: {
    en: ['steam forming connected stars', 'steam constellation', 'rising mist turns into linked stars', 'vapour tracing a star map'],
    zh: ['蒸汽凝成相连的星星', '蒸汽星座', '雾气升起连成星图', '水汽勾勒星座'],
  },
  events: ['spell.cast'], timing: 'once', duration: 2.6, elemental: true,
  extent: 2.02, extentMax: 2.65, center: [0, 1.5], kind: 'vapour', objects: [],
  params: {
    span: { default: 1.5, min: 1.08, max: 1.92, about: 'Half the width between the outer stars.' },
    height: { default: 3, min: 2.45, max: 3.45, about: 'Height of the highest point above the vent.' },
    count: { default: 18, min: 9, max: 32, about: 'Puffs in each branch of the rising steam.' },
    billow: { default: 0.21, min: 0.13, max: 0.31, about: 'Radius of the curling vapour lobes.' },
    curl: { default: 0.15, min: 0.04, max: 0.26, about: 'Sideways bend before the filaments pull tight.' },
    radius: { default: 0.265, min: 0.17, max: 0.35, about: 'Reach of the rays on each condensed star.' },
    thread: { default: 0.048, min: 0.032, max: 0.085, about: 'Thickness of the luminous links.' },
    gather: { default: 1.46, min: 1.12, max: 1.76, about: 'Seconds for the last star to condense.' },
  },
  variants: {
    frost: { about: 'A wide, fine frost pattern drawn in pale blue vapour.', colors: ['#81deff', '#566bcc', '#b0fff1'],
      params: { span: 1.91, height: 2.55, thread: 0.033, billow: 0.16, radius: 0.19 } },
    geyser: { about: 'Dense rolling clouds climb into a tall, tightly packed constellation.',
      params: { height: 3.45, span: 1.14, billow: 0.29, count: 30, gather: 1.72, curl: 0.25 } },
    wishingStars: { about: 'Big golden stars flare quickly out of a thin thread of steam.', colors: ['#ffb347', '#ba4678', '#fff085'],
      params: { gather: 1.13, radius: 0.345, count: 11, thread: 0.07, curl: 0.06 } },
  },
  build(fx) {
    const { span, height, count, billow, curl, radius, thread, gather } = fx.p as
      Record<'span' | 'height' | 'count' | 'billow' | 'curl' | 'radius' | 'thread' | 'gather', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0 || fx.look.theme.pixel > 0;
    const phase = fx.rand.range(0, 2 * Math.PI);
    // Both branches start at the same knot. The last two filaments close the lower kite.
    const knots = [
      [0, 0, 0, 0], [-0.06, 0.31, 0.08, 0.27], [-0.73, 0.48, -0.19, 0.46],
      [0.5, 0.51, 0.18, 0.51], [-1, 0.82, 0.14, 0.68], [-0.14, 0.74, -0.12, 0.73],
      [1, 0.85, -0.15, 0.79], [0.33, 1, 0.04, 1],
    ].map(([a, b, z, t]) => ({ x: a! * span, y: b! * height, z: z!, time: t! * gather }));
    const branches = [[0, 1], [1, 2], [1, 3], [2, 4], [2, 5], [3, 5], [3, 6], [5, 7], [6, 7]] as const;
    const filaments: RibbonSpec[] = [];
    for (const [i, j] of branches) {
      const a = knots[i]!;
      const b = knots[j]!;
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
      const flight = b.time - a.time;
      const buoyancy = 2.2 * height;
      // Aim the centre of the cloud at its knot, allowing for buoyancy during the flight.
      const reach = calm ? 0.32 : 1;
      const vx = dx * reach / flight, vy = dy * reach / flight - 0.5 * buoyancy * flight * reach;
      const vz = dz * reach / flight;
      const speed = Math.hypot(vx, vy, vz);
      const r = billow * (i ? 1.33 : 1.85) * (flat ? 0.52 : 1) * k;
      const bend = (j % 2 ? -1 : 1) * curl * (calm ? 0.25 : 1);
      fx.field({ name: i ? 'clouds' : 'steam', at: a.time, count: count * (i ? 1 : 3.3) * fx.intensity,
        emit: i ? 0.16 : gather * 0.76, life: [flight * 0.88, flight * 1.21], sprite: 'puff',
        from3d: { shape: 'sphere', r: r * 0.48, at: [b.x - dx * reach, b.y - dy * reach, b.z - dz * reach] },
        dir: Math.atan2(vy, vx), tilt: Math.atan2(vz, Math.hypot(vx, vy)), spread: 0.26,
        speed: [0.9 * speed, 1.05 * speed], gravity: -buoyancy * reach,
        flow: { strength: 2.4 * Math.abs(bend), scale: 0.46, scroll: 3, z: 0.26 },
        size: [0.59 * r, r], sizeOver: keys([0, 0.36], [0.36, 1.23], [0.72, 1.03], [1, 0]),
        color: ['secondary', 'secondary', 'primary', 'accent', 'core'], alpha: flat ? 0.85 : 0.56,
        alphaOver: flat ? 1 : keys([0, 0.4], [0.25, 1], [0.7, 0.81], [1, 0]), glow: 0.18,
      });
      const dur = (i ? 2.15 + 0.18 * b.time / gather : 1.08 * gather) - a.time;
      const form = (u: number) => smooth(u * dur / flight);
      const shrink = (u: number) => smooth((1 - u) * dur / 0.4);
      filaments.push({ name: i ? 'links' : 'wisp', at: a.time, dur, segments: 24,
        path(s, u) {
          const swirl = Math.sin(Math.PI * s) * Math.sin(7 * s + phase + 3 * u) * bend * (i ? 1 - form(u) : 1);
          return [a.x + dx * s + swirl, a.y + dy * s - dx * swirl];
        },
        head: calm ? 1 : form, tail: i ? 0 : u => smooth((u - 0.51) / 0.47),
        width: u => thread * k * (i ? 1.1 : 2) * shrink(u) * smooth(u * dur / 0.09),
        taper: s => 0.6 + 0.55 * Math.sin(Math.PI * s), color: ['primary', 'secondary', 'secondary', 'accent'], glow: 0.54,
      });
    }
    for (const filament of filaments) fx.ribbon(filament);
    for (let i = 1; i < knots.length; i++) {
      const { x, y, time } = knots[i]!;
      const at = time - 0.075, dur = 2.25 + time / gather * 0.22 - at;
      const r = radius * k * (i === 7 || i === 1 ? 1.19 : fx.rand.range(0.83, 1.04));
      const ray = fx.look.theme.pixel > 0 ? 1.15 : 1.45;
      const turn = fx.rand.range(-0.18, 0.18) + (i % 2 ? 0 : Math.PI / 4);
      const size = (u: number) => r * smooth(u * dur / 0.15) * smooth((1 - u) * dur / 0.38)
        * (calm ? 1 : 1 + 0.29 * Math.exp(-((u * dur - 0.17) ** 2) / 0.016));
      const tint = i % 3 === 0 ? 'secondary' : i % 2 ? 'accent' : 'primary';
      for (let axis = 0; axis < 2; axis++) {
        const angle = turn + axis * Math.PI / 2;
        const vx = Math.cos(angle), vy = Math.sin(angle);
        fx.ribbon({ name: 'stars', at, dur, segments: 12,
          path(s, u) {
            const length = (2 * s - 1) * size(u) * (axis ? 1 : 0.87);
            return [x + vx * length, y + vy * length];
          },
          width: u => 0.76 * size(u), taper: s => (1 - Math.abs(2 * s - 1)) ** ray,
          color: [tint, tint, tint, 'core', tint, tint, tint], glow: 0.7,
        });
      }
      fx.ribbon({ name: 'glints', at, dur, segments: 4,
        path: (s, u) => [x, y + (s - 0.5) * size(u) * 0.66], width: u => 0.52 * size(u),
        taper: s => 1 - Math.abs(2 * s - 1), color: ['accent', 'core', 'accent'], glow: 0.95,
      });
    }
    fx.sound('hiss', { volume: 0.33 });
    fx.sound('chime', { at: gather, volume: 0.38, pitch: 1.32 });
  },
});
