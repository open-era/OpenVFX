import { bump, defineEffect, ease, hash01, keys, Rng, TAU } from '../../core/index.ts';
import type { Fx, Pen, SimIo, Vec2 } from '../../core/index.ts';

type Params = 'count' | 'spread' | 'wingSize' | 'flapRate' | 'flightSpeed' | 'bob' | 'pollen' | 'trails';

/** Two seconds: a whole number of frames in both stepped themes (30 at 15 fps toon, 24 at 12 fps pixel). */
const PERIOD = 2;
/** Seconds the upward flutter dispersal takes after stop(). */
const RELEASE = 0.6;
/** Finish shrinking scattered butterflies cleanly before RELEASE ends so flat themes leave zero ghost. */
const SCATTER_TIME = 0.32;
/** Gentle downward weight scaled by io.gravity so gravity: 0 lifts the flock noticeably higher. */
const WEIGHT = 0.72;

interface Butterfly {
  rng: Rng;
  x: number;
  y: number;
  vx: number;
  vy: number;
  heading: number;
  orbitR: number;
  orbitAngle: number;
  orbitSpeed: number;
  freqX: number;
  freqY: number;
  phaseX: number;
  phaseY: number;
  size: number;
  flapFreq: number;
  flapPhase: number;
  swirl: number;
  r: number;
}

interface State {
  flock?: Butterfly[];
}

/** Graceful wingbeat openness in (1 - depth)..1 with a slightly lingering open glide and crisp fold. */
function wingOpen(t: number, b: Butterfly, flapRate: number, calm: boolean): number {
  const rate = calm ? 0.35 : flapRate;
  const ph = t * b.flapFreq * rate + b.flapPhase;
  const wave = 0.5 + 0.5 * Math.sin(ph - 0.32 * Math.sin(ph));
  const minOpen = calm ? 0.68 : 0.22;
  return minOpen + (1 - minOpen) * wave;
}

