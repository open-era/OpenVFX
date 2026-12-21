import { clamp01, defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { replayFighter, strikeScar } from '../../shapes/arcane-replay-clones.ts';

type Param = 'copies' | 'lag' | 'spacing' | 'height' | 'reach' | 'trailWidth' | 'ghost' | 'sparks';

/** Seconds one copy's replay of the combo lasts (its layer length). */
const COMBO = 0.95;
/** Seconds the whole effect runs: the copies' whole replay is fitted into it. */
const DURATION = 1.68;
/** Local time fractions of one copy's combo. */
const P1_START = 0.06;
const P1_END = 0.36;
const P2_START = 0.60;
const P2_END = 0.78;
/** Path positions of the two strokes inside a copy's stroke trail ribbon. */
const S1 = 0.50;
const S2 = 0.56;

/** Swing angle of the striking arm at local time u: wind-up held, cut down, recover, forward lunge, settle. */
function swingAt(u: number): number {
  if (u <= P1_START) return -1;
  if (u < P1_END) return -1 + 2 * ease.outCubic((u - P1_START) / (P1_END - P1_START));
  if (u <= 0.50) return 1;
  if (u < P2_START) return 1 - 1.55 * ease.smooth((u - 0.50) / (P2_START - 0.50));
  if (u < P2_END) return -0.55 + 1.50 * ease.outCubic((u - P2_START) / (P2_END - P2_START));
  return 0.95 - 0.70 * ease.smooth((u - P2_END) / (1 - P2_END));
}

/** Forward lunge at local time u (0..1): steps into the second stroke, then settles back. */
function lungeAt(u: number): number {
  if (u <= 0.56) return 0;
  if (u < P2_END) return ease.outCubic((u - 0.56) / (P2_END - 0.56));
  if (u <= 0.88) return 1;
  return 1 - ease.smooth((u - 0.88) / 0.12);
}

/** Blade tip in the fighter's quad coordinates (matches replayFighter's GLSL). */
function tipUv(sw: number, ln: number, blade: number): [number, number] {
  const lean = 0.12 * ln;
  const shx = lean + 0.08;
  const shy = 0.24 - 0.02;
  const ang = 0.60 - 1.55 * sw;
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  const ex = shx + 0.18 * dx;
  const ey = shy + 0.18 * dy;
  const bl = 0.46 * Math.max(0.3, Math.min(1.4, blade));
  return [ex + bl * dx, ey + bl * dy];
}

interface Burst {
  t: number;
  x: number;
  y: number;
  z: number;
  power: number;
  dirX: number;
}

interface Spark {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  kind: number;
}

interface SimState {
  parts: Spark[];
  next: number;
}

/** Shared builder; reduced motion uses the same picture with the core's calmer motion and thinner sparks. */
function make(fx: Fx<Param>): void {
  const { copies, lag, spacing, height, reach, trailWidth, ghost, sparks } = fx.p;
  const n = Math.max(1, Math.min(4, Math.round(copies)));
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const thick = pix ? 1.7 : flat ? 1.4 : 1;
  const s = 1.05 * height * Math.sqrt(fx.intensity);
  const posY = 0.80 * s;
  const tw = trailWidth * thick * clamp01(0.94 + 0.06 * Math.sqrt(fx.intensity));
  const sparksN = Math.max(0, Math.round(sparks));
  // Fit the whole replay (last spark's life included) into the effect's duration: at the longest lag and most copies
  // it plays slightly faster instead of running past the end.
  const rawSpan = (n - 1) * lag + P2_END * COMBO + 0.42;
  const tScale = Math.min(1, (DURATION - 0.02) / Math.max(0.5, rawSpan));
  const comboDur = COMBO * tScale;

  // Per-copy placement, pose and mark jitter from the play seed, so two plays never share one picture.
  const jitter: { x: number; s: number; pose: number; tilt: number; size: number; w: number }[] = [];
  for (let i = 0; i < n; i += 1) {
    jitter.push({
      x: fx.rand.range(-0.08, 0.08),
      s: fx.rand.range(0.94, 1.06),
      pose: fx.rand.range(-0.09, 0.09),
      tilt: fx.rand.range(-0.16, 0.16),
      size: fx.rand.range(0.94, 1.06),
      w: fx.rand.range(0.92, 1.08),
    });
  }

  const clonePos = (i: number): { xc: number; sc: number } => {
    const j = jitter[i] as { x: number; s: number };
    return { xc: (i - (n - 1) / 2) * spacing + j.x, sc: s * j.s };
  };

  // ---- replaying copies, each on the same two-beat combo, starting `lag` seconds after the one before it
  for (let i = 0; i < n; i += 1) {
    const { xc, sc } = clonePos(i);
    const j = jitter[i] as { pose: number; s: number; w: number; tilt: number };
    const start = i * lag * tScale;
    const py = 0.80 * sc;
    // Shape curves
    const sizeCurve = keys([0, 0.45], [0.055, 1.0], [0.90, 1.0], [1, 0]);
    const alphaCurve = keys([0, 0], [0.055, 1], [0.90, 1], [1, 0]);
    const bodyCurve = keys([0, 0.2], [0.055, 1], [0.93, 1], [1, 0]);
    fx.shape(replayFighter, {
      name: 'clones',
      at: start,
      dur: comboDur,
      pos: [xc, py],
      size: (u) => sc * sizeCurve(u),
      color: 'primary',
      color2: 'core',
      color3: 'secondary',
      glow: 0.55,
      alpha: alphaCurve,
      p: {
        swing: (u) => swingAt(u) + j.pose,
        lunge: (u) => lungeAt(u),
        body: (u) => ghost * bodyCurve(u),
        rim: 0.045,
        blade: reach,
      },
    });

    // ---- the stroke trail: one ribbon riding the blade tip through both strokes of the combo
    const pts: [number, number, number][] = [];
    const N1 = 16;
    for (let k = 0; k <= N1; k += 1) {
      const t = k / N1;
      const p = lerp(P1_START, P1_END, t);
      const tip = tipUv(swingAt(p) + j.pose, lungeAt(p), reach);
      pts.push([S1 * t, xc + sc * tip[0], py + sc * tip[1]]);
    }
    const end1 = pts[pts.length - 1] as [number, number, number];
    const startTip = tipUv(swingAt(P2_START) + j.pose, lungeAt(P2_START), reach);
    const start2: [number, number, number] = [S2, xc + sc * startTip[0], py + sc * startTip[1]];
    for (let k = 1; k <= 3; k += 1) {
      const f = k / 4;
      pts.push([lerp(S1, S2, f), lerp(end1[1], start2[1], f), lerp(end1[2], start2[2], f)]);
    }
    pts.push(start2);
    const N2 = 14;
    for (let k = 1; k <= N2; k += 1) {
      const t = k / N2;
      const p = lerp(P2_START, P2_END, t);
      const tip = tipUv(swingAt(p) + j.pose, lungeAt(p), reach);
      pts.push([lerp(S2, 1, t), xc + sc * tip[0], py + sc * tip[1]]);
    }
    const path = (sv: number): Vec2 => {
      if (sv <= (pts[0] as [number, number, number])[0]) {
        const a = pts[0] as [number, number, number];
        return [a[1], a[2]];
      }
      for (let k = 1; k < pts.length; k += 1) {
        const a = pts[k - 1] as [number, number, number];
        const b = pts[k] as [number, number, number];
        if (sv <= b[0]) {
          const f = (sv - a[0]) / Math.max(1e-6, b[0] - a[0]);
          return [lerp(a[1], b[1], f), lerp(a[2], b[2], f)];
        }
      }
      const z = pts[pts.length - 1] as [number, number, number];
      return [z[1], z[2]];
    };
    const head = (u: number): number => {
      if (u <= P1_START) return 0;
      if (u < P1_END) return S1 * ((u - P1_START) / (P1_END - P1_START));
      if (u <= P2_START) return S1;
      if (u < P2_END) return S2 + (1 - S2) * ((u - P2_START) / (P2_END - P2_START));
      return 1;
    };
    const tail = (u: number): number => {
      if (u <= P1_START + 0.10) return 0;
      if (u < P1_END + 0.10) return S1 * ((u - (P1_START + 0.10)) / (P1_END - P1_START));
      if (u <= P2_START) return S1;
      if (u < P2_END + 0.12) return S2 + (1 - S2) * ((u - P2_START) / (P2_END - P2_START + 0.12));
      return 1;
    };
    const w = tw * j.w;
    const width = keys(
      [0, 0], [P1_START, 0], [P1_START + 0.035, w * 0.85], [0.20, w], [P1_END, w * 0.9],
      [0.445, w * 0.55], [0.50, 0], [0.59, 0], [P2_START, 0], [P2_START + 0.03, w * 0.9],
      [0.72, w], [P2_END, w * 0.85], [0.88, w * 0.5], [0.95, 0], [1, 0],
    );
    fx.ribbon({
      name: 'trails',
      at: start,
      dur: comboDur,
      path,
      head,
      tail,
      width,
      color: ['accent', 'accent', 'secondary', 'primary', 'core'],
      alpha: 1,
      glow: 0.8,
      segments: 26,
    });

    // ---- floor strike mark: two scuffed pulses, one at each hit of the combo, lying on the ground in front
    const markX = xc + sc * (0.34 + 0.24 * reach);
    const markSize = (0.64 + 0.07 * reach + 0.06 * (height - 1)) * jitter[i]!.size;
    const markAt = start + 0.26 * comboDur;
    fx.shape(strikeScar, {
      name: 'strikes',
      space: 'ground',
      at: markAt,
      dur: 0.62 * tScale,
      pos: [markX, 0],
      rot: j.tilt,
      size: (u) => markSize * keys([0, 0.34], [0.16, 0.78], [0.42, 1.0], [0.52, 0.44], [0.60, 0.46], [0.80, 1.0], [1, 0.5])(u),
      color: 'accent',
      color2: 'primary',
      color3: 'core',
      glow: 0.35,
      alpha: keys([0, 0], [0.05, 0.95], [0.42, 0.8], [0.52, 0.1], [0.60, 0.1], [0.66, 0.95], [0.92, 0.8], [1, 0]),
      p: {
        radius: keys([0, 0.18], [0.16, 0.56], [0.42, 0.78], [0.52, 0.16], [0.60, 0.18], [0.80, 0.78], [1, 0.84]),
        width: keys([0, 0.20], [0.20, 0.17], [0.42, 0.07], [0.52, 0.20], [0.66, 0.18], [0.80, 0.08], [1, 0.03]),
        cut: keys([0, 0], [0.06, 1], [0.38, 1], [0.47, 0], [0.60, 0], [0.66, 1], [0.90, 1], [1, 0]),
        bloom: 1,
      },
    });
  }

  // ---- sparks thrown off by every strike, in 3D from the blade tip (sim marks carry z depth)
  const bursts: Burst[] = [];
  for (let i = 0; i < n; i += 1) {
    const { xc, sc } = clonePos(i);
    const j = jitter[i] as { pose: number };
    const start = i * lag * tScale;
    const py = 0.80 * sc;
    const hits: [number, number, number][] = [[P1_END, 0.9, 0.9], [P2_END, 1.0, 1.2]];
    for (const [pu, power, dirX] of hits) {
      const tip = tipUv(swingAt(pu) + j.pose, lungeAt(pu), reach);
      bursts.push({ t: start + pu * comboDur, x: xc + sc * tip[0], y: Math.max(0.1, py + sc * tip[1]), z: 0.04 * (i - (n - 1) / 2), power, dirX });
    }
  }
  bursts.sort((a, b) => a.t - b.t);

  fx.sim<SimState>({
    name: 'sparks',
    space: 'view',
    init: () => ({ parts: [], next: 0 }),
    step(state, dt, t, rng, io) {
      while (state.next < bursts.length && (bursts[state.next] as Burst).t <= t + 1e-6) {
        const ev = bursts[state.next] as Burst;
        state.next += 1;
        if (!io.stopped) {
          const count = Math.round(sparksN * (0.55 + 0.45 * Math.min(1.8, io.intensity)) * io.density);
          for (let k = 0; k < count; k += 1) {
            const a = rng.angle();
            const sp = rng.range(0.9, 2.6) * ev.power;
            state.parts.push({
              x: ev.x + rng.range(-0.07, 0.07),
              y: ev.y + rng.range(-0.05, 0.05),
              z: ev.z + rng.range(-0.06, 0.06),
              vx: Math.cos(a) * sp * 0.6 + ev.dirX * sp * 0.45,
              vy: rng.range(1.2, 3.0) + 0.35,
              vz: Math.sin(a) * sp * 0.75,
              age: 0,
              life: rng.range(0.22, 0.42) * tScale,
              size: rng.range(0.045, 0.085),
              kind: rng.int(3),
            });
          }
        }
      }
      const g = 7.5 * io.gravity;
      const drag = Math.exp(-2.4 * dt);
      for (const p of state.parts) {
        p.age += dt;
        p.vy -= g * dt;
        p.vx += io.wind * dt;
        p.vx *= drag;
        p.vy *= drag;
        p.vz *= drag;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (io.floor && p.y < io.floor.y + 0.02 && p.vy < 0) {
          p.y = io.floor.y + 0.02;
          p.vy = -p.vy * io.floor.bounce;
          p.vx *= Math.max(0, 1 - io.floor.friction);
          p.vz *= 0.5;
        }
      }
      if (state.parts.length > 0) state.parts = state.parts.filter((p) => p.age < p.life);
    },
    draw(state, pen) {
      for (const p of state.parts) {
        const u = Math.min(1, p.age / p.life);
        const size = p.size * (1 - u * u);
        if (size >= 0.008) {
          const speed = Math.hypot(p.vx, p.vy);
          const rot = speed > 0.15 ? Math.atan2(p.vy, p.vx) : 0;
          const color: Role = p.kind === 0 ? 'core' : p.kind === 1 ? 'accent' : 'secondary';
          pen.mark({
            x: p.x,
            y: p.y,
            z: p.z,
            size,
            aspect: p.kind === 0 ? 2.8 : 2.0,
            rot,
            sprite: 'spark',
            color,
            alpha: Math.min(1, (1 - u) * 3.5),
            glow: 1,
            rand: p.kind / 3,
          });
        }
      }
    },
  });

  // ---- a low light pulsing with the clones' strikes
  fx.light({
    name: 'strikes',
    color: 'primary',
    pos: [0.35, 0.85],
    radius: 2.4 + 0.8 * reach,
    intensity: (u) => {
      const t = u * DURATION;
      let v = 0;
      for (const ev of bursts) {
        const dt = t - ev.t;
        if (dt >= 0 && dt < 0.45) {
          const k = 1 - dt / 0.45;
          v = Math.max(v, k * k * ev.power);
        }
      }
      return soft ? v * 0.9 : v * 0.5;
    },
  });

  // ---- sound and feel for the first strike, then each copy's own slashes a beat later
  fx.feel({ at: P1_END * comboDur, shake: 0.16, hitstop: 16, zoom: 0.012 });
  fx.sound('whoosh', { volume: 0.32, pitch: 0.95 });
  for (let i = 0; i < n; i += 1) {
    const start = i * lag * tScale;
    fx.sound('slash', { at: start + P1_END * comboDur - 0.03, volume: 0.46, pitch: 1.02 + 0.04 * i });
    fx.sound('slash', { at: start + P2_END * comboDur - 0.02, volume: 0.34, pitch: 1.2 + 0.04 * i });
  }
}

export default defineEffect<Param>({
  id: 'arcane.replay-clones',
  title: 'Replay clones',
  category: 'arcane',
  use: 'Play at the fighter\'s feet when they summon ghost copies: glowing clones stand in a row and each replays the same two-stroke slash combo a beat later, scuffing the floor where the delayed strikes land.',
  find: {
    en: [
      'glowing clones replaying old attacks', 'clones replaying combos', 'delayed strike clones', 'phantom doubles',
      'ghost copies replay attack', 'echo clones', 'afterimage clones', 'glowing doubles', 'clone combo replay',
    ],
    zh: ['发光分身', '分身回放', '重演攻击', '残影分身', '幻影连击', '延迟分身', '复制体连击'],
  },
  events: ['attack.slash', 'attack.melee'],
  timing: 'once',
  duration: DURATION,
  extent: 2.2,
  center: [0.5, 0.9],
  extentMax: 3.6,
  elemental: true,
  kind: 'echo',
  objects: [],
  params: {
    copies: { default: 3, min: 1, max: 4, about: 'How many glowing copies replay the combo, rounded to a whole number; 1 for a single echo.' },
    lag: { default: 0.26, min: 0.12, max: 0.36, about: 'Seconds each copy starts its replay after the one before it.' },
    spacing: { default: 1.12, min: 0.8, max: 1.5, about: 'Distance in units between neighbouring copies.' },
    height: { default: 1, min: 0.8, max: 1.2, about: 'Height of each glowing fighter in units.' },
    reach: { default: 1, min: 0.75, max: 1.25, about: 'Length of the blade and how far each stroke reaches.' },
    trailWidth: { default: 0.15, min: 0.08, max: 0.22, about: 'Thickness of the glowing stroke trails.' },
    ghost: { default: 0.82, min: 0.35, max: 1, about: 'How solid each copy is: 1 a full glowing body, lower for hollow outlines.' },
    sparks: { default: 12, min: 0, max: 24, about: 'Sparks thrown off by each strike; 0 for none.' },
  },
  variants: {
    twin: {
      about: 'Two tall violet copies with a long gap between their replays, for a boss double.',
      colors: ['#a77bff', '#4b1dff', '#ffd36b', '#f4ecff'],
      params: { copies: 2, lag: 0.34, spacing: 1.42, height: 1.16, reach: 1.2, trailWidth: 0.16, sparks: 12 },
    },
    volley: {
      about: 'Four small copies packed close and striking in quick succession.',
      params: { copies: 4, lag: 0.13, spacing: 0.88, height: 0.88, reach: 0.86, trailWidth: 0.09, sparks: 16 },
    },
    phantom: {
      about: 'Hollow cyan outlines with heavy slow trails and no sparks.',
      colors: ['#8ff6e6', '#1f7fff', '#ff7ad9', '#ffffff'],
      params: { ghost: 0.35, sparks: 0, lag: 0.32, height: 1.08, trailWidth: 0.18, reach: 1.1 },
    },
  },
  build(fx) {
    make(fx);
  },
});
