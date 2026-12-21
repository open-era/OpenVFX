import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Role, Sprite } from '../../core/types.ts';
import { siltCorkscrew, siltDeposit } from '../../shapes/silt-corkscrew.ts';

const DURATION = 3.2;

type Params =
  | 'height'
  | 'radius'
  | 'turns'
  | 'tighten'
  | 'width'
  | 'count'
  | 'grainSize'
  | 'sink'
  | 'deposit';

interface Grain {
  born: number;
  rScale: number;
  theta: number;
  y: number;
  vy: number;
  x: number;
  z: number;
  dx: number;
  wx: number;
  landed: boolean;
  landT: number;
  landX: number;
  landZ: number;
  landY: number;
  size: number;
  aspect: number;
  rot0: number;
  spin: number;
  role: Role;
  mark: Sprite;
  rnd: number;
}

const ROLE_CYCLE: readonly Role[] = ['primary', 'secondary', 'accent', 'core'];

/** Shared builder for the full play and the calm reduced-motion version. */
function buildCorkscrew(fx: Fx<Params>, calm: boolean): void {
  const { height, radius, turns, tighten, width, count, grainSize, sink, deposit } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const phase = fx.rand.angle();
  const turnsEff = turns * (calm ? 0.6 : 1);
  const spinRate = TAU * (calm ? 0.32 : 1.05);
  const H = height * k;
  const R = radius * k;
  const footY = 0.05;
  const settleDur = 0.42;
  // The stream finishes early enough that every grain has landed and settled before the play ends.
  const natural = H / sink;
  const descentDur = Math.min(natural, DURATION - settleDur - DURATION * 0.14);
  const emitWindow = Math.max(DURATION * 0.14, DURATION - descentDur - settleDur);
  const vTarget = H / descentDur;
  const env = (u: number) => ease.smooth(clamp01(u / 0.14)) * (1 - ease.smooth(clamp01((u - 0.74) / 0.22)));

  // 1. Murky haze: an upright ray-marched box of suspended silt on hosts that have it, and the
  //    projected winding veil everywhere else, turning with the same helix as the bands below.
  const hazeHalfW = R * 1.2;
  fx.volume({
    name: 'haze', material: 'earth', fallback: siltCorkscrew,
    dur: DURATION, pos: [0, H * 0.5], size: [hazeHalfW, H * 0.5], thickness: 0.9,
    density: (u) => 0.95 * env(u),
    turbulence: (u) => 0.5 + 0.3 * env(u),
    flow: 0.34,
    color: 'core', color2: 'primary', color3: 'accent', glow: soft ? 0.1 : 0,
    p: {
      turn: turnsEff, tighten, drift: spinRate * DURATION, spin: phase,
      width: Math.max(0.03, width / (2 * radius * 1.2)),
      grain: 0.62, reach: 1 / 1.2, flat: flat ? 1 : 0,
    },
  });

  // 2. Three winding bands of dense silt sliding down the helix from crown to seabed.
  const travel = 1.7;
  const bandLen = 0.42;
  const bandStagger = DURATION - 0.16 - travel;
  const wEnv = (u: number) => ease.outCubic(clamp01(u / 0.15)) * (1 - ease.smooth(clamp01((u - 0.72) / 0.26)));
  for (let arm = 0; arm < 3; arm++) {
    const colors = arm === 0 ? (['core', 'primary', 'accent'] as const)
      : arm === 1 ? (['primary', 'secondary', 'accent'] as const)
      : (['accent', 'primary', 'core'] as const);
    for (let j = 0; j < 2; j++) {
      const start = j * bandStagger;
      fx.ribbon({
        name: 'spiral', at: start, dur: travel, segments: 30,
        path: (s, u) => {
          const h = u * (1 - bandLen) + s * bandLen;
          const y = footY + (H - footY) * (1 - h);
          const rad = R * (tighten + (1 - tighten) * (1 - h));
          const ang = phase + arm * TAU / 3 + TAU * turnsEff * h + spinRate * (start + u * travel);
          return [Math.cos(ang) * rad, y];
        },
        width: (u) => width * k * wEnv(u),
        taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.62),
        color: colors, glow: soft ? 0.15 : 0.04,
      });
    }
  }

  // 3. Loose grains: real 3D helices (x, y and z) turning down the vertical axis, landing and
  //    fanning out over the seabed. Gravity, wind and the game's floor reach them.
  const n = Math.max(4, Math.round(count * fx.intensity * (calm ? 0.55 : 1)));
  fx.sim<Grain[]>({
    name: 'grains',
    init(rng): Grain[] {
      return Array.from({ length: n }, (): Grain => {
        const pick = rng.next();
        return {
          born: rng.range(0, emitWindow),
          rScale: rng.range(0.3, 1.0),
          theta: rng.angle(),
          y: H * rng.range(0.95, 1.04),
          vy: -vTarget * rng.range(0.82, 1.02),
          x: 0, z: 0, dx: 0, wx: 0,
          landed: false, landT: 0, landX: 0, landZ: 0, landY: footY,
          size: grainSize * k * rng.range(0.72, 1.28),
          aspect: rng.range(1.0, 1.75),
          rot0: rng.angle(), spin: rng.range(-2.6, 2.6),
          role: ROLE_CYCLE[Math.floor(pick * ROLE_CYCLE.length) % ROLE_CYCLE.length]!,
          mark: rng.next() > 0.7 ? 'shard' : 'mote',
          rnd: rng.next(),
        };
      });
    },
    step(grains, dt, t, rng, io) {
      for (const g of grains) {
        if (t - g.born >= 0 && !g.landed) {
          g.vy += (-vTarget * 3.4 * io.gravity - g.vy * 3.4) * dt;
          g.y += g.vy * dt;
          g.theta += TAU * turnsEff * (-(g.vy * dt)) / H;
          g.wx += io.wind * dt;
          g.dx += g.wx * dt;
          const lift = clamp01(g.y / H);
          const rad = R * g.rScale * (tighten + (1 - tighten) * lift);
          g.x = g.dx + Math.cos(g.theta) * rad;
          g.z = Math.sin(g.theta) * rad;
          const floorY = io.floor ? io.floor.y : footY;
          if (g.y <= floorY) {
            if (io.floor && io.floor.bounce > 0 && -g.vy * io.floor.bounce > 0.4) {
              g.y = floorY;
              g.vy = -g.vy * io.floor.bounce;
            } else {
              g.y = floorY;
              g.landed = true;
              g.landT = t;
              g.landY = floorY;
              const fan = deposit * k * (0.16 + 0.82 * g.rScale);
              g.landX = g.dx + Math.cos(g.theta) * fan;
              g.landZ = Math.sin(g.theta) * fan;
            }
          }
        }
      }
    },
    draw(grains, pen, t, io) {
      const show = Math.round(n * io.density);
      for (let i = 0; i < show; i++) {
        const g = grains[i]!;
        const age = t - g.born;
        if (age >= 0) {
          let x = g.x, y = g.y, z = g.z;
          let size = g.size;
          let visible = true;
          if (g.landed) {
            const s = clamp01((t - g.landT) / settleDur);
            if (s >= 1) visible = false;
            else {
              x = g.landX; y = g.landY; z = g.landZ;
              size *= 1 - ease.smooth(s);
            }
          } else {
            size *= ease.smooth(clamp01(age / 0.1));
          }
          if (visible) {
            size *= 1 - ease.smooth(clamp01((t - (DURATION - 0.24)) / 0.24));
            if (size > 0.004) {
              pen.mark({
                x, y, z, size, aspect: g.aspect, rot: g.rot0 + g.spin * age,
                sprite: g.mark, color: g.role, glow: soft ? 0.14 : 0, rand: g.rnd,
              });
            }
          }
        }
      }
    },
  });

  // 4. Silt fan spreading on the seabed beneath the foot of the corkscrew.
  const growDep = (u: number) => 0.94 * ease.smooth(clamp01((u - 0.26) / 0.6))
    * (1 - ease.smooth(clamp01((u - 0.76) / 0.22)));
  fx.shape(siltDeposit, {
    name: 'deposit', space: 'ground', dur: DURATION, pos: [0, 0],
    size: [deposit * k * 1.04, deposit * k * 0.62],
    alpha: (u) => ease.smooth(clamp01(u / 0.1)) * (1 - ease.smooth(clamp01((u - 0.76) / 0.22))),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.08 : 0,
    p: { reach: 0.86, twist: 2.3, spin: phase, arms: 3, grain: 0.62, grow: growDep, flat: flat ? 1 : 0 },
  });

  // 5. The low mound of settled sediment growing at the centre of the fan.
  const growMound = (u: number) => (0.08 + 0.92 * ease.smooth(clamp01((u - 0.3) / 0.56)))
    * (1 - ease.smooth(clamp01((u - 0.76) / 0.22)));
  const moundR = deposit * k * 0.44;
  fx.mesh({
    name: 'mound', geometry: 'dome', dur: DURATION, pos: [0, 0, 0],
    size: (u) => moundR * growMound(u), rot: phase,
    erode: (u) => ease.smooth(clamp01((u - 0.74) / 0.24)),
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.5, emissive: soft ? 0.2 : 0.05,
    // The deposit fan already carries the settled silt in flat hosts; only 3D hosts draw this dome.
    fallback: 'none',
  });

  fx.sound('whoosh', { pitch: 0.54, volume: 0.42 });
  fx.sound('water', { pitch: 0.6, volume: 0.28, at: DURATION * 0.55 });
}

