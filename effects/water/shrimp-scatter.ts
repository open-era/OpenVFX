import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Particle, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

type Params = 'count' | 'reach' | 'spread' | 'size' | 'curl' | 'glints' | 'glintSize' | 'dart' | 'glintLife' | 'wake';

/** 1.8 s leaves room for the dart, its short coast and the glints' linger before everything shrinks away. */
const DURATION = 1.8;

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

interface Glint {
  /** Arc fraction along the shrimp's wake where the glint sits. */
  s: number;
  /** Seconds after the effect starts when the shrimp passes it. */
  birth: number;
  /** Seconds the glint twinkles. */
  life: number;
  sizeMul: number;
  phase: number;
  spin: number;
  dx: number;
  dy: number;
  companion: boolean;
  fleck: boolean;
}

interface Runner {
  x0: number;
  y0: number;
  z0: number;
  /** Signed depth travelled per unit of projected arc. */
  pitch: number;
  /** Launch direction, radians. */
  ang: number;
  /** Arc length of the dart, in units. */
  reach: number;
  /** Total turn of the path, radians (signed). */
  bend: number;
  /** Seconds before this shrimp launches. */
  delay: number;
  /** Half-length of this shrimp, in units. */
  size: number;
  /** Wriggle phase offset. */
  phase: number;
  /** Seeded curl of its body. */
  bodyCurl: number;
  glints: Glint[];
}

/** Point on a shrimp's curved dart path at arc fraction s (0 at its cluster spot, 1 at the end of its dart). */
function arcPoint(run: Runner, s: number): Vec2 {
  const f = clamp01(s);
  const b = run.bend;
  const l = run.reach * f;
  if (Math.abs(b) < 1e-5) return [run.x0 + l * Math.cos(run.ang), run.y0 + l * Math.sin(run.ang)];
  const r = run.reach / b;
  return [
    run.x0 + r * (Math.sin(run.ang + b * f) - Math.sin(run.ang)),
    run.y0 + r * (Math.cos(run.ang) - Math.cos(run.ang + b * f)),
  ];
}

/** Direction the shrimp faces at arc fraction s. */
function arcAngle(run: Runner, s: number): number {
  return run.ang + run.bend * clamp01(s);
}

/** Fraction of its dart the shrimp has covered at time t (seconds after the effect started). */
function progress(run: Runner, t: number, dart: number, coastTime: number): number {
  const e = ease.outCubic(clamp01((t - run.delay) / dart));
  const coast = ease.outCubic(clamp01((t - run.delay - dart) / coastTime));
  return 0.93 * e + 0.07 * coast;
}

/** Time (seconds after start) at which the shrimp reaches arc fraction s. */
function birthTime(run: Runner, s: number, dart: number, coastTime: number): number {
  let lo = run.delay;
  let hi = run.delay + dart + coastTime;
  for (let i = 0; i < 24; i += 1) {
    const mid = 0.5 * (lo + hi);
    if (progress(run, mid, dart, coastTime) < s) lo = mid;
    else hi = mid;
  }
  return hi;
}

