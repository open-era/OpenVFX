import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec, Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { beanbagFace, moonCrater, starGlint } from '../../shapes/beanbag-starlight-orbit.ts';

type Controls = 'orbit' | 'moonSize' | 'beanbagSize' | 'tilt' | 'wake' | 'wakeWidth' | 'starlight' | 'sparkSize' | 'laps';

/** One cycle in seconds: a whole number of drawings in toon (15 fps) and pixel (12 fps). */
const DURATION = 3;
/** Seconds the effect takes to close after stop(). */
const RELEASE = 0.6;

/** A sphere lathed around its own axis, bottom to top, standing in the play's view space. */
const MOON_SOLID: MeshSpec['geometry'] = {
  kind: 'lathe',
  profile: [[0, -1], [0.4, -0.92], [0.72, -0.7], [0.92, -0.38], [1, 0], [0.92, 0.38], [0.72, 0.7], [0.4, 0.92], [0, 1]],
  segments: 18,
};

/** A plump soft sack turned on its axis: flat bulging seat, tapered shoulder, gathered neck and a tied knot on top. */
const BAG_SOLID: MeshSpec['geometry'] = {
  kind: 'lathe',
  profile: [
    [0, -0.66], [0.48, -0.65], [0.8, -0.52], [0.96, -0.28], [1.0, 0.0],
    [0.94, 0.24], [0.78, 0.42], [0.54, 0.52], [0.3, 0.56], [0.16, 0.62],
    [0.21, 0.72], [0.13, 0.8], [0, 0.84],
  ],
  segments: 14,
};

/** Soft craters on the near face of the moon: direction from its centre, size share of its radius and turn. */
const CRATERS = [
  { dir: [0.34, 0.36, 0.87], size: 0.34, rot: 0.32 },
  { dir: [-0.52, 0.1, 0.85], size: 0.24, rot: -0.74 },
  { dir: [0.06, -0.5, 0.86], size: 0.28, rot: 1.36 },
] as const;

interface Flick {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  age: number; life: number; size: number; kind: number;
  rot: number; spin: number; phase: number; twinkle: number;
}

interface FlickState { parts: Flick[]; acc: number }

/** Paint one crash-free sparkle in its role: hot core, accent, primary, then a cooling secondary. */
const FLICK_ROLE: readonly Role[] = ['core', 'accent', 'primary', 'secondary'];

