import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Pen, Role, SimIo } from '../../core/index.ts';
import { glassPotLid, riceHeap, ricePot } from '../../shapes/rice-bounce-lid.ts';

const DURATION = 2;
// Half-size of the square frame the three scene shapes share, in effect units at lidSize 1.
const UNIT = 1.12;
// Scene geometry in that frame (uv -1..1), shared by the shapes and the grains' collision curves.
const LID = { span: 0.86, base: -0.3, top: 0.32, thick: 0.085, rimY: -0.335, rimR: 0.052, knobY: 0.53, knobR: 0.112 };
const POT = { span: 0.86, rimY: -0.4, rimR: 0.052, rimHalf: 0.84, depth: 0.46 };
const HEAP = { half: 0.8, baseY: -0.385, topY: -0.08, power: 0.72 };
// Downward acceleration of a hopping grain, in units/s^2 at lidSize 1.
const GRAVITY = 4.2;

type ParamName = 'count' | 'grainSize' | 'jump' | 'bounce' | 'spread' | 'taps' | 'steam' | 'lidSize';

interface Grain {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  aspect: number;
  rot: number;
  spin: number;
  r: number;
  age: number;
  hits: number;
  lidHits: number;
  settled: number;
}

interface Tap {
  x: number;
  y: number;
  t: number;
  s: number;
  r: number;
}

interface SimState {
  grains: Grain[];
  taps: Tap[];
  next: number;
}

interface SimCfg {
  seed: number;
  count: number;
  grainSize: number;
  jump: number;
  bounce: number;
  spread: number;
  taps: number;
  S: number;
  flat: boolean;
}

