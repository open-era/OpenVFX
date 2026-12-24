import { clamp01, defineEffect, ease, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec, Role, Vec3 } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Knob = 'seeds' | 'spread' | 'seedSize' | 'spins' | 'wraps' | 'stringWidth' | 'wrapSpeed' | 'motes';

const DURATION = 1.8;
/** Height of the hovering cluster above the floor, at intensity 1. */
const HUB = 1.12;
/** Seconds into the play when the glowing string arrives. */
const WRAP_AT = 0.06;

// A solid teardrop seed turned around its long axis, from base (0) to tip (1).
const SEED: MeshSpec['geometry'] = {
  kind: 'lathe',
  segments: 10,
  profile: [
    [0, 0], [0.11, 0.06], [0.2, 0.19], [0.235, 0.38], [0.22, 0.56], [0.16, 0.74], [0.07, 0.91], [0, 1],
  ],
};

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Shared builder for the full and calm (reduced-motion) plays. */
function weave(fx: Fx<Knob>, calm: boolean): void {
  const { seeds, spread, seedSize, spins, wraps, stringWidth, wrapSpeed, motes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const D = DURATION;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;

  const seedCount = Math.max(1, Math.round(seeds));
  const H = HUB * k;
  const S = spread * k;
  const seedL = seedSize * k;
  // Radius of the ball of string that winds around the seed cluster.
  const Rball = (spread * 1.02 + seedSize * 0.85 + 0.05) * k;
  const threadW = stringWidth * k;

  // Seeded choices: repeated plays start at different angles and turn either way.
  const phase = fx.rand.range(0, TAU);
  const strandPhase = fx.rand.range(0, TAU);
  const dir = fx.rand.sign();
  const yaw = fx.rand.range(0.3, 1.05);
  const lean = dir * (calm ? 0.12 : 0.24);
  const phiBot = 2.42 + fx.rand.range(-0.06, 0.06);
  const phiTop = Math.PI - phiBot;

  // Timing envelopes.
  const wrapDur = clamp(0.86 / wrapSpeed, 0.5, 1.05);
  const wrapEnd = WRAP_AT + wrapDur;
  const exitStart = D - 0.46;
  const timeOf = (u: number): number => u * D;
  const leave = (t: number): number => clamp01(1 - ease.inCubic(clamp01((t - exitStart) / (D - exitStart - 0.05))));
  const arrive = (t: number): number => ease.out(clamp01(t / 0.12));
  const wrapP = (t: number): number => ease.inOut(clamp01((t - WRAP_AT) / wrapDur));
  const tighten = (t: number): number => 1 - 0.2 * ease.inOut(clamp01((t - WRAP_AT) / wrapDur));
  const spinTurns = spins * (calm ? 0.28 : 1);

  // The seed cluster spins fast and slows to rest as the string binds it.
  const orbitP = (u: number): number => ease.out(clamp01(u / 0.88));

  // World frame: right, up, depth toward the viewer, leaning and turned around the cluster hub.
  const cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(lean), st = Math.sin(lean);
  const toWorld = (x: number, y: number, z: number): Vec3 => {
    const x1 = x * cy + z * sy;
    const z1 = -x * sy + z * cy;
    const x2 = x1 * ct - y * st;
    const y2 = y * ct + x1 * st;
    return [x2 * Rball, H + y2 * Rball, z1 * Rball];
  };

  // A point on a hand-wound ball of string around the seeds: s runs from the bottom wind to the top.
  const coil = (strand: number, s: number, t: number): Vec3 => {
    const turn = strand === 0 ? 1 : -1;
    const a = strandPhase + strand * Math.PI + turn * TAU * wraps * s;
    const phi = lerp(phiBot, phiTop, s);
    const wobble = (calm ? 0.02 : 0.055) * Math.sin(s * TAU * 2.1 + strandPhase + strand)
      + (calm ? 0.012 : 0.03) * Math.sin(s * TAU * 4.3 + phase + t * 2);
    const rr = 1 + wobble;
    return toWorld(Math.sin(phi) * Math.cos(a) * rr, Math.cos(phi) * rr, Math.sin(phi) * Math.sin(a) * rr);
  };

  // ---- 1. Contact mark on the floor under the hovering cluster.
  const floorSize = Math.max(Rball * 0.92, 0.55 * k);
  if (flat) {
    fx.shape(solidRing, {
      name: 'groundGlow', space: 'ground', dur: D, pos: [0, 0],
      size: (u) => floorSize * (0.9 + 0.1 * ease.out(clamp01(timeOf(u) / 0.2))) * leave(timeOf(u)),
      color: 'primary', color2: 'accent', glow: 0,
      p: {
        radius: keys([0, 0.7], [0.5, 0.78], [1, 0.86]),
        width: keys([0, 0], [0.06, 0.07], [(wrapEnd + 0.03) / D, 0.095], [(wrapEnd + 0.22) / D, 0.072],
          [exitStart / D, 0.06], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'groundGlow', space: 'ground', dur: D, pos: [0, 0],
      size: floorSize,
      color: 'primary', color2: 'accent', glow: 0.7,
      alpha: keys([0, 0], [0.1, 0.8], [wrapEnd / D, 0.95], [exitStart / D, 0.7], [1, 0]),
      p: {
        radius: keys([0, 0.34], [0.3, 0.74], [wrapEnd / D, 0.82], [1, 0.9]),
        width: keys([0, 0.045], [0.25, 0.085], [wrapEnd / D, 0.115], [exitStart / D, 0.055], [1, 0.012]),
        bloom: 0.85,
      },
    });
  }

  // ---- 2. Soft halo behind the cluster (soft styles only: a glow shader would be a solid patch in flat themes).
  if (soft) {
    fx.shape(glow, {
      name: 'glow', dur: D, pos: [0, H, 0],
      size: (u) => Rball * 1.3 * (0.72 + 0.28 * arrive(timeOf(u))) * leave(timeOf(u)),
      color: 'secondary', color2: 'accent', glow: 0.55,
      alpha: keys([0, 0], [0.08, 0.5], [wrapEnd / D, 0.85], [exitStart / D, 0.62], [1, 0]),
      p: { radius: 1, power: 2.1 },
    });
  }

  // ---- 3. Solid tumbling seeds orbiting the hub on inclined orbits: a real 3D swarm.
  for (let i = 0; i < seedCount; i += 1) {
    const radJ = fx.rand.range(0.84, 1.1);
    const sizeJ = fx.rand.range(0.82, 1.16);
    const ang0 = phase + (i / seedCount) * TAU + fx.rand.range(-0.3, 0.3);
    const beta = i * 2.399 + fx.rand.range(0, 1.2);
    const inc = (i % 2 === 0 ? 1 : -1) * fx.rand.range(0.5, 1.05);
    const ownPhase = fx.rand.range(0, TAU);
    const cosB = Math.cos(beta), sinB = Math.sin(beta), sinI = Math.sin(inc), cosI = Math.cos(inc);
    const orbitA = (u: number): number => ang0 + dir * TAU * spinTurns * orbitP(u);
    const posAt = (u: number): Vec3 => {
      const t = timeOf(u);
      const a = orbitA(u) + 0.16 * Math.sin(t * 2.2 + ownPhase) * (calm ? 0.3 : 1);
      const rad = S * radJ * tighten(t);
      const ca = Math.cos(a), sa = Math.sin(a);
      const wx = rad * (ca * cosB - sa * sinB * cosI);
      const wy = rad * (sa * sinI);
      const wz = rad * (ca * sinB + sa * cosB * cosI);
      // Mesh ground axes: right, away (negative depth), height.
      return [wx, -wz, H + wy];
    };
    fx.mesh({
      name: 'seeds', geometry: SEED, count: 1, dur: D,
      pos: posAt,
      rot: (u) => orbitA(u) + ownPhase,
      tilt: (u) => 0.72 + 0.3 * Math.sin(timeOf(u) * 1.8 + ownPhase) * (calm ? 0.25 : 1),
      spin: calm ? 1.1 : 3.8,
      size: (u) => seedL * sizeJ * arrive(timeOf(u)) * leave(timeOf(u)),
      color: 'primary', color2: 'secondary', color3: 'core',
      rim: 0.62, emissive: 0.34, fallback: 'none',
    });
  }

  // ---- 4. The glowing string: two helically wound strands around the ball, one thicker than the other.
  const strandColors: readonly (readonly Role[])[] = [
    ['primary', 'accent', 'core'],
    ['secondary', 'accent', 'primary'],
  ];
  const coreColors: readonly (readonly Role[])[] = [
    ['accent', 'core', 'accent'],
    ['core', 'accent', 'secondary'],
  ];
  for (let j = 0; j < 2; j += 1) {
    const at0 = WRAP_AT + j * 0.03;
    const dur0 = D - at0;
    const w0 = threadW * (j === 0 ? 1 : 0.64);
    const head0 = (u: number): number => wrapP(at0 + u * dur0);
    const enter0 = (u: number): number => leave(at0 + u * dur0);
    const width0 = (u: number): number => {
      const t = at0 + u * dur0;
      const breath = calm ? 1 : 1 + 0.06 * Math.sin(t * TAU * 1.9 + j * 2);
      return w0 * breath * leave(t);
    };
    const path0 = (s: number, u: number): Vec3 => coil(j, s, at0 + u * dur0);
    if (j === 0) {
      fx.ribbon({
        name: 'string', at: at0, dur: dur0, segments: 40,
        head: head0, tail: 0, path: path0,
        width: (u) => width0(u) * (flat ? 2 : 2.5),
        taper: (q) => 0.55 + 0.45 * Math.sin(q * Math.PI),
        color: 'secondary', alpha: (u) => (soft ? 0.42 : 1) * enter0(u), glow: soft ? 0.85 : 0,
      });
    }
    fx.ribbon({
      name: 'string', at: at0, dur: dur0, segments: 40,
      head: head0, tail: 0, path: path0,
      width: width0,
      taper: (q) => 0.55 + 0.45 * Math.sin(q * Math.PI),
      color: strandColors[j]!, alpha: enter0, glow: soft ? 0.75 : 0.15,
    });
    fx.ribbon({
      name: 'string', at: at0, dur: dur0, segments: 40,
      head: head0, tail: 0, path: path0,
      width: (u) => width0(u) * 0.44,
      taper: (q) => 0.5 + 0.5 * Math.sin(q * Math.PI),
      color: coreColors[j]!, alpha: enter0, glow: soft ? 0.95 : 0.35,
    });
  }

  // ---- 5. Incoming string tail that sweeps in from the side into the foot of the first coil.
  const leadAt = WRAP_AT - 0.02;
  const leadDur = Math.min(0.46, wrapDur * 0.66);
  fx.ribbon({
    name: 'string', at: leadAt, dur: leadDur, segments: 12,
    head: (u) => ease.out(clamp01(u / 0.48)),
    tail: (u) => ease.inCubic(clamp01((u - 0.3) / 0.7)),
    alpha: (u) => leave(leadAt + u * leadDur),
    path: (s, u) => {
      const t = leadAt + u * leadDur;
      const end = coil(0, 0, t);
      const h = Math.hypot(end[0], end[2]) || 1;
      const ux = end[0] / h, uz = end[2] / h;
      const out = 0.92 * k;
      const sx = end[0] + ux * out, sz = end[2] + uz * out, sy2 = end[1] - 0.3 * k;
      const cx = end[0] + ux * out * 0.45, cz = end[2] + uz * out * 0.45, cy2 = end[1] - 0.06 * k;
      const arc = Math.sin(s * Math.PI);
      const wob = (calm ? 0 : 0.05 * Math.sin(s * Math.PI * 2.4 - u * 6)) * arc;
      const q = 1 - s;
      return [
        q * q * sx + 2 * q * s * cx + s * s * end[0],
        q * q * sy2 + 2 * q * s * cy2 + s * s * end[1] + wob,
        q * q * sz + 2 * q * s * cz + s * s * end[2],
      ];
    },
    width: (u) => threadW * 0.85 * (1 - 0.85 * ease.in(clamp01((u - 0.5) / 0.5))),
    taper: (q) => 0.3 + 0.7 * Math.sin(q * Math.PI * 0.9),
    color: ['secondary', 'primary', 'accent'], glow: soft ? 0.85 : 0.15,
  });

  // ---- 6. Bright bead riding the leading head of the string, flaring when the wrap pulls tight.
  const tipDur = D - WRAP_AT;
  const tipBase = (0.17 + stringWidth * 1.6) * k;
  fx.shape(disc, {
    name: 'tip', at: WRAP_AT, dur: tipDur,
    pos: (u) => coil(0, wrapP(WRAP_AT + u * tipDur), WRAP_AT + u * tipDur),
    size: (u) => {
      const t = WRAP_AT + u * tipDur;
      const appear = ease.out(clamp01((t - WRAP_AT) / 0.07));
      const flare = 1 + 0.75 * Math.max(0, Math.sin(Math.PI * clamp01((t - wrapEnd) / 0.26)));
      return tipBase * appear * flare * leave(t);
    },
    color: 'core', color2: 'accent', glow: 0.95,
    p: { radius: 0.68, hole: -0.12, bloom: 0.9 },
  });

  // ---- 7. Glowing motes shed through space as the string winds around the spinning seeds.
  const moteCount = Math.max(0, Math.round(motes * fx.intensity));
  if (moteCount > 0) {
    const calmK = calm ? 0.6 : 1;
    fx.field({
      name: 'motes', sprite: 'mote', at: WRAP_AT, count: moteCount,
      emit: Math.min(wrapDur * 0.86, 0.58), dur: D - WRAP_AT,
      from3d: { shape: 'sphere', at: [0, H, 0], r: Rball * 0.72 },
      life: [0.3, 0.62],
      speed: [0.28 * k * calmK, 0.95 * k * calmK],
      gravity: 0.85, drag: 1.7,
      size: [0.05 * k, 0.105 * k],
      sizeOver: keys([0, 0.2], [0.16, 1], [0.72, 0.78], [1, 0]),
      alphaOver: keys([0, 0.08], [0.12, 1], [0.64, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.9,
      flow: { strength: 0.16, z: 0.22, scale: 0.55, scroll: 0.8 },
    });
  }

  // ---- 8. Light, feel, signal and sound.
  fx.signal('wrapped', wrapEnd);
  fx.light({
    name: 'glow', at: WRAP_AT, dur: wrapEnd - WRAP_AT + 0.2, pos: [0, H, 0], color: 'accent',
    intensity: keys([0, 0], [0.25, 0.85], [0.8, 1.15], [1, 0]), radius: Rball * 2.6,
  });
  fx.feel({ at: wrapEnd, shake: 0.07, zoom: 0.02 });
  fx.sound('whoosh', { at: 0.01, volume: 0.36, pitch: 1.15 });
  fx.sound('rise', { at: WRAP_AT + 0.04, volume: 0.3, pitch: 1.05 });
  fx.sound('shimmer', { at: wrapEnd, volume: 0.52, pitch: 1.2 });
}

export default defineEffect({
  id: 'light.string-wrapped-seeds',
  title: 'Glowing string wrapping spinning seeds',
  category: 'light',
  use: 'Play around a cluster of hovering seeds when a glowing string spirals around them and binds them to rest.',
  find: {
    en: [
      'glowing string wraps spinning seeds',
      'glowing string wrapping spinning seeds',
      'spinning seeds bound by glowing string',
      'glowing thread wraps seeds',
      'luminous string binds seed cluster',
      'seed cocoon wrap',
    ],
    zh: ['发光细线缠绕旋转种子', '发光线环绕旋转的种子', '光绳缠绕旋转种子', '旋转种子被光丝包扎', '发光绳索捆住种子'],
  },
  events: ['spell.cast', 'checkpoint', 'spawn'],
  timing: 'once',
  duration: DURATION,
  peakAgeSec: 0.95,
  center: [0, 0.95],
  extent: 1.7,
  extentMax: 2.05,
  elemental: true,
  kind: 'cord',
  objects: ['seeds'],
  params: {
    seeds: { default: 5, min: 3, max: 8, about: 'Number of solid seeds spinning around the cluster; rounded to a whole number.' },
    spread: { default: 0.62, min: 0.42, max: 0.88, about: 'Radius of the orbits the seeds spin along.' },
    seedSize: { default: 0.3, min: 0.2, max: 0.42, about: 'Length of each seed.' },
    spins: { default: 2.2, min: 0.6, max: 4.5, about: 'Whole revolutions the cluster makes before the string stops it.' },
    wraps: { default: 3.5, min: 2, max: 6, about: 'Number of turns the glowing string coils around the seeds.' },
    stringWidth: { default: 0.075, min: 0.045, max: 0.12, about: 'Thickness of the glowing string.' },
    wrapSpeed: { default: 1, min: 0.6, max: 1.5, about: 'How quickly the string winds around the seeds.' },
    motes: { default: 26, min: 0, max: 60, about: 'Glowing motes shed as the string wraps; 0 for none.' },
  },
  variants: {
    honeyBind: {
      about: 'Warm amber string and golden seeds wound tightly in a thick honey-coloured cocoon.',
      colors: ['#ffcf4d', '#a35a12', '#fff3c4'],
      params: { wraps: 5, stringWidth: 0.105, spins: 1.6, motes: 42 },
    },
    blueSpiral: {
      about: 'A brisk cyan string spirals twice around fast tumbling blue seeds.',
      colors: ['#54e0ff', '#1d5fa8', '#e2fbff'],
      speed: 1.12,
      params: { wraps: 2.5, spins: 4.2, stringWidth: 0.065, motes: 20 },
    },
    meadow: {
      about: 'A loose wide cluster of many small green seeds bound by a thin vine-green thread.',
      colors: ['#8ee06b', '#2f7a3a', '#e8ffd2'],
      params: { seeds: 8, spread: 0.82, seedSize: 0.22, wraps: 3, spins: 1.4, motes: 36 },
    },
    mini: {
      about: 'A little pocket cluster of four small seeds quickly bound by a short bright string.',
      scale: 0.66,
      params: { seeds: 4, spread: 0.5, seedSize: 0.24, spins: 3, motes: 14 },
    },
    slowEmber: {
      about: 'A slow, sultry ember-red wrap that lingers over five heavy turns.',
      colors: ['#ff7a4d', '#7a1e0e', '#ffe0a8'],
      speed: 0.78,
      params: { wraps: 5.5, spins: 1.1, stringWidth: 0.1, motes: 52 },
    },
  },
  build(fx) {
    weave(fx, false);
  },
  reduced(fx) {
    weave(fx, true);
  },
});