export default defineEffect({
  id: 'water.silt-corkscrew',
  title: 'Sinking silt corkscrew',
  category: 'water',
  use: 'Play at a seabed vent or stirred hollow where suspended sediment winds down a vertical axis into a fan of silt.',
  find: {
    en: ['underwater sediment corkscrews downward', 'silt spiraling down in water', 'sediment vortex sinking', 'submerged sand whirlpool', 'silt column winding down'],
    zh: ['水下泥沙螺旋下沉', '沉积物向下盘旋', '海底沙柱旋转', '泥沙螺旋转落', '水下泥沙漩涡'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 1.58,
  extentMax: 2.24,
  center: [0, 0.95],
  kind: 'vortex',
  objects: [],
  elemental: true,
  params: {
    height: { default: 2.3, min: 1.7, max: 3.0, about: 'Height of the corkscrew from the seabed to its crown in units.' },
    radius: { default: 1, min: 0.7, max: 1.35, about: 'Radius of the crown of the spiral in units.' },
    turns: { default: 2.6, min: 1.2, max: 4.2, about: 'Whole revolutions the silt makes on its way down.' },
    tighten: { default: 0.28, min: 0.12, max: 0.62, about: 'Radius of the foot of the corkscrew as a share of its crown.' },
    width: { default: 0.2, min: 0.11, max: 0.3, about: 'Full width of each winding band of silt in units.' },
    count: { default: 78, min: 30, max: 140, about: 'Loose silt grains carried down in the stream.' },
    grainSize: { default: 0.058, min: 0.036, max: 0.086, about: 'Half-width of a loose silt grain in units.' },
    sink: { default: 1.45, min: 0.9, max: 2.2, about: 'Sinking speed of the stream in units per second.' },
    deposit: { default: 0.95, min: 0.6, max: 1.35, about: 'Radius of the silt fan spreading out on the seabed.' },
  },
  variants: {
    abyssalVent: {
      about: 'A tall narrow column of dark mineral silt falls fast into a small heap.',
      colors: ['#9aa8bd', '#33415b', '#cfe0ef', '#f6fbff'],
      params: { height: 2.9, radius: 0.76, turns: 3.7, tighten: 0.2, width: 0.15, sink: 2, count: 126, grainSize: 0.05, deposit: 0.68 },
    },
    sandyShoal: {
      about: 'Wide, slow pale sand coils lazily into a broad fan in warm shallows.',
      colors: ['#d9ad72', '#7a5f3f', '#f7dfae', '#fff8e6'],
      speed: 0.85,
      params: { height: 1.8, radius: 1.32, turns: 1.5, tighten: 0.5, width: 0.28, sink: 1.05, count: 58, deposit: 1.32 },
    },
    mudPlume: {
      about: 'Thick dark mud turns in tight heavy coils with a dense murky haze.',
      colors: ['#8f7c63', '#3a3127', '#cdbc9d', '#f4ecd8'],
      params: { height: 2.45, radius: 0.95, turns: 2, tighten: 0.16, width: 0.3, sink: 1.35, count: 46, grainSize: 0.084, deposit: 1.15 },
    },
  },
  build(fx) { buildCorkscrew(fx, false); },
  reduced(fx) { buildCorkscrew(fx, true); },
});
