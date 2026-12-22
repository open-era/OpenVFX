import { defineEffect, keys } from '../../core/index.ts';
import { dateBasketRimSolid, dateBasketSolid, dateHamper } from '../../shapes/date-basket-spill.ts';

const smooth = (n: number) => {
  const u = Math.min(1, Math.max(0, n));
  return u * u * (3 - 2 * u);
};

export default defineEffect({
  id: 'ambient.date-basket-spill',
  title: 'Dates tumble from a woven basket', category: 'ambient',
  use: 'Place at the foot of a harvest display when a palm basket tips and its dates bounce across the ground.',
  find: {
    en: ['dates tumble from woven basket', 'date fruit spilling out', 'tipping wicker hamper', 'palm dates rolling on ground'],
    zh: ['椰枣从编织篮里滚落', '藤篮倾倒', '椰枣洒落', '水果弹跳'],
  },
  events: ['chest.open', 'pickup.item'], timing: 'once', duration: 2.2,
  center: [0, 1.06], extent: 2.05, extentMax: 2.8,
  kind: 'spray', objects: ['basket', 'rim'],
  params: {
    basket: { default: 0.98, min: 0.72, max: 1.18, about: 'Half-size of the woven carrier.' },
    reeds: { default: 11, min: 6, max: 17, about: 'Upright reeds across the weave.' },
    tilt: { default: 1.22, min: 0.84, max: 1.58, about: 'Angle in radians as the mouth rolls forward.' },
    count: { default: 10, min: 4, max: 18, about: 'Number of dates in the basket.' },
    radius: { default: 0.106, min: 0.077, max: 0.14, about: 'Width of each date from centre to skin.' },
    pour: { default: 0.66, min: 0.36, max: 0.87, about: 'Seconds between the first and last date leaving the lip.' },
    speed: { default: 2.25, min: 1.3, max: 2.95, about: 'Launch speed along the spill in units per second.' },
    bounce: { default: 0.37, min: 0.16, max: 0.5, about: 'Fraction of falling speed kept on each rebound.' },
  },
  variants: {
    harvest: { about: 'A full load of chestnut dates pours from a honey-coloured hamper.',
      colors: ['#e79c49', '#732d1b', '#ffd78a', '#fff2cf'], params: { count: 16, pour: 0.85, reeds: 15 } },
    handful: { about: 'A small basket drops a few plump dates close to its base.',
      params: { count: 5, basket: 0.8, radius: 0.14, speed: 1.45, bounce: 0.19 }, speed: 0.84 },
    scatter: { about: 'A sharp overturn sends the fruit skipping far apart.',
      params: { tilt: 1.55, pour: 0.37, speed: 2.9, bounce: 0.49 }, speed: 1.18 },
  },
  build(fx) {
    const { basket, reeds, tilt, count, radius, pour, speed, bounce } = fx.p as Record<
      'basket' | 'reeds' | 'tilt' | 'count' | 'radius' | 'pour' | 'speed' | 'bounce', number>;
    const calm = fx.reduced;
    const dur = fx.duration;
    const appear = keys([0, 0], [0.075, 1], [0.69, 1], [0.86, 0], [1, 0]);
    const tip = (t: number) => smooth((t - 0.12) / 0.44) - 0.86 * smooth((t - 0.47 - pour) / 0.52);
    const angle = (t: number) => -(calm ? 0.45 : 0.08) - tilt * (calm ? 0.53 : 1) * tip(t);
    const centre = (t: number): [number, number] => [-0.86 + 0.15 * tip(t), 1.46 - 0.19 * tip(t)];
    const carrier = {
      dur, size: (u: number) => basket * appear(u), pos: (u: number) => centre(u * dur),
      rot: (u: number) => angle(u * dur), color: 'primary', color2: 'secondary', color3: 'accent',
    } as const;
    const solidCarrier = {
      dur, size: (u: number) => basket * appear(u),
      pos: (u: number): [number, number, number] => {
        const [cx, cy] = centre(u * dur);
        return [cx, 0, cy];
      },
      tilt: (u: number) => -angle(u * dur),
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.45, emissive: 0.12,
    } as const;
    const reedCount = Math.round(reeds);
    fx.mesh({
      ...solidCarrier, name: 'basket', geometry: dateBasketSolid(reedCount),
      fallback: { shape: dateHamper, spec: { ...carrier, p: { reeds: reedCount } } },
    });

    // Follow the moving mouth until release. Each fruit then has its own spin, bounce and rolling drag.
    const n = Math.max(2, Math.round(count * fx.intensity));
    const fruitScale = radius * (1 + 0.38 * fx.look.edge);
    const phase = fx.rand.range(-0.07, 0.07);
    const fruit = Array.from({ length: n }, (_, i) => {
      const lane = (i * 0.618 + 0.5) % 1;
      return {
        start: 0.33 + pour * i / (n - 1), across: 0.53 - 1.04 * lane, height: 0.38 + 0.17 * (i % 2),
        r: fruitScale * fx.rand.range(0.87, 1.14), rot: fx.rand.range(-1.5, 1.5),
        spin: fx.rand.range(-11, -5) * (calm ? 0.24 : 1), level: fx.rand.range(-0.09, 0.19),
        vx: speed * (0.22 + lane * 0.95) * (calm ? 0.63 : 1), vy: fx.rand.range(0.12, 0.97),
        vz: (lane - 0.5) * speed * 0.52 * (calm ? 0.63 : 1), lane,
        x: 0, y: 0, z: 0, free: false,
      };
    });
    fx.sim({
      name: 'dates', facing: 'upright', init: () => fruit.map(f => ({ ...f })),
      step(state, dt, t, _rng, io) {
        for (const f of state) {
          if (!f.free) {
            const a = angle(t), [x, y] = centre(t);
            const s = basket * appear(t / dur), slide = smooth((t - f.start + 0.21) / 0.21);
            const dx = f.across + (0.62 + phase - f.across) * slide;
            const dy = f.height + (0.52 - f.height) * slide;
            f.x = x + s * (dx * Math.cos(a) - dy * Math.sin(a));
            f.y = y + s * (dx * Math.sin(a) + dy * Math.cos(a));
            f.z = s * (f.lane - 0.5) * 0.55;
            f.free = t >= f.start;
          }
          if (f.free) {
            const floor = (io.floor?.y ?? f.level) + f.r;
            f.vy -= 10.4 * io.gravity * dt;
            f.vx += (io.wind - 0.58 * f.vx) * dt;
            f.vz -= 0.58 * f.vz * dt;
            f.x += f.vx * dt;
            f.y += f.vy * dt;
            f.z += f.vz * dt;
            f.rot += f.spin * dt;
            if (f.y < floor && f.vy < 0) {
              f.y = floor;
              f.vy = f.vy < -0.65 ? -f.vy * (io.floor?.bounce ?? (calm ? 0.12 : bounce)) : 0;
              const damp = 1 - (io.floor?.friction ?? (f.vy ? 0.26 : 0.09));
              f.vx *= damp;
              f.vz *= damp;
              f.spin = -f.vx * (calm ? 1.2 : 4.2);
            }
          }
        }
      },
      draw(state, pen, t, io) {
        const visible = Math.round(state.length * io.density);
        for (let i = 0; i < visible; i++) {
          const f = state[Math.floor(i * state.length / visible)]!;
          const r = f.r * (f.free ? 1 - smooth((t - 1.62 - 0.22 * f.start) / 0.29) : appear(t / dur));
          if (r >= 0.08 * f.r && t >= 0.017) {
            const { x, y, z, rot } = f;
            const c = Math.cos(rot) * r, s = Math.sin(rot) * r;
            pen.mark({ x, y, z, sprite: 'disc', size: r, aspect: 1.68, rot, color: 'secondary' });
            pen.mark({ x: x - 0.07*c - 0.23*s, y: y - 0.07*s + 0.23*c, z: z + 0.015 * r,
              sprite: 'disc', size: 0.57*r, aspect: 2.28, rot, color: 'primary' });
            if (r >= 0.42 * f.r) {
              pen.mark({ x: x - 0.39*c - 0.48*s, y: y - 0.39*s + 0.48*c, z: z + 0.03 * r,
                sprite: 'disc', size: 0.16*r, aspect: 3.4, rot, color: 'core' });
              pen.mark({ x: x + 1.17*c, y: y + 1.17*s, z: z + 0.015 * r, sprite: 'disc', size: 0.3*r, aspect: 1.46,
                rot: rot + 1.57, color: 'accent' });
            }
          }
        }
      },
    });
    fx.mesh({
      ...solidCarrier, name: 'rim', geometry: dateBasketRimSolid(),
      fallback: { shape: dateHamper, spec: { ...carrier, p: { reeds: reedCount, lip: 1 } } },
    });
    fx.sound('hit', { at: 0.33, pitch: 0.87, volume: 0.22 });
    fx.sound('hit', { at: 0.76, pitch: 1.34, volume: 0.35 });
    fx.sound('hit', { at: 0.76 + pour * 0.62, pitch: 1.61, volume: 0.19 });
  },
});
