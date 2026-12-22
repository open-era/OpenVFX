import { defineEffect } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';

type Controls = 'count' | 'length' | 'spread' | 'swing' | 'fringe' | 'weight' | 'peak' | 'trim';

function smooth(x: number) {
  const s = Math.max(0, Math.min(1, x));
  return s * s * (3 - 2 * s);
}

function build(fx: Fx<Controls>) {
  const { count, length, spread, swing, fringe, weight, peak, trim } = fx.p as Record<Controls, number>;
  const calm = fx.reduced;
  const dur = fx.duration;
  const phase = fx.rand.range(-Math.PI, Math.PI);
  const n = Math.round(count);
  const scale = Math.sqrt(fx.intensity);
  const alpha = (u: number) => 1 - smooth((u - 0.84) / 0.11);
  const size = (u: number) => scale * smooth(u / 0.115) * (1 - smooth((u - 0.74) / 0.22));
  const flare = (u: number) => smooth((u - 0.08) / (peak - 0.08)) * (1 - smooth((u - peak) / 0.34));
  // The shoulders lead, then the hem crosses the centre and recoils once.
  const yaw = (u: number) => swing * (calm ? 0.12 * flare(u) :
    -0.47 - 0.24 * smooth(u / 0.13) + 1.63 * smooth((u - 0.13) / (peak - 0.075))
    - 1.08 * smooth((u - peak - 0.055) / 0.23) + 0.16 * smooth((u - peak - 0.285) / 0.12));
  const fan = (u: number) => 0.21 + spread * (calm ? 0.53 + 0.15 * flare(u) : flare(u));
  const angle = (lane: number, t: number, u: number) => yaw(u - t * 0.064) + lane * fan(u - t * 0.035);
  // All cross-sections, woven borders and knots use the same draped 3D cloth coordinates.
  const cloth = (lane: number, t: number, u: number): Vec3 => {
    const a = angle(lane, t, u);
    const wave = 15.7 * lane + phase + (calm ? 0 : 5 * u);
    const fold = 0.023 * Math.cos(wave);
    const r = length * t * (1 - 0.065 * lane * lane + fold * t);
    const k = size(u);
    const pleatZ = 0.08 * t * Math.sin(wave);
    const billowZ = -t * (0.28 * (1 - 0.5 * lane * lane) + 0.34 * flare(u));
    const swayZ = 0.16 * t * Math.sin(a);
    return [
      k * (0.225 * lane + r * Math.sin(a)),
      k * (0.035 * lane * lane - r * Math.cos(a)),
      k * (billowZ + pleatZ + swayZ),
    ];
  };

  // The loose ends rotate later than their roots, and the outside cords kick furthest.
  for (let i = 0; i < n; i++) {
    const lane = 2 * i / (n - 1) - 1;
    const reach = fringe * fx.rand.range(0.86, 1.08) * (i % 2 ? 0.85 : 1);
    const lag = fx.rand.range(0.07, 0.115);
    const curl = fx.rand.range(-0.12, 0.12);
    const cord = (s: number, u: number): Vec3 => {
      const [x, y, z0] = cloth(lane, 1, u);
      const v = u - lag * s;
      const a = angle(lane, 1, v) + lane * 0.33 * flare(v) + s * curl
        + (calm ? 0 : 0.19 * s * Math.sin(14 * v + lane * 2.4 + phase));
      const d = reach * s * size(u);
      const kickZ = -0.22 * d * flare(v) + (calm ? 0 : 0.12 * d * Math.cos(14 * v + lane * 2.4 + phase));
      return [x + d * Math.sin(a), y - d * Math.cos(a), z0 + kickZ];
    };
    fx.ribbon({ name: 'fringe', dur, alpha, segments: 5, path: cord, width: u => weight * size(u),
      taper: s => 0.65 + 0.61 * smooth((s - 0.21) / 0.36) - 0.91 * smooth((s - 0.78) / 0.22),
      color: i % 2 ? ['secondary', 'primary', 'accent'] : ['primary', 'accent', 'core'], glow: 0 });
    fx.ribbon({ name: 'knots', dur, alpha, segments: 2, path: (s, u) => cord(0.12 + 0.28 * s, u),
      width: u => 1.45 * weight * size(u), taper: s => 1 - 1.4 * Math.abs(s - 0.5),
      color: ['accent', 'core', 'accent'], glow: 0.08 });
  }

  const pleats: Role[] = ['secondary', 'primary', 'primary', 'secondary', 'secondary', 'primary',
    'accent', 'primary', 'secondary', 'primary', 'primary', 'secondary', 'secondary', 'primary', 'secondary'];
  const bands = fx.look.outline > 0.08 ? 7 : 10;
  for (let j = 0; j < bands; j++) {
    const depth = (j + 0.5) / bands;
    fx.ribbon({ name: 'cloak', dur, alpha, segments: 14, width: u => size(u) * length * (1 / bands + 0.08),
      path: (s, u) => cloth(s * 2 - 1, depth, u), taper: () => 1, color: pleats, glow: 0 });
  }
  for (const side of [-1, 1]) {
    fx.ribbon({ name: 'cloak', dur, alpha, segments: 8, width: u => size(u) * 0.058,
      path: (s, u) => cloth(side, s, u), taper: s => 1.2 - 0.55 * s,
      color: ['accent', 'primary', 'secondary'], glow: 0 });
  }
  for (const edge of [false, true]) {
    fx.ribbon({ name: 'braid', dur, alpha, segments: 21, width: u => size(u) * trim * (edge ? 0.34 : 1),
      path: (s, u) => cloth(2 * s - 1, edge ? 0.89 : 0.99, u), taper: () => 1,
      color: edge ? 'accent' : ['accent', 'core', 'accent', 'core', 'accent'], glow: 0.04 });
  }
  // A folded collar and a lozenge clasp mark the pivot even on the widest turn.
  for (const side of [-1, 1]) {
    fx.ribbon({ name: 'collar', dur, alpha, segments: 6, width: u => size(u) * 0.22,
      path: (s, u): Vec3 => [size(u) * (0.31 * side * (1 - s) + yaw(u) * 0.13 * s),
        size(u) * (0.12 - 0.33 * s + 0.052 * Math.sin(Math.PI * s)),
        size(u) * (0.02 + 0.05 * s + 0.08 * Math.sin(Math.PI * s))],
      taper: s => 0.56 + 0.6 * Math.sin(Math.PI * s), color: ['secondary', 'primary', 'accent'], glow: 0 });
  }
  fx.ribbon({ name: 'collar', dur, alpha, segments: 2, width: u => size(u) * 0.19,
    path: (s, u): Vec3 => [size(u) * yaw(u) * 0.13, size(u) * (-0.075 - 0.245 * s), size(u) * 0.09],
    taper: s => 1 - Math.abs(2 * s - 1), color: ['accent', 'core', 'accent'], glow: 0.1 });
  fx.sound('whoosh', { at: dur * (peak - 0.13), volume: 0.46 });
}

