import { clamp01, defineEffect, TAU } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

type Params = 'turns' | 'height' | 'belly' | 'lip' | 'bead' | 'printTime' | 'flecks';

/** Total play length in seconds. */
const DURATION = 4.8;
/** When the wheel and nozzle come in. */
const START = 0.08;
/** Seconds over which the finished vase exits at the very end. */
const EXIT = 0.6;
/** Height of the potter's plate in plate-radius units. */
const PLATE_TOP = 0.14;

/** Turned wheel plate: flat rim, shallow dish and a raised centre seat. Local [radius, height] up to radius 1. */
const PLATE_PROFILE: readonly (readonly [number, number])[] = [
  [0, 0], [0.985, 0], [1, 0.035], [0.97, 0.1], [0.62, 0.135], [0, PLATE_TOP],
];

/** Clay extruder head: narrow tip, tapered neck, barrel, collar and cap. Local [radius, height] 0..1. */
const NOZZLE_PROFILE: readonly (readonly [number, number])[] = [
  [0.06, 0], [0.1, 0.03], [0.26, 0.3], [0.3, 0.36], [0.3, 0.68], [0.38, 0.73], [0.38, 0.86], [0.28, 0.93], [0.21, 1],
];

/** Hand-thrown silhouette: profiles along the vase height fraction, ending at the mouth ratio `lip`. */
const KN = [0, 0.14, 0.32, 0.56, 0.74, 0.9, 1] as const;
const KR = [0.58, 0.78, 1, 0.86, 0.66, 0.74, 0] as const;
function radiusAt(t: number, lip: number): number {
  const x = clamp01(t);
  for (let i = 1; i < KN.length; i += 1) {
    const k1 = KN[i]!;
    if (x <= k1) {
      const k0 = KN[i - 1]!;
      const f = (x - k0) / (k1 - k0);
      const sm = f * f * (3 - 2 * f);
      const r0 = KR[i - 1]!;
      const r1 = i === KN.length - 1 ? lip : KR[i]!;
      return r0 + (r1 - r0) * sm;
    }
  }
  return lip;
}

interface Fleck {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  role: Role;
  shard: boolean;
  spin: number;
}

