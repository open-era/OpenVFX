import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Particle, Pen, Role, RngLike } from '../../core/index.ts';
import { sandHaze } from '../../shapes/sandstorm.ts';

type Params = 'bees' | 'height' | 'beeSize' | 'gather' | 'stand' | 'gust' | 'scatter' | 'sand' | 'dust' | 'debris';

// One shot: the swarm gathers, holds as a humanoid, then a driven gust of sand tears it apart.
const DURATION = 3.4;
// Declared square (center and half-size) is one constant so every layer and the sim clip to the same frame.
const CX = 0.35;
const CY = 1.35;
const EXT = 2.8;
const BASE_Y = 0.05;
// Downward pull on a bee: the spring keeps a slight sag while it hovers, and lets scattered bees drop.
const G_BEE = 3.2;
// Downward pull on a bee once the gust has torn it loose.
const G_FALL = 3.0;

const smooth = (x: number): number => ease.smooth(clamp01(x));

interface Pt { x: number; y: number }

/** A point inside the torso trapezoid, in height-normalized coordinates (0 at the feet, 1 at the top). */
function torsoHalf(y: number): number {
  if (y < 0.52) return 0.105 - (y - 0.47) * (0.105 - 0.085) / 0.05;
  if (y < 0.74) return 0.085 + (y - 0.52) * (0.135 - 0.085) / 0.22;
  return 0.135 - (y - 0.74) * (0.135 - 0.11) / 0.06;
}

function torsoPoint(rng: RngLike): Pt {
  const y = 0.47 + rng.next() * 0.33;
  return { x: (rng.next() * 2 - 1) * torsoHalf(y), y };
}

function headPoint(rng: RngLike): Pt {
  const r = 0.078 * Math.sqrt(rng.next());
  const a = rng.next() * TAU;
  return { x: Math.cos(a) * r, y: 0.885 + Math.sin(a) * r };
}

/** A point on the tapered, slightly bent arm of one side (+1 right, -1 left). */
function armPoint(side: number, rng: RngLike): Pt {
  const s0 = [side * 0.125, 0.775];
  const s1 = [side * 0.185, 0.625];
  const s2 = [side * 0.215, 0.485];
  const up = Math.hypot((s1[0] ?? 0) - (s0[0] ?? 0), (s1[1] ?? 0) - (s0[1] ?? 0));
  const lo = Math.hypot((s2[0] ?? 0) - (s1[0] ?? 0), (s2[1] ?? 0) - (s1[1] ?? 0));
  const walk = rng.next() * (up + lo);
  const upper = walk < up;
  const a = upper ? s0 : s1;
  const b = upper ? s1 : s2;
  const q = upper ? walk / up : (walk - up) / lo;
  const dx = (b[0] ?? 0) - (a[0] ?? 0);
  const dy = (b[1] ?? 0) - (a[1] ?? 0);
  const len = Math.hypot(dx, dy) || 1;
  const half = (upper ? 0.034 : 0.027) * (0.75 + 0.25 * rng.next());
  const off = (rng.next() * 2 - 1) * half;
  return { x: (a[0] ?? 0) + dx * q - (dy / len) * off, y: (a[1] ?? 0) + dy * q + (dx / len) * off };
}

/** A point on one leg, tapering from hip to ankle, with a small foot blob at the bottom. */
function legPoint(side: number, rng: RngLike): Pt {
  const hip = [side * 0.058, 0.47];
  const knee = [side * 0.074, 0.25];
  const foot = [side * 0.084, 0.045];
  const up = Math.hypot((knee[0] ?? 0) - (hip[0] ?? 0), (knee[1] ?? 0) - (hip[1] ?? 0));
  const lo = Math.hypot((foot[0] ?? 0) - (knee[0] ?? 0), (foot[1] ?? 0) - (knee[1] ?? 0));
  const walk = rng.next() * (up + lo);
  const upper = walk < up;
  const a = upper ? hip : knee;
  const b = upper ? knee : foot;
  const q = upper ? walk / up : (walk - up) / lo;
  const dx = (b[0] ?? 0) - (a[0] ?? 0);
  const dy = (b[1] ?? 0) - (a[1] ?? 0);
  const len = Math.hypot(dx, dy) || 1;
  const half = (upper ? 0.037 : 0.028) * (0.78 + 0.22 * rng.next());
  const off = (rng.next() * 2 - 1) * half;
  const base = { x: (a[0] ?? 0) + dx * q - (dy / len) * off, y: (a[1] ?? 0) + dy * q + (dx / len) * off };
  if (rng.next() < 0.12) {
    const a2 = rng.next() * TAU;
    const r2 = rng.next();
    return { x: side * 0.092 + Math.cos(a2) * 0.034 * r2, y: 0.026 + Math.sin(a2) * 0.018 * r2 };
  }
  return base;
}

