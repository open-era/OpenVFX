import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Pen, RngLike, Role, SimIo } from '../../core/index.ts';
import { hailCracks, hailGlints, hailRunoff, hailStones, windscreenPane } from '../../shapes/hail-windscreen-streaks.ts';

type Params =
  | 'strikes'
  | 'glassScale'
  | 'hailSize'
  | 'stagger'
  | 'runoff'
  | 'streakLength'
  | 'streakWidth'
  | 'beadSize'
  | 'chipCount';

/** Shared layout constants; the shape shaders use the same numbers (see shapes/hail-windscreen-streaks.ts). */
const QUAD = 1.9;
const QUAD_Y = 0.35;
const HIT_T = 0.24;
const CHIP_GRAVITY = 5.6;
const ROLE_RING: readonly Role[] = ['core', 'accent', 'primary'];

const frac = (x: number): number => x - Math.floor(x);

interface Strike {
  x: number;
  y: number;
  t: number;
  u1: number;
  u2: number;
  u3: number;
}

/** Where and when the i-th hailstone of n hits the glass, scaled by G. Mirrors strikeX / strikeY / strikeT in GLSL. */
function strikeAt(i: number, n: number, phase: number, stagger: number, G: number): Strike {
  const fi = i;
  const u1 = frac(phase + fi * 0.6180339887);
  const u2 = frac(phase * 2.3 + fi * 0.7548776662);
  const u3 = frac(phase * 3.7 + fi * 0.5698402910);
  const x = (-0.86 + 1.72 * ((fi + 0.5) / n) + (u1 - 0.5) * (0.7 / n)) * G;
  const y = (-0.12 + 0.68 * u2) * G;
  const t = HIT_T + stagger * ((fi + 0.5) / n) + (u3 - 0.5) * (0.4 * stagger) / n;
  return { x, y, t, u1, u2, u3 };
}

interface Chip {
  t0: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  spin: number;
  age: number;
  life: number;
  born: boolean;
  role: Role;
  throttle: number;
}

interface ChipState {
  chips: Chip[];
}

