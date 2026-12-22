import { clamp01, defineEffect, ease, fall, keys, pulse, TAU } from '../../core/index.ts';
import type { Fx, Particle, Vec3 } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';

type Param = 'valves' | 'flood' | 'span' | 'height' | 'tilt' | 'width' | 'shadow' | 'pool' | 'flicker' | 'spray';

/** One breath of the flood: 2 s is a whole number of drawings at 12 and 15 a second, so stepped themes loop exactly. */
const PERIOD = 2;
/** Seconds the ending takes after stop(). */
const RELEASE = 0.6;
/** Seconds the sheets take to grow in. */
const ATTACK = 0.4;
/** How long a streak lives; it divides the period so the loop closes. */
const LIFE = 0.5;

/**
 * A flooding passageway seen from the side: valves along the ceiling pour bright sheets of water that fall to the
 * floor and gather as a rising pool, while red lamps flicker. The passage is sheared by `tilt` as the bow dips: the
 * ceiling and the floor slope together, so the height between them stays the same. Origin: the middle of the floor.
 * `calm` is the reduced-motion version: the sheets, hull and pool hold their shape and the lamps stay lit, with no
 * falling streaks, no spray and no rumble.
 */
function flood(fx: Fx<Param>, calm: boolean): void {
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const chunk = fx.look.chunk;
  const soft = fx.look.edge > 0.2;
  const valves = Math.max(1, Math.round(fx.p.valves));
  const { span, height: H, tilt, flood: rate, pool, shadow } = fx.p;
  const flick = Math.max(1, Math.round(fx.p.flicker));
  const half = span / 2;
  // The sheared passage: ceiling and floor heights at a place along it.
  const ceiling = (x: number): number => H - tilt * x;
  const floor = (x: number): number => -tilt * x;
  const wide = 0.5 * fx.p.width * k;
  // Packets running down a sheet per breath: a whole number, so the loop closes.
  const rushes = Math.max(1, Math.round(2 * rate));
  // Inked themes outline every mark, so thin streaks read as dark specks: there they are short, fat ovals.
  const inked = fx.look.outline > 0;
  const gone = { size: keys([0, 1], [0.8, 0.9], [1, 0]), alpha: keys([0, 1], [0.7, 1], [1, 0]) };
  // Particles still in flight at stop shrink away fast and solid, as a fade shows as ghosts in flat themes.
  const shrink = { size: keys([0, 1], [0.4, 0]) };

  // The ribbons all run the length of the passage, a little past each end.
  const xAt = (s: number): number => -half - 0.3 + s * (span + 0.6);
  // ---- the hull: rear and front rails of the sloping ceiling and floor as paired corridor bands, plus the shadow
  // the ceiling casts on the far wall. Both breathe a little with the lamps.
  for (const hz of [-0.46, 0.46] as const) {
    fx.ribbon({
      name: 'hull',
      path: (s) => {
        const up = s < 0.5;
        const x = xAt(up ? s * 2 : (s - 0.5) * 2);
        return [x, up ? ceiling(x) + 0.06 : floor(x) - 0.06, hz];
      },
      width: (u) => 0.1 * chunk * (0.92 + 0.08 * Math.sin(TAU * u * 2)), taper: (s) => (s > 0.47 && s < 0.53 ? 0 : 1),
      color: ['accent', 'core', 'accent', 'accent', 'core', 'accent'], alpha: 1, glow: 0.24, segments: 48, close: gone,
    });
  }
  if (shadow > 0) {
    fx.ribbon({
      name: 'shadow', path: (s) => { const x = xAt(s); return [x, ceiling(x) - 0.06 - 0.22 * shadow, -0.52]; },
      width: (u) => 0.44 * shadow * (0.9 + 0.1 * Math.sin(TAU * u * flick)), taper: () => 1, color: ['dark', 'dark'], alpha: 0.7, glow: 0.4, segments: 8,
      close: gone,
    });
  }

  // ---- the water that has come in, filling the corridor depth and rippling along its top
  const level = (x: number, s: number, u: number): number => floor(x) + pool + 0.05 * Math.sin(TAU * (s * span * 0.8 + u * 2));
  for (const pz of [-0.36, 0, 0.36] as const) {
    fx.ribbon({
      name: 'pool', path: (s, u) => { const x = xAt(s); return [x, (floor(x) + level(x, s, u)) / 2, pz]; },
      width: (u) => pool + 0.03 * Math.sin(TAU * u * 2), taper: () => 1, color: ['secondary', 'primary', 'core', 'primary', 'secondary'],
      alpha: soft ? (pz === 0 ? 0.5 : 0.32) : 0.95, glow: 0.48, segments: 16, close: gone,
    });
  }

  // ---- the valves: staggered across the corridor depth, thick at each valve and nothing between them
  const centres = Array.from({ length: valves }, (_, i) => span * ((i + 0.5) / valves - 0.5));
  const valveZ = (i: number): number => (valves === 1 ? 0 : (i % 2 === 0 ? -1 : 1) * (i >= 2 ? 0.2 : 0.3));
  fx.ribbon({
    name: 'valves',
    path: (s) => {
      const x = xAt(s);
      const idx = centres.findIndex((c) => Math.abs(x - c) < 0.2);
      return [x, ceiling(x) - 0.1, idx >= 0 ? valveZ(idx) : 0];
    },
    width: (u) => 0.3 * k * (0.9 + 0.1 * Math.sin(TAU * u * 2)),
    taper: (s) => { const x = xAt(s); return centres.some((c) => Math.abs(x - c) < 0.16) ? 1 : 0; },
    color: ['accent', 'core', 'accent'], alpha: 1, glow: 0.6, segments: 64, close: gone,
  });

  // ---- one valve, its sheet of water, the streaks in it and the spray where it lands
  for (let i = 0; i < valves; i += 1) {
    const x = centres[i] ?? 0;
    const vz = valveZ(i);
    const top = ceiling(x);
    const bottom = level(x, 0.5, 0);
    const phase = i * 0.37;
    // The sheet: a broad band falling from the valve, bowing gently in depth as it pours.
    const along = (s: number, u: number): Vec3 => [
      x + 0.025 * Math.sin(TAU * (s * 1.5 + u * 2 + phase)),
      top - 0.18 - s * (top - 0.18 - bottom),
      vz + 0.06 * Math.sin(Math.PI * s) * Math.cos(TAU * (s * 1.5 + u * 2 + phase)),
    ];
    fx.ribbon({
      name: 'sheets', path: along, width: (u) => wide * (0.92 + 0.08 * Math.sin(TAU * (u * 4 + phase))), taper: (s) => 0.75 + 0.25 * s,
      color: ['primary', 'primary', 'secondary'], alpha: 1, glow: 0.7, segments: 12, close: gone,
    });
    // Bright packets of water running down the sheet, `rushes` of them in each breath, so it reads as pouring.
    fx.ribbon({
      name: 'sheets', path: (s, u) => { const [px, py, pz] = along(s, u); return [px, py, pz + 0.025]; }, width: wide * 0.55, taper: (s) => Math.sin(Math.PI * clamp01(s)) ** 0.4,
      head: (u) => Math.min(1, ((u * rushes + phase) % 1) * 1.35), tail: (u) => Math.max(0, ((u * rushes + phase) % 1) * 1.35 - 0.35),
      color: ['core', 'core', 'primary'], alpha: 1, glow: 1, segments: 12, close: gone,
    });
    if (!calm) {
      const lowest = floor(x);
      fx.sprites({
        name: 'streaks', sprite: inked ? 'mote' : 'spark', rate: 14 * rate * fx.p.width * n, life: LIFE,
        from: { shape: 'line', from: [x - wide / 2, top - 0.2], to: [x + wide / 2, top - 0.2] },
        depthOffset: (pt) => vz + (((pt.i * 0.61803398875) % 1) * 2 - 1) * 0.1,
        dir: -Math.PI / 2, spread: 0.1,
        speed: [2 + 2 * rate, 3 + 3 * rate], gravity: 14, size: inked ? [0.08, 0.11] : [0.05, 0.08], aspect: inked ? [1.6, 2.4] : [7, 12], color: ['core', 'primary', 'secondary'], glow: 0.8,
        each: (p: Particle) => { if (p.y < lowest + pool) p.size = 0; }, close: shrink,
      });
      if (fx.p.spray > 0) {
        fx.sprites({
          name: 'spray', sprite: 'puff', rate: 6 * fx.p.spray * rate * n, life: [0.3, LIFE], from: { shape: 'point', at: [x, bottom] },
          depthOffset: (pt) => vz + (((pt.i * 0.61803398875) % 1) * 2 - 1) * 0.18,
          dir: Math.PI / 2, spread: 1.6, speed: [1.2, 3], gravity: 9, size: [0.08, 0.16], sizeOver: fall(0.3), color: ['core', 'primary'], glow: 0.7, close: shrink,
        });
      }
    }
  }

  // ---- the red lamps, flickering: mounted on opposite walls of the passage, out of step
  const flicker = (shift: number) => (u: number): number => 0.3 + 0.7 * pulse(flick)((u + shift / flick) % 1) ** 2;
  [[-half + 0.25, 0, -0.34], [half - 0.25, 0.5, 0.34]].forEach(([x, shift, lz]) => {
    const at: Vec3 = [x ?? 0, ceiling(x ?? 0) - 0.42, lz ?? 0];
    const f = calm ? () => 1 : flicker(shift ?? 0);
    fx.shape(disc, {
      name: 'lamps', pos: at, size: (u) => 0.28 * (0.6 + 0.4 * f(u)) * k, color: 'bad', color2: 'core', glow: 1, close: gone, p: { radius: 0.7, bloom: 1 },
    });
    if (soft) {
      fx.shape(glow, { name: 'lamps', pos: at, size: 1 * k, color: 'bad', color2: 'bad', glow: 1, alpha: (u) => 0.5 * f(u), close: { alpha: fall(0) }, p: { power: 2 } });
    }
  });

  fx.light({
    name: 'light', pos: [0, H * 0.6], color: 'bad', radius: span + 1, intensity: (u) => (calm ? 0.8 : 0.5 + 0.5 * flicker(0)(u)), close: { alpha: fall(0) },
  });
  fx.light({ name: 'light', pos: [0, H * 0.4], color: 'primary', radius: span, intensity: 0.7, close: { alpha: fall(0) } });
  if (!calm) fx.feel({ shake: 0.08 });
  fx.sound('whoosh', { pitch: 0.7, volume: 0.6 });
  fx.sound('rain', { loop: true, volume: 0.7 });
}