/** Weighted sample of the humanoid silhouette: head, torso, two arms, two legs. */
function bodyPoint(rng: RngLike): Pt {
  const pick = rng.next();
  if (pick < 0.16) return headPoint(rng);
  if (pick < 0.5) return torsoPoint(rng);
  if (pick < 0.64) return armPoint(1, rng);
  if (pick < 0.78) return armPoint(-1, rng);
  if (pick < 0.89) return legPoint(1, rng);
  return legPoint(-1, rng);
}

interface Bee {
  tx: number; ty: number;
  sx: number; sy: number;
  x: number; y: number;
  vx: number; vy: number;
  r0: number; r1: number; r2: number; r3: number;
  phase: number; freq: number;
  delay: number; blast: number; life: number;
  role: Role;
  blown: boolean;
}

interface SwarmState {
  bees: Bee[];
  per: number;
  active: number;
  ready: boolean;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { bees: beeCount, height, beeSize, gather, stand, gust, scatter, sand, dust, debris } = fx.p;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const inten = fx.intensity;
  const gustAt = gather + stand;
  const gustStrength = gust * (0.55 + 0.45 * scatter);
  const sandAt = Math.max(0, gustAt - 0.14);
  // Sand speed follows the gust parameter so both the swarm and the driving sand answer it.
  const windy = 0.5 + 0.5 * gust;
  const gustU = clamp01(gustAt / DURATION);

  // Every sprite layer stays inside the declared square: marks fade or shrink out as they near its edge and stop
  // drawing just outside it, so nothing spills outside previews. It only writes size and alpha, never x or y.
  const clip = (p: Particle): void => {
    const grow = flat ? chunk : 1;
    const cs = Math.abs(Math.cos(p.rot));
    const sn = Math.abs(Math.sin(p.rot));
    const ex = p.size * grow * (cs * p.aspect + sn);
    const ey = p.size * grow * (sn * p.aspect + cs);
    const mx = ease.smooth(clamp01((EXT - 0.3 - Math.abs(p.x - CX) - ex) / 0.55));
    const my = ease.smooth(clamp01((EXT - 0.3 - Math.abs(p.y - CY) - ey) / 0.55));
    const mask = mx * my;
    if (mask < 0.04) {
      p.size = 0;
      p.alpha = 0;
    } else if (flat) {
      p.size *= 0.25 + 0.75 * mask;
    } else {
      p.alpha *= mask;
    }
  };

  // Birth window for a continuous-looking burst of once-timed sprites: every particle dies inside the effect.
  const stream = (ratePerSec: number, start: number, lifeMax: number): { count: number; emit: number } => {
    const emit = Math.max(0.12, Math.min(DURATION - 0.55 - start, DURATION - start - lifeMax - 0.05));
    return { count: Math.max(1, Math.round(ratePerSec * emit * inten)), emit };
  };

  // ---- 1. Rolling dusty haze behind everything (a screen layer: no bounds and fades smoothly in every theme).
  if (dust > 0) {
    const swell = Math.min(0.95, gustU + 0.14);
    const rise = Math.max(0.06, gustU * 0.5);
    const hazeAlpha = keys([0, 0.015], [rise, 0.05], [Math.max(rise + 0.02, gustU), 0.14], [swell, soft ? 0.27 : 0.2], [0.78, 0.16], [0.9, 0], [1, 0]);
    fx.post(sandHaze, {
      name: 'dust', color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: (u) => clamp01(hazeAlpha(u) * Math.min(1, 0.8 + 0.2 * dust)),
      p: { strength: Math.min(1, 0.62 + 0.18 * dust), swell: calm ? 0.22 : 0.62 },
    });
  }