export default defineEffect({
  id: 'tech.vase-coil-print',
  title: 'Vase printed in one coil',
  category: 'tech',
  use: 'Place on the potter\'s wheel or print bed when a clay printer lays a whole vase with one unbroken spiral coil.',
  find: {
    en: ['vase printing in one coil', 'single continuous coil vase', 'spiral clay vase print', 'one coil printed pot', 'continuous extrusion vase'],
    zh: ['一条泥条打印花瓶', '连续螺旋盘筑花瓶', '陶泥单圈打印花瓶', '一体螺旋花瓶打印', '泥条盘筑花瓶'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 1.6,
  extentMax: 2.1,
  center: [0, 0.72],
  kind: 'trace',
  objects: ['vase', 'nozzle', 'plate'],
  params: {
    turns: { default: 7, min: 4, max: 10, about: 'Number of coils in the single spiral from foot to mouth.' },
    height: { default: 1.25, min: 0.85, max: 1.65, about: 'Height of the finished vase in units.' },
    belly: { default: 0.72, min: 0.5, max: 0.95, about: 'Widest radius of the vase body in units.' },
    lip: { default: 0.86, min: 0.6, max: 1.02, about: 'Mouth radius as a share of the widest radius.' },
    bead: { default: 0.22, min: 0.14, max: 0.32, about: 'Thickness of the clay coil.' },
    printTime: { default: 3.2, min: 2.2, max: 3.8, about: 'Seconds the nozzle takes to coil up the vase.' },
    flecks: { default: 20, min: 0, max: 36, about: 'Clay spatter bits thrown from the nozzle; 0 for none.' },
  },
  variants: {
    terracotta: {
      about: 'A fat earthenware pot built from thick warm coils.',
      colors: ['#ed9654', '#873e31', '#ffd5a2'],
      params: { turns: 5, belly: 0.86, bead: 0.32, height: 1.1, printTime: 3.5 },
    },
    porcelain: {
      about: 'A tall slender porcelain vase with fine blue-white coils.',
      colors: ['#dae6ff', '#36547c', '#68b7de'],
      params: { turns: 9, height: 1.5, belly: 0.62, lip: 0.68, bead: 0.18, printTime: 3.8 },
    },
    mini: {
      about: 'A small quick cup built in a handful of coils.',
      params: { height: 0.85, belly: 0.52, turns: 4, bead: 0.2, printTime: 2.3, flecks: 8 },
    },
    urn: {
      about: 'A tall wide urn with a flared mouth and many coils.',
      params: { height: 1.65, belly: 0.95, lip: 1, turns: 10, bead: 0.3, printTime: 3.7, flecks: 30 },
    },
  },
  build(fx) {
    const { turns, height, belly, lip, bead, printTime, flecks } = fx.p as Record<Params, number>;
    const k = Math.sqrt(fx.intensity);
    const turnCount = Math.max(2, Math.round(turns));
    const dur = DURATION - START;
    const uPrint = clamp01(printTime / dur);
    const uExit = clamp01((dur - EXIT) / dur);
    const smooth = (t: number): number => {
      const x = clamp01(t);
      return x * x * (3 - 2 * x);
    };
    const appear = (u: number): number => smooth((u * dur) / 0.16);
    const exit = (u: number): number => {
      const t = clamp01((u - uExit) / Math.max(1e-4, 1 - uExit));
      return t >= 1 ? 0 : 1 - smooth(t);
    };
    const printed = (u: number): number => clamp01(u / uPrint);
    const beadK = bead * k;
    const plateR = (belly * 1.0 + 0.05) * k;
    const plateH = PLATE_TOP * plateR;
    const baseY = plateH + beadK * 0.42;
    const H = height * k;

    // Seed picks the start angle and the coiling direction, so no two plays lay the same spiral.
    const phase0 = fx.rand.angle();
    const dir = fx.rand.sign();
    const thetaAt = (s: number): number => phase0 + dir * TAU * turnCount * s;
    const rAt = (s: number): number => belly * k * radiusAt(s, lip);
    const point = (s: number, e: number): [number, number, number] => {
      const th = thetaAt(s);
      const r = rAt(s) * e;
      return [r * Math.cos(th), (baseY + H * s) * e, r * Math.sin(th)];
    };

    // 1. Turned potter's plate under the foot, in real depth on the floor.
    fx.mesh({
      name: 'plate', at: START, dur,
      geometry: { kind: 'lathe', profile: PLATE_PROFILE, segments: 20 },
      pos: [0, 0, 0],
      size: (u) => plateR * appear(u) * exit(u),
      color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.35, emissive: 0.2,
      fallback: 'none',
    });

    // 2. Contact ring on the floor around the wheel plate.
    fx.shape(ring, {
      name: 'ring', space: 'ground', at: START, dur, pos: [0, 0, 0.006],
      size: (u) => plateR * 1.3 * appear(u) * exit(u),
      color: 'primary', color2: 'accent',
      alpha: 1,
      glow: 0.72,
      p: { radius: 0.78, width: 0.06, bloom: 0.85 },
    });

    // 3. The vase body under the coil: four lathe sections that rise in turn as the nozzle passes each height,
    //    so the wall closes behind the bead. Inset slightly so each coil ridge sits proud of the wall.
    const BODY_IN = 0.92;
    const bodyR = (t: number): number => belly * k * radiusAt(t, lip) * BODY_IN;
    const cuts = [0, 0.26, 0.52, 0.76, 1];
    for (let si = 0; si < cuts.length - 1; si += 1) {
      const t0 = cuts[si]!;
      const t1 = cuts[si + 1]!;
      const profile: [number, number][] = [];
      for (let j = 0; j <= 4; j += 1) {
        const t = t0 + (t1 - t0) * (j / 4);
        profile.push([bodyR(t), (t - t0) * H]);
      }
      const grow = (u: number): number => smooth((printed(u) - t0) / (t1 - t0));
      fx.mesh({
        name: 'vase', at: START, dur,
        geometry: { kind: 'lathe', profile, segments: 18 },
        pos: (u): [number, number, number] => [0, 0, (baseY + H * t0) * exit(u)],
        size: (u) => grow(u) * exit(u),
        color: 'secondary', color2: 'primary', color3: 'accent',
        rim: 0.35, emissive: 0.18,
        fallback: 'none',
      });
    }

    // 4. One continuous clay coil: a single 3D spiral rising from the foot to the mouth along the vase profile.
    //    Drawn over the body so the unbroken spiral reads in the flat 2D projection as well as in 3D.
    fx.ribbon({
      name: 'coil', at: START, dur,
      path: (s, u) => point(s, exit(u)),
      head: (u) => printed(u),
      tail: 0,
      width: (u) => beadK * exit(u),
      taper: () => 1,
      color: ['secondary', 'primary', 'accent'],
      alpha: (u) => Math.min(1, exit(u) * 5),
      glow: 0.22,
      segments: Math.max(48, Math.min(220, Math.round(turnCount * 20))),
    });

    // 5. Clay spatter: small bits thrown off the moving nozzle, falling under the game's gravity and wind.
    const gScale = 5.4 * k;
    fx.sim({
      name: 'flecks', at: START, facing: 'upright',
      init: () => ({ bits: [] as Fleck[], credit: 0 }),
      step(state, dt, t, rng, io) {
        if (!io.stopped && t < printTime && flecks > 0 && !io.partOff('flecks')) {
          state.credit += (dt * flecks * fx.intensity * io.density) / printTime;
          while (state.credit >= 1) {
            state.credit -= 1;
            const p = clamp01(t / printTime);
            const th = thetaAt(p);
            const r = rAt(p);
            const nx = Math.cos(th);
            const nz = Math.sin(th);
            const side = rng.sign();
            const sp = (0.16 + rng.next() * 0.3) * k;
            const tan = (rng.next() * 2 - 1) * 0.35;
            state.bits.push({
              x: r * nx + nx * beadK * 0.32,
              y: baseY + H * p + rng.range(-0.12, 0.24) * beadK,
              z: r * nz + nz * beadK * 0.32,
              vx: side * sp * nx + tan * sp * nz,
              vy: (0.18 + rng.next() * 0.55) * k,
              vz: side * sp * nz + tan * sp * nx,
              age: 0,
              life: 0.26 + rng.next() * 0.34,
              size: (0.03 + rng.next() * 0.035) * k,
              role: rng.next() < 0.45 ? 'accent' : rng.next() < 0.5 ? 'primary' : 'core',
              shard: rng.next() < 0.35,
              spin: rng.range(-7, 7),
            });
          }
        }
        const grav = gScale * io.gravity;
        const alive: Fleck[] = [];
        for (const b of state.bits) {
          b.age += dt;
          if (b.age < b.life) {
            b.vx += io.wind * dt;
            b.vy -= grav * dt;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.z += b.vz * dt;
            const rr = Math.hypot(b.x, b.z);
            const onPlate = rr < plateR;
            const ground = onPlate ? plateH : io.floor ? io.floor.y : 0;
            if (b.vy < 0 && b.y < ground) {
              b.y = ground;
              const bounce = io.floor && !onPlate ? io.floor.bounce : 0.22;
              const friction = io.floor && !onPlate ? io.floor.friction : 0.45;
              b.vy = -b.vy * bounce;
              b.vx *= 1 - friction;
              b.vz *= 1 - friction;
              if (Math.abs(b.vy) < 0.12 * k) {
                b.vy = 0;
                b.vx = 0;
                b.vz = 0;
              }
            }
            if (rr <= plateR * 1.45) alive.push(b);
          }
        }
        state.bits = alive;
      },
      draw(state, pen, t, io) {
        if (io.partOff('flecks')) return;
        for (const b of state.bits) {
          const left = 1 - b.age / b.life;
          const sz = b.size * Math.min(1, left * 2.6);
          if (sz > 0.001) {
            pen.mark({
              x: b.x, y: b.y, z: b.z, size: sz,
              sprite: b.shard ? 'shard' : 'mote',
              color: b.role,
              rot: b.spin * b.age,
              aspect: b.shard ? 1.45 : 1,
              glow: 0.5,
            });
          }
        }
      },
    });

    // 6. Clay extruder head that rides the moving spiral head in 3D and lifts clear once the lip is done.
    const nozzleH = beadK * 1.65 + 0.06 * k;
    const liftMax = (0.1 + bead * 0.35) * k;
    const nozzleLift = (u: number): number => smooth((u - uPrint) / Math.max(1e-4, uExit - uPrint)) * liftMax;
    fx.mesh({
      name: 'nozzle', at: START, dur,
      geometry: { kind: 'lathe', profile: NOZZLE_PROFILE, segments: 14 },
      pos: (u): [number, number, number] => {
        const p = printed(u);
        const e = exit(u);
        const th = thetaAt(p);
        const r = rAt(p) * e;
        const y = (baseY + H * p) * e + (beadK * 0.12 + nozzleLift(u)) * e;
        return [r * Math.cos(th), -r * Math.sin(th), y];
      },
      size: (u) => nozzleH * appear(u) * exit(u),
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.5, emissive: 0.32,
      fallback: 'none',
    });

    fx.sound('hum', { at: START, volume: 0.3, pitch: 0.9 });
    fx.sound('pop', { at: START + printTime, volume: 0.38, pitch: 1.25 });
    fx.signal('printed', START + printTime);
  },
});
