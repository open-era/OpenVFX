import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx, Pen, Role, SimIo, Vec2 } from '../../core/index.ts';
import { dewBead, stairFlight } from '../../shapes/dew-stair-slide.ts';

type Control = 'count' | 'dropSize' | 'steps' | 'run' | 'rise' | 'slide' | 'wake' | 'splash';

const D = 3.5;
const FALL_RATIO = 0.36;
const GRAVITY = 8.2;
const smooth = (x: number): number => ease.smooth(clamp01(x));

interface RippleEvent {
  at: number;
  life: number;
  x: number;
  y: number;
  r: number;
  role: Role;
}

interface SprayEvent {
  at: number;
  x: number;
  y: number;
  r: number;
}

interface RippleState {
  seen: number;
}

interface SprayDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  role: Role;
}

interface SprayState {
  drops: SprayDrop[];
  next: number;
}

interface Tick {
  x: number;
  y: number;
  pull: number;
  fall: number;
}

interface Bead {
  at: number;
  dur: number;
  pos: (u: number) => Vec2;
  size: (u: number) => number;
  pull: (u: number) => number;
  fall: (u: number) => number;
  wakePath: (s: number) => Vec2;
  wakeHead: (u: number) => number;
  wakeTail: (u: number) => number;
  wakeWidth: (u: number) => number;
}

const RIPPLE_ROLES: readonly Role[] = ['accent', 'core'];
const SPRAY_ROLES: readonly Role[] = ['core', 'primary', 'accent'];