  // ---- 2. Deep background grit streaks racing along +x.
  if (sand > 0 && !pixel && !calm) {
    const life: [number, number] = [0.45, 0.72];
    const { count, emit } = stream(42 * sand, sandAt, life[1]);
    const farSpeed = 8.5 * windy;
    fx.sprites({
      name: 'sand', sprite: 'streak', at: sandAt, count, emit, life,
      from: { shape: 'box', w: 4.6, h: 3.5, at: [-1.85, CY] },
      dir: -0.04, spread: 0.05, speed: [farSpeed * 0.85, farSpeed * 1.15],
      drag: 2.4, gravity: [farSpeed * 2.4, -0.7],
      size: flat ? [0.022, 0.034] : [0.03, 0.044], aspect: flat ? [5, 8] : [6, 10], rot: 'velocity',
      color: ['secondary', 'primary', 'secondary'],
      alpha: flat ? 1 : 0.48, alphaOver: 1, glow: soft ? 0.22 : 0,
      each: clip,
    });
  }

  // ---- 3. Low rolling dust puffs sweeping across the figure after the gust arrives.
  if (dust > 0) {
    const life: [number, number] = [0.7, 1.12];
    const start = Math.max(0, gustAt - 0.1);
    const { count, emit } = stream(16 * dust, start, life[1]);
    fx.sprites({
      name: 'dust', sprite: 'puff', at: start, count, emit, life,
      from: { shape: 'box', w: 4.6, h: 2.6, at: [-1.75, 0.95] },
      dir: 0.03, spread: 0.12, speed: [1.5 * windy, 2.5 * windy],
      drag: 1.6, gravity: [2.2 * windy, -0.2],
      size: soft ? [0.34, 0.58] : pixel ? [0.055, 0.095] : [0.065, 0.115],
      sizeOver: keys([0, 0.25], [0.16, 1], [0.78, 0.9], [1, 0]),
      aspect: soft ? [2.0, 2.9] : [1.5, 2.2], rot: 0,
      color: flat ? ['secondary', 'secondary', 'secondary'] : ['secondary', 'accent', 'primary'],
      alpha: flat ? 1 : 0.36, alphaOver: 1, glow: soft ? 0.22 : 0,
      wobble: calm ? undefined : { amp: 0.1, freq: 1.5 },
      each: clip,
    });
  }

