import { clamp01, defineEffect, ease, fade, hash01, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, SimIo } from '../../core/index.ts';
import { frostCone, frostRime } from '../../shapes/frost-breath.ts';

type Params = 'range' | 'coneWidth' | 'sink' | 'billow' | 'mist' | 'flakes' | 'glitter' | 'frost';

// Two seconds: a whole number of frames at both 15 fps (toon) and 12 fps (pixel), so stepped themes loop cleanly.
const PERIOD = 2;
// Seconds for the breath to unfurl out to full range on start.
const OPEN = 0.28;
// Release after stop(): mist rolls onward a little, sinks gently and settles while floor frost lingers then melts.
const RELEASE = 0.75;
// Nozzle sits at uv.x = -0.78 and tip at +0.58 inside frostCone's quad (-1..1), leaving generous margin on all sides.
const SPAN = 1.36;

interface Grain {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  rot: number;
  spin: number;
  phase: number;
  role: Role;
  rand: number;
}

interface StreamState {
  grains: Grain[];
  acc: number;
}

/** Live aim angle toward `fx.target` (or 0 along +x when the game has set no target). */
function aimOf(target: readonly [number, number] | null): number {
  if (!target) return 0;
  const dist = Math.hypot(target[0], target[1]);
  return dist > 0.1 ? Math.atan2(target[1], target[0]) : 0;
}

