import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';

type Params = 'turns' | 'spacing' | 'width' | 'bend' | 'bulge' | 'pulseLength' | 'beats' | 'breath';

interface CoilGeom {
  turns: number;
  pitch: number;
  halfPitch: number;
  end: number;
  bend: number;
  radius: number;
  base: number;
  yShift: number;
  top: number;
  arc: number;
  total: number;
  scale: number;
  depth: number;
}

// Evaluate one point and in-plane outward normal along the helical coil.
// Parameter t spans [-0.04, turns + 0.04]; negative/overflow t extends into the end fittings.
function sampleCoil(g: CoilGeom, t: number, offset: number): Vec3 {
  const { turns, pitch, halfPitch, end, bend, radius, base, yShift, top, arc, total, scale, depth } = g;
  let x: number, y: number, z = 0, nx = 0, ny = 1;
  if (t < 0) {
    x = -end + t * 2.0;
    y = base;
    nx = 0;
    ny = 1;
  } else if (t > turns) {
    x = end + (t - turns) * 2.0;
    y = base;
    nx = 0;
    ny = 1;
  } else {
    const cell = Math.min(turns - 1, Math.floor(t));
    const localT = t - cell;
    const along = localT * total;
    const cx = (cell + 0.5) * pitch - end;
    if (along < arc) {
      const a = along / radius;
      const sa = Math.sin(a), ca = Math.cos(a);
      x = cx - halfPitch + radius * sa;
      y = base + radius - radius * ca;
      nx = sa;
      ny = -ca;
    } else if (along <= arc + 2 * top) {
      const ang = along - arc - top;
      const sa = Math.sin(ang), ca = Math.cos(ang);
      x = cx - sa;
      y = ca;
      nx = -sa;
      ny = ca;
    } else {
      const a = (total - along) / radius;
      const sa = Math.sin(a), ca = Math.cos(a);
      x = cx + halfPitch - radius * sa;
      y = base + radius - radius * ca;
      nx = -sa;
      ny = -ca;
    }
    // Outgoing leg passes in front of incoming leg with smooth C1 return to z = 0 between turns.
    z = -depth * Math.sin(TAU * localT) * Math.sin(Math.PI * localT);
  }
  return [(x + nx * offset) * scale, (y + yShift + ny * offset) * scale, z * scale];
}

function couplingGeometry(w: number) {
  const body = 1.16 * w;
  const rib = 1.45 * w;
  const profile: Vec2[] = [
    [0, -0.23],
    [rib, -0.23],
    [rib, -0.14],
    [body, -0.135],
    [body, -0.06],
    [rib, -0.055],
    [rib, -0.015],
    [body, -0.01],
    [body, 0.135],
    [rib, 0.14],
    [rib, 0.23],
    [0, 0.23],
  ];
  return { kind: 'lathe' as const, profile, segments: 10 };
}