/** Deterministic per-grain random number, so the grains and taps layers agree on every grain. */
const rnd = (seed: number, i: number, lane: number): number => {
  let h = (seed ^ Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(lane + 1, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Height of the dome's underside at x, in effect units. */
const lidUnder = (x: number, S: number): number => {
  const w = UNIT * S;
  const u = x / (LID.span * w);
  return w * (LID.top - (LID.top - LID.base) * Math.min(1, u * u));
};

const lidSlope = (x: number, S: number): number => {
  const w = UNIT * S;
  const span = LID.span * w;
  return (-2 * (LID.top - LID.base) * x) / (span * span);
};

/** Height of the rice heap's surface at x, in effect units. */
const heapTop = (x: number, S: number): number => {
  const w = UNIT * S;
  const u = x / (HEAP.half * w);
  return w * (HEAP.baseY + (HEAP.topY - HEAP.baseY) * Math.pow(Math.max(0, 1 - u * u), HEAP.power));
};

const heapSlope = (x: number, S: number): number => {
  const w = UNIT * S;
  const half = HEAP.half * w;
  const u = Math.min(1, Math.abs(x) / half);
  const base = Math.max(1e-4, 1 - u * u);
  return w * (HEAP.topY - HEAP.baseY) * HEAP.power * Math.pow(base, HEAP.power - 1) * (-2 * x / (half * half));
};

function stepSim(cfg: SimCfg) {
  const S = cfg.S;
  const n = Math.max(1, Math.round(cfg.count));
  const baseEvery = DURATION / n;
  return (s: SimState, dt: number, t: number, _rng: unknown, io: SimIo): void => {
    const now = t + dt;
    const w = UNIT * S;
    const walls = 0.88 * w;
    const aY = GRAVITY * S * io.gravity;

    // 1. Move the grains already in the air.
    for (let k = s.grains.length - 1; k >= 0; k -= 1) {
      const g = s.grains[k] as Grain;
      if (g.settled >= 0) {
        if (now - g.settled > 0.18) s.grains.splice(k, 1);
      } else {
      g.age += dt;
      g.vx += io.wind * dt;
      g.vy -= aY * dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.rot += g.spin * dt;

      // Side walls of the dome keep grains under the glass.
      if (g.x > walls) {
        g.x = walls;
        g.vx = -Math.abs(g.vx) * 0.5;
      } else if (g.x < -walls) {
        g.x = -walls;
        g.vx = Math.abs(g.vx) * 0.5;
      }

      const rad = g.size * 0.5;
      // Underside of the glass lid.
      const h = lidUnder(g.x, S);
      if (g.y + rad > h) {
        const slope = lidSlope(g.x, S);
        const len = Math.hypot(slope, 1);
        const nx = slope / len;
        const ny = -1 / len;
        const vn = g.vx * nx + g.vy * ny;
        if (vn < 0) {
          const rest = cfg.bounce;
          g.vx -= (1 + rest) * vn * nx;
          g.vy -= (1 + rest) * vn * ny;
          g.hits += 1;
          g.lidHits += 1;
          if (g.lidHits === 1 && -vn > 0.45 * S && cfg.taps > 0) {
            const sNorm = Math.min(2, Math.max(0, -vn / (1.25 * S)));
            s.taps.push({ x: g.x, y: h, t: now, s: sNorm, r: rnd(cfg.seed, g.id, 9) });
          }
        }
        g.y = h - rad;
      }

      // The game's floor, if it gave one below the pot.
      const floor = io.floor;
      const bed = heapTop(g.x, S) + rad;
      if (floor && g.y - rad < floor.y) {
        g.y = floor.y + rad;
        if (g.vy < 0) {
          g.vy = -g.vy * floor.bounce;
          g.vx *= Math.max(0, 1 - floor.friction);
        }
      } else if (g.y < bed) {
        const bs = heapSlope(g.x, S);
        const bl = Math.hypot(bs, 1);
        const bx = -bs / bl;
        const by = 1 / bl;
        const vn = g.vx * bx + g.vy * by;
        g.y = bed;
        if (vn < 0) {
          const rest = cfg.bounce * 0.72 + 0.12;
          g.vx -= (1 + rest) * vn * bx;
          g.vy -= (1 + rest) * vn * by;
          g.vx *= 0.72;
          g.hits += 1;
        }
        if (Math.hypot(g.vx, g.vy) < 0.42 * S || g.hits > 4) {
          g.settled = now;
          g.vx = 0;
          g.vy = 0;
        }
      }
      }
    }

    // 2. Launch new grains from the heap, scaled by how many the play asked for.
    if (!io.stopped) {
      const rate = Math.max(0.25, io.intensity) * io.density;
      const every = baseEvery / rate;
      let guard = 0;
      while (s.next * every <= now + 1e-9 && guard < 8) {
        const i = s.next;
        s.next += 1;
        guard += 1;
        const r = (lane: number) => rnd(cfg.seed, i, lane);
        const x0 = (r(0) * 2 - 1) * cfg.spread * 0.72 * S;
        const y0 = heapTop(x0, S) + 0.025 * S;
        const size = cfg.grainSize * S * (0.82 + 0.36 * r(3));
        const aspect = 1.7 + 0.65 * r(4);
        const dl = Math.max(0.06 * S, lidUnder(x0, S) - y0);
        const gEff = Math.abs(io.gravity) > 0.01 ? GRAVITY * S * Math.abs(io.gravity) : GRAVITY * S;
        const speed = Math.sqrt(2 * gEff * dl) * cfg.jump;
        const vy0 = speed * (0.96 + 0.08 * r(1));
        const vx0 = (r(2) * 2 - 1) * 0.42 * S;
        const birth = i * every;
        const age = Math.max(0, now - birth);
        s.grains.push({
          id: i,
          x: x0 + vx0 * age + 0.5 * io.wind * age * age,
          y: y0 + vy0 * age - 0.5 * aY * age * age,
          vx: vx0 + io.wind * age,
          vy: vy0 - aY * age,
          size,
          aspect,
          rot: r(5) * Math.PI * 2,
          spin: (r(6) * 2 - 1) * 6.5,
          r: r(7),
          age,
          hits: 0,
          lidHits: 0,
          settled: -1,
        });
      }
    }

    // 3. Drop taps that have finished their ripple.
    if (s.taps.length > 0) s.taps = s.taps.filter((tp) => now - tp.t < 0.42);
  };
}

function drawGrains(cfg: SimCfg) {
  const S = cfg.S;
  const flat = cfg.flat;
  return (s: SimState, pen: Pen, t: number): void => {
    for (const g of s.grains) {
      let size = g.size;
      let visible = true;
      if (g.settled >= 0) {
        const st = t - g.settled;
        if (st < 0 || st >= 0.18) visible = false;
        else size *= 1 - st / 0.18;
        if (size < 0.012 * S) visible = false;
      }
      if (visible) {
        const rising = g.vy > 0;
        const gap = Math.max(0, lidUnder(g.x, S) - g.y);
        const nearLid = 1 - Math.min(1, gap / (0.3 * S));
        let color: Role;
        if (flat) color = g.r < 0.28 ? 'secondary' : g.r > 0.72 ? 'core' : 'primary';
        else color = nearLid > 0.5 && rising ? 'core' : g.vy < -0.35 * S ? 'secondary' : 'primary';
        pen.mark({
          x: g.x,
          y: g.y,
          size,
          aspect: g.aspect,
          rot: g.rot,
          sprite: 'shard',
          color,
          alpha: 1,
          glow: 0.5,
          rand: g.r,
        });
      }
    }
  };
}

function drawTaps(cfg: SimCfg) {
  const S = cfg.S;
  return (s: SimState, pen: Pen, t: number): void => {
    if (cfg.taps <= 0) return;
    for (const tp of s.taps) {
      const age = t - tp.t;
      if (age >= 0 && age < 0.24) {
      const e = age / 0.24;
      const k = Math.pow(Math.max(0, cfg.taps), 0.6) * (0.7 + 0.3 * Math.min(1, tp.s / 1.2));
      // A hot star glint that pops at the tap and closes to nothing.
      const pop = Math.sin(Math.PI * Math.min(1, e * 1.2));
      const glintSize = 0.075 * S * k * (0.12 + 0.88 * pop);
      if (glintSize > 0.006 * S) {
        pen.mark({
          x: tp.x,
          y: tp.y,
          size: glintSize,
          sprite: 'flare',
          rot: tp.r * Math.PI,
          color: 'core',
          alpha: 1,
          glow: 0.95,
          rand: tp.r,
        });
      }
      // Two short ticks running out along the glass from the tap.
      const slope = lidSlope(tp.x, S);
      const len = Math.hypot(slope, 1);
      const tx = 1 / len;
      const ty = slope / len;
      const ang = Math.atan2(slope, 1);
      const shot = 0.09 * S * k * e;
      const tick = 0.04 * S * k * (1 - e);
      if (tick > 0.006 * S) {
        for (const side of [-1, 1]) {
          pen.mark({
            x: tp.x + side * tx * shot,
            y: tp.y + side * ty * shot,
            size: tick,
            aspect: 2.2,
            rot: side > 0 ? ang : ang + Math.PI,
            sprite: 'spark',
            color: cfg.flat ? 'accent' : 'primary',
            alpha: 1,
            glow: 0.7,
            rand: tp.r,
          });
        }
      }
      }
    }
  };
}

function play(fx: Fx<ParamName>, calm: boolean): void {
  const p = fx.p;
  const count = p.count;
  const grainSize = p.grainSize;
  const spread = p.spread;
  const jump = calm ? Math.min(p.jump, 1.22) : p.jump;
  const bounce = calm ? Math.min(p.bounce, 0.38) : p.bounce;
  const taps = calm ? p.taps * 0.7 : p.taps;
  const steam = calm ? p.steam * 0.55 : p.steam;
  const S = p.lidSize;
  const quad = UNIT * S;
  const flat = fx.look.solid > 0;
  const soft = !flat;
  const seed = fx.rand.int(0x7fffffff);
  const shut = keys([0, 1], [0.6, 1], [0.74, 0.45], [0.86, 0]);

  // 1. The heap of rice at the bottom, behind the pot's front wall.
  fx.shape(riceHeap, {
    name: 'rice',
    size: quad,
    color: 'core',
    color2: 'primary',
    color3: 'secondary',
    glow: 0,
    p: { half: HEAP.half, baseY: HEAP.baseY, topY: HEAP.topY, power: HEAP.power, seed: (seed % 41) * 0.7 },
    close: { size: shut },
  });

  // 2. The enamel pot in front of it.
  fx.shape(ricePot, {
    name: 'pot',
    size: quad,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.06,
    p: { span: POT.span, rimY: POT.rimY, rimR: POT.rimR, rimHalf: POT.rimHalf, depth: POT.depth },
    close: { size: shut },
  });

  // 3. The grains hopping from the heap to the underside of the lid.
  const cfg: SimCfg = { seed, count, grainSize, jump, bounce, spread, taps, S, flat };
  const step = stepSim(cfg);
  fx.sim<SimState>({
    name: 'grains',
    init: () => ({ grains: [], taps: [], next: 0 }),
    step,
    draw: drawGrains(cfg),
  });

  // 4. The clear glass lid over the dome.
  fx.shape(glassPotLid, {
    name: 'lid',
    size: quad,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.55 : 0.1,
    p: {
      span: LID.span,
      base: LID.base,
      top: LID.top,
      thick: LID.thick,
      rimY: LID.rimY,
      rimR: LID.rimR,
      knobY: LID.knobY,
      knobR: LID.knobR,
      sheen: (u) => -1.45 + 2.9 * u,
      flat: flat ? 1 : 0,
    },
    close: { size: shut },
  });

  // 5. Rings and glints where the grains strike the glass.
  fx.sim<SimState>({
    name: 'taps',
    init: () => ({ grains: [], taps: [], next: 0 }),
    step,
    draw: drawTaps(cfg),
  });

  // 6. Steam curling out from under the rim.
  if (steam > 0) {
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'steam',
        sprite: 'puff',
        rate: 2.8 * steam * fx.intensity,
        life: [0.6, 1],
        from: { shape: 'point', at: [side * 0.93 * S, -0.26 * S] },
        dir: Math.PI / 2 - side * 0.45,
        spread: 0.55,
        speed: [0.22 * S, 0.5 * S],
        drag: 0.9,
        gravity: -0.35 * S,
        wobble: { amp: 0.04 * S, freq: 1.6 },
        size: [0.05 * S, 0.095 * S],
        sizeOver: ramp(0.55, 1.4, ease.out),
        alphaOver: fade(0.08, 0.5),
        color: ['core', 'core', 'primary'],
        glow: 0.16,
        close: { size: keys([0, 1], [0.4, 1], [0.7, 0.3], [0.86, 0]) },
      });
    }
  }

  fx.sound('hiss', { loop: true, volume: 0.18, pitch: 0.82 });
}