function make(fx: Fx<Params>): void {
  const { strikes, glassScale, hailSize, stagger, runoff, streakLength, streakWidth, beadSize, chipCount } = fx.p;
  const flat = fx.look.solid > 0;
  const G = glassScale * Math.sqrt(fx.intensity);
  const n = Math.max(1, Math.round(strikes));
  const phase = fx.rand.next();
  const runDur = 0.9 / Math.max(0.2, runoff);
  const hits = Array.from({ length: n }, (_, i) => strikeAt(i, n, phase, stagger, G));
  const fadeOut = keys([0, 1], [0.92, 1], [1, 0]);

  // 1. The windscreen pane (the object the hail hits): fades out cleanly over the last eighth of the run.
  fx.shape(windscreenPane, {
    name: 'windscreen',
    size: [1.5 * G, 1.0 * G],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: fadeOut,
    glow: flat ? 0.12 : 0.28,
    p: {
      glass: G,
      frame: 0.068,
      tint: 0.62,
      wet: 0.5 + 0.45 * Math.min(1, Math.max(0, (streakWidth - 0.5) / 1.3)),
      glare: 0.85,
      solid: flat ? 1 : 0,
      chunk: fx.look.chunk,
    },
  });

  // 2. Incoming hailstones and their tails, each aimed at its own hit point and time.
  fx.shape(hailStones, {
    name: 'hail',
    size: [QUAD * G, QUAD * G],
    pos: [0, QUAD_Y * G],
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    alpha: fadeOut,
    glow: flat ? 0.2 : 0.75,
    p: { glass: G, count: n, phase, stagger, hailSize, solid: flat ? 1 : 0 },
  });

  // 3. Frost crack stars blooming at each impact and shrinking away as they melt.
  fx.shape(hailCracks, {
    name: 'cracks',
    size: [QUAD * G, QUAD * G],
    pos: [0, QUAD_Y * G],
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    alpha: fadeOut,
    glow: flat ? 0.2 : 0.7,
    p: { glass: G, count: n, phase, stagger, crackSize: 0.72 + 0.42 * hailSize, solid: flat ? 1 : 0 },
  });

  // 4. Melt streaks running down the glass with a bright bead leading each one.
  fx.shape(hailRunoff, {
    name: 'streaks',
    size: [QUAD * G, QUAD * G],
    pos: [0, QUAD_Y * G],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: fadeOut,
    glow: flat ? 0.22 : 0.78,
    p: { glass: G, count: n, phase, stagger, runDur, streakLen: streakLength, streakW: streakWidth, beadSize, solid: flat ? 1 : 0 },
  });

  // 5. Ice glints at each impact and where each trail's bead reaches the foot.
  fx.shape(hailGlints, {
    name: 'glints',
    size: [QUAD * G, QUAD * G],
    pos: [0, QUAD_Y * G],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    alpha: fadeOut,
    glow: flat ? 0.3 : 0.95,
    p: { glass: G, count: n, phase, stagger, runDur, streakLen: streakLength, beadSize, solid: flat ? 1 : 0 },
  });

  // 6. Ice chips knocked off the glass, launched from each hit point under real gravity and wind.
  const perHit = Math.max(1, Math.round(chipCount * fx.intensity));
  const sizeScale = G * (0.75 + 0.35 * hailSize);

  const init = (rng: RngLike): ChipState => {
    const chips: Chip[] = [];
    for (const hit of hits) {
      for (let j = 0; j < perHit; j += 1) {
        const ang = rng.range(-0.35, Math.PI + 0.35);
        const speed = rng.range(0.7, 1.8) * G;
        chips.push({
          t0: hit.t,
          x: hit.x,
          y: hit.y,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          size: rng.range(0.05, 0.10) * sizeScale,
          rot: rng.angle(),
          spin: rng.range(-9, 9),
          age: 0,
          life: rng.range(0.26, 0.5),
          born: false,
          role: ROLE_RING[j % 3]!,
          throttle: rng.next(),
        });
      }
    }
    return { chips };
  };

  const step = (state: ChipState, dt: number, t: number, _rng: RngLike, io: SimIo): void => {
    const grav = -CHIP_GRAVITY * G * io.gravity;
    for (const chip of state.chips) {
      if (!chip.born) {
        if (!io.stopped && chip.t0 <= t) chip.born = true;
      }
      if (chip.born) {
        chip.age += dt;
        if (chip.age <= chip.life) {
          chip.vx += io.wind * dt;
          chip.vy += grav * dt;
          chip.x += chip.vx * dt;
          chip.y += chip.vy * dt;
          if (io.floor && chip.y < io.floor.y && chip.vy < 0) {
            chip.y = io.floor.y;
            chip.vy = -chip.vy * io.floor.bounce;
            chip.vx *= Math.max(0, 1 - io.floor.friction);
          }
          chip.rot += chip.spin * dt;
        }
      }
    }
  };

  const draw = (state: ChipState, pen: Pen, _t: number, io: SimIo): void => {
    if (io.density <= 0) return;
    for (const chip of state.chips) {
      if (chip.born && chip.throttle < io.density) {
        const u = chip.age / chip.life;
        const size = chip.size * (1 - u * u);
        if (u < 1 && size >= 0.005 * G) {
          pen.mark({
            x: chip.x,
            y: chip.y,
            size,
            sprite: 'shard',
            color: chip.role,
            alpha: 1,
            rot: chip.rot,
            aspect: 1.75,
            glow: 0.6,
          });
        }
      }
    }
  };

  fx.sim<ChipState>({ name: 'chips', init, step, draw });

  // Sound: a light knock per hailstone, a wet plink as each bead ends its run, and a soft sheet of rain under it.
  fx.sound('rain', { at: 0, volume: 0.26, pitch: 1.02 });
  for (const hit of hits) {
    fx.sound('hit', { at: hit.t, volume: 0.30 + 0.06 * Math.min(1, hailSize - 0.7), pitch: 1.22 + 0.4 * hit.u2 });
    fx.sound('drip', { at: hit.t + 0.04 + runDur * 0.9, volume: 0.18, pitch: 0.95 + 0.3 * hit.u1 });
    fx.feel({ at: hit.t, shake: 0.025 + 0.02 * Math.min(1, hailSize - 0.7), zoom: 0.006 });
  }
}

