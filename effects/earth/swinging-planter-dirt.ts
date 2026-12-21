import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Pen, RngLike, SimIo } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

type Params = 'swing' | 'cord' | 'pot' | 'soil' | 'grains' | 'grainSize' | 'spill' | 'lean';
type GrainColor = 'accent' | 'primary' | 'core' | 'secondary';

const DUR = 3;
const RELEASE = 0.7;
const GRAV = 9.5;
const LAG = 0.62; // radians the loose soil lags behind the pot
const POT_Y = 0.62; // height of the pot's base at rest above the floor
const RIM_SEAT = 0.97; // share of the pot height where the soil heap sits

// Local geometry of the planter: profile points are [radius, height], bottom at 0 and top at 1 before `size`.
const POT_GEOM = {
  kind: 'lathe', segments: 24,
  profile: [[0, 0], [0.24, 0], [0.26, 0.04], [0.36, 0.22], [0.45, 0.5], [0.5, 0.74], [0.52, 0.82], [0.52, 1]],
} as const;
const RIM_GEOM = {
  kind: 'lathe', segments: 24,
  profile: [[0.535, 0.78], [0.6, 0.8], [0.64, 0.88], [0.64, 0.97], [0.59, 1]],
} as const;
const KNOB_GEOM = {
  kind: 'lathe', segments: 12,
  profile: [[0, 0], [0.5, 0.18], [0.72, 0.5], [0.5, 0.82], [0, 1]],
} as const;
const SOIL_GEOM = {
  kind: 'lathe', segments: 20,
  profile: [[1.368, 0], [1.33, 0.07], [1.14, 0.24], [0.87, 0.52], [0.48, 0.8], [0, 1]],
} as const;

// Three cords from the hook to the rim: one pair at the front and one behind.
const CORD_ANGLES = [Math.PI / 2 + 1.02, Math.PI / 2 - 1.02, Math.PI * 1.5] as const;
const GRAIN_COLORS: readonly GrainColor[] = ['accent', 'primary', 'primary', 'accent', 'primary', 'core'];
const CLOD_COLORS: readonly GrainColor[] = ['primary', 'core', 'primary', 'accent', 'secondary'];

interface Grain {
  a0: number; r0: number; ph: number; dr: number; hop: number;
  rot: number; spin: number; size: number; aspect: number; color: GrainColor;
}

interface Clod {
  tb: number; life: number; x0: number; y0: number; z0: number;
  vx: number; vy: number; vz: number;
  size: number; aspect: number; rot0: number; spin: number; color: GrainColor;
}

interface State { grains: Grain[]; clods: Clod[]; }