function slide(fx: Fx<Control>, calm: boolean): void {
  const { count, dropSize, steps, run, rise, slide: slideTime, wake, splash } = fx.p as Record<Control, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(3, Math.min(6, Math.round(steps)));
  const R = run * k;
  const V = rise * k;
  const W = n * R;
  const H = n * V;
  const pad = 0.12 + 0.45 * fx.look.edge;
  const yAt = (i: number): number => (n * 0.5 - i) * V;
  const xLeft = (i: number): number => -W * 0.5 + i * R;
  const nd = Math.max(2, Math.round(count * Math.min(calm ? 1.2 : 1.6, k)));
  const rBase = dropSize * k;
  const wakeW = wake * rBase * 2;
  const stairDur = D - 0.08;
  const S = slideTime;
  const F = slideTime * FALL_RATIO;
  const stepDur = S + F;
  const trip = n * stepDur;
  const at0 = 0.06;
  const avail = Math.max(0.02, D - 0.32 - at0 - trip);
  const stagger = Math.min(0.9, Math.max(0.04, avail / Math.max(1, nd - 1)));
  const lastTip = at0 + (nd - 1) * stagger + 0.02 + trip - F;
  const calmLast = 0.14 + 0.16 * (nd - 1);
  const calmEnd = calmLast + Math.min(2.15, Math.max(0.9, D - calmLast - 0.28));
  const eraseStart = Math.max(1.6, Math.min(calm ? calmEnd : lastTip, stairDur - 0.2));
  const eraseSpan = Math.max(0.05, (stairDur - eraseStart) * 0.72);

  // The stair flight, the one object the dew runs down.
  fx.shape(stairFlight, {
    name: 'stairs',
    dur: stairDur,
    size: [W * 0.5 + pad, H * 0.5 + pad],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0,
    p: {
      steps: n,
      run: R,
      rise: V,
      built: u => smooth((u * stairDur) / 0.5),
      erased: u => smooth((u * stairDur - eraseStart) / eraseSpan),
    },
  });

  const ripples: RippleEvent[] = [];
  const splashes: SprayEvent[] = [];
  const beads: Bead[] = [];

  if (calm) {
    // Calm version: beads rest and ooze gently on their own steps with a soft ring and a few droplets.
    for (let j = 0; j < nd; j++) {
      const s = j % n;
      const xl = xLeft(s);
      const x0 = xl + fx.rand.range(0.22, 0.48) * R;
      const dist = fx.rand.range(0.16, 0.32) * R;
      const r = rBase * fx.rand.range(0.88, 1.08);
      const y = yAt(s) + 0.72 * r;
      const at = 0.14 + 0.16 * j;
      const dur = Math.min(2.15, Math.max(0.9, D - at - 0.28));
      const prog = (u: number): number => smooth(clamp01((u - 0.1) / 0.72));
      const quad = 2 * r;
      const breathe = (u: number): number => 1 + 0.05 * Math.sin(u * Math.PI * 3 + j);
      beads.push({
        at,
        dur,
        pos: (u: number): Vec2 => [x0 + dist * prog(u), y],
        size: u => quad * smooth(u / 0.08) * smooth((1 - u) / 0.12) * breathe(u),
        pull: u => 0.2 + 0.12 * Math.sin(u * Math.PI * 2 + j),
        fall: () => 0,
        wakePath: (t: number): Vec2 => [x0 + dist * t, y - 0.3 * r],
        wakeHead: u => prog(u),
        wakeTail: u => Math.max(0, prog(u) - 0.26),
        wakeWidth: u => wakeW * 0.8 * smooth(u / 0.1) * smooth((1 - u) / 0.14),
      });
      const rx = x0 + dist * 0.55;
      const rad = R * 0.16 * splash * fx.rand.range(0.8, 1.1);
      ripples.push({
        at: at + dur * 0.42,
        life: 0.78,
        x: rx,
        y: yAt(s) + 0.02 * k,
        r: rad,
        role: RIPPLE_ROLES[fx.rand.int(RIPPLE_ROLES.length)]!,
      });
      splashes.push({ at: at + dur * 0.42, x: rx, y: yAt(s) + 0.02 * k, r: rad });
      fx.sound('drip', { at: at + dur * 0.32, pitch: 1.34 + 0.07 * j, volume: 0.13 });
    }
  } else {
    // Normal cascade: every bead starts on the top step, staggered, and slips from tread to tread.
    const wakeLag = Math.min(0.35, 0.34 / trip);

    for (let j = 0; j < nd; j++) {
      const startFrac = fx.rand.range(0.03, 0.24);
      const fwd = fx.rand.range(0.22, 0.4);
      const r = rBase * fx.rand.range(0.86, 1.12);
      const at = at0 + j * stagger + fx.rand.range(0, 0.02);
      const quad = 2 * r;
      const centerY = (i: number): number => yAt(i) + 0.72 * r;

      const route = (tt: number): Tick => {
        const t = Math.max(0, Math.min(trip, tt));
        let i = Math.floor(t / stepDur);
        if (i > n - 1) i = n - 1;
        const u = t - i * stepDur;
        const xl = xLeft(i);
        const xlip = xl + R;
        const y0 = centerY(i);
        const x0 = i === 0 ? xl + startFrac * R : xl + fwd * R;
        if (u <= S) {
          const f = clamp01(u / S);
          const e = 0.3 * f + 0.7 * f * f;
          return { x: x0 + (xlip - x0) * e, y: y0, pull: 0.3 + 0.7 * e, fall: 0 };
        }
        const f = clamp01((u - S) / F);
        if (i < n - 1) {
          const y1 = centerY(i + 1);
          return { x: xlip + fwd * R * f, y: y0 + (y1 - y0) * f * f, pull: 0.05, fall: 0.35 + 0.65 * f };
        }
        return { x: xlip + 0.1 * R * f, y: y0 - V * 1.15 * f * f, pull: 0, fall: 0.35 + 0.65 * f };
      };

      beads.push({
        at,
        dur: trip,
        pos: (u: number): Vec2 => {
          const q = route(u * trip);
          return [q.x, q.y];
        },
        size: u => quad * smooth(u / 0.05) * (1 - smooth((u - 0.93) / 0.07)),
        pull: u => route(u * trip).pull * 0.8,
        fall: u => route(u * trip).fall * 0.8,
        wakePath: (s: number): Vec2 => {
          const q = route(s * trip);
          return [q.x, q.y - 0.3 * r];
        },
        wakeHead: u => u,
        wakeTail: u => Math.max(0, u - wakeLag),
        wakeWidth: u => wakeW * smooth(u / 0.05) * smooth((1 - u) / 0.07),
      });

      for (let i = 1; i < n; i++) {
        const landAt = at + i * stepDur;
        const lx = xLeft(i) + fwd * R;
        const ly = yAt(i) + 0.02 * k;
        const rad = R * 0.22 * splash * fx.rand.range(0.85, 1.15);
        ripples.push({
          at: landAt,
          life: 0.42,
          x: lx,
          y: ly,
          r: rad,
          role: RIPPLE_ROLES[fx.rand.int(RIPPLE_ROLES.length)]!,
        });
        splashes.push({ at: landAt, x: lx, y: ly, r: rad });
      }
      fx.sound('drip', { at: at + 0.02, pitch: 1.12 + 0.12 * (j % 4), volume: 0.16 });
    }
  }

  // Wet wakes first, under every bead.
  for (const b of beads) {
    fx.ribbon({
      name: 'wakes',
      at: b.at,
      dur: b.dur,
      segments: 12,
      path: b.wakePath,
      head: b.wakeHead,
      tail: b.wakeTail,
      width: b.wakeWidth,
      taper: () => 1,
      color: ['accent', 'core'],
      glow: 0.25,
    });
  }

  // Landing ripples on each tread, drawn as ring marks in one stepped layer.
  if (ripples.length > 0) {
    fx.sim<RippleState>({
      name: 'ripples',
      at: 0,
      init: () => ({ seen: 0 }),
      step: () => {},
      draw: (_state: RippleState, pen: Pen, t: number, io: SimIo) => {
        const solid = fx.look.solid > 0;
        for (let i = 0; i < ripples.length; i++) {
          const e = ripples[i]!;
          const u = (t - e.at) / e.life;
          const kept = u >= 0 && u < 1 && !(io.density < 1 && ((i * 0.6180339887 + 0.31) % 1) >= io.density)
            && !(io.floor !== null && e.y < io.floor.y);
          if (kept) {
            const grow = ease.outCubic(clamp01(u / 0.55));
            const shrink = solid ? 1 - smooth((u - 0.6) / 0.4) : 1;
            const size = e.r * (0.35 + 1.65 * grow) * shrink;
            const alpha = solid ? 1 : smooth(u / 0.08) * (1 - smooth((u - 0.3) / 0.7));
            if (size > 0.004 && alpha > 0.003) {
              pen.mark({
                x: e.x,
                y: e.y,
                size,
                aspect: 0.48,
                sprite: 'ring',
                color: e.role,
                alpha,
                glow: 0.3,
              });
            }
          }
        }
      },
    });
  }

  // The sliding beads on top of their wakes and rings.
  for (const b of beads) {
    fx.shape(dewBead, {
      name: 'drops',
      at: b.at,
      dur: b.dur,
      pos: b.pos,
      size: b.size,
      color: 'accent',
      color2: 'secondary',
      color3: 'core',
      glow: 0.15,
      p: { pull: b.pull, fall: b.fall },
    });
  }

  // Small droplets kicked up at landing, in one stepped layer so they obey the game's gravity and wind.
  const events = [...splashes].sort((a, b) => a.at - b.at);
  if (events.length > 0) {
    fx.sim<SprayState>({
      name: 'spray',
      at: 0,
      init: () => ({ drops: [], next: 0 }),
      step: (state: SprayState, dt: number, t: number, rng, io: SimIo) => {
        const g = GRAVITY * io.gravity;
        for (const d of state.drops) {
          d.age += dt;
          d.vy -= g * dt;
          d.vx += io.wind * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          const floor = io.floor;
          if (floor && d.y < floor.y) {
            d.y = floor.y;
            d.vy = -d.vy * floor.bounce;
            d.vx *= floor.friction;
          }
        }
        state.drops = state.drops.filter(d => d.age < d.life);
        while (state.next < events.length && events[state.next]!.at <= t + dt) {
          const e = events[state.next]!;
          state.next += 1;
          if (io.density > 0) {
            const base = (calm ? 0.9 : 1.4 + splash * 1.6) * Math.sqrt(io.intensity);
            const num = Math.max(1, Math.round(base * io.density));
            for (let c = 0; c < num; c++) {
              const role = SPRAY_ROLES[rng.int(SPRAY_ROLES.length)]!;
              const speed = (calm ? 0.45 : 1) * splash * k;
              state.drops.push({
                x: e.x + rng.range(-0.06, 0.06) * R,
                y: e.y + 0.03 * k,
                vx: rng.range(-0.85, 1.15) * speed,
                vy: rng.range(0.6, 1.5) * speed,
                age: 0,
                life: rng.range(0.26, 0.44),
                size: rng.range(0.04, 0.07) * k,
                role,
              });
            }
          }
        }
      },
      draw: (state: SprayState, pen: Pen) => {
        const solid = fx.look.solid > 0;
        for (const d of state.drops) {
          const u = clamp01(d.age / d.life);
          const size = solid ? d.size * (1 - smooth((u - 0.55) / 0.45)) : d.size * (1 - u * u);
          if (size > 0.004) {
            const alpha = solid ? 1 : 1 - u * u;
            pen.mark({
              x: d.x,
              y: d.y,
              size,
              aspect: 1.2,
              rot: Math.atan2(d.vy, d.vx),
              sprite: 'mote',
              color: d.role,
              alpha,
              glow: 0.45,
            });
          }
        }
      },
    });
  }
}