export default defineEffect({
  id: 'ambient.rice-bounce-lid',
  title: 'Rice bouncing under a glass lid',
  category: 'ambient',
  use: 'Play over a simmering pot when cooked rice grains hop up, tap the underside of a clear glass lid and fall back.',
  find: {
    en: ['rice bouncing against glass lid', 'rice grains hopping under pot lid', 'simmering rice glass lid', 'rice popping against lid', 'pot lid rice taps'],
    zh: ['米粒弹跳撞击玻璃锅盖', '米饭跳动碰锅盖', '锅盖下米粒弹跳', '煮饭米粒跳起', '玻璃锅盖米粒'],
  },
  events: [],
  timing: 'loop',
  duration: DURATION,
  release: 0.6,
  attack: 0.01,
  extent: 1.25,
  center: [0, -0.1],
  extentMax: 1.5,
  kind: 'debris',
  objects: ['lid', 'pot', 'rice'],
  params: {
    count: { default: 28, min: 10, max: 40, about: 'Grains that hop up from the rice in each loop.' },
    grainSize: { default: 0.07, min: 0.04, max: 0.09, about: 'Half-width of each hopping grain; its length is about twice its width.' },
    jump: { default: 1.5, min: 1.12, max: 2.1, about: 'Launch strength of each hop relative to reaching the lid; higher strikes the glass harder.' },
    bounce: { default: 0.55, min: 0.2, max: 0.85, about: 'Rebound speed off the glass and the rice as a share of the hit speed.' },
    spread: { default: 0.8, min: 0.35, max: 1, about: 'How wide across the heap the grains launch; 1 uses almost all of it.' },
    taps: { default: 1, min: 0, max: 1.8, about: 'Size and brightness of the rings and glints where grains strike the glass; 0 for none.' },
    steam: { default: 0.8, min: 0, max: 1.6, about: 'Amount of steam curling out from under the rim; 0 for none.' },
    lidSize: { default: 1, min: 0.85, max: 1.15, about: 'Scale of the glass lid, pot and rice heap together.' },
  },
  variants: {
    simmer: {
      about: 'A low, lazy simmer where a few small grains hop gently under thin wisps of steam.',
      speed: 0.82,
      params: { count: 10, grainSize: 0.05, jump: 1.16, bounce: 0.24, spread: 0.55, taps: 0.55, steam: 0.45 },
    },
    rollingBoil: {
      about: 'A fast rolling boil where many grains hammer the glass and thick steam pours out of the rim.',
      speed: 1.18,
      params: { count: 36, grainSize: 0.072, jump: 1.85, bounce: 0.74, spread: 1, taps: 1.5, steam: 1.45 },
    },
    miniPot: {
      about: 'A tiny pot of rice hopping under a small lid with only a thread of steam.',
      scale: 0.72,
      params: { count: 14, grainSize: 0.05, jump: 1.45, bounce: 0.5, spread: 0.75, taps: 1, steam: 0.5 },
    },
    crystal: {
      about: 'Cool blue glass tones over a lively, busy boil under the lid.',
      colors: ['#8fe8ff', '#3b6fe6', '#ffffff', '#e8fbff'],
      speed: 1.1,
      params: { count: 28, jump: 1.65, bounce: 0.62, taps: 1.25, steam: 1.05 },
    },
  },
  build(fx) {
    play(fx, false);
  },
  reduced(fx) {
    play(fx, true);
  },
});