function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const amp = p.swing * (calm ? 0.35 : 1);
  const potH = p.pot;
  const cord = p.cord;
  const lean = p.lean;
  const slideAmp = p.soil * (calm ? 0.55 : 1);
  const soilH = 0.38 * potH;
  const soilR = 0.52 * potH;
  const attachR = 0.6 * potH;
  const arm = cord + potH * 0.5;
  const pivotY = POT_Y + potH + cord;
  const soilY = POT_Y + RIM_SEAT * potH;
  const grainR = p.grainSize;
  const clodR = Math.max(0.07, p.grainSize * 3.3);
  const grainCount = Math.max(1, Math.round(p.grains * fx.intensity));
  const clodCount = Math.max(1, Math.round(p.spill * fx.intensity));
  const w = TAU / DUR;

  const phiAt = (t: number): number => amp * Math.sin(w * t);
  const bAt = (t: number): number => -lean * phiAt(t);
  const originXAt = (t: number): number => arm * Math.sin(phiAt(t)) - potH * 0.5 * Math.sin(bAt(t));
  const slideAt = (t: number): number => -slideAmp * Math.sin(w * t - LAG);
  const soilTiltAt = (t: number): number => bAt(t) + 1.9 * slideAt(t);
  const soilXAt = (t: number): number => originXAt(t) + RIM_SEAT * potH * Math.sin(bAt(t)) + slideAt(t);

  // Largest sideways reach of the moving origins, so the mesh `radius` curve stays nonnegative.
  const spanOf = (fn: (t: number) => number): number => {
    let m = 0;
    for (let i = 0; i < 180; i += 1) m = Math.max(m, Math.abs(fn((i / 180) * DUR)));
    return m + 1e-4;
  };
  const potSpan = spanOf(originXAt);
  const soilSpan = spanOf(soilXAt);

  const close = { size: (u: number): number => 1 - u };
  const closeRibbon = { size: (u: number): number => 1 - u, alpha: (u: number): number => 1 - u };

  // ---- soft shadow on the ground under the hanging pot ----
  fx.shape(disc, {
    name: 'shadow', space: 'ground', pos: (u: number) => [arm * Math.sin(phiAt(u * DUR)), 0, 0.015],
    size: [0.86 * potH, 0.86 * potH], color: 'dark', color2: 'dark', alpha: 0.42, glow: 0,
    p: { radius: 0.78, hole: -0.1, bloom: 0.3 }, close,
  });

  // ---- the planter pot: a turned clay body with a flared lip ----
  const potMotion = {
    name: 'planter', pos: [-potSpan, 0, POT_Y] as [number, number, number],
    radius: (u: number) => potSpan + originXAt(u * DUR),
    tilt: (u: number) => bAt(u * DUR),
    size: potH, rot: 0, variation: 0, count: 1, fallback: 'none' as const, close,
  };
  fx.mesh({ ...potMotion, geometry: POT_GEOM, color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.05 });
  fx.mesh({ ...potMotion, geometry: RIM_GEOM, color: 'accent', color2: 'secondary', color3: 'core', rim: 0.6, emissive: 0.06 });

  // ---- the loose soil heap, tilting and shifting to the low side inside the pot ----
  fx.mesh({
    name: 'soil', geometry: SOIL_GEOM, pos: [-soilSpan, 0, soilY],
    radius: (u: number) => soilSpan + soilXAt(u * DUR),
    tilt: (u: number) => soilTiltAt(u * DUR),
    size: soilH, rot: 0, variation: 0, count: 1, close,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.45, emissive: 0.04, fallback: 'none',
  });

  // ---- the hanging cords from the hook down to the rim ----
  for (const alpha of CORD_ANGLES) {
    const lx = attachR * Math.cos(alpha);
    const depth = attachR * Math.sin(alpha);
    const lz = 0.96 * potH;
    fx.ribbon({
      name: 'hanger', segments: 6, width: 0.034, color: ['secondary', 'primary', 'accent'], glow: 0.1,
      taper: (s: number) => 0.55 + 0.45 * Math.sin(Math.PI * s), close: closeRibbon,
      path: (s, u): [number, number, number] => {
        const t = u * DUR;
        const b = bAt(t);
        const qx = originXAt(t) + lx * Math.cos(b) + lz * Math.sin(b);
        const qy = POT_Y - lx * Math.sin(b) + lz * Math.cos(b);
        return [qx * s, pivotY + (qy - pivotY) * s, depth * s];
      },
    });
  }
  // ---- the hook knob the cords meet at ----
  fx.mesh({
    name: 'hanger', geometry: KNOB_GEOM, pos: [0, 0, pivotY - 0.055], size: 0.13,
    rot: 0, variation: 0, count: 1, fallback: 'none', close,
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.6, emissive: 0.08,
  });

  const init = (rng: RngLike): State => {
    const grains: Grain[] = [];
    for (let i = 0; i < grainCount; i += 1) {
      const pick = GRAIN_COLORS[Math.floor(rng.next() * GRAIN_COLORS.length) % GRAIN_COLORS.length] ?? 'primary';
      grains.push({
        a0: rng.range(0, TAU), r0: soilR * 0.9 * Math.pow(rng.next(), 0.7),
        ph: rng.range(0, TAU), dr: soilR * rng.range(0.02, 0.07),
        hop: rng.range(0.006, 0.03) * (calm ? 0.4 : 1), rot: rng.angle(),
        spin: rng.range(-1.8, 1.8) * (calm ? 0.4 : 1),
        size: grainR * rng.range(0.62, 1.25), aspect: rng.range(0.8, 1.35), color: pick,
      });
    }
    const clods: Clod[] = [];
    for (let j = 0; j < clodCount; j += 1) {
      const side = j % 2 === 0 ? -1 : 1;
      const tb = (side < 0 ? 0.25 : 0.75) * DUR + rng.range(-0.18, 0.18);
      const alpha = (side < 0 ? Math.PI : 0) + rng.range(-0.75, 0.75);
      const lx = attachR * Math.cos(alpha);
      const depth = attachR * Math.sin(alpha);
      const lz = 0.96 * potH;
      const b0 = bAt(tb);
      const x0 = originXAt(tb) + lx * Math.cos(b0) + lz * Math.sin(b0);
      const y0 = POT_Y - lx * Math.sin(b0) + lz * Math.cos(b0);
      const rimX = (tt: number): number => {
        const bb = bAt(tt);
        return originXAt(tt) + lx * Math.cos(bb) + lz * Math.sin(bb);
      };
      const eps = 0.006;
      const swingV = (rimX(tb + eps) - rimX(tb - eps)) / (2 * eps);
      const outV = rng.range(0.3, 0.75) * (calm ? 0.45 : 1);
      const pick = CLOD_COLORS[Math.floor(rng.next() * CLOD_COLORS.length) % CLOD_COLORS.length] ?? 'primary';
      clods.push({
        tb, life: rng.range(1.1, 1.45), x0, y0, z0: depth,
        vx: swingV * 0.8 + side * outV, vy: rng.range(0.22, 0.5) * (calm ? 0.5 : 1), vz: rng.range(-0.22, 0.22),
        size: clodR * rng.range(0.7, 1.25), aspect: rng.range(0.75, 1.3),
        rot0: rng.angle(), spin: rng.range(-6, 6) * (calm ? 0.4 : 1), color: pick,
      });
    }
    return { grains, clods };
  };

  const step = (_st: State, _dt: number, _t: number, _rng: RngLike, _io: SimIo): void => {
    // Each grain and clod is a closed-form function of its phase in the loop, so the swell and every spill repeat
    // exactly on the period; the pot's gravity, wind and floor still drive the airborne clods in draw().
  };

  const clodGrow = keys([0, 0], [0.08, 1], [0.72, 1], [1, 0]);

  const drawGrains = (st: State, pen: Pen, t: number, io: SimIo): void => {
    const n = Math.max(1, Math.round(st.grains.length * clamp01(io.density)));
    const bs = soilTiltAt(t);
    const sx = soilXAt(t);
    const cb = Math.cos(bs);
    const sb = Math.sin(bs);
    const tag = w * t - LAG;
    for (let i = 0; i < n; i += 1) {
      const g = st.grains[i];
      if (g) {
        const wave = Math.sin(tag + g.ph);
        const r = Math.min(soilR * 0.96, Math.max(0, g.r0 + g.dr * wave));
        const ang = g.a0 + 0.13 * Math.sin(tag + g.ph * 1.6);
        const lx = r * Math.cos(ang);
        const lz = r * Math.sin(ang); // toward the viewer
        const frac = Math.max(0, 1 - Math.pow(r / soilR, 1.75));
        const hl = soilH * frac + g.size * 0.55 + g.hop * Math.abs(wave);
        pen.mark({
          x: sx + lx * cb + hl * sb, y: soilY - lx * sb + hl * cb, z: lz,
          size: g.size, aspect: g.aspect, rot: g.rot + g.spin * Math.sin(tag + g.ph),
          sprite: 'disc', color: g.color, glow: 0.06,
        });
      }
    }
  };

  const drawClods = (st: State, pen: Pen, t: number, io: SimIo): void => {
    const n = Math.max(1, Math.round(st.clods.length * clamp01(io.density)));
    const g = GRAV * io.gravity;
    const floorY = io.floor ? io.floor.y : 0;
    const bounce = io.floor ? io.floor.bounce : 0.28;
    const friction = io.floor ? io.floor.friction : 0.22;
    const stopAt = io.stopped ? t - io.sinceStop : Infinity;
    for (let i = 0; i < n; i += 1) {
      const c = st.clods[i];
      if (c) {
        let age = (t - c.tb) % DUR;
        if (age < 0) age += DUR;
        // After stop(), clods born later are not released; those already in flight finish their fall.
        if (age < c.life && !(io.stopped && t - age > stopAt)) {
          const rest = floorY + c.size * 0.55;
          let px: number;
          let py: number;
          let pz: number;
          if (g < 1e-3) {
            px = c.x0 + c.vx * age + 0.5 * io.wind * age * age;
            py = c.y0 + c.vy * age;
            pz = c.z0 + c.vz * age;
          } else {
            const t1 = (c.vy + Math.sqrt(c.vy * c.vy + 2 * g * Math.max(0, c.y0 - rest))) / g;
            if (age <= t1) {
              px = c.x0 + c.vx * age + 0.5 * io.wind * age * age;
              py = c.y0 + c.vy * age - 0.5 * g * age * age;
              pz = c.z0 + c.vz * age;
            } else {
              const x1 = c.x0 + c.vx * t1 + 0.5 * io.wind * t1 * t1;
              const z1 = c.z0 + c.vz * t1;
              const vx1 = (c.vx + io.wind * t1) * (1 - friction * 0.35);
              const vz1 = c.vz * (1 - friction * 0.5);
              const vyDown = c.vy - g * t1;
              const up = bounce > 0 ? -vyDown * bounce : 0;
              const dt = age - t1;
              if (up > 0.12) {
                const t2 = (2 * up) / g;
                if (dt <= t2) {
                  px = x1 + vx1 * dt;
                  py = rest + up * dt - 0.5 * g * dt * dt;
                  pz = z1 + vz1 * dt;
                } else {
                  const slide = dt - t2;
                  const slideX = (1 - Math.exp(-5 * slide)) / 5;
                  px = x1 + vx1 * t2 + vx1 * (1 - friction) * slideX;
                  py = rest;
                  pz = z1 + vz1 * t2;
                }
              } else if (up < 0) {
                px = x1 + vx1 * dt;
                py = rest;
                pz = z1 + vz1 * dt;
              } else {
                const slideX = (1 - Math.exp(-5 * dt)) / 5;
                px = x1 + vx1 * (1 - friction) * slideX;
                py = rest;
                pz = z1 + vz1 * dt * 0.5;
              }
            }
          }
          const size = c.size * clodGrow(age / c.life);
          if (size >= 0.002) {
            pen.mark({
              x: px, y: py, z: pz, size, aspect: c.aspect, rot: c.rot0 + c.spin * age,
              sprite: 'shard', color: c.color, glow: 0.08,
            });
          }
        }
      }
    }
  };

  fx.sim<State>({
    name: 'grains', init, step,
    draw(st, pen, t, io) { drawGrains(st, pen, t, io); },
  });
  fx.sim<State>({
    name: 'clods', init, step,
    draw(st, pen, t, io) { drawClods(st, pen, t, io); },
  });

  fx.sound('wind', { loop: true, pitch: 0.72, volume: 0.2 });
}

