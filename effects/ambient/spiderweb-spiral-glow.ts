import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Pen, RngLike, SimIo } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';

type Param = 'radius' | 'spokes' | 'turns' | 'silk' | 'sag' | 'wake' | 'sweep' | 'head' | 'fade' | 'dew';

const DURATION = 3;
const RELEASE = 0.8;
const TAU = Math.PI * 2;

const clamp01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);

interface Glint { s: number; z: number; size: number; role: 'accent' | 'primary' | 'core'; phase: number; }
interface Spark {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  age: number; life: number; size: number; role: 'accent' | 'core';
}
interface DewState { glints: Glint[]; sparks: Spark[]; emitted: number[]; }

function build(fx: Fx<Param>, calm: boolean): void {
  const { radius, spokes, turns, silk, sag, wake, sweep, head, fade, dew } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const R = radius * k;
  const n = Math.max(4, Math.round(spokes));
  const rowTurns = Math.max(2, Math.round(turns));
  const spin = fx.rand.angle();

  // A grounded orb web: radial anchor threads meet at the hub, and the catching spiral winds out from it.
  // Everything lies on the floor in space; the dew lights hover above it along the spiral.
  const anchors: { x: number; y: number; bow: number }[] = [];
  for (let i = 0; i < n; i++) {
    const a = spin + TAU * (i + fx.rand.range(-0.16, 0.16)) / n;
    const reach = R * fx.rand.range(0.93, 1.04);
    anchors.push({ x: Math.cos(a) * reach, y: Math.sin(a) * reach, bow: fx.rand.range(0.55, 1.15) });
  }
  const spokePoint = (i: number, s: number): [number, number] => {
    const a = anchors[i % n]!;
    const t = clamp01(s);
    const bow = 1 - 0.12 * sag * 4 * t * (1 - t) * a.bow;
    return [a.x * t * bow, a.y * t * bow];
  };
  // The catching spiral scallops inward between its knots on the spokes, deeper toward the rim.
  const spiralPoint = (s: number): [number, number] => {
    const t = clamp01(s);
    const base = R * (0.13 + 0.83 * t);
    const cell = t * rowTurns * n;
    const f = cell - Math.floor(cell);
    const dip = 4 * f * (1 - f) * sag * (0.4 + 0.6 * t);
    const r = base * (1 - dip);
    const a = spin + TAU * rowTurns * t;
    return [r * Math.cos(a), r * Math.sin(a)];
  };

  // The glow travels the spiral from hub to rim over `sweep` of the cycle, dimming outward, and is dark at
  // both ends of the cycle so the loop closes cleanly.
  const wakeS = Math.min(1, wake / rowTurns);
  const decayS = Math.min(0.42, 0.05 + 0.55 * wakeS);
  const travel = (u: number): number => ease.inOut(clamp01(u / sweep));
  const headAt = (u: number): number => (calm ? 0.13 : 0.015 + 0.955 * travel(u));
  const envAt = (u: number): number => {
    if (calm) return 0.78 + 0.14 * Math.cos(TAU * u);
    const riseIn = ease.smooth(clamp01(u / 0.055));
    const fallOut = Math.min(0.16, Math.max(0.05, 1 - sweep));
    return riseIn * (1 - ease.smooth(clamp01((u - sweep) / fallOut)));
  };
  const dimAt = (s: number): number => 1 - fade * Math.pow(clamp01(s), 1.15);
  const strength = (u: number): number => envAt(u) * (calm ? 0.92 : dimAt(headAt(u)));

  const boost = pixel ? 1.45 : flat ? 1.15 : 1;
  const silkW = silk * k * boost;
  const trailW = silkW * 3.6;
  const webClose = {
    size: keys([0, 1], [0.28, 0.94], [0.72, 0], [1, 0]),
    alpha: keys([0, 1], [0.55, 1], [0.86, 0], [1, 0]),
  };
  const pulseClose = { size: keys([0, 1], [0.3, 0.9], [0.72, 0], [1, 0]) };

  // ---- Static silk: radial anchor threads and the scalloped catching spiral, all flat on the ground.
  for (let i = 0; i < n; i++) {
    fx.ribbon({
      name: 'spokes',
      space: 'ground',
      path: (s) => spokePoint(i, s),
      segments: 3,
      width: (u) => silkW * 0.7 * (0.9 + 0.1 * Math.cos(TAU * u)),
      taper: (s) => 0.66 + 0.34 * Math.sin(Math.PI * clamp01(s)),
      color: ['secondary', 'secondary', 'primary'],
      glow: 0.28,
      close: webClose,
    });
  }
  fx.ribbon({
    name: 'silk',
    space: 'ground',
    path: (s) => spiralPoint(s),
    segments: Math.min(140, Math.max(48, rowTurns * n * 2)),
    width: (u) => silkW * (0.94 + 0.06 * Math.cos(TAU * u)),
    taper: () => 1,
    color: ['primary', 'secondary', 'secondary'],
    glow: 0.4,
    close: webClose,
  });

  // ---- The glowing wake rides the same spiral: tail dim secondary, head hot core, pinched away at the tail.
  const trailBand = (s: number, u: number): [number, number] => {
    if (calm) return spiralPoint(s);
    const h = headAt(u);
    const tail = Math.max(0, h - wakeS);
    return spiralPoint(tail + (h - tail) * s);
  };
  fx.ribbon({
    name: 'trail',
    space: 'ground',
    path: trailBand,
    segments: calm ? Math.min(96, Math.max(44, rowTurns * 16)) : 44,
    width: (u) => trailW * strength(u) * (calm ? 0.85 : 1),
    taper: (s) => Math.pow(clamp01(s), 0.85) * (0.45 + 0.55 * s),
    color: calm ? ['core', 'accent', 'primary', 'secondary'] : ['secondary', 'secondary', 'primary', 'accent', 'core'],
    glow: 0.85,
    close: webClose,
  });
  if (!flat) {
    // A wide soft halo only in soft themes, where see-through paint reads as light rather than a flat ghost.
    fx.ribbon({
      name: 'trail',
      space: 'ground',
      path: trailBand,
      segments: calm ? Math.min(72, Math.max(36, rowTurns * 12)) : 36,
      width: (u) => trailW * 2.6 * strength(u),
      alpha: 0.32,
      taper: (s) => Math.pow(clamp01(s), 1.6),
      color: calm ? ['core', 'accent', 'primary'] : ['secondary', 'primary', 'accent'],
      glow: 1,
      close: webClose,
    });
  }

  // ---- The bright pulse at the head of the wake, a disc on the floor with a soft halo in soft themes.
  const headPos = (u: number): [number, number] => spiralPoint(headAt(u));
  if (!flat) {
    fx.shape(glow, {
      name: 'pulse',
      space: 'ground',
      pos: headPos,
      size: () => head * k * 1.65,
      color: 'primary',
      color2: 'accent',
      alpha: (u) => (calm ? 0.42 : 0.6) * envAt(u),
      glow: 0.75,
      p: { radius: 1, power: 2.4 },
    });
  }
  fx.shape(disc, {
    name: 'pulse',
    space: 'ground',
    pos: headPos,
    size: (u) => head * k * (0.8 + 0.2 * (calm ? 1 : dimAt(headAt(u)))),
    color: 'accent',
    color2: 'core',
    alpha: (u) => envAt(u) * (calm ? 0.95 : dimAt(headAt(u))),
    glow: 0.95,
    p: { radius: 0.78, hole: -0.1, bloom: 1.2 },
    close: pulseClose,
  });

  // ---- Dew glints strung along the spiral, hanging in the air above the silk. As the glow passes each one,
  // it flares and sheds a small spark that lifts gently off the web (through z, following the game's gravity
  // and wind), then fades to dark behind the pulse.
  const dewCount = Math.max(6, Math.round(dew * Math.sqrt(fx.intensity)));
  const glints: Glint[] = [];
  for (let i = 0; i < dewCount; i++) {
    const role: Glint['role'] = i % 5 === 0 ? 'core' : i % 4 === 0 ? 'primary' : 'accent';
    glints.push({
      s: 0.07 + 0.88 * ((i + fx.rand.range(0.12, 0.88)) / dewCount),
      z: k * fx.rand.range(0.035, 0.2) * (0.45 + 0.55 * (i / dewCount)),
      size: k * fx.rand.range(0.06, 0.11),
      role,
      phase: fx.rand.range(0, TAU),
    });
  }
  const invInOut = (y: number): number => (y < 0.5 ? Math.sqrt(y * 0.5) : 1 - Math.sqrt((1 - y) * 0.5));
  const crossU = (s: number): number => clamp01(invInOut(clamp01((s - 0.015) / 0.955)) * sweep);
  const releaseAt = (s: number): number => crossU(s) * DURATION;

  fx.sim<DewState>({
    name: 'dew',
    space: 'ground',
    init: () => ({ glints, sparks: [], emitted: glints.map(() => 0) }),
    step(state, dt, t, rng: RngLike, io: SimIo) {
      for (let i = 0; i < state.glints.length; i++) {
        const g = state.glints[i]!;
        const count = Math.floor((t - releaseAt(g.s)) / DURATION) + 1;
        if (count > state.emitted[i]!) {
          state.emitted[i] = count;
          const allowed = !calm && !io.stopped && io.density >= 0.05
            && Math.floor(io.density * 8) > i % 8 && state.sparks.length < 80;
          if (allowed) {
            const [x, y] = spiralPoint(g.s);
            const a = rng.range(0, TAU);
            const sway = rng.range(0.12, 0.34);
            state.sparks.push({
              x, y, z: g.z,
              vx: Math.cos(a) * sway, vy: Math.sin(a) * sway, vz: rng.range(0.22, 0.46),
              age: 0, life: rng.range(0.5, 0.8),
              size: g.size * rng.range(0.8, 1.2),
              role: i % 3 === 0 ? 'core' : 'accent',
            });
          }
        }
      }
      for (let j = state.sparks.length - 1; j >= 0; j--) {
        const s = state.sparks[j]!;
        s.age += dt;
        if (s.age >= s.life) {
          state.sparks.splice(j, 1);
        } else {
          s.vx += (io.wind * 0.5 - s.vx * 1.35) * dt;
          s.vy += (-s.vy * 1.35) * dt;
          s.vz += (0.32 * io.gravity - s.vz * 1.05) * dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.z += s.vz * dt;
        }
      }
    },
    draw(state, pen: Pen, t: number, io: SimIo) {
      const u = ((t % DURATION) + DURATION) % DURATION / DURATION;
      const h = headAt(u);
      const env = envAt(u);
      const keep = Math.max(1, Math.floor(io.density * 8));
      for (let i = 0; i < state.glints.length; i++) {
        if (i % 8 < keep) {
          const g = state.glints[i]!;
          let b: number;
          if (calm) {
            b = 0.55 + 0.22 * Math.cos(TAU * (u + g.phase / TAU));
          } else {
            const lag = h - g.s;
            b = lag >= 0 ? Math.exp(-lag / decayS) * env * (0.22 + 0.78 * dimAt(g.s)) : 0;
          }
          if (b > 0.035) {
            const [x, y] = spiralPoint(g.s);
            const bob = Math.sin(TAU * (u * 2 + g.phase)) * 0.018 * k;
            pen.mark({
              x, y, z: g.z + bob,
              size: g.size * (flat ? Math.sqrt(b) : 0.72 + 0.28 * b),
              sprite: 'mote',
              color: b > 0.8 && env > 0.8 ? 'core' : g.role,
              alpha: flat ? 1 : clamp01(b * 1.25),
              glow: 0.95,
            });
          }
        }
      }
      for (const s of state.sparks) {
        const age = clamp01(s.age / s.life);
        const b = (1 - age * age) * clamp01(age / 0.09);
        if (b > 0.035) {
          pen.mark({
            x: s.x, y: s.y, z: s.z,
            size: s.size * (flat ? Math.pow(b, 0.55) : 0.55 + 0.45 * b),
            sprite: 'spark',
            color: s.role,
            alpha: flat ? 1 : clamp01(b),
            glow: 0.9,
          });
        }
      }
    },
  });
  fx.sound('sparkle', { volume: 0.3, pitch: 1.12 });
}