export default defineEffect({
  id: 'wind.cloak-fringe-turn', category: 'wind', title: 'Cloak fringe turn',
  use: 'Place at the shoulders during a pivot to fan a fringed cloak out behind the wearer and let it swing back.',
  find: {
    en: ['cloak fringe fans out turning', 'fringed cape flares on a pivot', 'tasselled hem sweeping around', 'cloak swish on turn'],
    zh: ['转身披风流苏扇形展开', '斗篷下摆甩开', '披肩穗子随转身飘起', '披风回摆'],
  },
  events: ['dash', 'hit.miss'], timing: 'once', duration: 1.65,
  center: [0, -0.8], extent: 2.22, extentMax: 2.85,
  kind: 'strips', objects: ['cloak', 'braid', 'collar'],
  params: {
    count: { default: 17, min: 9, max: 25, about: 'Number of knotted cords along the hem.' },
    length: { default: 1.48, min: 1.05, max: 1.8, about: 'Drop from collar to braid in units.' },
    spread: { default: 0.69, min: 0.34, max: 0.91, about: 'Extra half angle of the hem at full flare in radians.' },
    swing: { default: 0.55, min: 0.23, max: 0.8, about: 'Angular sweep of the cloth centre in radians.' },
    fringe: { default: 0.46, min: 0.26, max: 0.68, about: 'Length of the loose tassels in units.' },
    weight: { default: 0.075, min: 0.044, max: 0.108, about: 'Thickness of each tassel in units.' },
    peak: { default: 0.36, min: 0.27, max: 0.47, about: 'Fraction of the turn before the hem opens fully.' },
    trim: { default: 0.09, min: 0.05, max: 0.14, about: 'Width of the embroidered border in units.' },
  },
  variants: {
    court: { about: 'A long velvet train with a heavy braid for a formal bow.', speed: 0.78, colors: ['#893d82', '#371d52', '#ffbf63'], params: { length: 1.8, trim: 0.14, spread: 0.45, peak: 0.45 } },
    scout: { about: 'A short mantle snaps around in a quick dodge.', speed: 1.32, params: { length: 1.1, fringe: 0.29, count: 11, swing: 0.76, peak: 0.28 } },
    dancer: { about: 'Long fine cords spread wide for a dance spin.', colors: ['#29c7a9', '#134a78', '#ff8470'], params: { count: 24, weight: 0.052, fringe: 0.66, spread: 0.9 } },
    bandana: { about: 'A small red bandana whose short thick tied tails whip around a quick turn.', speed: 1.15, scale: 0.62, colors: ['#c22f2a', '#5a1216', '#f3e6cb'], params: { count: 9, length: 1.05, spread: 0.34, swing: 0.68, fringe: 0.46, weight: 0.108, peak: 0.3, trim: 0.05 } },
  },
  build, reduced: build,
});
