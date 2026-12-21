import { clamp01, defineEffect, ease, fall, lerp, ramp } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { frostSpear, spearRime } from '../../shapes/frost-spear.ts';

export default defineEffect({
  id: 'ice.frost-spear', title: 'Frost spear', category: 'ice',
  use: 'Cast from the launch point toward a target to send one long spear of ice that shatters on contact and signals hit.',
  find: {
    en: ['frost spear', 'single ice lance', 'throw a frozen javelin', 'long icicle projectile', 'ice spear spell'],
    zh: ['冰霜长矛', '冰枪术', '投掷一支冰矛', '寒冰长枪', '冰晶标枪'],
  },
  events: ['spell.cast', 'projectile.fire'], timing: 'once', duration: 1.14,
  extent: 3.95, extentMax: 5.35, kind: 'pathpulse', objects: [], elemental: true,
  params: {
    length: { default: 2.85, min: 2.1, max: 3.65, about: 'Length from the crystal heel to the piercing point.' },
    breadth: { default: 0.43, min: 0.29, max: 0.57, about: 'Half width of the carved spearhead before bevelling.' },
    blade: { default: 0.42, min: 0.31, max: 0.52, about: 'Fraction of the lance cut into the broad blade.' },
    flight: { default: 0.62, min: 0.38, max: 0.7, about: 'Seconds from casting to the hit signal.' },
    reach: { default: 3.45, min: 2.4, max: 5, about: 'Travel distance of the tip without a supplied target.' },
    wake: { default: 0.43, min: 0.22, max: 0.72, about: 'Separation of the curling frost threads behind the point.' },
    count: { default: 18, min: 7, max: 34, about: 'Number of chips knocked loose at impact.' },
    shatter: { default: 1, min: 0.6, max: 1.35, about: 'Scale of the star fracture and speed of the splinters.' },
  },
  variants: {
    stiletto: { about: 'A narrow, fast piercing shot with a short blade and little debris.',
      params: { breadth: 0.29, flight: 0.39, blade: 0.32, count: 8, wake: 0.23 }, speed: 1.2 },
    glacier: { about: 'A heavy blue pike with a broad point that breaks into a shower of ice.',
      params: { length: 3.55, breadth: 0.57, blade: 0.52, count: 33, shatter: 1.3 }, colors: ['#61ceff', '#2358bf', '#a9fff7'], speed: 0.83 },
    aurora: { about: 'A violet crystal wrapped in sweeping green ribbons for an enchanted cast.',
      colors: ['#bb85ff', '#5936ab', '#65ffcf'], params: { wake: 0.72, flight: 0.7, length: 2.45, shatter: 0.78 } },
  },
  build(fx) {
    const { length, breadth, blade, flight, reach, wake, count, shatter } = fx.p as Record<
      'length' | 'breadth' | 'blade' | 'flight' | 'reach' | 'wake' | 'count' | 'shatter', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const cut = fx.rand.range(-0.035, 0.035);
    const angle = () => fx.target ? Math.atan2(fx.target[1], fx.target[0]) : 0;
    // Follow the tip, not the centre: the back of the lance crumples into the hit.
    fx.motion(age => {
      const u = clamp01(age / flight);
      const travel = calm ? ease.smooth(u) : u * (0.48 + 0.52 * u);
      if (fx.target) return [travel * fx.target[0], travel * fx.target[1]];
      const end = (reach + length - 1.35) * 0.5;
      return [lerp(end - reach * (calm ? 0.45 : 1), end, travel), 0];
    });
    const life = flight + 0.115;
    const span = (u: number) => length * ease.outCubic(clamp01(u * life / 0.18))
      * (1 - ease.in(clamp01((u * life - flight) / 0.115)));
    const width = breadth * k;
    const a0 = fx.target ? Math.atan2(fx.target[1], fx.target[0]) : 0;
    const collarFacing: readonly [number, number, number] = [Math.cos(a0), Math.sin(a0), 0];
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'wake', dur: life, segments: 28,
        path: (s, u) => {
          const a = angle();
          const x = -span(u) * (1.12 - 0.91 * s);
          const turn = 5.9 * s + phase + u * (calm ? 0.3 : 5.2);
          const env = wake * (1 - s);
          const y = side * env * Math.sin(turn);
          const z = side * env * Math.cos(turn);
          return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z];
        },
        width: u => width * 0.19 * span(u) / length, taper: s => Math.sin(s * Math.PI),
        material: 'ice', color: ['accent', 'primary', 'secondary'], glow: 0.56,
      });
    }
    fx.sprites({
      name: 'rime', material: 'ice', sprite: 'shard', world: true, dur: flight, rate: count * 2.8 * fx.intensity,
      depthOffset: p => (p.r[3]! - 0.5) * wake * 1.6 * (0.4 + p.u),
      life: [0.16, 0.32], from: { shape: 'disc', r: width * 0.46 }, speed: [0.5, calm ? 0.85 : 2.25],
      gravity: 1.6, drag: 2, spin: [-5, 5], size: [0.035, 0.078], aspect: [1.1, 1.85],
      sizeOver: fall(0.15), color: ['accent', 'primary', 'secondary'], glow: 0.42,
    });
    // Crossed upright and floor fins give the flying lance volume from every angle while projecting identically in 2D.
    for (const facing of ['upright', 'floor'] as const) {
      fx.shape(frostSpear, {
        name: 'spear', dur: life, rot: angle, facing,
        pos: u => [-0.5 * span(u) * Math.cos(angle()), -0.5 * span(u) * Math.sin(angle()), 0],
        size: [u => span(u) / 1.9, u => width * Math.sqrt(span(u) / length)],
        material: 'ice', color: 'core', color2: 'primary', color3: 'secondary', glow: 0.17,
        p: { shoulder: 1 - blade + cut, roll: u => 0.16 * Math.sin(phase + u * (calm ? 0.4 : 6)),
          shine: u => calm ? 0.63 : 1.5 * u - 0.15 },
      });
    }
    const socket = (u: number) => span(u) * (blade - cut) * 1.15;
    fx.shape(spearRime, {
      name: 'crystal', dur: life, facing: collarFacing,
      rot: u => angle() + Math.PI / 6 + (calm ? 0 : 0.15 * Math.sin(u * 5 + phase)),
      pos: u => [-socket(u) * Math.cos(angle()), -socket(u) * Math.sin(angle()), 0],
      size: u => width * 1.39 * span(u) / length, color: 'core', color2: 'accent', glow: 0.45,
      p: { thickness: 0.069 },
    });
    const force = shatter * k * (calm ? 0.65 : 1);
    fx.shape(spearRime, {
      name: 'crystal', at: flight, dur: 0.32, rot: phase, pos: [0, 0, 0], facing: 'upright',
      size: u => 1.14 * force * ease.outCubic(clamp01(u * 2.8)) * (1 - u ** 4),
      color: 'primary', color2: 'accent', glow: 0.47, p: { thickness: u => 0.09 * (1 - u * u) },
    });
    fx.shape(burst, {
      name: 'fracture', at: flight, dur: 0.25, rot: phase, pos: [0, 0, 0], facing: 'upright',
      size: u => 1.15 * force * ease.outExpo(u) * (1 - u ** 2),
      material: 'ice', color: 'core', color2: 'accent', glow: 0.56, p: { spikes: 6, sharp: 2.5, inner: 0.18, jitter: 0.15 },
    });
    fx.sprites({
      name: 'iceChips', at: flight, sprite: 'shard', count: count * fx.intensity, life: [0.2, 0.38],
      depthOffset: p => (p.r[3]! - 0.5) * 1.8 * force * p.u,
      dir: angle() + Math.PI, spread: 4.65, speed: [3.6 * force, 8.2 * force], drag: 4.8,
      gravity: 6, spin: [-7, 7], size: [0.058, 0.11], aspect: [1.35, 2.8], sizeOver: fall(0.24),
      material: 'ice', color: ['core', 'accent', 'primary', 'secondary'], glow: 0.32,
    });
    fx.sprites({
      name: 'rime', material: 'ice', at: flight, sprite: 'mote', count: count * fx.intensity, life: [0.22, 0.39],
      depthOffset: p => (p.r[3]! - 0.5) * 1.5 * force * p.u,
      speed: [1.5 * force, 5 * force], drag: 4.5, gravity: 2.5, size: [0.04, 0.09],
      sizeOver: ramp(1, 0, ease.in), color: ['core', 'accent', 'primary'], glow: 0.8,
    });
    fx.sound('shoot', { volume: 0.65, pitch: 1.27 });
    fx.sound('hit', { at: flight, volume: 0.78, pitch: 1.42 });
    fx.feel({ at: flight, shake: 0.13 * shatter });
    fx.signal('hit', flight);
  },
});
