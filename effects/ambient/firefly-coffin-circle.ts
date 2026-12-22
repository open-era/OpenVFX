import { clamp01, defineEffect, ease, hash01, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { coffinGround, uprightCoffin } from '../../shapes/firefly-coffin-circle.ts';

type Params = 'count' | 'radius' | 'depth' | 'coffinSize' | 'fireflies' | 'blink' | 'glow' | 'hover';
type Gust = { x: number; y: number; vx: number; vy: number };

/** Three seconds: a whole number of drawings at 15 fps (45) and 12 fps (36), so the loop never stutters. */
const PERIOD = 3;
const RELEASE = 0.75;
/** The coffin's half-height as a share of the half-size of its shape quad, leaving room for its glow. */
const FACE = 0.80;

interface Coffin {
  idx: number;
  ang: number;
  gx: number;
  gy: number;
  gz: number;
  h: number;
  lean: number;
}

interface Fly {
  a0: number;
  lap: number;
  amp: number;
  phase: number;
  rad: number;
  radPhase: number;
  hgt: number;
  bobPhase: number;
  blinks: number;
  blinkPhase: number;
  size: number;
  tint: number;
}

/** Periodic firefly flash: a quick rise, a bright hold, then a long soft tail back to rest. */
function blinkAt(u: number, blinks: number, phase: number): number {
  const c = (((u * blinks + phase) % 1) + 1) % 1;
  if (c < 0.06) {
    const t = c / 0.06;
    return t * t * (3 - 2 * t);
  }
  if (c < 0.20) return 1 - 0.10 * (c - 0.06) / 0.14;
  if (c < 0.78) {
    const t = (c - 0.20) / 0.58;
    return 0.90 * Math.pow(1 - t, 2.0);
  }
  return 0;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { count, radius, depth, coffinSize, fireflies, blink, glow, hover } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const onLight = fx.look.backdrop === 'light';
  const glowMul = glow;
  const playSeed = fx.rand.int(0x7fffffff);
  const R = radius * k;
  const D = depth;

  // ---- The coffins: evenly spaced on the projected ring, fitted so their shoulders do not pile up.
  const n = Math.max(4, Math.min(8, Math.round(count)));
  const start = fx.rand.range(-0.22, 0.22);
  const feet: [number, number][] = [];
  for (let j = 0; j < n; j++) {
    const a = start + (j / n) * TAU;
    feet.push([R * Math.cos(a), R * D * Math.sin(a)]);
  }
  let gap = Infinity;
  for (let j = 0; j < n; j++) {
    const p = feet[j]!;
    const q = feet[(j + 1) % n]!;
    gap = Math.min(gap, Math.hypot(p[0] - q[0], p[1] - q[1]));
  }
  const Hc = Math.min(coffinSize * k, gap / 1.55);
  const coffins: Coffin[] = [];
  for (let j = 0; j < n; j++) {
    const a = start + (j / n) * TAU;
    const scl = 1 - 0.13 * Math.sin(a);
    coffins.push({ idx: j, ang: a, gx: R * Math.cos(a), gy: R * Math.sin(a), gz: R * D * Math.sin(a), h: Hc * scl, lean: fx.rand.range(-0.05, 0.05) });
  }
  const drawOrder = [...coffins].sort((a, b) => b.gz - a.gz);

  // ---- The fireflies: analytic closed-loop paths and flashes, so the loop closes exactly.
  const total = Math.max(4, Math.round(fireflies * fx.intensity));
  const flies: Fly[] = [];
  for (let i = 0; i < total; i++) {
    const pick = fx.rand.next();
    const style = calm ? 0 : pick < 0.42 ? (pick < 0.21 ? 1 : -1) : 0;
    const hr = fx.rand.next();
    const amp = style !== 0 ? fx.rand.range(0.12, 0.34) : fx.rand.range(0.30, 0.72);
    flies.push({
      a0: start + fx.rand.next() * TAU,
      lap: style,
      amp: amp * (calm ? 0.38 : 1),
      phase: fx.rand.next(),
      rad: style !== 0 ? fx.rand.range(0.86, 1.16) : fx.rand.range(0.52, 1.15),
      radPhase: fx.rand.next(),
      hgt: Hc * (0.30 + hover * (0.42 + 0.68 * hr)),
      bobPhase: fx.rand.next(),
      blinks: Math.max(1, Math.min(7, Math.round(blink * (1.6 + 1.9 * fx.rand.next())))),
      blinkPhase: fx.rand.next(),
      size: 0.78 + 0.46 * fx.rand.next(),
      tint: fx.rand.next(),
    });
  }
  const motion = calm ? 0.32 : 1;

  // One sample per instant, shared by every layer: the firefly positions and flash levels.
  const memoFlies: { x: number; y: number; b: number }[] = [];
  for (let i = 0; i < flies.length; i++) memoFlies.push({ x: 0, y: 0, b: 0 });
  let sampleU = NaN;
  const sampleFlies = (u: number): void => {
    if (u === sampleU) return;
    sampleU = u;
    for (let i = 0; i < flies.length; i++) {
      const f = flies[i]!;
      const st = memoFlies[i]!;
      const sway = Math.sin(TAU * (u + f.phase));
      const sway2 = Math.sin(TAU * (2 * u + f.phase * 1.7 + 0.31));
      const ang = f.a0 + TAU * f.lap * u + f.amp * (sway + 0.38 * sway2);
      const r = R * (f.rad + 0.07 * Math.sin(TAU * (2 * u + f.radPhase)));
      st.x = r * Math.cos(ang);
      st.y = r * D * Math.sin(ang) + f.hgt + 0.12 * Hc * motion * Math.sin(TAU * (2 * u + f.bobPhase));
      st.b = blinkAt(u, f.blinks, f.blinkPhase);
    }
  };

  // How strongly each coffin is lit at a moment: the flashed glow of every nearby firefly, plus a faint breathing rest.
  const memoLit: number[] = [];
  for (let j = 0; j < coffins.length; j++) memoLit.push(0);
  let litU = NaN;
  const computeLit = (c: Coffin, u: number): number => {
    let keep = 1;
    const rx = 0.42 + 0.62 * c.h;
    const ry = 0.52 + 0.85 * c.h;
    const cx = c.gx;
    const cy = c.gz + c.h;
    for (let i = 0; i < flies.length; i++) {
      const st = memoFlies[i]!;
      if (st.b >= 0.02) {
        const dx = (st.x - cx) / rx;
        const dy = (st.y - cy) / ry;
        const d2 = dx * dx + dy * dy;
        if (d2 <= 5.0) keep *= 1 - st.b * Math.exp(-d2 * 1.25) * 0.94;
      }
    }
    const ambient = 0.06 + 0.03 * Math.sin(TAU * 3 * u + c.idx * 1.3);
    return clamp01(ambient + (1 - ambient) * (1 - keep) * (0.5 + 0.42 * glowMul));
  };
  const coffLit = (idx: number, u: number): number => {
    if (u !== litU) {
      litU = u;
      sampleFlies(u);
      for (let j = 0; j < coffins.length; j++) memoLit[j] = computeLit(coffins[j]!, u);
    }
    return memoLit[idx]!;
  };
  const groundLit = (u: number): number => {
    let sum = 0;
    for (let j = 0; j < coffins.length; j++) sum += coffLit(j, u);
    return clamp01((sum / coffins.length) * (0.55 + 0.45 * glowMul));
  };

  const spacing = TAU * R / Math.max(1, total);
  const flySize = Math.min(0.135, Math.max(0.058, spacing * 0.34)) * k;
  const haloReach = flySize * (1.1 + 0.8 * glowMul);
  const glintSize = flySize * (0.95 + 0.45 * glowMul);
  const markScale = soft ? 1 : 0.50;

  // ---- 1. The packed earth under the ring, taking the fireflies' reflected light (part: ground).
  const groundW = R * 1.42 + 0.12;
  fx.shape(coffinGround, {
    name: 'ground', space: 'ground', facing: 'floor', dur: PERIOD, loop: true,
    pos: [0, 0, 0.01], size: [groundW, groundW],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.18 : 0,
    p: { lit: (u) => groundLit(u) },
    close: { size: keys([0, 1], [0.18, 0.86], [0.54, 0]) },
  });

  // ---- 2. The standing coffins, drawn back to front, each brightening as fireflies flash beside it (part: coffins).
  for (const c of drawOrder) {
    fx.shape(uprightCoffin, {
      name: 'coffins', space: 'ground', facing: 'upright', dur: PERIOD, loop: true,
      pos: [c.gx, c.gy, c.h], size: c.h / FACE, rot: c.lean,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.18 : 0,
      p: { lit: (u) => coffLit(c.idx, u) },
      close: { size: keys([0, 1], [0.18, 0.86], [0.54, 0]) },
    });
  }

  // ---- 2b. Subtle 3D ribbon wakes trailing two orbiting fireflies around the coffin ring.
  for (const w of [0, 1]) {
    const dir = w === 0 ? 1 : -1;
    const baseAng = start + w * Math.PI;
    const wRad = R * (w === 0 ? 0.96 : 0.78);
    const wHgt = Hc * (0.65 + 0.45 * hover * (w === 0 ? 0.85 : 0.48));
    fx.ribbon({
      name: 'fireflies',
      space: 'ground',
      dur: PERIOD,
      segments: 16,
      color: w === 0 ? ['accent', 'core'] : ['primary', 'accent'],
      glow: soft ? 0.65 : 0.14,
      taper: s => Math.sin(Math.PI * s) ** 0.7,
      width: (u) => (calm ? 0.032 : 0.055) * k * (0.55 + 0.45 * Math.sin(TAU * (u * 2 + w * 0.4)) ** 2),
      alpha: (u) => (soft ? 0.55 : 0.75) * (0.45 + 0.55 * Math.sin(TAU * (u + w * 0.3)) ** 2),
      close: { alpha: keys([0, 1], [0.22, 0]) },
      path: (s, u) => {
        const a = baseAng + dir * TAU * u - dir * (1 - s) * 0.9;
        const z = wHgt + 0.18 * Hc * motion * Math.sin(TAU * (2 * u + s * 0.35 + w * 0.5));
        return [wRad * Math.cos(a), wRad * Math.sin(a), z];
      },
    });
  }

  // ---- 3. The fireflies themselves: glowing bodies and soft halos drifting around the ring (part: fireflies).
  const gustStep = (s: Gust, dt: number, io: { wind: number; gravity: number }): void => {
    s.vx += (io.wind - 11 * s.x - 5.5 * s.vx) * dt;
    s.vy += (fx.look.lift + 0.35 * (1 - io.gravity) - 11 * s.y - 5.5 * s.vy) * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
  };
  const gustOffset = (s: Gust): [number, number] => [
    s.x / (1 + Math.abs(s.x) / (0.30 * R + 0.2)),
    s.y / (1 + Math.abs(s.y) / (0.30 * R * D + 0.35)),
  ];
  const jitterOf = (i: number, tick: number, axis: number): number => {
    const jit = 0.24 * fx.look.jitter;
    return jit ? jit * (hash01(playSeed, i, 41 + axis, tick) - 0.5) : 0;
  };
  const leaveOf = (i: number, io: { stopped: boolean; sinceStop: number }): number => {
    if (!io.stopped) return 1;
    const startOut = (i % 4) * 0.11;
    return 1 - ease.smooth(clamp01((io.sinceStop / RELEASE - startOut) / 0.34));
  };

  fx.sim<Gust>({
    name: 'fireflies',
    init: () => ({ x: 0, y: 0, vx: 0, vy: 0 }),
    step(s, dt, _t, _rng, io) { gustStep(s, dt, io); },
    draw(s, pen, t, io) {
      if (io.density <= 0) return;
      const m = Math.max(1, Math.round(flies.length * io.density));
      const [dx, dy] = gustOffset(s);
      const u = (((t / PERIOD) % 1) + 1) % 1;
      sampleFlies(u);
      const opening = ease.outCubic(clamp01(t / 0.32));
      const tick = Math.floor(t * 24 + 1e-6);
      for (let i = 0; i < m; i++) {
        const f = flies[i]!;
        const st = memoFlies[i]!;
        const leave = leaveOf(i, io);
        if (leave > 0.001) {
          const x = st.x + dx + jitterOf(i, tick, 0);
          const rawY = st.y + dy + jitterOf(i, tick, 1);
          const y = io.floor && rawY < io.floor.y ? io.floor.y : rawY;
          const b = st.b;
          const born = opening * leave;
          const role: Role = f.tint < 0.52 ? 'accent' : 'primary';
          if (soft) {
            const hs = haloReach * f.size * (0.40 + 0.78 * b) * born;
            if (hs > 0.004) {
              pen.mark({ x, y, sprite: 'glow', color: role, glow: 1, size: hs,
                alpha: Math.min(1, (0.06 + 0.28 * glowMul * b) * born) * (onLight ? 0.85 : 1) });
            }
          }
          const body = flySize * f.size * markScale * born * (0.52 + 0.86 * b);
          if (body > 0.004) {
            pen.mark({ x, y, sprite: 'mote', color: b > 0.7 ? 'core' : role, size: body,
              alpha: soft ? Math.min(1, 0.34 + 0.70 * b) * born : 1, glow: 0.95, rand: f.tint });
          }
        }
      }
    },
  });

  // ---- 4. Bright glints at the crest of each flash (part: glints).
  fx.sim<Gust>({
    name: 'glints',
    init: () => ({ x: 0, y: 0, vx: 0, vy: 0 }),
    step(s, dt, _t, _rng, io) { gustStep(s, dt, io); },
    draw(s, pen, t, io) {
      if (io.density <= 0) return;
      const m = Math.max(1, Math.round(flies.length * io.density));
      const [dx, dy] = gustOffset(s);
      const u = (((t / PERIOD) % 1) + 1) % 1;
      sampleFlies(u);
      const opening = ease.outCubic(clamp01(t / 0.32));
      const tick = Math.floor(t * 24 + 1e-6);
      for (let i = 0; i < m; i++) {
        const f = flies[i]!;
        const st = memoFlies[i]!;
        const leave = leaveOf(i, io);
        if (leave > 0.001) {
          const crest = clamp01((st.b - 0.60) / 0.40);
          if (crest > 0.04) {
            const born = opening * leave;
            const gs = glintSize * f.size * markScale * born * (0.45 + 0.85 * ease.outCubic(crest));
            if (gs > 0.004) {
              const x = st.x + dx + jitterOf(i, tick, 0);
              const rawY = st.y + dy + jitterOf(i, tick, 1);
              const y = io.floor && rawY < io.floor.y ? io.floor.y : rawY;
              pen.mark({ x, y, sprite: 'flare', color: 'core', glow: 1, size: gs,
                alpha: soft ? Math.min(1, 0.94 * crest) * born : 1,
                rot: pixel ? 0 : 0.5 * (f.tint - 0.5) + 0.35 * motion * Math.sin(TAU * (u + f.phase)) });
            }
          }
        }
      }
    },
  });

  // ---- 5. A soft ambient light for hosts with lighting, breathing with the flashes (part: fireflies).
  fx.light({
    name: 'fireflies', color: 'accent', radius: R * 2.2 + 0.9,
    intensity: (u) => (0.35 + 0.65 * groundLit(u)) * (0.5 + 0.35 * glowMul) * (calm ? 0.85 : 1),
    close: { alpha: keys([0, 1], [0.18, 0.72], [0.85, 0]) },
  });

  fx.sound('shimmer', { loop: true, volume: 0.26, pitch: 0.95 });
  fx.sound('sparkle', { when: 'stop', volume: 0.24, pitch: 0.86 });
}

export default defineEffect({
  id: 'ambient.firefly-coffin-circle',
  title: 'Fireflies lighting a coffin circle',
  category: 'ambient',
  use: 'Place at the centre of a ring of standing coffins to show drifting fireflies flashing green-gold light across each casket in turn; keep it playing while the vigil lasts.',
  find: {
    en: ['fireflies lighting circle of coffins', 'ring of coffins lit by fireflies', 'firefly vigil over coffins', 'circle of standing caskets', 'ghost lights around coffins', 'graveyard firefly circle'],
    zh: ['萤火虫照亮一圈棺材', '萤火虫围着棺材', '棺材环守夜', '墓地萤火', '一圈立着的棺材'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.8,
  extentMax: 4.15,
  center: [0, 0.55],
  kind: 'motes',
  objects: ['coffins', 'ground'],
  params: {
    count: { default: 6, min: 4, max: 8, about: 'Number of coffins standing in the circle, rounded to a whole number.' },
    radius: { default: 1.72, min: 1.2, max: 2.35, about: 'Radius of the circle of coffins in effect units.' },
    depth: { default: 0.62, min: 0.36, max: 1, about: 'Projected depth of the circle, with 1 for a view from straight above.' },
    coffinSize: { default: 0.6, min: 0.45, max: 0.78, about: 'Half-height of each standing coffin before fitting the spacing.' },
    fireflies: { default: 22, min: 8, max: 46, about: 'Number of fireflies drifting around the coffins.' },
    blink: { default: 1, min: 0.5, max: 2, about: 'How often the fireflies flash; 1 gives one or two flashes each per cycle, 2 a busy flicker.' },
    glow: { default: 1, min: 0.35, max: 1.9, about: 'Brightness and reach of each firefly halo and the light it casts on the coffins.' },
    hover: { default: 0.9, min: 0.2, max: 1.4, about: 'How high above the ring the fireflies hover, as a share of the coffin height.' },
  },
  variants: {
    greenVigil: {
      about: 'Green-gold fireflies pulse over dark wooden caskets in a quiet graveyard vigil.',
      colors: ['#d8e86a', '#3a2a1a', '#e6ff6a', '#fffce0'],
      params: { count: 6, radius: 1.8, depth: 0.6, coffinSize: 0.62, fireflies: 26, blink: 0.8, glow: 1.2, hover: 0.85 },
    },
    marshSwarm: {
      about: 'A dense cloud of cyan fireflies hovers low and wide over a broad ring of pale coffins.',
      colors: ['#8fe9ff', '#24466b', '#c8ffb0', '#ffffff'],
      params: { count: 8, radius: 2.1, depth: 0.46, coffinSize: 0.5, fireflies: 38, blink: 1.5, glow: 1.5, hover: 0.55 },
    },
    emberFlies: {
      about: 'A few large amber fireflies drift slowly around a tight ring of tall warm coffins.',
      colors: ['#ffb347', '#4f2a20', '#ffd873', '#fff6dc'],
      params: { count: 5, radius: 1.45, depth: 0.72, coffinSize: 0.7, fireflies: 10, blink: 0.55, glow: 1.55, hover: 1.0 },
      speed: 0.8,
    },
    closeRing: {
      about: 'Eight small coffins stand in a high round ring while a quick quiet swarm flickers above them.',
      params: { count: 8, radius: 2, depth: 0.86, coffinSize: 0.48, fireflies: 34, blink: 1.8, glow: 0.7, hover: 0.75 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
