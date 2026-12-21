import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';

type Param = 'count' | 'height' | 'spread' | 'curl' | 'sway' | 'width' | 'silt' | 'trail' | 'flow' | 'settle';

interface Reed {
  rootX: number;
  len: number;
  lean: number;
  base: number;
  phase: number;
  cyc: number;
  w: number;
  curlK: number;
}

interface Grain {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  puff: number;
  role: number;
  phase: number;
  spin: number;
}

interface SiltState {
  grains: Grain[];
  acc: number;
}

function growReeds(motion: number) {
  return function build(fx: Fx<Param>) {
    const { count, height, spread, curl, sway, width, silt, trail, flow, settle } = fx.p as Record<Param, number>;
    const D = fx.duration;
    const k = Math.sqrt(fx.intensity);
    const n = Math.max(3, Math.round(count * k));
    const phase0 = fx.rand.range(0, TAU);
    const reeds: Reed[] = [];
    for (let i = 0; i < n; i += 1) {
      const lane = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
      const rootX = spread * lane * 0.82 + fx.rand.range(-0.08, 0.08);
      const len = height * (1 - 0.3 * Math.abs(lane) - 0.05 * (i % 2)) * fx.rand.range(0.74, 1.03);
      const lean = lane * 0.15 + fx.rand.range(-0.07, 0.07) + 0.04;
      const phase = phase0 + lane * 1.9 + fx.rand.range(-0.4, 0.4);
      reeds.push({
        rootX, len, lean, base: 0.22 + 0.06 * ((i * 2) % 3), phase,
        cyc: 1 + (i % 2), w: width * fx.rand.range(0.84, 1.1),
        curlK: fx.rand.range(0.68, 1.12),
      });
    }

    // The tangent of each reed turns mostly near the tip, so the upper blade rolls into a curl.
    // A travelling ripple runs up the blade so it bends like a supple leaf rather than a rigid horn.
    const angleAt = (r: Reed, s: number, t: number): number => {
      const w = TAU * r.cyc * t / D;
      const swing = sway * motion * Math.sin(w + r.phase);
      const ripple = 0.16 * motion * Math.sin(w + r.phase - s * 4.2) * Math.pow(s, 1.5);
      const curlNow = curl * r.curlK * (0.8 + 0.2 * motion * Math.sin(w + r.phase + 1.2));
      return r.lean + (r.base + swing) * Math.pow(s, 1.35) + curlNow * Math.pow(s, 2.7) + ripple;
    };
    const pointAt = (r: Reed, s: number, t: number): Vec2 => {
      let x = r.rootX;
      let y = 0;
      const steps = 10;
      const h = s / steps;
      for (let j = 0; j < steps; j += 1) {
        const a = angleAt(r, (j + 0.5) * h, t);
        x += Math.sin(a) * r.len * h;
        y += Math.cos(a) * r.len * h;
      }
      return [x, y];
    };
    const tipAt = (r: Reed, t: number): Vec2 => pointAt(r, 1, t);

    const close = { size: keys([0, 1], [0.82, 0], [1, 0]), alpha: keys([0, 1], [0.82, 0], [1, 0]) };
    const soft = fx.look.solid === 0;

    // Settled silt bank the reeds grow from.
    const bankW = spread * 1.42 + 0.3;
    fx.ribbon({
      name: 'siltBank', dur: D, segments: 18, close,
      path: (s, u) => [
        (-1 + 2 * s) * bankW,
        0.02 + (0.075 + 0.035 * Math.cos(s * 11.5)) * Math.sin(Math.PI * s)
          + 0.022 * Math.sin(TAU * u + s * 7) * Math.sin(Math.PI * s),
      ],
      width: u => 0.2 + 0.035 * Math.sin(TAU * u),
      taper: s => Math.pow(Math.sin(Math.PI * s), 0.45),
      color: ['secondary', 'secondary', 'primary', 'secondary'], glow: 0.06, alpha: 1,
    });

    // A dusty trail hanging behind every moving tip: a ribbon of recent tip positions, drifting with the current.
    const trailSec = trail * D;
    for (const r of reeds) {
      fx.ribbon({
        name: 'siltTrails', dur: D, segments: 14, close,
        path: (s, u) => {
          const age = trailSec * (1 - s);
          const [tx, ty] = tipAt(r, u * D - age);
          const driftX = flow * 2.3 * age + 0.06 * Math.sin(r.phase + age * 4);
          const driftY = -settle * 0.7 * age * age;
          return [tx + driftX, ty + driftY];
        },
        width: u => r.w * 1.85 * (0.82 + 0.18 * Math.sin(TAU * u + r.phase)),
        taper: s => Math.pow(Math.sin(Math.PI * Math.pow(s, 0.48)), 0.6),
        color: ['accent', 'accent', 'core'], glow: 0.14, alpha: 1,
      });
    }

    // Main reed blades: slender, pointed, widest on the lower blade.
    for (const r of reeds) {
      fx.ribbon({
        name: 'reeds', dur: D, segments: 16, close,
        path: (s, u) => pointAt(r, s, u * D),
        width: () => r.w,
        taper: s => Math.pow(Math.sin(Math.PI * s), 0.52) * (0.7 + 0.52 * s),
        color: ['secondary', 'secondary', 'primary', 'primary'], glow: 0.12, alpha: 1,
      });
    }

    // Bright vein riding up each blade.
    for (const r of reeds) {
      fx.ribbon({
        name: 'reeds', dur: D, segments: 14, close,
        path: (s, u) => pointAt(r, s, u * D),
        width: () => r.w * 0.32,
        taper: s => Math.pow(Math.sin(Math.PI * s), 0.58) * (0.66 + 0.4 * s),
        color: ['primary', 'core', 'primary'], glow: 0.26, alpha: 1,
      });
    }

    // Fine silt grains stream off the moving tips, sink and are dragged by the current.
    const emitRate = silt * k;
    const sizeK = Math.pow(fx.intensity, 0.28);
    fx.sim<SiltState>({
      name: 'silt',
      init: () => ({ grains: [], acc: 0 }),
      step(state, dt, t, rng, io) {
        const grains = state.grains;
        for (let i = grains.length - 1; i >= 0; i -= 1) {
          const g = grains[i]!;
          g.age += dt;
          if (g.age >= g.life) {
            grains[i] = grains[grains.length - 1]!;
            grains.pop();
          } else {
            g.vx += io.wind * dt;
            g.vx += (flow - g.vx) * Math.min(1, 0.75 * dt);
            g.vy -= settle * io.gravity * dt;
            g.vy -= g.vy * Math.min(1, 0.55 * dt);
            g.vx += Math.sin(g.age * 3.6 + g.phase) * 0.2 * dt;
            g.vy += Math.cos(g.age * 2.9 + g.phase) * 0.16 * dt;
            g.x += g.vx * dt;
            g.y += g.vy * dt;
            if (io.floor && g.y < io.floor.y) {
              g.y = io.floor.y;
              g.vy = Math.abs(g.vy) * io.floor.bounce;
              g.vx *= 1 - io.floor.friction;
            }
          }
        }
        if (io.stopped) {
          state.acc = 0;
          return;
        }
        state.acc += dt * emitRate * io.density;
        while (state.acc >= 1) {
          state.acc -= 1;
          if (grains.length < 560) {
            const r = reeds[rng.int(n)]!;
            const [tx, ty] = tipAt(r, t);
            const eps = 0.03;
            const [nx, ny] = tipAt(r, t + eps);
            const [px, py] = tipAt(r, t - eps);
            const tvx = (nx - px) / (2 * eps);
            const tvy = (ny - py) / (2 * eps);
            const a = rng.angle();
            const kick = rng.range(0.12, 0.5);
            const big = rng.next() < 0.16 ? 1 : 0;
            const base = big ? rng.range(0.05, 0.08) : rng.range(0.026, 0.05);
            const pickRole = rng.int(100);
            grains.push({
              x: tx + rng.range(-0.03, 0.03), y: ty + rng.range(-0.04, 0.02),
              vx: tvx * 0.6 + flow * 0.45 + Math.cos(a) * kick,
              vy: tvy * 0.6 + Math.sin(a) * kick * 0.35 - 0.04,
              age: 0, life: rng.range(1.1, 1.8),
              size: base * sizeK, puff: big,
              role: pickRole < 7 ? 0 : pickRole < 41 ? 1 : pickRole < 70 ? 2 : 3,
              phase: rng.range(0, TAU), spin: rng.range(-1.2, 1.2),
            });
          }
        }
      },
      draw(state, pen, _t, io) {
        if (io.density <= 0) return;
        const remain = io.stopped ? Math.max(0, 1 - io.sinceStop / 0.46) : 1;
        if (remain <= 0) return;
        for (const g of state.grains) {
          if (g.age > 0) {
            const u = g.age / g.life;
            const grow = Math.min(1, u / 0.12);
            const tail = Math.min(1, (1 - u) / 0.4);
            const fade = grow * tail;
            const size = g.size * (soft ? grow * (0.5 + 0.5 * tail) : fade) * remain;
            if (size > 0.003) {
              let role: Role;
              if (g.role === 0) role = u < 0.35 ? 'core' : 'accent';
              else if (g.role === 1) role = 'accent';
              else if (g.role === 2) role = u < 0.55 ? 'primary' : 'secondary';
              else role = 'secondary';
              const speed = Math.hypot(g.vx, g.vy);
              const rot = speed > 0.05 ? Math.atan2(g.vy, g.vx) : 0;
              pen.mark({
                x: g.x, y: g.y, sprite: 'mote',
                size, aspect: g.puff ? 1.25 : 2.1, rot,
                color: role, alpha: soft ? Math.min(1, fade * 1.2) * remain : 1,
                glow: role === 'core' ? 0.26 : 0.16,
              });
            }
          }
        }
      },
    });

    fx.sound('water', { loop: true, volume: 0.14 });
  };
}