/** Shared builder for normal and reduced-motion versions; `calm` softens flutter, billow motion and shake. */
function make(fx: Fx<Params>, calm: boolean): void {
  const range = fx.p.range;
  const width = fx.p.coneWidth;
  const sink = fx.p.sink;
  const billow = calm ? fx.p.billow * 0.45 : fx.p.billow;
  const frostScale = fx.p.frost;
  const flat = fx.look.solid > 0;
  const solid = flat ? 1 : 0;

  // Quad sizing for the billowing frost cone: generous margins so widening, sinking billows never clip the border.
  const coneHalfX = range / SPAN;
  const coneHalfY = (1.1 + 0.52 * width + 0.32 * sink) * (0.68 + 0.11 * range);
  const coneSpread = clamp01(0.38 + 0.18 * width);
  // Local down flips when the caster turns left and vanishes when aiming vertically.
  const coneSink = (): number => (0.16 + 0.12 * sink) * Math.cos(aimOf(fx.target))
    * Math.max(-1.25, Math.min(1.25, fx.look.gravity));
  // Shift quad right so uv.x = -0.78 lands right at the caster's origin (0, 0).
  const coneCenterDist = 0.78 * coneHalfX;
  const conePos3 = (z: number) => (): readonly [number, number, number] => {
    const a = aimOf(fx.target);
    return [Math.cos(a) * coneCenterDist, Math.sin(a) * coneCenterDist, z];
  };
  const coneRot = (): number => aimOf(fx.target);
  const flowSpeed = calm ? 0.45 : 0.9;

  // Floor frost patches sitting clearly beneath the sinking lower belly of the breath so they show while blowing
  // and linger as crystalline ice patches after stop().
  const frostHalfX = range * 0.5 * (0.58 + 0.42 * frostScale);
  const frostHalfY = (0.58 + 0.24 * width) * (0.58 + 0.42 * frostScale);
  const frostDrop = (0.56 + 0.34 * sink) * (0.68 + 0.08 * range);
  const frostPos3 = (): readonly [number, number, number] => {
    const a = aimOf(fx.target);
    const d = range * 0.58;
    return [Math.cos(a) * d, Math.sin(a) * d - frostDrop, 0];
  };

  // On stop(), p_open drops from 1 to 0 while spread shrinks smoothly to 0.06, so the rolling mist detaches from the
  // mouth, coasts onward and settles cleanly to nothing without any sudden pop or clipped edge.
  const closeCone = {
    size: keys([0, 1], [0.58, 1.03], [0.76, 0]),
    p: {
      open: keys([0, 1], [0.68, 0.02]),
      spread: keys([0, 1], [0.35, 0.72], [0.68, 0.06]),
    },
  };
  // Floor frost lingers clearly after the breath stops, then melts cleanly inward from the outer crystal tips.
  const closeFrost = {
    size: keys([0, 1], [0.8, 1], [0.92, 0]),
    p: { grow: keys([0, 1], [0.38, 1], [0.82, 0]) },
  };
  const flatGlow = (g: number): number => (flat ? 0 : g);

  // ---- 1. Floor frost patches: lie flat beneath the sinking cone in 3D while keeping 2D identical.
  if (frostScale > 0) {
    const frostOpenAt = 0.14;
    fx.shape(frostRime, {
      name: 'frost', at: frostOpenAt, facing: [0, 1, 0], pos: frostPos3, rot: coneRot,
      size: [frostHalfX, frostHalfY], color: 'secondary', color2: 'accent', color3: 'core', glow: flatGlow(0.48),
      p: { grow: 1, opening: 0.34, shimmer: calm ? 0.4 : 1, solid },
      close: closeFrost,
    });
  }

  // ---- 2. Billowing freezing vapour cone: layered upright and cross-plane slices build 3D mist volume.
  const coneSlices: readonly [number, number, number, number][] = [
    [-0.44, 0.95, 0.76, 0.68],
    [-0.22, 0.98, 0.9, 0.84],
    [0.22, 0.98, 0.9, 0.84],
    [0.44, 0.95, 0.76, 0.68],
  ];
  for (const [z, sx, sy, shade] of coneSlices) {
    fx.shape(frostCone, {
      name: 'cone', facing: 'upright', pos: conePos3(z), rot: coneRot,
      size: [coneHalfX * sx, coneHalfY * sy],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { opening: OPEN, open: 1, spread: coneSpread, sink: coneSink, billow, flow: flowSpeed, solid, shade, noHalo: 1 },
      close: closeCone,
    });
  }
  fx.shape(frostCone, {
    name: 'cone', facing: [0, 1, 0], pos: conePos3(0), rot: coneRot,
    size: [coneHalfX * 0.96, coneHalfY * 0.84],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    p: { opening: OPEN, open: 1, spread: coneSpread, sink: coneSink, billow, flow: flowSpeed, solid, shade: 0.86, noHalo: 1 },
    close: closeCone,
  });
  fx.shape(frostCone, {
    name: 'cone', facing: 'upright', pos: conePos3(0), rot: coneRot, size: [coneHalfX, coneHalfY],
    color: 'primary', color2: 'secondary', color3: 'core', glow: flatGlow(0.72),
    p: { opening: OPEN, open: 1, spread: coneSpread, sink: coneSink, billow, flow: flowSpeed, solid, shade: 1, noHalo: 0 },
    close: closeCone,
  });

  // Emit all three streams along the current aim. Once released, each grain keeps its own
  // velocity so turning the caster leaves a wake, and stopping never creates a new spray.
  const stream = (name: 'mist' | 'flakes' | 'glitter'): void => {
    const rate = fx.p[name];
    if (rate <= 0) return;
    const mist = name === 'mist';
    const glitter = name === 'glitter';
    const spread = (mist ? 0.28 : glitter ? 0.25 : 0.34) * width;
    const drag = mist ? 0.78 : glitter ? 0.85 : 0.7;
    const swirl = mist ? 0 : calm ? 0.3 : 1.7;
    const sprite = mist ? 'puff' : glitter ? 'mote' : 'flare';
    const glow = flatGlow(mist ? 0.35 : glitter ? 1 : 0.95);
    const opacity = fade(mist ? 0.14 : 0.12, mist ? 0.45 : 0.35);

    fx.sim<StreamState>({
      name,
      init: () => ({ grains: [], acc: 0 }),
      step(state, dt, t, rng, io: SimIo) {
        const grav = (mist ? 1.25 : 1.05) * sink * io.gravity;
        const damp = Math.exp(-(io.stopped ? 2.8 : drag) * dt);
        if (!io.stopped) {
          const a = aimOf(io.target);
          state.acc += rate * io.intensity * io.density * dt;
          while (state.acc >= 1) {
            state.acc -= 1;
            const ang = a + rng.range(-spread, spread);
            const spd = range * (mist ? rng.range(0.83, 1.38) : rng.range(0.88, 1.52));
            const life = glitter ? rng.range(0.6, 1) : rng.range(0.75, 1.15);
            const size = mist ? rng.range(0.17, 0.32) * (0.72 + 0.28 * billow) * (flat ? 0.62 : 1)
              : glitter ? rng.range(0.078, 0.13) * (flat ? 0.72 : 1) : rng.range(0.145, 0.235) * (flat ? 0.68 : 1);
            const start = rng.range(0.08, 0.35);
            const across = rng.range(-0.08, 0.08);
            state.grains.push({
              x: Math.cos(a) * start - Math.sin(a) * across,
              y: Math.sin(a) * start + Math.cos(a) * across,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              age: 0, life, size,
              rot: rng.angle(),
              spin: calm ? rng.range(-1, 1) : mist ? rng.range(-1.2, 1.2) : rng.range(-4.5, 4.5),
              phase: rng.angle(),
              role: mist ? (rng.next() < 0.62 ? 'secondary' : 'primary') : 'accent',
              rand: rng.next(),
            });
          }
        }

        let write = 0;
        for (const g of state.grains) {
          g.age += dt;
          if (g.age < g.life) {
            const flutter = Math.sin(t * (glitter ? 12 : 6.5) + g.phase) * swirl;
            g.vx = (g.vx + io.wind * dt) * damp;
            g.vy = (g.vy + (flutter + fx.look.lift - grav) * dt) * damp;
            g.x += g.vx * dt;
            g.y += g.vy * dt;
            g.rot += g.spin * dt;
            if (io.floor && g.y < io.floor.y) {
              g.y = io.floor.y;
              g.vy = Math.abs(g.vy) * io.floor.bounce * 0.2;
              g.vx *= 1 - io.floor.friction;
            }
            state.grains[write++] = g;
          }
        }
        state.grains.length = write;
      },
      draw(state, pen, t, io: SimIo) {
        const tick = Math.floor(t * 24 + 1e-6);
        const jitter = fx.look.jitter * 0.24;
        const coast = io.stopped ? clamp01(1 - io.sinceStop / (RELEASE * 0.82)) : 1;
        if (coast <= 0) return;
        for (const g of state.grains) {
          const u = g.age / g.life;
          const bloom = mist ? 0.45 + 0.95 * ease.out(u) : 0.3 + 0.7 * clamp01(u / 0.14);
          const size = g.size * bloom * coast * (flat || !mist ? clamp01((1 - u) / 0.26) : 1);
          if (size > 0.004) {
            // Seed from the grain so removing an older one never shifts the rest.
            const key = Math.floor(g.rand * 0x7fffffff);
            const x = g.x + (jitter ? (hash01(key, 0, 0, tick) - 0.5) * jitter : 0);
            const y = g.y + (jitter ? (hash01(key, 1, 0, tick) - 0.5) * jitter : 0);
            pen.mark({
              x, y: io.floor ? Math.max(io.floor.y, y) : y,
              size, sprite, color: g.role, rot: g.rot, glow, rand: g.rand,
              alpha: flat ? 1 : (mist ? 0.72 : 1) * opacity(u),
            });
          }
        }
      },
    });
  };
  stream('mist');
  stream('flakes');
  stream('glitter');

  // ---- 6. Ambient icy light following the breath cone.
  fx.light({
    name: 'light', color: 'primary', radius: range * 1.35,
    get pos(): readonly [number, number] {
      const a = aimOf(fx.target);
      return [Math.cos(a) * range * 0.48, Math.sin(a) * range * 0.48 - 0.15 * sink * fx.look.gravity];
    },
    intensity: (u) => 0.8 + 0.15 * Math.cos(u * TAU),
    close: { alpha: keys([0, 1], [0.65, 0]) },
  });

  // ---- Audio & feel
  fx.sound('whoosh', { volume: 0.58, pitch: 0.82 });
  fx.sound('rain', { loop: true, volume: 0.34, pitch: 1.45 });
  fx.sound('sparkle', { when: 'stop', volume: 0.48, pitch: 1.25 });
  if (!calm) {
    fx.feel({ shake: 0.04 });
  }
}

