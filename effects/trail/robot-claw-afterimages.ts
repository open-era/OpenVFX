import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';

type Controls = 'copies' | 'size' | 'travel' | 'drop' | 'swing' | 'linger' | 'trail' | 'sparks';

/** Total effect length: the stroke sweeps, echoes fade behind it and the last sparks die out. */
const DURATION = 1.0;

/**
 * The claw is one chunky vertical pincer plate built from a flat outline (palm block and two curved jaws
 * with an open V mouth) plus a revolved wrist drum behind it. Local axes: X forward along the arm, Y
 * thickness (sideways), Z up. On the stroke the mouth tip keeps away = RATIO * height so the 2D projection
 * of the ground-space solid claws and the spatial trail ribbon coincide.
 */
const JAW_OUTLINE: readonly Vec2[] = [
  [-0.46, -0.16], [-0.46, 0.16], [-0.08, 0.18], [0.04, 0.36], [0.22, 0.47], [0.46, 0.50],
  [0.68, 0.46], [0.86, 0.38], [0.96, 0.28], [0.86, 0.26], [0.68, 0.32], [0.48, 0.34],
  [0.28, 0.28], [0.12, 0.16], [0.02, 0.00], [0.12, -0.16], [0.28, -0.28], [0.48, -0.34],
  [0.68, -0.32], [0.86, -0.26], [0.96, -0.28], [0.86, -0.38], [0.68, -0.46], [0.46, -0.50],
  [0.22, -0.47], [0.04, -0.36], [-0.08, -0.18],
];

const JAWS = { kind: 'extrude', outline: JAW_OUTLINE, depth: 0.32, bevel: 0.03 } as const;
const DRUM = {
  kind: 'lathe',
  profile: [[0.17, 0], [0.21, 0.10], [0.20, 0.34], [0.14, 0.44]],
  segments: 10,
} as const;

/** Local point of the mouth centre near the pincer tips (the point the motion trail follows). */
const TRACK = 0.84;
/** Wrist drum local offset behind the pincer origin and half its height. */
const DRUM_X = 0.40;
const DRUM_H = 0.22;
/** away = RATIO * height keeps the 2D projection of the ground-space solid and the spatial trail aligned. */
const RATIO = 0.268;

interface Spark {
  born: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  size: number;
  rot: number;
  spin: number;
  tone: number;
}

interface SparkState {
  list: Spark[];
  acc: number;
}