  // ---- 4. The bee swarm itself: steps in as a loose cloud, settles onto the humanoid silhouette, then the gust
  // tears it loose and carries it into the sand. A real stepped sim so the bees answer wind, gravity and floor.
  const per = Math.max(8, Math.round(beeCount));
  const beeBase = beeSize * (flat ? 1 / chunk : 1);
  fx.sim<SwarmState>({
    name: 'swarm',
    init: (rng) => {
      const total = per * 3;
      const list: Bee[] = [];
      for (let i = 0; i < total; i += 1) {
        const pt = bodyPoint(rng);
        const tx = (pt.x + (rng.next() * 2 - 1) * 0.011) * height;
        const ty = BASE_Y + (pt.y + (rng.next() * 2 - 1) * 0.011) * height;
        const ang = rng.next() * TAU;
        const rad = 0.35 + 0.65 * rng.next();
        const sx = Math.cos(ang) * (0.44 * height) * rad - 0.1 * height * (0.35 + 0.65 * rng.next());
        const sy = BASE_Y + 0.5 * height + Math.sin(ang) * (0.36 * height) * rad;
        const r0 = rng.next();
        const r1 = rng.next();
        const r2 = rng.next();
        const r3 = rng.next();
        const role: Role = r3 < 0.44 ? 'primary' : r3 < 0.68 ? 'secondary' : r3 < 0.84 ? 'accent' : 'core';
        list.push({
          tx, ty, sx, sy, x: sx, y: sy, vx: 0, vy: 0,
          r0, r1, r2, r3,
          phase: rng.next() * TAU,
          freq: 0.65 + 1.1 * rng.next(),
          delay: rng.next() * gather * 0.16,
          // The gust front sweeps in from the left: bees on the left go first, so the figure strips apart.
          blast: gustAt + clamp01((tx + 0.25 * height) / (0.5 * height)) * 0.3 + rng.next() * 0.08,
          life: 0.85 + 0.35 * rng.next(),
          role,
          blown: false,
        });
      }
      return { bees: list, per, active: 0, ready: false };
    },
    step(s, dt, t, _rng, io) {
      if (!s.ready) {
        s.ready = true;
        s.active = Math.max(0, Math.min(s.bees.length, Math.round(s.per * io.intensity * io.density)));
      }
      const n = s.active;
      const calmK = calm ? 0.52 : 1;
      for (let i = 0; i < n; i += 1) {
        const b = s.bees[i] as Bee;
        if (!b.blown && t >= b.blast) {
          b.blown = true;
          const blast = gustStrength * calmK;
          b.vx = b.x * 0.35 + blast * (1.5 + 1.4 * b.r0);
          b.vy = (b.r1 - 0.34) * blast * 2.4 + (b.y - (BASE_Y + 0.5 * height)) * 0.3;
        }
        if (!b.blown) {
          const settled = t > b.delay;
          const phase = b.phase + b.freq * TAU * t;
          const amp = (calm ? 0.02 : 0.055) * (height / 2.7) * (0.45 + 0.55 * b.r2);
          let gx: number;
          let gy: number;
          if (settled) {
            const shrink = t < gather ? 0.6 : 1;
            gx = b.tx + amp * Math.sin(phase) * shrink;
            gy = b.ty + amp * Math.cos(phase * 1.27 + 1.3) * shrink;
          } else {
            gx = b.sx + amp * 0.7 * Math.sin(phase * 0.7);
            gy = b.sy + amp * 0.7 * Math.cos(phase * 0.9);
          }
          const forming = settled && t < b.delay + gather * 0.8;
          const ks = forming ? 130 : 62;
          const kd = forming ? 22.5 : 15;
          const ax = ks * (gx - b.x) - kd * b.vx + io.wind * 0.22;
          const ay = ks * (gy - b.y) - kd * b.vy - G_BEE * io.gravity;
          b.vx += ax * dt;
          b.vy += ay * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
        } else {
          const blast = gustStrength * calmK;
          const turb = calm ? 0.35 : 1;
          const ax = io.wind + blast * 1.55 - 1.9 * b.vx + blast * 0.25 * Math.sin(b.phase + t * 5.3) * turb;
          const ay = -G_FALL * io.gravity - 1.25 * b.vy + blast * 1.05 * Math.sin(b.phase * 1.7 + t * 6.1) * turb;
          b.vx += ax * dt;
          b.vy += ay * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (io.floor) {
            const f = io.floor;
            if (b.y < f.y) {
              b.y = f.y;
              if (b.vy < 0) b.vy = -b.vy * f.bounce;
              b.vx *= Math.max(0, 1 - f.friction * dt);
            }
          }
        }
      }
    },
    draw(s, pen: Pen, t) {
      const n = s.active;
      if (n <= 0) return;
      const xMin = CX - EXT + 0.42;
      const xMax = CX + EXT - 0.42;
      const yMin = CY - EXT + 0.42;
      const yMax = CY + EXT - 0.42;
      const appear = 0.5 + 0.5 * smooth(t / 0.16);
      for (let i = 0; i < n; i += 1) {
        const b = s.bees[i] as Bee;
        let env = 1;
        let blown = false;
        let live = true;
        if (b.blown) {
          const age = t - b.blast;
          if (age >= 0) {
            if (age >= b.life) {
              live = false;
            } else {
              const q = age / b.life;
              env = 1 - smooth((q - 0.36) / 0.64);
              blown = true;
            }
          }
        }
        if (live && env > 0.012) {
          const edge = smooth(Math.min(b.x - xMin, xMax - b.x, b.y - yMin, yMax - b.y) / 0.5);
          const vis = env * appear * edge;
          const base = beeBase * (0.78 + 0.44 * b.r2);
          const size = flat ? base * vis : base * (0.8 + 0.2 * vis);
          if (edge > 0.01 && vis > 0.012 && size > 0.004) {
            const aspect = blown ? 2.0 : 1.08;
            const rot = blown
              ? Math.atan2(b.vy, b.vx)
              : (calm ? 0.12 : 0.35) * Math.sin(b.phase + t * 2.6);
            pen.mark({
              x: b.x, y: b.y, size,
              sprite: blown && !flat ? 'spark' : 'mote',
              color: b.role,
              alpha: soft ? vis : 1,
              rot, aspect,
              glow: soft ? (blown ? 0.68 : 0.42) : 0,
              rand: b.r0,
            });
          }
        }
      }
    },
  });

