import { defineEffect } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

function smooth(x: number) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'tech.steam-bent-wood', category: 'tech', title: 'Steam-bent wood',
  use: 'Play at the centre of a bending jig as a woodworker presses a steamed stave around the form.',
  find: {
    en: ['steaming wood curls around mold', 'steam bending wood', 'bend a wooden strip around a form', 'bentwood jig', 'curved timber stave'],
    zh: ['蒸汽弯木', '木条绕模具弯曲', '热弯木板', '蒸煮木材定型'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 2.4, extent: 2.32, extentMax: 3.1,
  kind: 'strips', objects: ['mold', 'pins'],
  params: {
    radius: { default: 0.73, min: 0.57, max: 0.86, about: 'Radius of the round bending form.' },
    width: { default: 0.29, min: 0.18, max: 0.39, about: 'Width of the cut face of the stave.' },
    wrap: { default: 2.38, min: 1.42, max: 2.73, about: 'Radians of timber on each side of the fixed midpoint.' },
    press: { default: 0.56, min: 0.36, max: 0.66, about: 'Fraction of the play spent closing the bend.' },
    count: { default: 9, min: 4, max: 16, about: 'Steam puffs in each breath along the contact line.' },
    mist: { default: 0.16, min: 0.09, max: 0.23, about: 'Radius of the expanding steam clouds.' },
    lift: { default: 3.6, min: 1.8, max: 5.4, about: 'Buoyancy of the escaping vapour.' },
  },
  variants: {
    veneer: { about: 'A thin strip of pale veneer closes fast around a small former.', params: { width: 0.18, radius: 0.59, press: 0.38, wrap: 2.7, count: 5 }, colors: ['#efb970', '#684031', '#ffde99', '#fff6e1'] },
    oakBeam: { about: 'A wide oak beam takes a slow open bend under pressure.', params: { width: 0.39, radius: 0.85, press: 0.65, wrap: 1.56 }, colors: ['#b96b37', '#433037', '#eeab55', '#ffe4bc'], speed: 0.82 },
    steamBath: { about: 'Thick plumes fan out as the soaked stave wraps almost shut.', params: { count: 16, mist: 0.22, lift: 5, wrap: 2.67 }, parts: { steam: { colors: '#9ddfff' } } },
  },
  build(fx) {
    const { radius, width, wrap, press, count, mist, lift } = fx.p as Record<'radius' | 'width' | 'wrap' | 'press' | 'count' | 'mist' | 'lift', number>;
    const phase = fx.rand.angle();
    const calm = fx.reduced;
    const cloud = mist * (fx.look.edge > 0.2 ? 1.65 : 0.92);
    const size = (u: number) => smooth(u / 0.105) * smooth((0.98 - u) / 0.18);
    const bend = (u: number) => {
      const f = smooth((u - 0.1) / press);
      return wrap * (calm ? 0.72 + 0.28 * f : f);
    };
    const ground = { space: 'ground' } as const;
    const R = radius + width / 2;
    const form = (u: number) => radius * size(u);
    fx.shape(disc, { ...ground, name: 'mold', size: u => 1.35 * form(u), color: 'secondary', p: { radius: 0.74, hole: 0.23 } });
    fx.shape(ring, { ...ground, name: 'mold', size: form, color: 'accent', p: { radius: 0.41, width: 0.15 } });
    for (let i = 0; i < 2; i++) {
      const a = i * Math.PI;
      fx.shape(disc, { ...ground, name: 'pins', size: u => 0.19 * form(u),
        pos: u => [Math.cos(a) * 0.71 * form(u), 0],
        color: 'core', p: { radius: 0.72, hole: -0.1 } });
    }

    // Arclength is fixed. The two free ends follow the tangents at the last points of contact.
    const stave = (s: number, u: number, offset: number): [number, number] => {
      const q = (2 * s - 1) * wrap;
      const angle = Math.sign(q) * Math.min(Math.abs(q), bend(u));
      const free = (q - angle) * R;
      const r = R + offset * width;
      const c = Math.cos(angle), h = Math.sin(angle), k = size(u);
      return [(r * h + free * c) * k, (free * h - r * c) * k];
    };
    const band = { ...ground, segments: 64, taper: () => 1, head: 1, tail: 0, glow: 0, alpha: size };
    fx.ribbon({ ...band, name: 'wood', path: (s, u) => stave(s, u, 0), width: u => width * size(u), color: 'primary' });
    fx.ribbon({ ...band, name: 'wood', path: (s, u) => stave(s, u, 0.37), width: u => 0.24 * width * size(u), color: 'accent' });
    for (const side of [-1, 1]) {
      fx.ribbon({ ...band, name: 'grain',
        path: (s, u) => stave(s, u, -0.08 + side * (0.12 + 0.055 * Math.sin(23 * s + phase)) + 0.045 * Math.cos(13 * s + phase)),
        width: u => width * 0.105 * size(u), taper: s => 0.88 + 0.45 * Math.sin(35 * s + phase), color: 'secondary' });
    }

    // Each burst starts where the next length of wet fibre meets the die.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const u = 0.11 + (0.84 * press * i) / 4;
        const a = side * bend(u);
        fx.field({ ...ground, name: 'steam', at: u * fx.duration, emit: 0.15, life: [0.38, 0.61],
          from3d: { shape: 'sphere', at: [R * Math.sin(a), -R * Math.cos(a), width * 0.3], r: width * 0.32 },
          sprite: 'puff', count: Math.round(count * fx.intensity), size: [cloud * 0.7, cloud * 1.3],
          dir: side > 0 ? 0 : Math.PI, spread: 1.1, tilt: 0.65, speed: [0.3, 0.93], gravity: -lift, gravityZ: lift * 0.6,
          flow: { strength: 0.23, scale: 0.38, z: 0.22 }, sizeOver: t => smooth(t * 5) * (0.65 + t) * smooth((1 - t) * 3),
          alphaOver: t => 0.76 * (1 - t * t), color: ['accent', 'core', 'core'], glow: 0.08 });
      }
    }
    fx.sound('hit', { at: (0.1 + press) * fx.duration, pitch: 0.76, volume: 0.26 });
  },
});