function assemble(fx: Fx<Controls>, calm: boolean): void {
  const { copies, size, travel, drop, swing, linger, trail, sparks } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const S = size * k * (calm ? 0.94 : 1);
  const travelD = travel * k * (calm ? 0.55 : 1);
  const dropD = drop * k * (calm ? 0.45 : 1);
  const T = Math.min(0.72, Math.max(0.2, swing * (calm ? 1.15 : 1)));
  const count = calm ? Math.min(2, Math.max(1, Math.round(copies))) : Math.max(2, Math.round(copies));
  const H0 = (1.04 + fx.rand.range(-0.05, 0.05)) * k;
  const lean = fx.rand.range(-0.18, 0.18);
  const Px = -3.0 * k;
  const Py = RATIO * H0 + (1.35 + lean) * k;
  const G = 2 * dropD / (T * T);
  const bandW = trail * k * (calm ? 1.1 : 1);

  const R = (u: number): number => 0.55 * k - travelD / 2 + travelD * ease.smooth(clamp01(u));
  const zAt = (u: number): number => H0 - dropD * clamp01(u) * clamp01(u);

  /** Claw origin and yaw at stroke fraction u from the straight tip path T(u) = (right, RATIO * height). */
  const solve = (u: number): { th: number; r: number; cx: number; cy: number; pz: number } => {
    const uu = clamp01(u);
    const rz = zAt(uu);
    const tx = R(uu);
    const ty = RATIO * rz;
    let th = -0.35;
    for (let i = 0; i < 4; i++) {
      const cx = tx - S * TRACK * Math.cos(th);
      const cy = ty - S * TRACK * Math.sin(th);
      th = Math.atan2(cy - Py, cx - Px);
    }
    const cx = tx - S * TRACK * Math.cos(th);
    const cy = ty - S * TRACK * Math.sin(th);
    const r = Math.hypot(cx - Px, cy - Py);
    return { th, r, cx, cy, pz: rz };
  };

  // Flat themes have no see-through paint: what ends shrinks away instead of fading by alpha.
  const heroFade = (u: number): number => flat ? 1 : 1 - ease.smooth(clamp01((u - 0.74) / 0.26));
  const heroSize = (u: number): number => flat ? S * (1 - ease.smooth(clamp01((u - 0.74) / 0.26))) : S;
  const echoFade = (u: number): number => flat ? 1 : Math.pow(1 - u, 1.5) * 0.86;
  const echoSize = (u: number): number => flat ? S * Math.pow(1 - u, 0.85) : S;

  // Motion trail: a broad glowing band along the mouth of the pincer tips, and a thin bright edge above it.
  const tipPath = (s: number): readonly [number, number, number] => {
    const q = solve(s);
    return [
      q.cx + S * TRACK * Math.cos(q.th),
      q.pz,
      -(q.cy + S * TRACK * Math.sin(q.th)),
    ];
  };
  const edgePath = (s: number): readonly [number, number, number] => {
    const q = solve(s);
    const lx = TRACK + 0.04;
    return [
      q.cx + S * lx * Math.cos(q.th),
      q.pz + S * 0.16,
      -(q.cy + S * lx * Math.sin(q.th)),
    ];
  };
  const headAt = (u: number): number => clamp01((u * DURATION) / T);
  const tailAt = (u: number): number => {
    const t = u * DURATION;
    return clamp01((t - T - 0.05) / (0.9 - T - 0.05));
  };
  const grow = (u: number): number => ease.smooth(clamp01((u * DURATION) / 0.05));

  fx.ribbon({
    name: 'trail', dur: DURATION, segments: 26, head: headAt, tail: tailAt,
    path: tipPath, width: u => bandW * grow(u),
    taper: s => Math.pow(s, 0.55),
    color: ['secondary', 'accent', 'primary', 'core'], glow: 0.5,
  });
  fx.ribbon({
    name: 'trail', dur: DURATION, segments: 26, head: headAt, tail: tailAt,
    path: edgePath, width: u => bandW * 0.38 * grow(u),
    taper: s => Math.pow(s, 0.62),
    color: ['accent', 'primary', 'core'], glow: 0.72,
  });

  // Fading copies exposed along the stroke as the main claw passes each pose.
  for (let i = 0; i < count; i++) {
    const ui = (i + 1) / (count + 1);
    const q = solve(ui);
    const ti = ui * T;
    const life = Math.max(0.08, Math.min(linger, DURATION - ti - 0.02));
    const even = i % 2 === 0;
    fx.mesh({
      name: 'claw', geometry: JAWS, size: u => echoSize(u), at: ti, dur: life,
      pos: [q.cx, q.cy, q.pz], rot: q.th,
      lift: 0, gravity: 0, drag: 0, spin: 0, variation: 0,
      color: even ? 'accent' : 'secondary', color2: even ? 'secondary' : 'accent', color3: 'primary',
      rim: 0.42, emissive: 0.06, alpha: echoFade, fallback: 'none',
    });
    fx.mesh({
      name: 'claw', geometry: DRUM, size: u => echoSize(u), at: ti, dur: life,
      pos: [
        q.cx - DRUM_X * S * Math.cos(q.th),
        q.cy - DRUM_X * S * Math.sin(q.th),
        q.pz - DRUM_H * S,
      ],
      rot: q.th,
      lift: 0, gravity: 0, drag: 0, spin: 0, variation: 0,
      color: even ? 'secondary' : 'accent', color2: even ? 'accent' : 'secondary', color3: 'primary',
      rim: 0.38, emissive: 0.04, alpha: echoFade, fallback: 'none',
    });
  }

  // Hero claw: the solid pincer plate and the wrist drum sweep the stroke along the arc.
  fx.mesh({
    name: 'claw', geometry: JAWS, size: u => heroSize(u), dur: T, at: 0,
    pos: [Px, Py, H0], radius: u => solve(u).r, rot: u => solve(u).th,
    lift: 0, gravity: G, drag: 0, spin: 0, variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.55, emissive: 0.1, alpha: heroFade, fallback: 'none',
  });
  fx.mesh({
    name: 'claw', geometry: DRUM, size: u => heroSize(u), dur: T, at: 0,
    pos: [Px, Py, H0 - DRUM_H * S], radius: u => solve(u).r - DRUM_X * S, rot: u => solve(u).th,
    lift: 0, gravity: G, drag: 0, spin: 0, variation: 0,
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.5, emissive: 0.08, alpha: heroFade, fallback: 'none',
  });

  // Loose metal sparks flick off both pincer tips as the stroke passes, in 3D with real gravity and wind.
  const sparkTotal = Math.max(0, Math.round(sparks * (calm ? 0.35 : 1)));
  fx.sim<SparkState>({
    name: 'sparks',
    init: () => ({ list: [], acc: 0 }),
    step(s, dt, t, rng, io) {
      if (!io.stopped && t <= T + 1e-6 && sparkTotal > 0) {
        s.acc += (sparkTotal / T) * io.intensity * io.density * dt;
        while (s.acc >= 1) {
          s.acc -= 1;
          const u = clamp01(t / T);
          const q = solve(u);
          const side = rng.next() < 0.5 ? 1 : -1;
          const lx = 0.74 * S;
          const tx = q.cx + lx * Math.cos(q.th);
          const ty = q.pz + side * 0.2 * S;
          const tz = q.cy + lx * Math.sin(q.th);
          const q2 = solve(Math.min(1, u + 0.03));
          const dx = q2.cx + lx * Math.cos(q2.th) - tx;
          const dh = q2.pz - q.pz;
          const da = q2.cy + lx * Math.sin(q2.th) - tz;
          const dl = Math.hypot(dx, da, dh) || 1;
          const sp = (1.1 + rng.next() * 2.0) * k;
          s.list.push({
            born: t, x: tx, y: ty, z: -tz,
            vx: (dx / dl) * sp + (rng.next() - 0.5) * 1.8 * k,
            vy: (dh / dl) * sp + (0.3 + rng.next() * 1.3) * k,
            vz: -(da / dl) * sp + (rng.next() - 0.5) * 1.4 * k,
            life: 0.22 + rng.next() * 0.26,
            size: (0.052 + rng.next() * 0.05) * k,
            rot: rng.angle(),
            spin: (rng.next() - 0.5) * 11,
            tone: rng.next(),
          });
        }
      }
      const g = 3.6 * io.gravity;
      const damp = Math.exp(-1.1 * dt);
      let i = s.list.length;
      while (i > 0) {
        i -= 1;
        const p = s.list[i]!;
        if (t - p.born >= p.life) {
          s.list.splice(i, 1);
        } else {
          p.vy -= g * dt;
          p.vx += io.wind * dt;
          p.vx *= damp; p.vy *= damp; p.vz *= damp;
          p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
          if (io.floor && p.y < io.floor.y && p.vy < 0) {
            p.y = io.floor.y;
            p.vy = -p.vy * io.floor.bounce;
            p.vx *= io.floor.friction; p.vz *= io.floor.friction;
          }
        }
      }
    },
    draw(s, pen, t) {
      for (const p of s.list) {
        const age = t - p.born;
        const u = clamp01(age / p.life);
        if (u > 0 && u < 1) {
          const col: Role = p.tone < 0.35 ? 'core' : p.tone < 0.72 ? 'accent' : 'primary';
          pen.mark({
            x: p.x, y: p.y, z: p.z,
            size: p.size * (1 - 0.55 * u),
            aspect: 2.4 + 1.6 * (1 - u),
            rot: p.rot + p.spin * age,
            sprite: 'spark',
            color: col,
            alpha: Math.pow(1 - u, 1.2) * ease.smooth(clamp01(u / 0.08)),
            glow: 0.85,
            rand: p.tone,
          });
        }
      }
    },
  });

  fx.feel({ at: T * 0.72, shake: 0.14 });
  fx.sound('whoosh', { at: T * 0.12, volume: 0.42, pitch: 1.06 });
  fx.sound('slash', { at: T * 0.74, volume: 0.48, pitch: 0.95 });
}