/** Build the ordinary and the reduced-motion plays from the same formulas. `calm` eases the orbit into a slow sway. */
function make(fx: Fx<Controls>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const R = p.moonSize * k;
  const bag = p.beanbagSize * k;
  const orbit = p.orbit * k;
  const tilt = (p.tilt * Math.PI) / 180;
  const wakeArc = (p.wake * Math.PI) / 180;
  const wakeW = p.wakeWidth * k;
  const spark = p.sparkSize * k;
  const laps = Math.max(1, Math.round(p.laps));
  const sinT = Math.sin(tilt);
  const cosT = Math.cos(tilt);

  // Seed picks the starting angle of the lap, the bag's rocking phase and the twinkle of each star.
  const base = fx.rand.range(0, TAU);
  const bagPhase = fx.rand.range(0, TAU);
  const glintPhase = [fx.rand.range(0, TAU), fx.rand.range(0, TAU), fx.rand.range(0, TAU)] as const;
  const glintDir = [fx.rand.sign() * 1, fx.rand.sign() * 1, fx.rand.sign() * 1] as const;

  // A point on the orbit, in play space: right, up, and toward the viewer; radius may be nudged.
  const point = (a: number, r: number = orbit): [number, number, number] => {
    const s = r * Math.sin(a);
    return [r * Math.cos(a), s * sinT, s * cosT];
  };
  // Beam angle over a layer clock u (0..1 each period): whole laps, or a gentle sway in reduced motion.
  const headAngle = (u: number): number => base + (calm ? 0.17 * Math.sin(TAU * u) : TAU * laps * u);
  // The beanbag rocks and leans on its way round, twice per lap.
  const rock = (u: number): number => (calm ? 0.05 : 0.16) * Math.sin(TAU * (calm ? u : 2 * u) + bagPhase);
  const nod = (u: number): number => (calm ? 0.04 : 0.11) * Math.sin(TAU * (calm ? u : 2 * u) + bagPhase + 1.15);
  const beat = (u: number): number => Math.sin(TAU * (calm ? u : 2 * u) + bagPhase * 0.5);

  // Closing curves over the release (0 at stop, 1 at the end): every standing part shrinks shut well before the
  // release ends, so no ghost or stray block is left in the flat styles.
  const closeShrink = (r: number): number => 1 - ease.inCubic(clamp01(r / 0.42));
  const closeAlpha = keys([0, 1], [0.42, 1], [0.47, 0]);

  // ---- soft moonlight behind the solid moon, in soft themes only: flat themes draw a clean opaque disc.
  if (soft) {
    fx.shape(glow, {
      name: 'moon',
      pos: [0, 0, -0.28 * R],
      size: R * 1.95,
      color: 'primary',
      color2: 'accent',
      alpha: u => 0.5 + 0.08 * beat(u),
      glow: 0.6,
      p: { radius: 0.9, power: 2.2 },
      close: { size: closeShrink, alpha: closeAlpha },
    });
  }

  // ---- the moon: a solid turned sphere floating at the centre of the lap.
  fx.mesh({
    name: 'moon',
    geometry: MOON_SOLID,
    space: 'view',
    pos: [0, 0, 0],
    size: R,
    variation: 0,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.62,
    emissive: 0.24,
    alpha: 1,
    fallback: 'none',
    close: { size: closeShrink },
  });
  for (const c of CRATERS) {
    const len = Math.hypot(c.dir[0], c.dir[1], c.dir[2]);
    const nx = c.dir[0] / len;
    const ny = c.dir[1] / len;
    const nz = c.dir[2] / len;
    const d = R * 1.006;
    fx.shape(moonCrater, {
      name: 'moon',
      pos: [nx * d, ny * d, nz * d],
      facing: [nx, ny, nz],
      size: R * c.size,
      rot: c.rot,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0.08,
      close: { size: closeShrink, alpha: closeAlpha },
    });
  }

  // ---- the beanbag: a solid soft sack turning in space, its tied knot always up; the flat view draws its face.
  fx.mesh({
    name: 'beanbag',
    geometry: BAG_SOLID,
    space: 'view',
    pos: (u): [number, number, number] => point(headAngle(u)),
    size: bag,
    variation: 0,
    rot: (u): number => Math.PI / 2 + rock(u),
    tilt: (u): number => Math.PI / 2 + nod(u),
    spin: 0,
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    rim: 0.58,
    emissive: 0.22,
    alpha: 1,
    fallback: {
      shape: beanbagFace,
      spec: {
        pos: (u): [number, number, number] => point(headAngle(u)),
        size: bag,
        rot: (u): number => rock(u),
        color: 'accent',
        color2: 'secondary',
        color3: 'core',
        glow: soft ? 0.16 : 0.06,
      },
    },
    close: { size: closeShrink },
  });

  // ---- the starlight wake: a glowing band of the last stretch of orbit, deep at the tail and hot at the bag.
  fx.ribbon({
    name: 'wake',
    segments: 44,
    path: (s, u): [number, number, number] => point(headAngle(u) - wakeArc * (1 - s)),
    width: u => wakeW * (0.9 + 0.1 * beat(u)),
    taper: s => Math.pow(s, 0.72) * (0.72 + 0.28 * s),
    color: ['secondary', 'primary', 'accent', 'core'],
    alpha: 1,
    glow: 0.85,
    close: { size: closeShrink, alpha: closeAlpha },
  });

  // ---- three bright starlight glints riding the wake behind the bag, each twinkling on its own whole beat.
  const lagShare = [0.3, 0.58, 0.86];
  const glintScale = [4.1, 3.2, 3.6];
  const glintOff = [0.07, -0.025, 0.1];
  const glintTint: readonly (readonly [Role, Role])[] = [['core', 'accent'], ['accent', 'core'], ['primary', 'core']];
  for (let i = 0; i < 3; i += 1) {
    const lag = wakeArc * (lagShare[i] ?? 0.5);
    const off = (glintOff[i] ?? 0.05) * k;
    const cycles = 2 + i;
    const ph = glintPhase[i] ?? 0;
    const dir = glintDir[i] ?? 1;
    const tint = glintTint[i] ?? ['core', 'accent'];
    fx.shape(starGlint, {
      name: 'starlight',
      pos: (u): [number, number, number] => point(headAngle(u) - lag, orbit + off),
      size: (u): number => spark * (glintScale[i] ?? 2.5) * (0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(TAU * cycles * u + ph), 2)),
      rot: (u): number => ph + dir * TAU * u,
      color: tint[0],
      color2: tint[1],
      color3: 'primary',
      alpha: 1,
      glow: 0.95,
      close: { size: closeShrink, alpha: closeAlpha },
    });
  }

  // ---- starlight sparkles shed from the beanbag into the space along its wake: a zero-g drift that follows the
  // lap, lifting the trail into a starry tail in every view.
  const rate = p.starlight;
  fx.sim<FlickState>({
    name: 'starlight',
    space: 'view',
    facing: 'upright',
    init: () => ({ parts: [], acc: 0 }),
    step(state, dt, t, rng, io) {
      if (!io.stopped) {
        state.acc += rate * io.intensity * io.density * dt;
        while (state.acc >= 1) {
          state.acc -= 1;
          const pos = point(headAngle(t / DURATION));
          const len = Math.hypot(pos[0], pos[1], pos[2]) || 1;
          const out = rng.range(0.05, 0.3) * k;
          const tw = rng.range(0.16, 0.55) * k;
          const kind = rng.int(4);
          const life = rng.range(0.4, 1);
          state.parts.push({
            x: pos[0] + rng.range(-0.1, 0.1) * k,
            y: pos[1] + rng.range(-0.1, 0.1) * k,
            z: pos[2] + rng.range(-0.1, 0.1) * k,
            vx: (pos[0] / len) * out + rng.range(-tw, tw),
            vy: (pos[1] / len) * out + rng.range(-tw, tw) * 0.7,
            vz: (pos[2] / len) * out + rng.range(-tw, tw),
            age: 0,
            life,
            kind,
            size: (kind === 0 ? 1.25 : 0.9) * rng.range(0.62, 1),
            rot: rng.range(0, TAU),
            spin: rng.range(-3.4, 3.4) * (kind === 0 || kind === 3 ? 1 : 0.4),
            phase: rng.range(0, TAU),
            twinkle: rng.range(2.4, 5.4),
          });
        }
      }
      const drag = Math.exp(-0.9 * dt);
      for (const q of state.parts) {
        q.age += dt;
        q.vx += io.wind * 0.22 * dt;
        q.vy -= 0.55 * io.gravity * dt;
        q.vx *= drag;
        q.vy *= drag;
        q.vz *= drag;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        q.z += q.vz * dt;
        q.rot += q.spin * dt;
        const fl = io.floor;
        if (fl && q.y < fl.y + 0.02 && q.vy < 0) {
          q.y = fl.y + 0.02;
          q.vy = -q.vy * fl.bounce;
          q.vx *= Math.max(0, 1 - fl.friction);
          q.vz *= 0.5;
        }
      }
      if (state.parts.length > 0) state.parts = state.parts.filter(q => q.age < q.life);
    },
    draw(state, pen) {
      for (const q of state.parts) {
        const u = clamp01(q.age / q.life);
        const fade = 1 - u * u;
        const tw = 0.5 + 0.5 * Math.sin(TAU * q.twinkle * q.age + q.phase);
        // Soft themes fade a sparkle out; flat themes keep paint solid and shrink it away instead.
        const alpha = soft ? clamp01(fade * 1.7) * (0.55 + 0.45 * tw) : 1;
        const size = spark * q.size * (soft ? 0.72 + 0.28 * fade : fade) * (0.55 + 0.45 * tw);
        if (size >= 0.008) {
          const streak = q.kind === 0 || q.kind === 3;
          pen.mark({
            x: q.x,
            y: q.y,
            z: q.z,
            size,
            aspect: streak ? 1.6 : 1,
            rot: streak ? q.rot : 0,
            sprite: streak ? 'spark' : 'mote',
            color: FLICK_ROLE[q.kind % 4] ?? 'core',
            alpha,
            glow: soft ? 0.85 : 0.3,
            rand: q.phase / TAU,
          });
        }
      }
    },
  });

  fx.sound('chime', { loop: true, pitch: 0.72, volume: 0.06 });
  fx.sound('sparkle', { at: 0.2, pitch: 0.92, volume: 0.26 });
  fx.sound('whoosh', { when: 'stop', pitch: 1.3, volume: 0.18 });
}

