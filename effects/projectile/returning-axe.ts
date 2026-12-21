import { bump, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { axeSolid, returningAxe } from '../../shapes/returning-axe.ts';

type Param = 'reach' | 'arc' | 'time' | 'size' | 'spin' | 'ghosts' | 'wake' | 'trail' | 'sparks' | 'catchBurst';

const DURATION = 1.5;
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Closed out-and-return arc: the outbound throw rises high over the thrower and the return sweeps back low. */
function throwArc(c: number, dist: number, height: number, fx: number, fy: number): Vec2 {
  const u = clamp01(c);
  const along = dist * 0.5 * (1 - Math.cos(TAU * u));
  const lift = Math.pow(Math.max(0, Math.sin(Math.PI * u)), 1.2) * (1.15 - 0.75 * u);
  const side = height * lift;
  return [fx * along - fy * side, fy * along + fx * side];
}

/** Shared builder for normal and reduced-motion plays. `calm` slows the spin and drops the catch flash. */
function make(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const { reach, arc, time: flight, size, spin, ghosts, wake, trail, sparks, catchBurst } = fx.p;
  const axeSize = size * k;
  const spinTurns = calm ? Math.max(1.5, spin * 0.3) : Math.max(2, Math.round(spin));
  const startAngle = fx.rand.angle();
  const ghostJitter = fx.rand.next();

  // Direction and forward reach from the game's target when it gives one.
  let dist = reach;
  let fwdX = 1;
  let fwdY = 0;
  const tgt = fx.target;
  if (tgt) {
    const len = Math.hypot(tgt[0], tgt[1]);
    if (len > 0.2) {
      dist = len;
      fwdX = tgt[0] / len;
      fwdY = tgt[1] / len;
    }
  }
  const pathAt = (age: number): Vec2 => throwArc(age / flight, dist, arc, fwdX, fwdY);
  fx.motion(pathAt);

  const spinAngle = (age: number): number => startAngle - spinTurns * TAU * clamp01(age / flight);

  // ---- Ribbon wake following the arc; it tapers to nothing rather than fading into a patch in flat themes.
  const trailDur = Math.min(DURATION - 0.1, flight + 0.12);
  const trailCut = Math.min(0.94, flight / trailDur);
  const wakeTaper = (u: number): number => {
    const rise = ease.out(clamp01(u / 0.05));
    const fallStart = 0.82;
    const late = u > fallStart ? 1 - ease.in(clamp01((u - fallStart) / (1 - fallStart))) : 1;
    return rise * late;
  };
  const trailAlpha = (u: number): number => {
    const rise = clamp01(u / 0.04);
    const cut = u > trailCut ? 1 - ease.in(clamp01((u - trailCut) / Math.max(0.01, 1 - trailCut))) : 1;
    return 0.82 * rise * cut;
  };
  fx.trail({
    name: 'trail', at: 0, dur: trailDur, length: trail, segments: 32,
    width: (u) => axeSize * (flat ? 0.4 : 0.5) * wakeTaper(u),
    color: ['secondary', 'primary', 'accent'],
    alpha: flat ? 1 : trailAlpha,
    glow: flat ? 0 : 0.65,
  });
  fx.trail({
    name: 'trail', at: 0, dur: trailDur, length: trail * 0.82, segments: 28,
    width: (u) => axeSize * (flat ? 0.17 : 0.22) * wakeTaper(u),
    color: ['accent', 'accent', 'core'],
    alpha: flat ? 1 : (u) => Math.min(1, trailAlpha(u) * 1.15),
    glow: flat ? 0 : 0.9,
  });

  // ---- Ghost blades: copies of the spinning axe stamped along the return leg and left hanging in the air.
  const ghostCount = Math.max(2, Math.round(ghosts));
  const ghostBase = axeSize * 1.08;
  for (let i = 0; i < ghostCount; i += 1) {
    const s = clamp01((i + 0.5 + (ghostJitter - 0.5) * 0.35) / ghostCount);
    const tHit = flight * (0.5 + 0.47 * s);
    const life = Math.min(wake, DURATION - tHit - 0.16);
    if (life > 0.08) {
      const anchor = pathAt(tHit);
      const frozenRot = spinAngle(tHit);
      // Each ghost is an upright plate fixed in space (not turned to face the camera), hung further back in depth
      // along the return leg, so the echo fans out in space as the camera turns.
      const ghostZ = -0.12 - 0.9 * s;
      fx.shape(returningAxe, {
        name: 'ghosts', at: tHit, dur: life,
        pos: (u): [number, number, number] => {
          const now = pathAt(tHit + u * life);
          return [anchor[0] - now[0], anchor[1] - now[1], ghostZ];
        },
        facing: 'upright',
        rot: frozenRot,
        size: (u) => ghostBase * fall(0.06, ease.in)(u),
        color: 'secondary', color2: 'accent', color3: 'core',
        glow: flat ? 0 : 0.95,
        alpha: flat ? 1 : (u) => 0.9 * (1 - u * u),
      });
    }
  }

  // ---- The axe itself: a solid beveled slab cut from its own outline, spinning in the flight plane and catching
  // the floor lights on its thickness. Flat hosts draw the original painted face through the fallback shape.
  const axeDur = flight + 0.13;
  const glintAt = (age: number): number => {
    if (age >= flight) return 0;
    const phase = ((age / flight) * spinTurns) % 1;
    const d = Math.abs(phase - 0.32);
    const tri = Math.max(0, 1 - d * 4.6);
    return tri * tri;
  };
  const axeSizeAt = (u: number): number => {
    const age = u * axeDur;
    const grow = ease.out(clamp01(age / 0.06));
    const catchShrink = 1 - ease.in(clamp01((age - flight + 0.012) / 0.12));
    return axeSize * grow * Math.max(0, catchShrink);
  };
  const axeRot = (u: number): number => spinAngle(u * axeDur);
  fx.mesh({
    name: 'axe', at: 0, dur: axeDur, geometry: axeSolid,
    size: axeSizeAt,
    // Tilt turns the slab in its own cut plane (the flight plane), matching the painted shape's rotation.
    tilt: (u) => -axeRot(u),
    variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.8, emissive: flat ? 0 : 0.3,
    alpha: 1,
    fallback: {
      shape: returningAxe,
      spec: {
        dur: axeDur, size: axeSizeAt, rot: axeRot,
        color: 'primary', color2: 'secondary', color3: 'accent',
        glow: flat ? 0 : 0.6, alpha: 1,
        p: { glint: (u) => glintAt(u * axeDur) },
      },
    },
  });

  // ---- Wind sparks off the spinning blade, and drifting spectral motes shaken loose on the return leg.
  const sparkRate = sparks * n;
  if (sparkRate > 0) {
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: 0.02, dur: Math.max(0.1, flight - 0.1),
      rate: sparkRate, life: [0.14, 0.24],
      from: { shape: 'ring', r: axeSize * 0.6 }, speed: [1.8, 3.4], drag: 2.4, gravity: 0.85,
      size: [0.05, 0.085], aspect: [2.2, 3.6],
      sizeOver: flat ? keys([0, 0.45], [0.25, 1], [0.75, 0.65], [1, 0]) : fall(0.25),
      alphaOver: flat ? undefined : fade(0.08, 0.45),
      color: ['core', 'accent', 'secondary'], glow: flat ? 0 : 0.9, world: true,
      depthOffset: (p) => (p.r[3] - 0.5) * axeSize * (0.8 + 1.2 * p.u),
    });
    fx.sprites({
      name: 'sparks', sprite: 'mote', at: flight * 0.5, dur: Math.max(0.1, flight * 0.42),
      rate: sparkRate * 0.7, life: [0.2, 0.34],
      from: { shape: 'ring', r: axeSize * 0.5 }, speed: [0.6, 1.8], drag: 1.8, gravity: -0.3,
      size: [0.05, 0.09],
      sizeOver: flat ? keys([0, 0.5], [0.25, 1], [0.75, 0.65], [1, 0]) : bump(0.15),
      alphaOver: flat ? undefined : fade(0.1, 0.5),
      color: ['accent', 'primary', 'secondary'], glow: flat ? 0 : 0.85, world: true,
      depthOffset: (p) => (p.r[3] - 0.5) * axeSize * (1.0 + 1.4 * p.u),
    });
  }

  // ---- Catch burst at the origin where the axe lands back in hand.
  const catchAt = Math.max(0.1, flight - 0.02);
  const catchDur = Math.min(0.24, Math.max(0.14, DURATION - catchAt - 0.08));
  if (!calm) {
    fx.shape(burst, {
      name: 'catch', at: catchAt, dur: catchDur, rot: fx.rand.angle(),
      size: flat
        ? keys([0, 0.32 * axeSize], [0.25, 1.42 * axeSize], [0.7, 0.9 * axeSize], [1, 0])
        : ramp(0.35 * axeSize, 1.38 * axeSize, ease.outExpo),
      color: 'accent', color2: 'core', alpha: flat ? 1 : fall(0.24, ease.out), glow: flat ? 0 : 1,
      p: { spikes: 6, sharp: 2.1, inner: ramp(0.32, 0.08), jitter: 0.25 },
    });
    if (soft) {
      fx.shape(glow, {
        name: 'catch', at: catchAt, dur: catchDur, size: ramp(0.55 * axeSize, 1.4 * axeSize, ease.outCubic),
        color: 'primary', color2: 'core', alpha: ramp(0.85, 0, ease.out), glow: 1, p: { power: 1.7 },
      });
    }
  }
  if (flat) {
    fx.shape(solidRing, {
      name: 'catch', at: catchAt, dur: catchDur, size: axeSize * 1.36,
      color: 'primary', color2: 'accent', glow: 0,
      p: { radius: ramp(0.15, 0.88, ease.outCubic), width: ramp(0.24, 0, ease.out) },
    });
  } else {
    fx.shape(ring, {
      name: 'catch', at: catchAt, dur: catchDur, size: axeSize * 1.42,
      color: 'primary', color2: 'accent', alpha: fall(0.24, ease.out), glow: 0.92,
      p: { radius: ramp(0.15, 0.9, ease.outCubic), width: ramp(0.22, 0.03, ease.out) },
    });
  }
  const catchCount = Math.round(catchBurst * n);
  if (catchCount > 0) {
    fx.sprites({
      name: 'catch', sprite: 'flare', at: catchAt, count: catchCount, emit: 0.02,
      life: [Math.min(0.12, catchDur * 0.58), Math.min(0.18, catchDur * 0.82)],
      from: { shape: 'disc', r: axeSize * 0.25 }, speed: [1.6, 3.3], drag: 4.5, gravity: -1.3,
      size: flat ? [0.09, 0.15] : [0.12, 0.2],
      sizeOver: flat ? keys([0, 0.4], [0.25, 1], [0.75, 0.65], [1, 0]) : bump(0.25),
      alphaOver: flat ? undefined : fade(0.08, 0.45),
      rot: [0, 1.5], spin: calm ? [-1, 1] : [-4, 4],
      color: ['core', 'accent', 'primary'], glow: flat ? 0 : 0.95, world: true,
      depthOffset: (p) => (p.r[3] - 0.5) * axeSize * 1.6 * p.u,
    });
  }

  // ---- Dynamic light riding with the axe, flaring at the far turn and the catch.
  const lightDur = Math.min(DURATION - 0.06, flight + catchDur);
  const turnU = (flight * 0.5) / lightDur;
  const catchU = Math.min(0.96, flight / lightDur);
  fx.light({
    name: 'light', dur: lightDur, color: 'primary', radius: axeSize * 5.0,
    intensity: keys(
      [0, 0.85], [turnU, 1.2],
      [Math.min(0.9, Math.max(turnU + 0.04, catchU - 0.05)), 1.0],
      [catchU, calm ? 1.1 : 1.65], [1, 0],
    ),
  });

  // ---- Sounds, game feel and gameplay timing signals.
  fx.sound('whoosh', { at: 0, volume: 0.8, pitch: 1.1 });
  fx.sound('slash', { at: flight * 0.5, volume: 0.6, pitch: 1.28 });
  fx.sound('sparkle', { at: flight, volume: 0.55, pitch: 1.12 });
  fx.sound('pop', { at: flight, volume: 0.45, pitch: 1.22 });
  fx.feel(calm ? { hitstop: 20 } : { at: flight, shake: 0.12, zoom: 0.02 });
  fx.signal('apex', flight * 0.5);
  fx.signal('return', flight);
}