export default defineEffect({
  id: 'nature.silt-reeds',
  title: 'Curling underwater reeds trailing silt',
  category: 'nature',
  use: 'Place on a seabed for a stand of reeds curling in the current as fine silt streams and settles from their moving tips.',
  find: {
    en: ['reeds curling underwater', 'silt trailing from reed tips', 'underwater reeds trailing silt', 'submerged grass releasing sediment', 'silt stream from swaying reeds'],
    zh: ['水下芦苇弯曲拖出淤泥', '芦苇弯曲拖尾泥沙', '水草摆动扬起泥沙', '水下芦苇丛与泥沙'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 3, release: 0.6,
  center: [1.35, 1.45], extent: 2.6, extentMax: 4.3,
  kind: 'strips', objects: ['reeds'],
  params: {
    count: { default: 6, min: 3, max: 8, about: 'Number of reed blades in the clump.' },
    height: { default: 2.9, min: 2, max: 3.3, about: 'Length of the tallest reed.' },
    spread: { default: 0.9, min: 0.55, max: 1.2, about: 'Half the distance between the outer roots.' },
    curl: { default: 1.55, min: 0.75, max: 2, about: 'How far the upper blade curls over in radians.' },
    sway: { default: 0.5, min: 0.15, max: 0.75, about: 'Side-to-side swing of the reeds in the current.' },
    width: { default: 0.16, min: 0.11, max: 0.22, about: 'Width of a reed blade.' },
    silt: { default: 180, min: 40, max: 220, about: 'Silt grains released per second from the tips.' },
    trail: { default: 0.24, min: 0.08, max: 0.3, about: 'Length of the dust trail behind each tip as a share of the loop.' },
    flow: { default: 0.5, min: 0.18, max: 0.85, about: 'Speed of the water current carrying the silt.' },
    settle: { default: 0.42, min: 0.12, max: 0.75, about: 'How fast the silt grains sink.' },
  },
  variants: {
    goldenSilt: {
      about: 'Warm ochre sediment pours from tall amber reeds in a steady current.',
      colors: ['#c98d35', '#6e4420', '#ffe29a', '#fff4d0'],
      params: { silt: 200, flow: 0.62, settle: 0.58, trail: 0.24, height: 3.1, curl: 1.7 },
    },
    deepKelp: {
      about: 'Tall blue-green blades curl slowly in a cold deep current, shedding a thin pale dust.',
      colors: ['#2f8f86', '#173f55', '#83dcc4', '#e6fff5'],
      params: { count: 7, height: 3.2, spread: 1.05, curl: 1.2, sway: 0.36, flow: 0.28, silt: 70, trail: 0.22 },
      speed: 0.82,
    },
    surge: {
      about: 'A fast surge whips short reeds far over and tears a heavy cloud of silt downstream.',
      colors: ['#6aa63f', '#234a2a', '#d6df72', '#f4ffd6'],
      params: { height: 2.35, curl: 1.85, sway: 0.7, flow: 0.75, settle: 0.28, silt: 195, trail: 0.2, width: 0.22 },
      speed: 1.3,
    },
    stillWater: {
      about: 'A calm shallow pool where short reeds barely move and fine silt drifts off gently.',
      params: { count: 5, height: 2.2, curl: 1.1, sway: 0.22, flow: 0.2, settle: 0.45, silt: 60, trail: 0.12 },
      speed: 0.7,
    },
  },
  build: growReeds(1),
  reduced: growReeds(0.18),
});