export default defineEffect({
  id: 'vehicle.submarines',
  title: 'Flooding passageway',
  category: 'vehicle',
  use: 'A submarine or other vessel is flooding: valves open and bright sheets of seawater pour down a tilting passage while red alarm lamps flicker. Play it with the middle of the passage floor at the origin and stop it when the flooding ends.',
  find: {
    en: ['flooding', 'flood valve', 'submarine flood', 'water pouring', 'leak', 'ballast', 'alarm lamps', 'hull breach', 'sinking ship'],
    zh: ['进水', '潜艇', '漏水', '注水阀', '警报灯', '船舱进水'],
  },
  events: ['world.quake', 'player.lowhealth'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 3,
  extentMax: 4.6,
  center: [0, 1.6],
  source: 'submarines/flood-valve-cascade',
  params: {
    valves: { default: 3, min: 1, max: 4, about: 'How many valves pour into the passage. Rounded to a whole number.' },
    flood: { default: 1, min: 0.5, max: 2.5, about: 'How hard the water pours: how many streaks and how fast they fall.' },
    span: { default: 4, min: 2.5, max: 6, about: 'Length of the passage, in units.' },
    height: { default: 3, min: 2, max: 4, about: 'Height of the passage from floor to ceiling, in units.' },
    tilt: { default: 0.15, min: 0, max: 0.35, about: 'How far the bow has tipped, as a slope: 0 a level passage, 0.35 steeply down to the left. Slopes the ceiling and the floor.' },
    width: { default: 1, min: 0.5, max: 2, about: 'Width of each sheet of water, as a share of the usual width.' },
    shadow: { default: 0.6, min: 0, max: 1.2, about: 'Depth of the shadow the ceiling casts on the passage; 0 for none.' },
    pool: { default: 0.35, min: 0.15, max: 0.8, about: 'How deep the water lying on the floor is, in units.' },
    flicker: { default: 3, min: 1, max: 3, about: 'How many times the red lamps flicker in each breath of two seconds. Rounded to a whole number.' },
    spray: { default: 1, min: 0, max: 2, about: 'Spray thrown up where each sheet lands; 0 for none.' },
  },
  variants: {
    blackout: {
      about: 'A dark hull: a heavy shadow, two wide sheets and a deep pool, with the lamps flickering as fast as they can.',
      params: { valves: 2, shadow: 1.2, width: 1.6, pool: 0.6, flicker: 3 }, brightness: 0.9,
    },
    ballast: {
      about: 'Ballast tanks filling: four thin sea-green trickles into a level passage, with little spray.',
      colors: ['#2ec4b6', '#0b6e8a', '#e0fbfc'], params: { valves: 4, flood: 0.6, width: 0.5, tilt: 0, spray: 0.4, shadow: 0.2 },
    },
    deluge: {
      about: 'A hull breach: two huge sheets pouring hard down a steeply tipped passage, with heavy spray and a rumble.',
      params: { valves: 2, flood: 2.5, width: 2, tilt: 0.32, spray: 2, pool: 0.7 }, shake: 2,
    },
    leak: {
      about: 'A toxic leak: green sludge dripping from one valve, with the lamps off.',
      colors: ['#a6e22e', '#4c7a00', '#e9ffb0'], params: { valves: 1, flood: 0.5, width: 0.5, spray: 0.6, pool: 0.2 }, parts: { lamps: { off: true } },
    },
  },
  build(fx) {
    flood(fx, false);
  },
  reduced(fx) {
    flood(fx, true);
  },
});