export default defineEffect({
  id: 'projectile.returning-axe',
  title: 'Returning axe',
  category: 'projectile',
  use: 'A thrown battle axe arcs out, spins back and leaves a wake of ghost axes along its return; place it at the thrower. A target sets the throw direction and reach.',
  find: {
    en: ['returning axe', 'ghost blade trail', 'thrown axe', 'hatchet throw', 'boomerang axe', 'spectral axe', 'throwing axe', 'axe return', 'ghost blades'],
    zh: ['回旋斧', '幽灵斧刃', '投掷战斧', '斧头回旋', '飞斧残影', '幽灵刀光'],
  },
  events: ['projectile.fire', 'attack.shoot'],
  timing: 'once',
  duration: DURATION,
  extent: 3.6,
  center: [1.8, 0.5],
  extentMax: 7.3,
  elemental: true,
  kind: 'echo',
  objects: ['axe'],
  params: {
    reach: { default: 4.2, min: 2.0, max: 7.5, about: 'Forward reach along +x in units when the game supplies no target.' },
    arc: { default: 2.15, min: 0.8, max: 3.2, about: 'Height of the high outbound arch above the throw line, in units.' },
    time: { default: 1.05, min: 0.62, max: 1.24, about: 'Seconds the axe takes to fly out and return to the origin.' },
    size: { default: 0.85, min: 0.55, max: 1.15, about: 'Half-size of the spinning axe in units.' },
    spin: { default: 4, min: 2, max: 10, about: 'Whole rotations the axe makes across its flight; rounded to a whole number.' },
    ghosts: { default: 5, min: 2, max: 9, about: 'Ghost axe copies stamped along the return leg.' },
    wake: { default: 0.72, min: 0.3, max: 0.95, about: 'How long each ghost axe lingers in seconds.' },
    trail: { default: 0.55, min: 0.2, max: 0.95, about: 'Length of the ribbon trail behind the axe, in seconds of flight.' },
    sparks: { default: 22, min: 0, max: 50, about: 'Sparks shed off the spinning blade per second; 0 for none.' },
    catchBurst: { default: 10, min: 0, max: 24, about: 'Glints popping when the axe is caught at the origin; 0 for none.' },
  },
  variants: {
    heavy: {
      about: 'A colossal iron greataxe thrown slow and high, with few but long-lived ghost blades and a heavy shake.',
      colors: ['#93a7ba', '#3a4858', '#ffb347'],
      params: { size: 1.12, time: 1.22, spin: 3, ghosts: 3, wake: 0.92, trail: 0.72, sparks: 12, catchBurst: 16 },
      shake: 1.6,
    },
    spectral: {
      about: 'A pale cyan spectre: a dense wake of lingering ghost blades trails the return with almost no sparks.',
      colors: ['#7df9ff', '#5b3cff', '#eaffff'],
      params: { ghosts: 9, wake: 0.95, trail: 0.82, sparks: 8, spin: 6, catchBurst: 8 },
      glow: 1.4,
    },
    quick: {
      about: 'A snappy close-range flick with a fast compact arc, a bright golden axe and a brief ghost wake.',
      colors: ['#ffd23f', '#ff6b1a', '#fff7cc'],
      params: { reach: 3.2, arc: 1.5, time: 0.9, size: 0.72, spin: 7, ghosts: 4, wake: 0.5, trail: 0.42, sparks: 18, catchBurst: 9 },
      volume: 0.75,
    },
    whirlwind: {
      about: 'A wide emerald storm throw with dense sparks, a long bright trail and many ghost axes along a soaring arc.',
      colors: ['#9dff4d', '#1f9e58', '#fff59a'],
      params: { reach: 5.6, arc: 2.9, spin: 9, ghosts: 8, wake: 0.85, trail: 0.86, sparks: 46, catchBurst: 18 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