/** Smoothly wrap an angle delta to [-pi, pi]. */
function angleDiff(target: number, current: number): number {
  let d = (target - current) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

/** Shared builder for normal and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { spread, wingSize, flapRate, flightSpeed, bob, pollen, trails } = fx.p;
  const intensity = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const baseCount = Math.max(3, Math.round(fx.p.count * intensity));
  const simSeed = fx.rand.int(0x7fffffff);
  const breezePhaseA = fx.rand.next() * TAU;
  const breezePhaseB = breezePhaseA + 2.1;

  const visibleCount = (io: SimIo): number =>
    io.density > 0 ? Math.max(1, Math.round(baseCount * io.density)) : 0;

  const init = (): State => ({});

  const makeFlock = (io: SimIo): Butterfly[] => {
    const count = visibleCount(io);
    const rng = new Rng(simSeed);
    const flock: Butterfly[] = [];
    const sizeScale = (soft ? 1.66 : 1.08) * (calm ? 1.06 : 1);
    for (let i = 0; i < count; i += 1) {
      // Distribute across the airy volume with golden-angle spacing plus organic jitter so butterflies don't clump.
      const baseAngle = i * 2.3999632 + rng.range(-0.32, 0.32);
      const radial = spread * (0.28 + 0.68 * Math.sqrt((i + 0.45) / Math.max(1, count))) * rng.range(0.86, 1.05);
      const x = Math.cos(baseAngle) * radial;
      const y = Math.sin(baseAngle) * radial * 0.84;
      const swirl = i % 2 === 0 ? 1 : -1;
      const heading = baseAngle + swirl * 1.15;
      const spd = (calm ? 0.25 : 0.95 * flightSpeed) * rng.range(0.75, 1.25);
      flock.push({
        rng: new Rng(rng.int(0x7fffffff)),
        x,
        y,
        vx: Math.cos(heading) * spd,
        vy: Math.sin(heading) * spd,
        heading,
        orbitR: radial,
        orbitAngle: baseAngle,
        orbitSpeed: swirl * rng.range(0.55, 1.05),
        freqX: rng.range(0.75, 1.35),
        freqY: rng.range(1.1, 1.85),
        phaseX: rng.angle(),
        phaseY: rng.angle(),
        size: rng.range(0.85, 1.2) * wingSize * sizeScale,
        flapFreq: rng.range(7.2, 10.8),
        flapPhase: rng.angle(),
        swirl,
        r: rng.next(),
      });
    }
    return flock;
  };

  const step = (s: State, dt: number, t: number, _rng: Rng, io: SimIo): void => {
    const floor = io.floor;
    if (!s.flock) {
      s.flock = makeFlock(io);
      if (floor) {
        for (const b of s.flock) {
          if (b.y < floor.y + 0.08) {
            b.y = floor.y + 0.08 + Math.abs(b.y - floor.y) * 0.3;
          }
        }
      }
    }

    const fall = WEIGHT * io.gravity;
    const windHover = io.wind / (1 + Math.abs(io.wind) / (5 * spread));
    const liftHover = fx.look.lift / (1 + Math.abs(fx.look.lift) / (5 * spread));
    const leash = spread * 1.08;

    for (const b of s.flock) {
      const rate = calm ? 0.35 : flapRate;
      const wingPh = t * b.flapFreq * rate + b.flapPhase;
      // Rhythmic vertical bob driven by each wing downstroke.
      const bobForce = calm ? 0 : Math.cos(wingPh) * 1.35 * bob * Math.min(1.5, 0.65 + 0.35 * flapRate);

      if (io.stopped) {
        // Startled flock lifts gracefully upward and outward when stopped.
        const dist = Math.hypot(b.x, b.y);
        const ux = dist > 0.04 ? b.x / dist : Math.cos(b.orbitAngle);
        const uy = dist > 0.04 ? b.y / dist : Math.sin(b.orbitAngle);
        const rise = 1.45 + 0.9 * b.r;
        const flutterX = calm ? 0 : Math.sin(wingPh) * 0.7;
        b.vx += (4.8 * (ux * 0.85 + flutterX) + io.wind) * dt;
        b.vy += (4.8 * (uy * 0.6 + rise) - fall + fx.look.lift) * dt;
        const drag = Math.max(0, 1 - 2.6 * dt);
        b.vx *= drag;
        b.vy *= drag;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      } else if (calm) {
        // Reduced-motion: gentle, calm hover in place with subtle breathing sway.
        const tx = Math.cos(b.orbitAngle) * b.orbitR + Math.sin(t * 1.1 + b.phaseX) * spread * 0.08 + windHover * 0.06;
        const ty = Math.sin(b.orbitAngle) * b.orbitR * 0.82 + Math.sin(t * 1.6 + b.phaseY) * spread * 0.06 - fall * 0.2 + liftHover * 0.05;
        b.vx = (tx - b.x) * 3.4;
        b.vy = (ty - b.y) * 3.4;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      } else {
        // Lazy, curving figure-8 / meandering flight paths across the airy spread.
        const travel = t * flightSpeed;
        const ang = b.orbitAngle + travel * b.orbitSpeed * 0.75;
        const wanderX = Math.sin(travel * b.freqX + b.phaseX) * spread * 0.36;
        const wanderY = Math.sin(travel * b.freqY + b.phaseY) * spread * 0.28;
        const targetX = Math.cos(ang) * b.orbitR * 0.78 + wanderX + windHover * 0.09;
        const targetY = Math.sin(ang) * b.orbitR * 0.66 + wanderY - fall * 0.24 + liftHover * 0.07;

        const dx = targetX - b.x;
        const dy = targetY - b.y;
        const distFromOrigin = Math.hypot(b.x, b.y);
        const pullBack = distFromOrigin > leash ? 10 * (distFromOrigin - leash) / Math.max(0.1, distFromOrigin) : 0;

        const steer = 3.2 * (0.65 + 0.5 * flightSpeed);
        const ax = dx * steer - b.x * pullBack + windHover * 0.55;
        const ay = dy * steer - b.y * pullBack + bobForce - fall * 0.65 + liftHover * 0.45;
        b.vx += ax * dt;
        b.vy += ay * dt;
        const drag = Math.max(0, 1 - 2.2 * dt);
        b.vx *= drag;
        b.vy *= drag;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      }

      if (floor && b.y < floor.y + 0.06) {
        b.y = floor.y + 0.06;
        if (b.vy < 0) b.vy = -b.vy * Math.max(0.35, floor.bounce) + 0.35;
        b.vx *= 1 - floor.friction * 0.5;
      }

      const spd = Math.hypot(b.vx, b.vy);
      if (spd > 0.08) {
        const desired = Math.atan2(b.vy, b.vx);
        b.heading += angleDiff(desired, b.heading) * Math.min(1, dt * (calm ? 3 : 8));
      }
    }
  };

  /** Clean shrink-to-zero release over SCATTER_TIME so flat themes never leave a ghost or checkerboard. */
  const handoff = (io: SimIo): number => {
    if (!io.stopped) return 1;
    const p = io.sinceStop / SCATTER_TIME;
    return p >= 1 ? 0 : 1 - ease.in(p);
  };

  /** Quick settle at t = 0 so butterflies are already gracefully open on frame 0 without popping. */
  const popIn = (t: number, r: number): number => Math.min(1, 0.72 + 0.28 * Math.max(0, (t + r * 0.05) / 0.1));

  /** Shared per-butterfly jittered position so wings, spots and bodies never separate under lightning/jitter. */
  const position = (b: Butterfly, t: number): Vec2 => {
    const tick = Math.floor(t * 24 + 1e-6);
    const key = Math.floor(b.r * 0x7fffffff);
    const amount = fx.look.jitter * 0.2;
    return [
      b.x + (amount ? amount * (hash01(simSeed, key, 0, tick) - 0.5) : 0),
      b.y + (amount ? amount * (hash01(simSeed, key, 1, tick) - 0.5) : 0),
    ];
  };

  const minGrow = flat ? 0.14 : 0.05;

  // ---- Part 1: Lower pair of rounded trailing hindwings (secondary colour)
  const drawHindwings = (s: State, pen: Pen, t: number, io: SimIo): void => {
    const leave = handoff(io);
    if (leave <= 0) return;
    const floorY = io.floor ? io.floor.y : -Infinity;
    for (const b of s.flock ?? makeFlock(io)) {
      const grow = popIn(t, b.r) * leave;
      if (grow > minGrow) {
        const [bx, by] = position(b, t);
        const open = wingOpen(t, b, flapRate, calm);
        const fxDir = Math.cos(b.heading);
        const fyDir = Math.sin(b.heading);
        const px = -fyDir;
        const py = fxDir;
        const sc = b.size * grow;
        // 3D foreshortening: wing chord stays full while outward span folds steeply on the upstroke.
        const outReach = (0.024 + 0.088 * open) * sc;
        const backShift = -0.075 * sc;
        const wSize = (pixel ? 0.095 : 0.125) * sc * (0.86 + 0.14 * open);
        const wAspect = (pixel ? 1.05 : 1.08) * (0.44 + 0.56 * open);

        for (const side of [-1, 1] as const) {
          const wx = bx + fxDir * backShift + px * side * outReach;
          const wy = Math.max(floorY, by + fyDir * backShift + py * side * outReach);
          pen.mark({
            x: wx,
            y: wy,
            size: wSize,
            aspect: wAspect,
            rot: b.heading + side * (2.32 - 0.18 * open),
            sprite: 'petal',
            color: 'secondary',
            alpha: flat ? 1 : leave,
            glow: soft ? 0.72 : 0,
            rand: b.r,
          });
        }
      }
    }
  };

  // ---- Part 2: Broad upper forewings that open and fold in 3D perspective (primary colour)
  const drawForewings = (s: State, pen: Pen, t: number, io: SimIo): void => {
    const leave = handoff(io);
    if (leave <= 0) return;
    const floorY = io.floor ? io.floor.y : -Infinity;
    for (const b of s.flock ?? makeFlock(io)) {
      const grow = popIn(t, b.r) * leave;
      if (grow > minGrow) {
        const [bx, by] = position(b, t);
        const open = wingOpen(t, b, flapRate, calm);
        const fxDir = Math.cos(b.heading);
        const fyDir = Math.sin(b.heading);
        const px = -fyDir;
        const py = fxDir;
        const sc = b.size * grow;
        const outReach = (0.036 + 0.128 * open) * sc;
        const fwdShift = 0.052 * sc;
        const wSize = (pixel ? 0.122 : 0.162) * sc * (0.86 + 0.14 * open);
        const wAspect = (pixel ? 1.15 : 1.18) * (0.42 + 0.58 * open);

        for (const side of [-1, 1] as const) {
          const wx = bx + fxDir * fwdShift + px * side * outReach;
          const wy = Math.max(floorY, by + fyDir * fwdShift + py * side * outReach);
          pen.mark({
            x: wx,
            y: wy,
            size: wSize,
            aspect: wAspect,
            rot: b.heading + side * (0.95 + 0.22 * open),
            sprite: 'petal',
            color: 'primary',
            alpha: flat ? 1 : leave,
            glow: soft ? 0.82 : 0,
            rand: b.r,
          });
        }
      }
    }
  };

  // ---- Part 3: Iridescent wing eyespots nestled cleanly inside the open forewings (accent colour)
  const drawSpots = (s: State, pen: Pen, t: number, io: SimIo): void => {
    const leave = handoff(io);
    if (leave <= 0) return;
    const floorY = io.floor ? io.floor.y : -Infinity;
    for (const b of s.flock ?? makeFlock(io)) {
      const grow = popIn(t, b.r) * leave;
      if (grow > minGrow) {
        const [bx, by] = position(b, t);
        const open = wingOpen(t, b, flapRate, calm);
        const fxDir = Math.cos(b.heading);
        const fyDir = Math.sin(b.heading);
        const px = -fyDir;
        const py = fxDir;
        const sc = b.size * grow;
        const outReach = (0.036 + 0.132 * open) * sc;
        const fwdShift = 0.056 * sc;
        const spotSize = (pixel ? 0.048 : 0.06) * sc * (0.45 + 0.55 * open);

        for (const side of [-1, 1] as const) {
          const sx = bx + fxDir * fwdShift + px * side * outReach;
          const sy = Math.max(floorY, by + fyDir * fwdShift + py * side * outReach);
          pen.mark({
            x: sx,
            y: sy,
            size: spotSize,
            aspect: 1,
            rot: b.heading,
            sprite: 'mote',
            color: 'accent',
            alpha: flat ? 1 : leave,
            glow: soft ? 0.92 : 0,
            rand: b.r,
          });
        }
      }
    }
  };

  // ---- Part 4: Slender butterfly thorax and abdomen aligned with flight heading (core colour)
  const drawBodies = (s: State, pen: Pen, t: number, io: SimIo): void => {
    const leave = handoff(io);
    if (leave <= 0) return;
    const floorY = io.floor ? io.floor.y : -Infinity;
    for (const b of s.flock ?? makeFlock(io)) {
      const grow = popIn(t, b.r) * leave;
      if (grow > minGrow) {
        const [bx, by] = position(b, t);
        const sc = b.size * grow;
        pen.mark({
          x: bx,
          y: Math.max(floorY, by),
          size: (pixel ? 0.038 : 0.042) * sc,
          aspect: pixel ? 1.85 : 2.8,
          rot: b.heading,
          sprite: 'shard',
          color: 'core',
          alpha: flat ? 1 : leave,
          glow: soft ? 0.85 : 0,
          rand: b.r,
        });
      }
    }
  };

  // ---- Part 5: Curling sunlit breeze ribbons weaving gently with the flock
  if (trails > 0) {
    const ribbonDefs = [
      { at: 0, phase: breezePhaseA, dir: 1, rx: 0.86, ry: 0.64, wave: 2 },
      { at: 0.5, phase: breezePhaseB, dir: -1, rx: 0.74, ry: 0.78, wave: -2 },
      { at: 1, phase: breezePhaseA + 4.1, dir: 1, rx: 0.8, ry: 0.7, wave: 2 },
    ] as const;
    const baseW = (calm ? 0.036 : 0.054) * Math.sqrt(trails) * (0.75 + 0.25 * wingSize) * (soft ? 1.2 : 1);
    for (const r of ribbonDefs) {
      const path = (s: number, u: number): Vec2 => {
        const angle = r.phase + r.dir * (s * TAU * 0.85 + (calm ? 0 : u * 0.55 * flightSpeed));
        const lobe = 0.72 + 0.28 * Math.cos(s * TAU * r.wave + r.phase);
        const x = Math.cos(angle) * spread * r.rx * lobe;
        const y = Math.sin(angle) * spread * r.ry * lobe;
        return [x, y];
      };
      fx.ribbon({
        name: 'trails',
        at: r.at,
        dur: 1,
        path,
        head: (u) => ease.out(Math.min(1, u * 1.4)),
        tail: (u) => ease.in(Math.max(0, (u - 0.28) / 0.72)),
        width: (u) => baseW * bump(0.45)(u),
        taper: (s) => Math.sin(Math.PI * s) ** 0.8,
        color: ['accent', 'primary', 'secondary'],
        alpha: flat ? 1 : 0.58,
        glow: soft ? 0.55 : 0,
        segments: 20,
        close: { size: keys([0, 1], [0.22, 0]), alpha: keys([0, 1], [0.22, 1], [0.25, 0]) },
      });
    }
  }

  // ---- Part 6: Shimmering pollen dust shaken from the fluttering wings (real gravity so forces reach it)
  if (pollen > 0) {
    const pollenRate = (calm ? 5 : 10) * pollen * Math.sqrt(intensity);
    const dustSize: [number, number] = soft
      ? [0.055 * (0.7 + 0.3 * wingSize), 0.095 * (0.7 + 0.3 * wingSize)]
      : [0.048, 0.072];
    fx.sprites({
      name: 'pollen',
      sprite: 'mote',
      rate: pollenRate,
      life: [0.5, 1],
      from: { shape: 'disc', r: spread * 0.85 },
      speed: [0.1, 0.45],
      drag: 1.2,
      gravity: 0.65,
      wobble: calm ? undefined : { amp: 0.25, freq: 3.5 },
      size: dustSize,
      sizeOver: flat ? keys([0, 1], [0.75, 1], [1, 0]) : bump(0.4),
      alphaOver: flat ? undefined : bump(0.45),
      color: ['accent', 'core', 'primary'],
      glow: soft ? 0.85 : 0,
      close: { size: keys([0, 1], [0.32, 0]) },
    });
  }

  // Draw order: breeze trails behind, then hindwings, forewings, wing spots, and slender bodies on top, plus pollen & light.
  fx.sim<State>({ name: 'hindwings', init, step, draw: drawHindwings });
  fx.sim<State>({ name: 'forewings', init, step, draw: drawForewings });
  fx.sim<State>({ name: 'spots', init, step, draw: drawSpots });
  fx.sim<State>({ name: 'bodies', init, step, draw: drawBodies });

  fx.light({
    name: 'light',
    color: 'primary',
    intensity: (u) => 0.28 + 0.12 * (0.5 - 0.5 * Math.cos(TAU * u)),
    radius: spread * 2.2 + 0.8,
  });

  // ---- Sound: soft sparkling flutter ambience while hovering, gentle breeze lift on stop
  fx.sound('sparkle', { loop: true, volume: 0.22, pitch: 1.25 });
  fx.sound('whoosh', { when: 'stop', volume: 0.32, pitch: 1.45 });
}