export default defineEffect({
  id: 'ambient.spiderweb-spiral-glow',
  title: 'Spiderweb spiral glow',
  category: 'ambient',
  use: 'Place the hub on the floor at a web trap to send a glow winding out along the catching silk and fading to dark at the rim.',
  find: {
    en: ['spiderweb glow fading in spiral', 'glowing web spiral', 'cobweb light winding outward', 'spiral glow on spider silk', 'web lights chasing in a spiral'],
    zh: ['蜘蛛网螺旋发光渐隐', '蛛网螺旋光效', '蛛丝螺旋微光', '发光蛛网螺旋'],
  },
  events: ['ambient.fireflies', 'objective'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  attack: 0.12,
  extent: 2.42,
  extentMax: 3.3,
  kind: 'pathpulse',
  objects: ['spokes', 'silk'],
  params: {
    radius: { default: 2, min: 1.4, max: 2.7, about: 'Reach of the web from its hub to the outer anchor threads.' },
    spokes: { default: 10, min: 6, max: 14, about: 'Number of radial anchor threads.' },
    turns: { default: 4, min: 2, max: 6, about: 'Turns of the catching spiral from hub to rim.' },
    silk: { default: 0.066, min: 0.04, max: 0.095, about: 'Thickness of the silk threads and the glowing wake.' },
    sag: { default: 0.1, min: 0, max: 0.22, about: 'Inward scallop of the spiral between threads; 0 for a smooth round coil.' },
    wake: { default: 1.6, min: 0.6, max: 2.4, about: 'Length of the glowing wake behind the pulse, in turns.' },
    sweep: { default: 0.74, min: 0.45, max: 0.88, about: 'Share of each cycle the glow takes to wind from hub to rim.' },
    head: { default: 0.3, min: 0.18, max: 0.42, about: 'Size of the bright pulse at the head of the wake.' },
    fade: { default: 0.68, min: 0.15, max: 0.92, about: 'How much the glow dims while winding outward, from 0.15 (stays bright) to 0.92 (nearly dark at the rim).' },
    dew: { default: 22, min: 8, max: 40, about: 'Number of dewdrop glints strung along the spiral.' },
  },
  variants: {
    emberCoil: {
      about: 'A slow ember-orange coil that keeps a long wake and dims almost to dark at the rim.',
      colors: ['#ffb14a', '#b53a1e', '#ffe9a8'],
      speed: 0.8,
      params: { turns: 3, wake: 2.2, sweep: 0.84, fade: 0.88, silk: 0.075, head: 0.38 },
    },
    frostSpiral: {
      about: 'A fine, quick ice-blue web whose spiral glitters almost to its edge.',
      colors: ['#8fe9ff', '#3f6ec2', '#f0fdff'],
      speed: 1.25,
      params: { spokes: 13, turns: 6, silk: 0.04, fade: 0.3, head: 0.22, dew: 36, wake: 1.1, sweep: 0.8 },
    },
    shortDew: {
      about: 'A small close-wound web with a brief fat pulse and a few heavy dew lights.',
      colors: ['#d6ff8a', '#3d8b4c', '#f4ffd4'],
      params: { radius: 1.5, spokes: 7, turns: 2, wake: 0.7, head: 0.4, fade: 0.8, dew: 9, silk: 0.08 },
    },
  },
  build(fx) { build(fx, false); },
  reduced(fx) { build(fx, true); },
});