/** One builder for the full and the calm reduced-motion version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const P = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(3, Math.min(10, Math.round(P.count * (calm ? 0.75 : 1) * (0.72 + 0.28 * fx.intensity))));
  const spread = P.spread * k;
  const reach = P.reach * k * (calm ? 0.72 : 1);
  const bodySize = P.size * k * (calm ? 1.06 : 1);
  const curl = P.curl * (calm ? 0.55 : 1);
  const gPerWake = Math.max(1, Math.round(P.glints * (calm ? 0.8 : 1)));
  const glintSize = P.glintSize * k * (calm ? 1.38 : 1.15);
  const dart = Math.min(1.0, P.dart * (calm ? 1.35 : 1));
  const coastTime = calm ? 0.32 : 0.42;
  const glintLife = Math.min(1.0, P.glintLife * (calm ? 1.35 : 1));
  const wakeWidth = P.wake * k * (calm ? 0.85 : 1);
  const spin = fx.rand.angle();
  const artPixels = fx.look.theme.pixel > 0;
  const runs: Runner[] = [];

  for (let i = 0; i < n; i += 1) {
    const ang = spin + ((i + 0.5) * TAU) / n + fx.rand.range(-0.5, 0.5) * (0.55 * TAU / n);
    const r0 = spread * (0.2 + 0.8 * Math.sqrt(fx.rand.next()));
    const reachI = reach * (0.78 + 0.22 * fx.rand.next());
    const side = fx.rand.next() < 0.5 ? 1 : -1;
    const bend = curl * (0.55 + 0.45 * fx.rand.next()) * side;
    const delay = (i / n) * 0.10 * (calm ? 1.25 : 1) + fx.rand.next() * 0.03;
    const sz = bodySize * (0.84 + 0.32 * fx.rand.next());
    const phase = fx.rand.next();
    const bodyCurl = fx.rand.range(-0.24, 0.24);
    const run: Runner = {
      x0: Math.cos(ang) * r0,
      y0: Math.sin(ang) * r0,
      z0: spread * (i % 2 ? -1 : 1) * (0.12 + 0.38 * phase),
      pitch: (i % 2 ? -1 : 1) * (0.28 + 0.39 * phase),
      ang,
      reach: reachI,
      bend,
      delay,
      size: sz,
      phase,
      bodyCurl,
      glints: [],
    };
    runs.push(run);
  }

  // Glints are placed along each wake at build time, using the same path and timing the layers draw.
  for (const run of runs) {
    for (let j = 0; j < gPerWake; j += 1) {
      const s = clamp01(0.10 + 0.84 * ((j + 0.5 + 0.5 * fx.rand.range(-1, 1)) / gPerWake));
      const birth = birthTime(run, Math.min(0.96, Math.max(0.06, s)), dart, coastTime);
      run.glints.push({
        s: Math.min(0.96, Math.max(0.06, s)),
        birth,
        life: glintLife * fx.rand.range(0.8, 1.25),
        sizeMul: fx.rand.range(0.78, 1.2),
        phase: fx.rand.angle(),
        spin: fx.rand.range(-1.5, 1.5),
        dx: Math.cos(fx.rand.angle()),
        dy: Math.sin(fx.rand.angle()),
        companion: fx.rand.next() < 0.72,
        fleck: fx.rand.next() < 0.55,
      });
    }
  }

  // The little pop at the cluster when the shrimp break away.
  const burstSize = (0.3 + 0.16 * P.spread) * k * (calm ? 0.85 : 1);
  fx.shape(ring, {
    name: 'burst',
    at: 0,
    dur: 0.26,
    size: burstSize,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    alpha: keys([0, 0.7], [0.14, 1], [0.5, 0.5], [1, 0]),
    glow: 0.55,
    p: {
      radius: (u: number) => 0.12 + 0.83 * ease.outCubic(u),
      width: keys([0, 0.2], [0.5, 0.09], [1, 0.03]),
      bloom: 1,
    },
  });

  // Shape and ribbon positions are planar. The shell, wake and glints instead share one spatial flight per dart.
  const sizeEnv = keys([0, 0.72], [0.06, 1], [0.66, 1], [0.86, 0.66], [1, 0]);
  const waveEnv = keys([0, 0.5], [0.11, 1], [0.42, 0.82], [0.74, 0.55], [1, 0.4]);
  const wakeWidthEnv = keys([0, 0], [0.05, 0.8], [0.1, 1], [0.55, 1], [0.78, 0.6], [0.9, 0.12], [0.94, 0], [1, 0]);
  const wakeAlphaEnv = keys([0, 0], [0.04, 1], [0.82, 1], [0.9, 0.35], [0.94, 0], [1, 0]);
  for (const run of runs) {
    const origin = {
      from: { shape: 'point', at: [run.x0, run.y0] },
      flight: { from3d: { shape: 'sphere', at: [run.x0, run.y0, run.z0], r: 0 } },
      life: DURATION, alphaOver: 1, drag: 3,
    } as const;
    // Advance from the flight's own z origin. A planar emission starts at zero and stays on its drawing plane.
    const depth = (s: number) => run.reach * s * (run.pitch + 0.38 * run.bend * (1 - s));
    const travel = (t: number) => progress(run, t, dart, coastTime);

    // A disc's opaque radius contracts with the theme's soft edge. Keep the drawn widths in effect units.
    const radius = 0.86 - Math.min(0.43, fx.look.edge * 0.5);
    const scale = run.size * 1.51 / 1.32; // Original shrimp quad half-size and shader UV scale.

    // Tapered bands of overlapping scales keep the path attached as the camera turns.
    const bands = ['secondary', 'primary', 'core'] as const;
    for (const [i, color] of bands.entries()) {
      const start = i === 0 ? 0 : i === 1 ? 0.5 : 0.84;
      const span = i === 0 ? 0.5 : i === 1 ? 0.34 : 0.16;
      fx.sprites({ ...origin, name: 'wakes', sprite: 'disc', color, glow: 0.45,
        count: Math.ceil(72 * span), size: wakeWidth / (2 * radius), alphaOver: wakeAlphaEnv,
        each(p) {
          const q = travel(p.age);
          const end = Math.max(0, q - 0.56 * scale * sizeEnv(p.u) / run.reach);
          const s = start + span * (p.i + 0.5) / p.n;
          const [x, y] = arcPoint(run, end * s);
          p.x += x - run.x0;
          p.y += y - run.y0;
          if (p.z !== 0) p.z += depth(end * s);
          p.rot = arcAngle(run, end * s);
          p.size *= q * wakeWidthEnv(p.u) * s ** 0.55;
          p.aspect = Math.max(1, 0.75 * run.reach * span * end / (p.n * Math.max(0.001, radius * p.size)));
          if (!end) p.size = 0;
        },
      });
    }

    // Sample the shrimp shape's arched spine in local coordinates. Each piece follows the
    // same spatial tangent as its wake, including the fan when the abdomen flexes.
    const body = { ...origin, name: 'shrimp', sprite: 'disc', glow: 0.18, size: scale / radius } as const;
    function spine(t: number, u: number): number {
      const x = 1.18 * t - 0.58;
      const tail = Math.max(0, 1 - 1.9 * t) ** 2;
      const wave = calm ? 0.3 + 0.1 * Math.sin(TAU * u) : waveEnv(u);
      const phase = run.phase + u * (calm ? 3.5 : 8.5);
      const curl = run.bodyCurl + 0.16 * Math.sin(TAU * (1.5 * u + run.phase));
      return 0.1 - 0.42 * x * x + tail * (-0.1 + 0.4 * curl + 0.18 * wave * Math.sin(TAU * phase + 5.2 * t));
    }
    const shellRadius = (t: number) => 0.052 + 0.158 * Math.exp(-(((t - 0.58) / 0.27) ** 2));
    function shell(p: Particle, x: number, y: number, half: number, width: number, turn = 0): void {
      const q = travel(p.age);
      const [cx, cy] = arcPoint(run, q);
      const a = arcAngle(run, q);
      const sz = scale * sizeEnv(p.u);
      p.x += cx - run.x0 + sz * (x * Math.cos(a) - y * Math.sin(a));
      p.y += cy - run.y0 + sz * (x * Math.sin(a) + y * Math.cos(a));
      if (p.z !== 0) p.z += depth(q) + sz * x * (run.pitch + 0.38 * run.bend * (1 - 2 * q));
      p.rot = a + turn;
      p.size *= width * sizeEnv(p.u);
      p.aspect = half / width;
    }
    fx.sprites({ ...body, color: 'secondary', count: 3,
      each(p) {
        const side = (2 * p.i + 1) / p.n - 1;
        const angle = Math.atan2(spine(0.02, p.u) - spine(0.16, p.u), -0.14 * 1.18) + side * 0.83;
        shell(p, -0.58 + 0.16 * Math.cos(angle), spine(0, p.u) + 0.16 * Math.sin(angle), 0.215, 0.076, angle);
      },
    });
    fx.sprites({ ...body, color: 'secondary', count: 3,
      each(p) {
        const f = p.i / p.n;
        const dx = f === 0 ? 0.3 : 0.38;
        const dy = f === 0 ? 0.09 : 0.16 + 0.36 * f;
        shell(p, 0.6 + dx / 2, spine(1, p.u) + dy / 2, 0.55 * Math.hypot(dx, dy), f === 0 ? 0.045 : 0.028, Math.atan2(dy, dx));
      },
    });
    fx.sprites({ ...body, color: 'primary', count: 10,
      each(p) {
        const t = (p.i + 0.5) / p.n;
        const x = 1.18 * t - 0.58;
        const r = shellRadius(t);
        const turn = Math.atan2(spine(t + 0.04, p.u) - spine(t - 0.04, p.u), 0.08 * 1.18);
        shell(p, x, spine(t, p.u), Math.max(r, 1.22 / p.n), r, turn);
      },
    });
    // Transverse grooves on the abdomen and three swimmerets over the lower edge of the thorax.
    fx.sprites({ ...body, color: 'secondary', count: 3, alpha: 0.58,
      each(p) {
        const t = (0.8 + 3 * p.i / p.n) / 7.5;
        shell(p, 1.18 * t - 0.58, spine(t, p.u), shellRadius(t), 0.024, 1.8);
      },
    });
    fx.sprites({ ...body, color: 'secondary', count: 3,
      each(p) {
        const t = 0.5 + 0.24 * p.i / p.n;
        shell(p, 1.18 * t - 0.63, spine(t, p.u) - 0.8 * shellRadius(t) - 0.075, 0.125, 0.036, 0.98);
      },
    });
    // Follow the changing shell thickness so the accent stripe bends with the back.
    fx.sprites({ ...body, color: 'accent', count: 5,
      each(p) {
        const t = 0.16 + 0.76 * (p.i + 0.5) / p.n;
        const x = 1.18 * t - 0.58;
        const r = shellRadius(t);
        const turn = Math.atan2(spine(t + 0.04, p.u) - spine(t - 0.04, p.u)
          + 0.54 * (shellRadius(t + 0.04) - shellRadius(t - 0.04)), 0.08 * 1.18);
        shell(p, x, spine(t, p.u) + 0.54 * r, 0.62 / p.n, 0.36 * r, turn);
      },
    });
    fx.sprites({ ...body, color: 'ink', count: 1,
      each(p) { shell(p, 0.4684, spine(0.88, p.u) + 0.065, 0.056, 0.056); },
    });
    fx.sprites({ ...body, color: 'accent', count: 1,
      each(p) { shell(p, 0.4844, spine(0.88, p.u) + 0.083, 0.018, 0.018); },
    });

    // Matched indices keep the flare and both flecks together even at reduced density.
    const glintColors = artPixels ? ['core', 'accent'] as const : ['core', 'accent', 'primary'] as const;
    for (const color of glintColors) {
      fx.sprites({ ...origin, name: 'glints', gravity: 0.22, sprite: color === 'core' ? 'flare' : 'mote',
        count: gPerWake, color, size: glintSize, glow: color === 'primary' ? 0.7 : 1,
        each(p) {
          const g = run.glints[Math.floor((p.i + 0.5) * gPerWake / p.n)]!;
          const age = p.age - g.birth;
          const span = Math.min(g.life, DURATION - g.birth);
          if (age < 0 || age >= span || (color === 'accent' && !g.companion) || (color === 'primary' && !g.fleck)) {
            p.size = 0;
            return;
          }
          const gg = age / span;
          const rise = ease.outCubic(clamp01(gg / 0.16));
          const fadeAt = color === 'core' ? 0.5 : color === 'accent' ? 0.36 : 0.28;
          const fall = 1 - ease.in(clamp01((gg - fadeAt) / (1 - fadeAt)));
          const s = Math.min(0.99, g.s + 0.045 * gg);
          const [x, y] = arcPoint(run, s);
          const a = arcAngle(run, s);
          const drift = 0.06 * k * gg;
          const wob = 0.024 * k * Math.sin(gg * TAU * (calm ? 0.6 : 1.2) + g.phase);
          p.x += x - run.x0 + Math.cos(a) * drift - Math.sin(a) * wob;
          p.y += y - run.y0 + Math.sin(a) * drift + Math.cos(a) * wob;
          if (p.z !== 0) p.z += depth(s) + run.pitch * drift + wob;
          p.rot = g.phase + g.spin * gg * (calm ? 0.4 : 1);
          p.size *= g.sizeMul * rise * fall;
          if (color === 'core') {
            const lo = calm ? 0.78 : 0.64;
            p.size *= lo + (1 - lo) * Math.abs(Math.sin(gg * TAU * (calm ? 0.6 : 1.6) + g.phase));
          } else if (color === 'accent') {
            const off = glintSize * (artPixels ? 0.44 : 0.55) * (0.8 + 0.4 * gg);
            p.x += g.dx * off; p.y += g.dy * off;
            if (p.z !== 0) p.z += off * 0.4;
            p.size *= (artPixels ? 0.34 : 0.61) * (0.68 + 0.32 * Math.abs(Math.sin(gg * 9 + g.phase)));
          } else {
            const off = glintSize * 0.62 * (1.1 - 0.3 * gg);
            p.x -= (g.dx + g.dy * 0.4) * off; p.y += (g.dx * 0.4 - g.dy) * off;
            if (p.z !== 0) p.z -= off * 0.4;
            p.size *= 0.28;
          }
          if (p.y < (fx.look.floor?.y ?? -Infinity)) p.size = 0;
        },
      });
    }
  }

  fx.sound('shimmer', { at: 0.04, volume: 0.5, pitch: 1.12 });
  fx.sound('whoosh', { at: 0, volume: 0.3, pitch: 1.35 });
}

export default defineEffect({
  id: 'water.shrimp-scatter',
  title: 'Shrimp scatter glints',
  category: 'water',
  use: 'Play where a startled cluster of tiny shrimp darts apart, leaving a spray of silver glints twinkling in their wakes.',
  find: {
    en: [
      'scattering shrimp leave silver glints',
      'tiny shrimp dart apart',
      'startled shrimp scatter',
      'shrimp wake sparkles',
      'silver glints in shrimp wakes',
      'cluster of small shrimp darts away',
      'shimmering wake of a small creature',
    ],
    zh: ['小虾四散', '虾群受惊散开', '虾散开留下银色闪光', '虾群惊散 银色闪光', '小虾 闪亮拖尾', '虾群逃散'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.95,
  extentMax: 4.25,
  kind: 'flock',
  objects: [],
  elemental: true,
  params: {
    count: { default: 6, min: 3, max: 7, about: 'Number of tiny shrimp in the scattering cluster.' },
    reach: { default: 2, min: 1.1, max: 2.6, about: 'How far each shrimp darts outward from the cluster, in units.' },
    spread: { default: 0.34, min: 0.08, max: 0.6, about: 'Radius of the tight cluster the shrimp start in, in units.' },
    size: { default: 0.34, min: 0.22, max: 0.44, about: 'Half-length of one shrimp, in units.' },
    curl: { default: 0.9, min: 0.1, max: 1.35, about: 'How far each shrimp\'s path bends as it darts away, in radians.' },
    glints: { default: 3, min: 1, max: 5, about: 'Glints left twinkling in each shrimp\'s wake.' },
    glintSize: { default: 0.19, min: 0.11, max: 0.28, about: 'Size of each glint sparkle, in units.' },
    dart: { default: 0.42, min: 0.26, max: 0.72, about: 'Seconds a shrimp takes to dart across its wake.' },
    glintLife: { default: 0.55, min: 0.3, max: 0.85, about: 'Seconds each wake glint keeps twinkling before it fades away.' },
    wake: { default: 0.085, min: 0.035, max: 0.15, about: 'Width of the silvery streak trailing each shrimp.' },
  },
  variants: {
    silver: {
      about: 'A pale silver school shining white and ice-blue glints across each wake.',
      colors: ['#cfe6f2', '#4c79a0', '#f4fbff', '#ffffff'],
      params: { glints: 4, glintSize: 0.21, count: 7, wake: 0.12 },
    },
    tiny: {
      about: 'A quick handful of four smaller shrimp dash a short way, each leaving a couple of bright glints.',
      params: { count: 4, size: 0.33, reach: 2.15, spread: 0.28, glints: 2, glintSize: 0.28, curl: 0.45, wake: 0.13 },
      speed: 1.1,
    },
    cascade: {
      about: 'A wide fan of seven shrimp and dense sparkling clusters of glints along every wake.',
      params: { count: 7, reach: 2.4, spread: 0.56, size: 0.34, glints: 5, glintSize: 0.24, curl: 1.1, wake: 0.11 },
    },
    slowDrift: {
      about: 'A slow, lazy scatter with glints that hang and blink for longer in the water.',
      params: { dart: 0.7, glintLife: 0.85, curl: 0.22, wake: 0.11, glintSize: 0.18 },
      speed: 0.65,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