export default defineEffect({
  id: 'trail.robot-claw-afterimages',
  title: 'Robot claw fading motion trail',
  category: 'trail',
  use: 'Play at a robot or turret arm as its mechanical gripper claw sweeps through a diagonal slash, leaving fading copies of the pincer and a glowing motion trail.',
  find: {
    en: ['robot claw fading motion trail', 'mechanical claw afterimages', 'robot gripper swipe trail', 'claw motion ghosts', 'mechanical pincer slash trail'],
    zh: ['机械爪残影', '机器人爪挥击拖影', '机械钳渐隐轨迹', '爪击残像'],
  },
  events: ['attack.slash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.2,
  extentMax: 2.8,
  center: [0, 0.62],
  kind: 'echo',
  objects: ['claw'],
  params: {
    copies: { default: 3, min: 2, max: 5, about: 'Number of fading claw copies left along the stroke.' },
    size: { default: 0.78, min: 0.6, max: 0.95, about: 'Overall size of the mechanical claw.' },
    travel: { default: 2.0, min: 1.4, max: 2.6, about: 'Distance the claw sweeps across, in units.' },
    drop: { default: 0.62, min: 0.25, max: 0.95, about: 'How far the stroke descends as it sweeps.' },
    swing: { default: 0.4, min: 0.28, max: 0.5, about: 'Seconds the forward stroke takes.' },
    linger: { default: 0.38, min: 0.24, max: 0.5, about: 'Seconds each fading claw copy lasts.' },
    trail: { default: 0.3, min: 0.14, max: 0.46, about: 'Width of the motion trail ribbon.' },
    sparks: { default: 20, min: 8, max: 36, about: 'Sparks shed from the pincer tips during the stroke.' },
  },
  variants: {
    industrial: {
      about: 'A heavy slow industrial pincer with deep echoes and a wide soot trail.',
      colors: ['#ff8a3d', '#5a6577', '#fff0b8'],
      params: { size: 0.9, travel: 1.8, drop: 0.82, swing: 0.5, linger: 0.48, copies: 5, trail: 0.38, sparks: 12 },
    },
    quickSnip: {
      about: 'A small fast pincer snips across with few short echoes and bright sparks.',
      colors: ['#5ff2ff', '#2b6cff', '#fff36b'],
      params: { copies: 2, size: 0.64, travel: 2.5, drop: 0.4, swing: 0.28, linger: 0.26, trail: 0.18, sparks: 32 },
    },
    ghostEcho: {
      about: 'Pale violet afterimages linger long with a faint trail and no sparks.',
      colors: ['#c9a7ff', '#7a4dff', '#ffffff'],
      parts: { sparks: { off: true } },
      params: { copies: 5, linger: 0.5, swing: 0.46, trail: 0.22, drop: 0.5 },
    },
  },
  build(fx) {
    assemble(fx, false);
  },
  reduced(fx) {
    assemble(fx, true);
  },
});