export default defineEffect({
  id: 'earth.swinging-planter-dirt',
  title: 'Dirt sliding in a swinging planter',
  category: 'earth',
  kind: 'grains',
  objects: ['planter', 'hanger'],
  use: 'Place on the floor beneath a hanging hook to show a planter swaying while its loose soil slides from side to side and spills over the low rim.',
  find: {
    en: [
      'dirt slides inside swinging planter',
      'hanging planter swinging with loose soil',
      'soil sloshing in a hanging pot',
      'loose dirt shifting inside a swinging planter',
      'swinging flower pot spilling soil',
    ],
    zh: ['泥土在摇摆的花盆里滑动', '吊盆晃动泥土滑落', '摇晃的花盆里土松散开', '悬吊花盆摆荡洒土', '吊挂花盆里的土'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: DUR,
  release: RELEASE,
  attack: 0,
  extent: 1.45,
  extentMax: 1.95,
  center: [0, 0.81],
  params: {
    swing: { default: 0.28, min: 0.14, max: 0.46, about: 'Sideways swing of the hanging pot, as an angle in radians.' },
    cord: { default: 0.82, min: 0.55, max: 1.15, about: 'Length of the hanging cords from the hook to the pot rim.' },
    pot: { default: 0.72, min: 0.58, max: 0.84, about: 'Height of the planter pot in units.' },
    soil: { default: 0.1, min: 0.045, max: 0.15, about: 'How far the loose soil heap slides toward the low side.' },
    grains: { default: 56, min: 24, max: 88, about: 'Number of fine loose grains sliding over the soil.' },
    grainSize: { default: 0.036, min: 0.024, max: 0.05, about: 'Radius of the larger loose grains and crumbs.' },
    spill: { default: 8, min: 3, max: 20, about: 'Number of soil clods that spill over the rim and fall to the floor.' },
    lean: { default: 0.95, min: 0.45, max: 1.1, about: 'How far the pot tilts with the swinging cords.' },
  },
  variants: {
    heavyClay: {
      about: 'A big clay pot sways slowly and heavily, dropping thick clods of soil off its low rim.',
      colors: ['#b2603c', '#5e2f24', '#e28a59', '#fff0d6'],
      speed: 0.82,
      params: { swing: 0.34, cord: 0.9, pot: 0.82, soil: 0.13, grains: 60, grainSize: 0.042, spill: 16, lean: 1.05 },
    },
    lightBreeze: {
      about: 'A small planter rocks gently in a light breeze, sliding fine pale sand with barely any spill.',
      colors: ['#c9b798', '#7b634d', '#eedfc2', '#fffaf0'],
      speed: 1.18,
      params: { swing: 0.16, cord: 0.68, pot: 0.64, soil: 0.05, grains: 72, grainSize: 0.026, spill: 3, lean: 0.6 },
    },
    longChain: {
      about: 'A large planter on long cords sweeps a wide arc while loose earth pours off both sides.',
      colors: ['#7f9c6b', '#3c4f33', '#c5e08f', '#f3ffd9'],
      speed: 0.88,
      params: { swing: 0.44, cord: 1.12, pot: 0.76, soil: 0.14, grains: 52, grainSize: 0.034, spill: 18, lean: 1.08 },
    },
    quickTilt: {
      about: 'A small pot snaps quickly side to side, tossing coarse gritty crumbs around.',
      colors: ['#e2a04b', '#7a4a20', '#ffe08a', '#fff6d8'],
      speed: 1.3,
      params: { swing: 0.26, cord: 0.58, pot: 0.6, soil: 0.11, grains: 30, grainSize: 0.048, spill: 9, lean: 1.1 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