  // ---- 5. Fine airborne swirling sand grains.
  if (sand > 0) {
    const life: [number, number] = [0.5, 0.78];
    const { count, emit } = stream(84 * sand, sandAt, life[1]);
    const grainSpeed = (calm ? 6.5 : 11.5) * windy;
    fx.sprites({
      name: 'sand', sprite: 'mote', at: sandAt, count, emit, life,
      from: { shape: 'box', w: 4.8, h: 3.6, at: [-1.85, CY] },
      dir: -0.04, spread: 0.14, speed: [grainSpeed * 0.5, grainSpeed * 0.75],
      drag: 2.6, gravity: [grainSpeed * 0.55 * 2.6, -1.4],
      size: pixel ? [0.026, 0.04] : flat ? [0.03, 0.046] : [0.038, 0.062],
      sizeOver: keys([0, 0.3], [0.15, 1], [0.8, 0.85], [1, 0]),
      color: ['accent', 'primary', 'secondary'],
      alpha: flat ? 1 : 0.78, alphaOver: 1, glow: soft ? 0.28 : 0,
      wobble: calm ? undefined : { amp: 0.14, freq: 4.2 },
      each: clip,
    });
  }

  // ---- 6. Fast foreground grit streaks scouring across the figure.
  if (sand > 0) {
    const life: [number, number] = [0.42, 0.6];
    const { count, emit } = stream(78 * sand, sandAt, life[1]);
    const gritSpeed = (calm ? 7.5 : 12.5) * windy;
    fx.sprites({
      name: 'sand', sprite: 'streak', at: sandAt, count, emit, life,
      from: { shape: 'box', w: 4.8, h: 3.7, at: [-1.85, CY] },
      dir: -0.05, spread: 0.055, speed: [gritSpeed * 0.85, gritSpeed * 1.15],
      drag: 2.6, gravity: [gritSpeed * 2.6, -1.2],
      size: pixel ? [0.026, 0.04] : flat ? [0.03, 0.044] : [0.034, 0.05],
      aspect: pixel ? [5, 8] : flat ? [6, 9] : [7, 11], rot: 'velocity',
      color: ['primary', 'primary', 'secondary'],
      alpha: flat ? 1 : 0.74, alphaOver: 1, glow: soft ? 0.34 : 0,
      each: clip,
    });
  }

  // ---- 7. Tumbling pebbles skipping low along the floor under real gravity.
  if (debris > 0) {
    const life: [number, number] = [0.36, 0.54];
    const start = Math.max(0, gustAt - 0.12);
    const { count, emit } = stream(13 * debris, start, life[1]);
    const hop = (calm ? 4.5 : 7.6) * windy;
    fx.sprites({
      name: 'debris', sprite: 'shard', at: start, count, emit, life,
      from: { shape: 'box', w: 4.4, h: 0.3, at: [-0.15, -0.1] },
      dir: 0.35, spread: 0.26, speed: [hop * 0.75, hop * 1.2],
      drag: 0.45, gravity: 16,
      size: pixel ? [0.05, 0.085] : flat ? [0.055, 0.09] : [0.07, 0.12],
      sizeOver: keys([0, 0.4], [0.12, 1], [0.8, 0.9], [1, 0]),
      aspect: [1.1, 1.6], rot: [0, TAU], spin: calm ? [-3, 3] : [-10, 10],
      color: ['primary', 'secondary', 'core'],
      alpha: flat ? 1 : 0.94, alphaOver: 1, glow: soft ? 0.15 : 0,
      each: clip,
    });
  }