export default defineEffect({
  id: 'weather.hail-windscreen-streaks',
  title: 'Hail on windscreen',
  category: 'weather',
  kind: 'drops',
  objects: ['windscreen'],
  elemental: true,
  use: 'Play over a windscreen or glass panel when a burst of hail pelts the pane, cracks it with frost stars and runs off in melt streaks.',
  find: {
    en: [
      'hail hits windshield leaving streaks',
      'hail on windscreen',
      'hailstones hitting glass',
      'ice pellets on windshield',
      'windscreen hail cracks',
      'melt streaks on glass',
      'hailstorm on car window',
    ],
    zh: ['冰雹打挡风玻璃', '冰雹砸玻璃留下水痕', '挡风玻璃冰雹', '车窗冰雹水痕', '冰粒撞击玻璃', '冰雹裂纹与水痕'],
  },
  events: ['hit.light', 'bullet.impact'],
  timing: 'once',
  duration: 2.25,
  extent: 1.9,
  center: [0, 0.35],
  extentMax: 2.5,
  params: {
    strikes: { default: 5, min: 3, max: 8, about: 'Number of hailstones that strike the glass.' },
    glassScale: { default: 1, min: 0.75, max: 1.3, about: 'Scale of the windscreen and everything on it.' },
    hailSize: { default: 1, min: 0.7, max: 1.45, about: 'Size of the incoming hailstones, their frost cracks and the ice chips.' },
    stagger: { default: 0.4, min: 0.25, max: 0.5, about: 'Seconds over which the hail strikes arrive.' },
    runoff: { default: 1, min: 0.8, max: 1.4, about: 'Speed of the melt streaks sliding down the glass.' },
    streakLength: { default: 0.7, min: 0.3, max: 1, about: 'How far down the glass the melt streaks run.' },
    streakWidth: { default: 1, min: 0.5, max: 1.8, about: 'Thickness of the wet streaks and the running bead.' },
    beadSize: { default: 1, min: 0.5, max: 1.6, about: 'Size of the bead leading each streak and of the ice glints.' },
    chipCount: { default: 10, min: 3, max: 20, about: 'Ice chips knocked off the glass by each hailstone.' },
  },
  variants: {
    whiteout: {
      about: 'A heavy squall of big ice pellets peppering the whole pane with thick fast streaks and dense flying chips.',
      colors: ['#bfe9ff', '#3f6fa8', '#ffffff', '#e8fbff'],
      params: { strikes: 7, hailSize: 1.35, chipCount: 16, streakWidth: 1.35, streakLength: 0.85, stagger: 0.3, runoff: 1.25, beadSize: 1.2 },
      speed: 1.1,
    },
    firstSleet: {
      about: 'A light first shower of sleet: only three small stones crack the glass, leaving short thin trails and few chips.',
      params: { strikes: 3, hailSize: 0.75, chipCount: 5, streakLength: 0.45, streakWidth: 0.7, beadSize: 0.75, runoff: 0.85, stagger: 0.5 },
      speed: 0.85,
    },
    bigHail: {
      about: 'A few huge hailstones: wide frost cracks across the pane, large beads and a scatter of heavy ice chunks.',
      colors: ['#a9e4ff', '#1f4f86', '#ffffff', '#f0ffff'],
      params: { strikes: 4, hailSize: 1.45, chipCount: 18, beadSize: 1.5, streakWidth: 1.45, streakLength: 0.95, runoff: 0.9, stagger: 0.5 },
      speed: 0.9,
    },
    thaw: {
      about: 'Warm meltwater: a slow wide stream floods down the glass from small pellets under an amber light.',
      colors: ['#ffcf7a', '#7a4a1a', '#fff1c9', '#ffffff'],
      params: { strikes: 4, hailSize: 0.8, chipCount: 4, streakLength: 1, streakWidth: 1.8, beadSize: 1.3, runoff: 0.8, stagger: 0.5 },
      speed: 0.8,
    },
  },
  build(fx) {
    make(fx);
  },
});