function coil(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const turns = Math.round(p.turns);
  const beats = Math.round(p.beats);
  const offset = fx.rand.next();
  const pitch = p.spacing;
  const halfPitch = 0.5 * pitch;
  const end = halfPitch * turns;
  const bend = p.bend;
  const radius = 1 + halfPitch / Math.sin(bend);
  const base = (radius - 1) * Math.cos(bend) - radius;
  const top = Math.PI - bend;
  const arc = radius * bend;
  const total = 2 * (top + arc);
  const scale = 0.54 * Math.sqrt(fx.intensity);
  const g: CoilGeom = {
    turns, pitch, halfPitch, end, bend, radius, base,
    // Rest the outer flange of both couplings flush on y = 0 (fx.mesh grounds the effect in 3D).
    yShift: -base + 1.45 * p.width, top, arc, total, scale, depth: 0.88,
  };
  const pulseWave = (u: number): number => Math.sin(TAU * (u * (calm ? 1 : beats) + offset));
  const bore = (u: number): number => p.width * (1 + p.breath * pulseWave(u) * (calm ? 0.18 : 1));
  const phaseAt = (u: number): number => offset + (calm ? 0 : beats * u);
  const surge = p.bulge * (calm ? 0.45 : 1);
  const closeSize = keys([0, 1], [0.12, 0.96], [0.48, 0.29], [0.7, 0], [1, 0]);
  const closeSpec = { size: closeSize, alpha: closeSize };
  const hoseSegs = Math.min(72, turns * 18);
  const tStart = -0.04;
  const tEnd = turns + 0.04;
  const tOf = (s: number): number => tStart + s * (tEnd - tStart);
  const glassAlpha = fx.look.solid > 0 ? 0.58 : 0.3;
  const taperFlat = (): number => 1;

  // Translucent glass body drawn first so liquid slugs appear inside the clear tubing.
  fx.ribbon({
    name: 'hose', dur: 4, segments: hoseSegs, color: 'secondary', glow: 0,
    alpha: glassAlpha, width: u => 2.04 * bore(u) * scale, taper: taperFlat,
    path: s => sampleCoil(g, tOf(s), 0),
    close: closeSpec,
  });

  // Up to four fluid slugs travel through the helical path simultaneously.
  const slugCap = 4;
  const slugSpan = (k: number, u: number): [number, number] => {
    const ph = phaseAt(u);
    const lo = (k + ph - p.pulseLength) / 0.75;
    const hi = (k + ph + p.pulseLength) / 0.75;
    const t0 = Math.max(-0.02, Math.min(turns + 0.02, lo));
    const t1 = Math.max(-0.02, Math.min(turns + 0.02, hi));
    return [t0, t1];
  };
  for (let slot = 0; slot < slugCap; slot++) {
    fx.ribbon({
      name: 'pulse', dur: 4, segments: 14, glow: 0.16,
      color: ['primary', 'accent', 'core', 'accent', 'primary'],
      taper: s => Math.sqrt(Math.max(0, 4 * s * (1 - s))),
      width: u => {
        const k = Math.floor(-phaseAt(u) - p.pulseLength) + 1 + slot;
        const [t0, t1] = slugSpan(k, u);
        if (t1 - t0 < 0.005) return 0;
        const mid = 0.5 * (t0 + t1);
        const swell = 1 + surge * Math.max(0, 1 - Math.abs(mid * 0.75 - phaseAt(u) - k) / p.pulseLength);
        return 1.18 * bore(u) * swell * scale;
      },
      path: (s, u) => {
        const k = Math.floor(-phaseAt(u) - p.pulseLength) + 1 + slot;
        const [t0, t1] = slugSpan(k, u);
        if (t1 - t0 < 0.005) return sampleCoil(g, 0, 0);
        return sampleCoil(g, t0 + s * (t1 - t0), 0);
      },
      close: closeSpec,
    });
  }

  // Outer wall, inner wall and glossy highlight rails wrap over the fluid slugs.
  fx.ribbon({
    name: 'hose', dur: 4, segments: hoseSegs, color: 'primary', glow: 0,
    alpha: 0.96, width: u => 0.42 * bore(u) * scale, taper: taperFlat,
    path: (s, u) => sampleCoil(g, tOf(s), 0.84 * bore(u)),
    close: closeSpec,
  });
  fx.ribbon({
    name: 'hose', dur: 4, segments: hoseSegs, color: 'primary', glow: 0,
    alpha: 0.96, width: u => 0.42 * bore(u) * scale, taper: taperFlat,
    path: (s, u) => sampleCoil(g, tOf(s), -0.84 * bore(u)),
    close: closeSpec,
  });
  fx.ribbon({
    name: 'hose', dur: 4, segments: hoseSegs, color: 'core', glow: 0.06,
    alpha: 0.9, width: u => 0.24 * bore(u) * scale, taper: taperFlat,
    path: (s, u) => sampleCoil(g, tOf(s), 0.56 * bore(u)),
    close: closeSpec,
  });

  // Left and right cylindrical ferrules with two flanges and a centre crimp rib.
  const ferrule = couplingGeometry(p.width);
  const fitY = (base + g.yShift) * scale;
  const fitX = (end + 0.28) * scale;
  for (const side of [-1, 1] as const) {
    fx.mesh({
      name: 'couplings', dur: 4, geometry: ferrule, variation: 0,
      pos: [side * fitX, 0, fitY], tilt: side * Math.PI / 2,
      size: u => scale * (1 + p.breath * pulseWave(u) * (calm ? 0.18 : 1)),
      color: 'primary', color2: 'secondary', color3: 'core',
      rim: 0.55, emissive: 0.05, fallback: 'none',
      close: closeSpec,
    });
  }
  fx.sound('rain', { loop: true, volume: 0.09, pitch: 0.72 });
}

