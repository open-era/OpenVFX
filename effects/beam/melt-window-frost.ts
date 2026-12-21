import { clamp01, defineEffect, ease, keys, Rng } from '../../core/index.ts';
import type { Fx, Pen, Role, SimIo, Vec3 } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { frostBeam, frostPane } from '../../shapes/beam-window-frost.ts';

type Param = 'radius' | 'meltWidth' | 'beamWidth' | 'tilt' | 'sweep' | 'frost' | 'steam' | 'drops' | 'glints';

const TOTAL = 2.8;
const LEAD = 0.12;
const ASPECT = 0.7;
const THAW_SPAN = 1.75;

interface Speck {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  aspect: number;
  wobble: number;
  r: number;
}

interface SpeckState {
  rng: Rng;
  items: Speck[];
  owed: number;
}

/** Both the full and the calm reduced-motion versions share one builder. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { radius, meltWidth, beamWidth, tilt, sweep, frost, steam, drops, glints } = fx.p as Record<Param, number>;
  const r = radius;
  const hh = r * ASPECT;
  const lift = 0.9 * hh;
  const film = 0.012 * r;
  const pane = (layer: number) => ({ facing: 'upright', pos: [0, lift, layer * film] } as const);
  const slope = tilt + fx.rand.range(-0.012, 0.012);
  const slopeUv = slope / ASPECT;
  const phase = fx.rand.range(0, 60);
  const seedRot = fx.rand.angle();
  const seedGlint = fx.rand.int(0x7fffffff);
  const seedDrop = fx.rand.int(0x7fffffff);
  const seedSteam = fx.rand.int(0x7fffffff);
  const k = Math.sqrt(Math.min(1.25, Math.max(0.7, r / 2.4)));
  const markK = 1 / Math.sqrt(Math.max(0.5, fx.look.chunk));
  const soft = fx.look.edge > 0.2;
  const meltHalfUv = (meltWidth * 0.5) / hh;
  const beamHalfUv = (beamWidth * 0.5) / hh;

  const T0 = LEAD;
  const T1 = T0 + sweep;
  const THAW1 = TOTAL - 0.38;
  const COOL_A = THAW1 - 0.12;
  const COOL_B = TOTAL - 0.14;
  const VIS_END = COOL_B;
  const thawStart = calm ? T0 + 0.25 : Math.max(T1, TOTAL - 0.95);
  const thawDur = Math.max(0.12, THAW1 - thawStart);

  const move = (p: number): number => 0.72 * p + 0.28 * ease.inOut(p);
  const headAt = (t: number): number => (calm ? 0.95 : -0.95 + 1.9 * move(clamp01((t - T0) / sweep)));
  const holdAt = (t: number): number => 1 - ease.smooth(clamp01((t - COOL_A) / (COOL_B - COOL_A)));
  const meltAt = (t: number): number => {
    const open = clamp01((t - T0) / (calm ? 0.3 : 0.05));
    const thaw = ease.smooth(clamp01((t - thawStart) / thawDur));
    return -0.12 + (meltHalfUv + 0.12) * open + THAW_SPAN * thaw;
  };
  const coolAt = (t: number): number => (t < T0 ? 0 : Math.min(1, (t - T0) / 0.05) * holdAt(t));
  const warmAt = (t: number): number => (calm ? 1 : 1 - clamp01((t - T1) / 0.5));

  const beamAt = LEAD;
  const beamDur = calm ? Math.max(0.8, THAW1 - T0) : Math.max(0.25, sweep);
  const powerCurve = calm
    ? keys([0, 0], [0.08, 1], [0.8, 0.92], [1, 0])
    : keys([0, 0], [0.07, 1], [0.8, 1], [1, 0]);
  const beamHead = (u: number): number => (calm ? 0.95 : headAt(beamAt + u * beamDur));

  // ---- 1. Window pane (object): frame, glare and faint glass tint, dissolving at the end.
  fx.shape(frostPane, {
    name: 'window', ...pane(0), dur: VIS_END, size: [r, hh],
    color: 'secondary', color2: 'primary', color3: 'core',
    alpha: 1, glow: 0.25,
    p: { layer: 0, phase, fade: (u) => holdAt(u * TOTAL) },
  });

  // ---- 2. Frost film: feathery rime, carved along the beam path and thawed to nothing.
  fx.shape(frostPane, {
    name: 'frost', ...pane(1), dur: VIS_END, size: [r, hh],
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: 1, glow: 0.32,
    p: {
      layer: 1, phase, slope: slopeUv, frost,
      head: (u) => headAt(u * TOTAL),
      melt: (u) => meltAt(u * TOTAL),
    },
  });

  // ---- 3. Melt rim: hot wet edge of the channel, cooling behind the beam.
  fx.shape(frostPane, {
    name: 'melt', ...pane(1.4), dur: VIS_END, size: [r, hh],
    color: 'accent', color2: 'primary', color3: 'core',
    alpha: 1, glow: 0.75,
    p: {
      layer: 2, phase, slope: slopeUv, hot: 0.55,
      head: (u) => headAt(u * TOTAL),
      melt: (u) => meltAt(u * TOTAL),
      cool: (u) => coolAt(u * TOTAL),
      warm: (u) => warmAt(u * TOTAL),
    },
  });

  // ---- 4. Beam: bright sheath and hot core sweeping across the pane, with a flare at its head.
  fx.shape(frostBeam, {
    name: 'beam', ...pane(2), at: beamAt, dur: beamDur, size: [r, hh],
    color: 'primary', color2: 'accent', color3: 'core',
    alpha: 1, glow: 0.9,
    p: {
      phase, slope: slopeUv, width: beamHalfUv,
      head: beamHead,
      power: powerCurve,
      flick: calm ? 0 : 1,
    },
  });
  const flare = (0.16 + beamWidth * 0.92) * Math.sqrt(r / 2.4);
  fx.shape(burst, {
    name: 'beam', at: beamAt, dur: beamDur,
    pos: (u): Vec3 => {
      const hx = beamHead(u);
      return [hx * r, lift + hx * r * slope, 2.5 * film];
    },
    size: (u) => flare * powerCurve(u),
    rot: calm ? seedRot : (u) => seedRot + u * 5.4,
    color: 'accent', color2: 'core',
    alpha: 1, glow: 0.95,
    p: { spikes: 7, sharp: 2.0, inner: 0.32, jitter: 0.45 },
  });

  // ---- 5. Glitter: ice flecks shaken off the freshly cut channel behind the beam head.
  const glintTotal = Math.round(glints * fx.intensity);
  if (!calm && glintTotal > 0) {
    fx.sim<SpeckState>({
      name: 'frost',
      init: () => ({ rng: new Rng(seedGlint), items: [], owed: 0 }),
      step(state, dt, t, _rng, io: SimIo) {
        const rng = state.rng;
        const floor = io.floor;
        const hx = headAt(t) * r;
        if (!io.stopped && t > T0 && t < T1 && hx > -0.84 * r) {
          state.owed += (glintTotal * io.density / Math.max(0.1, sweep)) * dt;
        }
        const cap = 64;
        while (state.owed >= 1 && state.items.length < cap) {
          state.owed -= 1;
          const x = rng.range(-0.86 * r, Math.max(-0.84 * r, hx));
          const y = lift + slope * x + rng.range(-0.5, 0.5) * Math.max(0.1, meltWidth * 0.45);
          const side = rng.sign();
          const ang = Math.PI / 2 + side * rng.range(0.25, 1.05);
          const spd = rng.range(0.45, 1.1);
          state.items.push({
            x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
            age: 0, life: rng.range(0.28, 0.56), size: rng.range(0.045, 0.085) * k * markK,
            aspect: rng.range(1.5, 2.4), wobble: 0, r: rng.next(),
          });
        }
        if (state.owed > 8) state.owed = 8;
        for (let i = state.items.length - 1; i >= 0; i -= 1) {
          const p = state.items[i]!;
          p.age += dt;
          if (p.age >= p.life) {
            state.items.splice(i, 1);
          } else {
            p.vx += io.wind * dt;
            p.vy -= 1.5 * io.gravity * dt;
            const dr = Math.max(0, 1 - 2.6 * dt);
            p.vx *= dr;
            p.vy *= dr;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (floor && p.y < floor.y) {
              p.y = floor.y;
              p.vx *= 1 - floor.friction;
              if (p.vy < 0) p.vy = -p.vy * floor.bounce;
            }
          }
        }
      },
      draw(state, pen: Pen) {
        for (const p of state.items) {
          const u = clamp01(p.age / p.life);
          const role: Role = u < 0.3 ? 'core' : u < 0.65 ? 'accent' : 'primary';
          const sz = p.size * (1 - u * u);
          if (sz > 0.004) {
            pen.mark({
              x: p.x, y: p.y, z: film + r * (0.04 + 0.15 * p.r) * u, size: sz, aspect: p.aspect, rot: Math.atan2(p.vy, p.vx), sprite: 'spark',
              color: role, alpha: soft ? clamp01(1 - u * 0.75) : 1, glow: soft ? 0.95 : 0, rand: p.r,
            });
          }
        }
      },
    });
  }

  // ---- 6. Drops: melt water beading on the lower rim and running down the glass.
  const dropTotal = Math.round(drops * fx.intensity);
  if (dropTotal > 0) {
    const dropWindow = calm ? 1.05 : Math.max(0.12, sweep * 0.88);
    const dropStart = T0 + (calm ? 0.33 : 0.1);
    const dropEnd = dropStart + dropWindow;
    const dropSpeed = calm ? 0.6 : 1;
    fx.sim<SpeckState>({
      name: 'drops',
      init: () => ({ rng: new Rng(seedDrop), items: [], owed: 0 }),
      step(state, dt, t, _rng, io: SimIo) {
        const rng = state.rng;
        const floor = io.floor;
        if (!io.stopped && t >= dropStart && t < dropEnd) {
          state.owed += (dropTotal * io.density / dropWindow) * dt;
        }
        const cap = 48;
        while (state.owed >= 1 && state.items.length < cap) {
          state.owed -= 1;
          const hx = headAt(t) * r;
          const x = calm ? rng.range(-0.84 * r, 0.84 * r) : rng.range(-0.84 * r, Math.max(-0.82 * r, hx));
          const y = lift + slope * x - meltWidth * 0.42 + rng.range(-0.04, 0.04) * meltWidth;
          const ang = -Math.PI / 2 + rng.range(-0.2, 0.2);
          const spd = rng.range(0.1, 0.35) * dropSpeed;
          state.items.push({
            x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
            age: 0, life: rng.range(0.7, 1.05), size: rng.range(0.045, 0.085) * k * markK,
            aspect: rng.range(1.35, 2.0), wobble: 0, r: rng.next(),
          });
        }
        if (state.owed > 8) state.owed = 8;
        for (let i = state.items.length - 1; i >= 0; i -= 1) {
          const p = state.items[i]!;
          p.age += dt;
          if (p.age >= p.life) {
            state.items.splice(i, 1);
          } else {
            p.vy -= 2.3 * io.gravity * dt;
            p.vx += io.wind * dt;
            const dr = Math.max(0, 1 - 3.2 * dt);
            p.vx *= dr;
            p.vy *= dr;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (floor && p.y < floor.y) {
              p.y = floor.y;
              p.vx *= 1 - floor.friction;
              if (p.vy < 0) p.vy = -p.vy * floor.bounce;
            }
          }
        }
      },
      draw(state, pen: Pen) {
        for (const p of state.items) {
          const u = clamp01(p.age / p.life);
          const env = Math.min(clamp01(u / 0.12), clamp01((1 - u) / 0.38));
          const shape = (0.55 + 0.45 * clamp01(u / 0.14)) * (1 - 0.15 * u);
          const sz = p.size * shape * (soft ? 1 : env);
          if (sz > 0.005) {
            const role: Role = u < 0.35 ? 'core' : u < 0.72 ? 'primary' : 'secondary';
            pen.mark({
              x: p.x, y: p.y, z: film * (1.5 + p.r * u), size: sz, aspect: p.aspect, rot: Math.PI / 2, sprite: 'mote',
              color: role, alpha: soft ? env : 1, glow: soft ? 0.55 : 0, rand: p.r,
            });
          }
        }
      },
    });
  }

  // ---- 7. Steam: vapour wisps rising off the hot channel.
  const steamTotal = Math.round(steam * fx.intensity);
  if (steamTotal > 0) {
    const steamWindow = calm ? 0.95 : Math.max(0.12, sweep * 0.95);
    const steamStart = T0 + (calm ? 0.33 : 0.05);
    const steamEnd = steamStart + steamWindow;
    const steamSpeed = calm ? 0.55 : 1;
    fx.sim<SpeckState>({
      name: 'steam',
      init: () => ({ rng: new Rng(seedSteam), items: [], owed: 0 }),
      step(state, dt, t, _rng, io: SimIo) {
        const rng = state.rng;
        const floor = io.floor;
        if (!io.stopped && t >= steamStart && t < steamEnd) {
          state.owed += (steamTotal * io.density / steamWindow) * dt;
        }
        const cap = 56;
        while (state.owed >= 1 && state.items.length < cap) {
          state.owed -= 1;
          const hx = headAt(t) * r;
          const x = calm ? rng.range(-0.72 * r, 0.72 * r) : rng.range(-0.72 * r, Math.max(-0.70 * r, Math.min(0.72 * r, hx)));
          const y = lift + slope * x + rng.range(-0.3, 0.45) * meltWidth * 0.5;
          const ang = Math.PI / 2 + rng.range(-0.5, 0.5);
          const spd = rng.range(0.22, 0.62) * steamSpeed;
          state.items.push({
            x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
            age: 0, life: rng.range(0.65, 1.05), size: rng.range(0.13, 0.24) * k * markK,
            aspect: 1, wobble: rng.angle(), r: rng.next(),
          });
        }
        if (state.owed > 8) state.owed = 8;
        for (let i = state.items.length - 1; i >= 0; i -= 1) {
          const p = state.items[i]!;
          p.age += dt;
          if (p.age >= p.life) {
            state.items.splice(i, 1);
          } else {
            p.vx += (io.wind + Math.sin(p.age * 4.5 + p.wobble) * 0.16) * dt;
            p.vy += 0.55 * io.gravity * dt;
            const dr = Math.max(0, 1 - 1.5 * dt);
            p.vx *= dr;
            p.vy *= dr;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (floor && p.y < floor.y) {
              p.y = floor.y;
              p.vx *= 1 - floor.friction;
              if (p.vy < 0) p.vy = -p.vy * floor.bounce;
            }
          }
        }
      },
      draw(state, pen: Pen) {
        for (const p of state.items) {
          const u = clamp01(p.age / p.life);
          const env = Math.min(clamp01(u / 0.18), clamp01((1 - u) / 0.5));
          const grow = 0.55 + 0.75 * ease.out(u);
          const sz = p.size * grow * (soft ? 1 : env);
          if (sz > 0.006) {
            const role: Role = u < 0.3 ? 'core' : u < 0.7 ? 'primary' : 'accent';
            pen.mark({
              x: p.x, y: p.y, z: 2 * film + r * (0.09 + 0.18 * p.r) * u, size: sz, aspect: 1, rot: p.r * 6.28 + u * 0.8, sprite: 'puff',
              color: role, alpha: soft ? env * 0.72 : 1, glow: soft ? 0.3 : 0, rand: p.r,
            });
          }
        }
      },
    });
  }

  // ---- 8. Light, camera feel and sound.
  fx.light({
    name: 'beam', at: beamAt, dur: beamDur, color: 'primary', radius: r * 1.9, pos: [0, lift],
    intensity: calm ? keys([0, 0], [0.15, 0.9], [0.75, 0.85], [1, 0]) : keys([0, 0], [0.1, 1.35], [0.8, 1.1], [1, 0]),
  });
  if (!calm) fx.feel({ at: LEAD, shake: 0.14, zoom: 0.018 });
  fx.sound('zap', { at: LEAD, volume: 0.66, pitch: 0.86 });
  fx.sound('sweep', { at: LEAD, volume: 0.42, pitch: 1.1 });
  fx.sound('hiss', { at: LEAD + 0.14, volume: 0.4, pitch: 0.9 });
  fx.sound('drip', { at: LEAD + sweep * 0.55 + 0.35, volume: 0.22, pitch: 1.25 });
}

export default defineEffect({
  id: 'beam.melt-window-frost',
  title: 'Beam melting window frost',
  category: 'beam',
  use: 'Place over a frozen window pane when an energy beam sweeps across the glass and melts the frost along its path.',
  find: {
    en: ['blue beam melts window frost', 'beam melting frost on a window', 'energy beam thaws frosted glass', 'laser clears window frost', 'melted channel in window ice', 'frost melting along a beam'],
    zh: ['蓝色光束融化窗霜', '光束融化窗户冰霜', '激光融化窗花', '光束划过结霜玻璃', '融霜光束'],
  },
  events: ['spell.cast', 'attack.shoot'],
  timing: 'once',
  duration: TOTAL,
  center: [0, 0.9 * ASPECT * 2.4],
  extent: 2.8,
  extentMax: 3.85,
  elemental: true,
  kind: 'sweep',
  objects: ['window'],
  params: {
    radius: { default: 2.4, min: 1.6, max: 3.0, about: 'Half-width of the frosted window pane, in units.' },
    meltWidth: { default: 0.72, min: 0.34, max: 1.2, about: 'Width of the clear channel the beam melts through the frost, in units.' },
    beamWidth: { default: 0.42, min: 0.18, max: 0.72, about: 'Thickness of the energy beam, in units.' },
    tilt: { default: 0.12, min: -0.3, max: 0.3, about: 'Slope of the beam path across the pane, rising to the right when positive.' },
    sweep: { default: 0.85, min: 0.4, max: 1.25, about: 'Seconds the beam takes to cross the pane.' },
    frost: { default: 1.0, min: 0.35, max: 1.6, about: 'Density of the frost film, from patchy rime to a thick blanket.' },
    steam: { default: 20, min: 0, max: 44, about: 'Vapour wisps rising off the hot channel; 0 for none.' },
    drops: { default: 14, min: 0, max: 28, about: 'Water droplets running down the glass below the melt line; 0 for none.' },
    glints: { default: 20, min: 0, max: 40, about: 'Ice glitter flecks shaken off the melt line; 0 for none.' },
  },
  variants: {
    cryo: {
      about: 'A deep-blue cryo beam cuts a wide channel and leaves heavy frost, mist and many drips.',
      colors: ['#8fe4ff', '#1f4fd8', '#c9fbff', '#f4ffff'],
      params: { frost: 1.45, meltWidth: 0.64, sweep: 1.0, drops: 20, steam: 28, glints: 26 },
    },
    plasma: {
      about: 'A hot magenta plasma lance with a wide white core, fast sweep and thick billowing vapour.',
      colors: ['#ff53d4', '#5a1cff', '#ffd166', '#fff5ea'],
      params: { beamWidth: 0.62, meltWidth: 1.0, sweep: 0.55, frost: 1.2, drops: 6, steam: 34, glints: 30 },
    },
    thinLaser: {
      about: 'A quick narrow cyan laser that cuts a slim channel through thin frost with little steam.',
      colors: ['#3ce6ff', '#0d5b9c', '#c8fff6', '#ffffff'],
      params: { beamWidth: 0.2, meltWidth: 0.4, sweep: 0.45, frost: 0.65, steam: 10, drops: 10, glints: 12 },
    },
    heavy: {
      about: 'A broad slow torrential beam over a larger window, with thick frost and dense drips and mist.',
      colors: ['#9fd6ff', '#2a45b8', '#e8f6ff', '#ffffff'],
      scale: 1.12, shake: 1.4,
      params: { radius: 2.8, beamWidth: 0.56, meltWidth: 0.95, sweep: 1.12, frost: 1.5, steam: 38, drops: 24, glints: 24 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