export default defineEffect({
  id: 'ice.frost-breath',
  title: 'Frost breath',
  category: 'ice',
  use: 'A cone of freezing breath or cold spray: slow, heavy mist billows out along +x or toward the aim with swirling snowflakes and floor frost patches, then rolls on and settles when stopped.',
  find: {
    en: ['frost breath', 'ice breath', 'cold spray', 'freezing cone', 'chill mist', 'dragon ice', 'frost cone', 'cryo spray'],
    zh: ['冰霜吐息', '寒冰喷吐', '霜冻锥', '冷气喷雾', '冰雾', '冻结气息'],
  },
  events: ['debuff.freeze', 'debuff.slow'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 3,
  center: [2.1, -0.25],
  extentMax: 5.5,
  elemental: true,
  params: {
    range: { default: 3.8, min: 2.2, max: 5.6, about: 'How far the freezing breath cone reaches along the aim, in units.' },
    coneWidth: { default: 1, min: 0.55, max: 1.65, about: 'Width of the widening frost cone, as a share of the usual spread.' },
    sink: { default: 1, min: 0.2, max: 1.8, about: 'How heavily the cold mist and snowflakes sink downward toward the floor.' },
    billow: { default: 1, min: 0.3, max: 1.8, about: 'Liveliness and puffiness of the rolling frost billows and mist clouds.' },
    mist: { default: 16, min: 0, max: 36, about: 'Heavy cold mist puffs billowing and settling along the breath per second; 0 for none.' },
    flakes: { default: 22, min: 0, max: 40, about: 'Swirling snowflakes drifting through the cone per second; 0 for none.' },
    glitter: { default: 18, min: 0, max: 32, about: 'Glittering frost motes sparkling in the cold air per second; 0 for none.' },
    frost: { default: 1, min: 0, max: 1.8, about: 'Size of the crystalline rime frost patches forming along the floor; 0 for none.' },
  },
  variants: {
    blizzard: {
      about: 'A fierce arctic gale: long, wide frost cone packed with heavy swirling snowflakes and dense glitter.',
      colors: ['#8ceeff', '#2b5ea8', '#e8fbff'],
      params: { range: 5.2, coneWidth: 1.5, flakes: 36, glitter: 28, mist: 28 },
      shake: 1.5,
    },
    glacial: {
      about: 'Slow, heavy sub-zero fog that sinks low and coats the floor in thick crystalline frost patches.',
      colors: ['#4fd2ff', '#163c7a', '#a8f0ff'],
      speed: 0.7,
      params: { sink: 1.7, frost: 1.7, billow: 1.5, mist: 30, flakes: 10 },
    },
    venomFrost: {
      about: 'A toxic chilling vapour: sickly mint-green mist with creeping emerald frost and falling acid motes.',
      colors: ['#5cff9d', '#165c42', '#d8ff66'],
      params: { coneWidth: 1.25, sink: 1.4, frost: 1.4, glitter: 22 },
    },
    puff: {
      about: 'A short, chilly cold breath puff for a small creature or quick freeze jab, with no floor frost.',
      params: { range: 2.3, coneWidth: 0.75, mist: 10, flakes: 8, glitter: 6, frost: 0 },
      parts: { frost: { off: true } },
      volume: 0.6,
    },
    rime: {
      about: 'A crisp dry-ice crystal spray of violet-blue snowflakes and sharp diamond glitter with light mist.',
      colors: ['#9b8cff', '#2d246e', '#7cf3ff'],
      shapes: { flare: 'star', mote: 'diamond' },
      params: { billow: 0.5, mist: 4, flakes: 34, glitter: 30, frost: 1.3 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