export default defineEffect({
  id: 'water.dew-stair-slide',
  category: 'water',
  title: 'Sliding dew drops down stairs',
  use: 'Place over a garden or castle stair flight when morning dew beads start sliding from step to step.',
  find: {
    en: ['sliding dew drops down stairs', 'dew beads running down steps', 'dewdrops slipping down a staircase', 'water drops sliding down stairs', 'morning dew on garden steps'],
    zh: ['露珠滑下台阶', '水珠沿台阶滑落', '楼梯上的露珠滴落', '台阶上的露水下滑'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: D,
  extent: 2.35,
  extentMax: 3.35,
  kind: 'drops',
  objects: ['stairs'],
  elemental: true,
  params: {
    count: { default: 4, min: 2, max: 5, about: 'Number of dew beads that slide down the flight.' },
    dropSize: { default: 0.19, min: 0.13, max: 0.24, about: 'Radius of a dew bead in effect units.' },
    steps: { default: 5, min: 4, max: 6, about: 'Number of stone steps in the flight.' },
    run: { default: 0.8, min: 0.68, max: 0.96, about: 'Horizontal length of each tread.' },
    rise: { default: 0.54, min: 0.44, max: 0.64, about: 'Vertical height of each step.' },
    slide: { default: 0.35, min: 0.26, max: 0.38, about: 'Seconds a bead takes to cross one tread.' },
    wake: { default: 0.5, min: 0.2, max: 0.9, about: 'Width of the wet trail behind a bead, as a share of its width.' },
    splash: { default: 0.85, min: 0.35, max: 1.25, about: 'Size of landing rings and the droplets thrown up.' },
  },
  variants: {
    morning: {
      about: 'Golden dawn dew glides slowly down warm sunlit sandstone steps.',
      colors: ['#ffc55e', '#8f4f2a', '#ffe89a', '#fffbe6'],
      params: { slide: 0.38, run: 0.86, wake: 0.6, splash: 0.95 },
      speed: 0.86,
    },
    heavyDrops: {
      about: 'Two huge heavy beads plunge down a tall steep flight with wide splashes.',
      colors: ['#6fe4ff', '#1c5a8a', '#b9f4ff', '#ffffff'],
      params: { count: 2, dropSize: 0.24, steps: 6, run: 0.92, rise: 0.62, slide: 0.38, wake: 0.86, splash: 1.2 },
    },
    shower: {
      about: 'A quick shower of many tiny fine beads skitters over short shallow steps.',
      colors: ['#a8e6ff', '#3a6b9c', '#e2fbff', '#ffffff'],
      params: { count: 5, dropSize: 0.13, steps: 4, run: 0.7, rise: 0.44, slide: 0.26, wake: 0.24, splash: 0.55 },
      speed: 1.25,
    },
  },
  build: fx => slide(fx, false),
  reduced: fx => slide(fx, true),
});