export default defineEffect({
  id: 'nature.butterflies',
  title: 'Butterflies',
  category: 'nature',
  use: 'A graceful flock of colourful butterflies flutters, bobs and drifts through a meadow, garden or forest glade; place it where they gather and stop it to scatter them skyward.',
  find: {
    en: ['butterflies', 'butterfly', 'butterfly flock', 'fluttering butterflies', 'meadow butterflies', 'monarch butterflies', 'butterfly swarm', 'garden wildlife', 'wings fluttering'],
    zh: ['蝴蝶', '蝴蝶群', '飞舞蝴蝶', '彩蝶', '花间蝴蝶', '蝶舞'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 2,
  extentMax: 3.1,
  elemental: true,
  kind: 'flock',
  objects: [],
  params: {
    count: { default: 9, min: 3, max: 20, about: 'Number of butterflies fluttering in the flock.' },
    spread: { default: 1.25, min: 0.45, max: 2.1, about: 'Radius of the airy space the butterflies weave through, in units.' },
    wingSize: { default: 1, min: 0.55, max: 1.65, about: 'Size of each butterfly and its spread wings.' },
    flapRate: { default: 1, min: 0.35, max: 2.2, about: 'How briskly the butterflies beat their wings and bob in flight.' },
    flightSpeed: { default: 1, min: 0.35, max: 2, about: 'How quickly the butterflies glide and bank along their curving paths.' },
    bob: { default: 1, min: 0, max: 2, about: 'Height of the vertical bob on each wingbeat; 0 gives a level glide.' },
    pollen: { default: 1, min: 0, max: 2.2, about: 'Amount of shimmering pollen dust shaken from the wings; 0 for none.' },
    trails: { default: 1, min: 0, max: 2, about: 'Prominence of the curling sunlit breeze ribbons weaving with the flock; 0 for none.' },
  },
  variants: {
    monarch: {
      about: 'Warm orange-and-amber monarch butterflies with broad wings and an unhurried soaring glide.',
      colors: ['#ff7b1c', '#b83200', '#ffd954'],
      params: { count: 8, wingSize: 1.35, flapRate: 0.7, flightSpeed: 0.85, spread: 1.3 },
    },
    morpho: {
      about: 'Electric blue rainforest morphos beating slowly and shedding bright trails of iridescent pollen.',
      colors: ['#1ec8ff', '#1646d6', '#b8f7ff'],
      params: { count: 7, wingSize: 1.45, flapRate: 0.65, pollen: 1.9, trails: 1.6 },
    },
    fairy: {
      about: 'A dense, sparkling woodland cloud of small pastel butterflies fluttering briskly.',
      colors: ['#ff7ce5', '#8c4dff', '#fff3a1'],
      params: { count: 16, wingSize: 0.72, flapRate: 1.75, pollen: 2, spread: 1.35 },
    },
    swallowtail: {
      about: 'Sunny yellow-and-lime garden swallowtails bobbing widely with no breeze ribbons.',
      colors: ['#ffe135', '#7cb818', '#fff8b8'],
      params: { count: 7, spread: 1.5, bob: 1.75, trails: 0 },
      parts: { trails: { off: true } },
    },
    twilight: {
      about: 'Luminous violet-and-crimson dusk butterflies drifting slowly with delicate trails.',
      colors: ['#b565ff', '#5c1d9e', '#ff5c8a'],
      params: { count: 11, flapRate: 0.55, flightSpeed: 0.7, pollen: 0.7, wingSize: 1.15 },
      speed: 0.8,
    },
    moth: {
      about: 'Dusty brown-and-cream moths fluttering briskly upward in a tight swarm out of the grass, with no breeze trails.',
      colors: ['#c2a074', '#6b4f32', '#f4e6c8'],
      params: { count: 14, spread: 0.85, wingSize: 0.88, flapRate: 2.2, flightSpeed: 0.65, bob: 1.9, pollen: 0.9, trails: 0 },
      parts: { trails: { off: true } },
      lift: 4,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