  // ---- Sound and feel: a low buzzing hum as the swarm gathers, then the whooping gust and hiss of sand.
  fx.sound('hum', { at: 0.05, volume: Math.min(0.5, 0.24 + 0.09 * (beeCount / 200)), pitch: 1.0 });
  fx.sound('whoosh', { at: Math.max(0, gustAt - 0.06), volume: 0.55, pitch: 0.86 + 0.1 * gust });
  fx.sound('wind', { at: Math.max(0, gustAt), volume: 0.4, pitch: 0.9 });
  fx.sound('hiss', { at: Math.max(0, gustAt + 0.12), volume: 0.18 + 0.12 * Math.min(1, sand), pitch: 1.2 });
  if (!calm) fx.feel({ at: Math.max(0, gustAt), shake: 0.12 });
}

export default defineEffect({
  id: 'weather.bee-swarm-sandstorm',
  title: 'Bee swarm in sandstorm',
  category: 'weather',
  use: 'Place where a swarm of bees gathers into a human-shaped silhouette and a gust of driving sand tears it apart: a desert hazard, an ambush or a conjured guardian undone by a storm.',
  find: {
    en: ['sandstorm scatters humanoid bee swarm', 'humanoid bee swarm', 'bee swarm blown apart by sand', 'swarm forms human silhouette', 'bees torn apart by sandstorm', 'bee cloud shaped like a person', 'driving sand scatters swarm'],
    zh: ['沙尘暴吹散人形蜂群', '蜂群组成人形', '沙暴吹散蜂群', '人形蜂群', '风沙吹散蜜蜂群', '蜜蜂组成的人形'],
  },
  events: ['death.enemy', 'hit.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: EXT,
  center: [CX, CY],
  kind: 'flock',
  objects: [],
  params: {
    bees: { default: 200, min: 80, max: 300, about: 'How many bees make up the swarm silhouette.' },
    height: { default: 2.7, min: 2, max: 3.3, about: 'Height of the humanoid figure the bees gather into, in units.' },
    beeSize: { default: 0.065, min: 0.04, max: 0.11, about: 'Half-width of one bee in units.' },
    gather: { default: 0.55, min: 0.3, max: 0.9, about: 'Seconds the swarm takes to settle into the humanoid shape.' },
    stand: { default: 0.45, min: 0.1, max: 0.85, about: 'Seconds the formed figure holds before the sand gust arrives.' },
    gust: { default: 1.15, min: 0.5, max: 2, about: 'Strength of the gust: how hard the bees and the driving sand are blown.' },
    scatter: { default: 1.1, min: 0.5, max: 1.9, about: 'How far the gust throws the bees apart.' },
    sand: { default: 1, min: 0, max: 2, about: 'Density of the driving sand streaks and grains; 0 for none.' },
    dust: { default: 1, min: 0, max: 2, about: 'Thickness of the rolling dust haze and puffs; 0 for none.' },
    debris: { default: 1, min: 0, max: 2, about: 'How many tumbling pebbles skip along the ground in the gust; 0 for none.' },
  },
  variants: {
    gale: {
      about: 'A howling gale tears the figure wide apart in a wall of dense driving sand and thick dust.',
      colors: ['#ffd166', '#b3541e', '#fff3c4'],
      params: { gust: 1.9, scatter: 1.7, sand: 1.8, dust: 1.6, gather: 0.45, stand: 0.3 },
    },
    mini: {
      about: 'A small quick swarm snaps into a short figure and is swept away in a brief puff of sand.',
      scale: 0.74, speed: 1.2,
      params: { bees: 140, height: 2.2, beeSize: 0.06, gather: 0.38, stand: 0.28, sand: 0.75, dust: 0.8, debris: 0 },
      parts: { debris: { off: true } },
    },
    slow: {
      about: 'A slow, deliberate assembly: a big dense figure lingers before the storm slowly strips it apart.',
      speed: 0.72,
      params: { gather: 0.86, stand: 0.82, height: 3.15, bees: 260, beeSize: 0.07, sand: 0.85, dust: 1.4, debris: 0.6 },
    },
    ember: {
      about: 'A fiery dusk storm: thick ochre dust swallows a deep amber swarm as it scatters.',
      colors: ['#ff8f3a', '#6b2a72', '#ffe2b0'], speed: 0.92,
      params: { dust: 1.9, sand: 0.9, debris: 0.25, gather: 0.7, stand: 0.55, scatter: 1.35, gust: 1.0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