export default defineEffect({
  id: 'ambient.clear-hose-loops',
  title: 'Pulsing clear hose loops',
  category: 'ambient',
  use: 'Center the coils on a pump or healing station to show fluid moving through clear tubing.',
  find: {
    en: ['clear hose loops gently pulsing', 'coiled transparent tubing', 'coolant pump pressure wave', 'fluid moving through a hose'],
    zh: ['轻轻脉动的透明软管圈', '盘绕的透明输液管', '冷却液脉冲', '软管中的液流'],
  },
  events: ['buff.regen'],
  timing: 'loop', duration: 4, release: 0.55,
  extent: 2.5, extentMax: 3.65,
  kind: 'pathpulse', objects: ['hose', 'couplings'], elemental: true,
  params: {
    turns: { default: 3, min: 2, max: 4, about: 'Number of complete loops between the two fittings.' },
    spacing: { default: 2.65, min: 2.5, max: 3, about: 'Distance between neighboring turns in bend radii.' },
    width: { default: 0.17, min: 0.12, max: 0.22, about: 'Resting tube radius relative to a loop.' },
    bend: { default: 0.94, min: 0.67, max: 1.2, about: 'Angle of the crossover where each loop folds back.' },
    bulge: { default: 0.26, min: 0.08, max: 0.53, about: 'Extra width pushed out by a passing pressure front.' },
    pulseLength: { default: 0.22, min: 0.12, max: 0.36, about: 'Length of the liquid slug as a share of the space between beats on each side.' },
    beats: { default: 2, min: 1, max: 3, about: 'Pump strokes in each four-second cycle.' },
    breath: { default: 0.11, min: 0.03, max: 0.22, about: 'How strongly the whole line expands with each stroke.' },
  },
  variants: {
    coolant: { about: 'Four slender blue coils for a slowly circulating cooling system.', colors: ['#54caff', '#2056a4', '#57ffe8'], params: { turns: 4, width: 0.13, beats: 1 } },
    infusion: { about: 'Two tall loops carry short pink doses into a healing pod.', colors: ['#fa99af', '#8c416d', '#ff4260'], params: { turns: 2, bend: 1.18, pulseLength: 0.13 } },
    overdrive: { about: 'A thick amber line swells rapidly when a pump works overtime.', colors: ['#f7aa38', '#9a4020', '#ffe577'], params: { beats: 3, width: 0.21, bulge: 0.48, breath: 0.2 } },
    airPocket: { about: 'A pale bubble pushes the walls of a blue pipe outward as it travels through the bends.', colors: ['#3da5d8', '#112c63', '#75e5ef'], scale: 1.32, glow: 0.1, params: { turns: 2, spacing: 2.5, bend: 0.7, width: 0.22, bulge: 0.53, pulseLength: 0.12, beats: 1, breath: 0.03 } },
    iceFlakes: { about: 'Short white ice flakes sweep quickly through clear, steady-walled tubing.', colors: ['#8fd4f2', '#2f5f82', '#ffffff', '#bfefff'], speed: 1.35, scale: 1.05, glow: 0.3, params: { turns: 4, spacing: 2.5, width: 0.17, bend: 1.05, bulge: 0.08, pulseLength: 0.12, beats: 3, breath: 0.03 }, parts: { hose: { colors: ['#4e93b8', '#21496b', '#9fdcf5'], saturation: 0.8, opacity: 0.75 }, pulse: { speed: 2.4, brightness: 1.2 } } },
    concretePump: { about: 'A thick grey pump hose swells visibly as a slow, heavy pressure wave pushes concrete through its run.', colors: ['#9d9d97', '#4a4a48', '#d9d5c9', '#f2efe7'], speed: 0.8, scale: 1.18, glow: 0.05, saturation: 0.85, params: { turns: 3, spacing: 2.5, width: 0.22, bulge: 0.53, pulseLength: 0.34, beats: 1, breath: 0.22 } },
  },
  build(fx) { coil(fx, false); },
  reduced(fx) { coil(fx, true); },
});