export default defineEffect({
  id: 'cosmic.beanbag-starlight-orbit',
  title: 'Beanbag circling moon trailing starlight',
  category: 'cosmic',
  use: 'Place on a space scene or a cosmic focus where a beanbag swings round a floating moon and leaves a wake of starlight.',
  find: {
    en: [
      'beanbag circling moon trailing starlight',
      'beanbag orbit around moon',
      'starry wake behind orbiting beanbag',
      'beanbag circling a moon',
      'moon orbit starlight trail',
    ],
    zh: ['豆袋绕月星光尾迹', '豆袋环绕月亮', '绕月飞行的豆袋', '星光尾迹轨道', '豆袋和月亮的星轨'],
  },
  events: ['objective', 'ambient.dust'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  extent: 2.1,
  extentMax: 2.5,
  kind: 'orbit',
  objects: ['moon', 'beanbag'],
  params: {
    orbit: { default: 1.35, min: 1.2, max: 1.6, about: 'Radius of the beanbag’s orbit around the moon in effect units.' },
    moonSize: { default: 0.6, min: 0.42, max: 0.68, about: 'Radius of the moon at the centre in effect units.' },
    beanbagSize: { default: 0.3, min: 0.22, max: 0.36, about: 'Half-width of the beanbag in effect units.' },
    tilt: { default: 55, min: 36, max: 78, about: 'How far the orbit tips toward the viewer in degrees: lower lies flatter, higher opens into a rounder loop.' },
    wake: { default: 165, min: 70, max: 240, about: 'Length of the starlight wake trailing behind the beanbag in degrees.' },
    wakeWidth: { default: 0.24, min: 0.12, max: 0.38, about: 'Full width of the glowing wake band beside the beanbag in effect units.' },
    starlight: { default: 58, min: 12, max: 90, about: 'Starlight sparkles shed into the wake each second.' },
    sparkSize: { default: 0.075, min: 0.045, max: 0.1, about: 'Half-width of the largest starlight sparkles in effect units.' },
    laps: { default: 1, min: 1, max: 2, about: 'Whole laps the beanbag makes around the moon each cycle.' },
  },
  variants: {
    midnight: {
      about: 'A deep blue moon and a silver beanbag take a slow, level lap under a long pale starlight wake.',
      colors: ['#9fd0ff', '#283c92', '#dcefff', '#ffffff'],
      params: { tilt: 38, wake: 215, starlight: 22, sparkSize: 0.06 },
      speed: 0.75,
    },
    harvest: {
      about: 'A big amber moon and a plump beanbag whirl on a steep close loop, shedding a thick golden wake.',
      colors: ['#ffb347', '#8a3b1c', '#ffe089', '#fff6d0'],
      params: { orbit: 1.22, moonSize: 0.68, beanbagSize: 0.35, tilt: 78, wake: 140, wakeWidth: 0.3, starlight: 76 },
      speed: 1.35,
    },
    cosy: {
      about: 'A small moon and a small beanbag drift on a close slow orbit with a short soft wake and a few lazy sparks.',
      params: { orbit: 1.2, moonSize: 0.43, beanbagSize: 0.22, tilt: 44, wake: 78, wakeWidth: 0.12, starlight: 12, sparkSize: 0.05 },
      speed: 0.65,
    },
    bareOrbit: {
      about: 'Only the starlight wake and its sparks circle an empty centre, for a scene that draws its own moon and beanbag.',
      objects: false,
      params: { wake: 175, wakeWidth: 0.26, starlight: 50 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
