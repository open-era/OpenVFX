import { clamp01, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { batchConveyor, batchMergeFlash } from '../../shapes/tech-draw-call-batch-merge.ts';

type Params =
  | 'crateCount'
  | 'dropGap'
  | 'glintSize'
  | 'beltLength'
  | 'crateSize'
  | 'mergeGlow'
  | 'clinkSparks'
  | 'chuteArc';

interface Crate {
  spawnAt: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  onBelt: boolean;
  glint: number;
  role: Role;
  rand: number;
}

interface CrateState {
  crates: Crate[];
  spawned: number;
}

const TOTAL_DUR = 1.6;

/** Shared builder for both full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const halfW = fx.p.beltLength;
  const halfH = 1.04;
  const count = Math.round(fx.p.crateCount);
  const crateR = fx.p.crateSize;
  const glintScale = fx.p.glintSize;
  const mergeStrength = fx.p.mergeGlow;
  const sparkCount = fx.p.clinkSparks;
  const chuteW = fx.p.chuteArc;
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  // Soft themes lack chunk enlargement, so scale visual mark size up slightly there for consistent weight
  const visualR = crateR * (flat ? (pixel ? 0.90 : 0.86) : 1.18);

  // Keep every crate's spawn time safely within 0.04..0.80 s so all crates land, crowd, merge, and exit cleanly
  const effectiveGap = Math.min(fx.p.dropGap, 0.76 / Math.max(1, count));
  const lastSpawn = 0.04 + (count - 1) * effectiveGap;

  // World-space landmarks aligned cleanly with batchConveyor (uv * 1.16)
  const chuteTipX = (-0.33 / 1.16) * halfW;
  const chuteTipY = (0.38 / 1.16) * halfH;
  const beltTopY = (-0.225 / 1.16) * halfH;
  const beltLeftX = (-0.78 / 1.16) * halfW;
  const beltRightX = (0.75 / 1.16) * halfW;

  // Clean opening & exit size envelope for conveyor (holds full size until crates finish at 1.28 s, retracts by 1.44 s)
  const beltEnv = (u: number): number => {
    if (u < 0.08) return 0.32 + 0.68 * ease.outCubic(u / 0.08);
    if (u < 0.87) return 1;
    if (u < 0.97) return 1 - ease.in((u - 0.87) / 0.10);
    return 0;
  };

  // ---- 1. Warehouse feed chute & horizontal roller conveyor belt
  fx.shape(batchConveyor, {
    name: 'conveyorBelt',
    dur: 1.48,
    pos: [0, 0],
    size: [(u) => halfW * beltEnv(u), (u) => halfH * beltEnv(u)],
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    alpha: flat ? 1 : keys([0, 0.85], [0.08, 1], [0.85, 1], [0.96, 0]),
    glow: flat ? 0 : 0.58,
    p: {
      scroll: (u) => (calm ? 0.35 : u * 4.2),
      crowd: (u) => ease.smooth(clamp01((u - 0.10) / 0.62)),
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Curved metallic trajectory guide ribbon arching off the upper chute lip onto the belt
  if (chuteW > 0) {
    const landX = chuteTipX + 0.24 * halfW;
    fx.ribbon({
      name: 'chuteGuide',
      at: 0.03,
      dur: Math.min(0.96, lastSpawn + 0.28),
      segments: 14,
      path: (s, u) => {
        const wobble = calm ? 0 : Math.sin(s * Math.PI * 2 - u * 8) * 0.018 * halfW;
        const x = chuteTipX + (landX - chuteTipX) * ease.out(s);
        const y = chuteTipY + (beltTopY + crateR - chuteTipY) * (s * s) + 0.08 * halfH * Math.sin(s * Math.PI);
        return [x + wobble * s, y];
      },
      head: ramp(0.08, 1, ease.outCubic),
      tail: keys([0, 0], [0.72, 0.04], [0.96, 1], [1, 1]),
      width: (u) => 0.13 * chuteW * fall(0.70, ease.out)(u) * k,
      taper: (s) => ease.out(clamp01(s / 0.18)) * (1 - 0.55 * s),
      color: ['core', 'accent', 'primary'],
      alpha: flat ? keys([0, 1], [0.86, 1], [1, 0]) : fall(0.72, ease.out),
      glow: flat ? 0 : 0.65,
    });
  }

  // ---- 3. Stepped tinplate crates: tumble off the feed chute, bounce onto the belt, and nudge each other into a crowded line
  fx.sim<CrateState>({
    name: 'tinplateCrates',
    init: () => ({ crates: [], spawned: 0 }),
    step: (state, dt, t, rng, io) => {
      const targetCount = Math.max(4, Math.round(count * io.density * Math.min(1.5, Math.sqrt(io.intensity))));
      const gap = Math.min(fx.p.dropGap, 0.80 / Math.max(1, targetCount));

      // Spawn one bright tinplate crate after another off the upper-left chute lip
      while (state.spawned < targetCount && t >= 0.04 + state.spawned * gap) {
        const idx = state.spawned;
        state.spawned += 1;
        const roleCycle: readonly Role[] = ['primary', 'primary', 'accent', 'secondary'];
        const role = roleCycle[idx % roleCycle.length] ?? 'primary';
        state.crates.push({
          spawnAt: t,
          x: chuteTipX - 0.03 * halfW,
          y: chuteTipY + crateR * 0.45,
          vx: (1.35 + rng.range(-0.14, 0.22)) * (halfW / 1.7),
          vy: rng.range(0.18, 0.58),
          rot: calm ? 0 : rng.range(-0.4, 0.4),
          spin: calm ? 0 : rng.range(-7.5, -3.5),
          onBelt: false,
          glint: 1,
          role,
          rand: rng.next(),
        });
      }

      const floorY = io.floor !== null ? Math.max(beltTopY, io.floor.y) : beltTopY;
      const bounceK = io.floor !== null ? Math.max(0.22, io.floor.bounce) : 0.24;
      const beltTargetSpeed = (calm ? 1.15 : 1.88) * (halfW / 1.7);
      const crateHalf = crateR * (pixel ? 0.92 : 1);
      const spacing = crateHalf * 2.06;

      // Integrate gravity, wind, tumbling, and belt landing
      for (const c of state.crates) {
        c.glint = Math.max(0, c.glint - dt * 2.8);
        c.vy -= 9.8 * io.gravity * dt;
        c.vx += io.wind * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;

        // Land onto conveyor belt surface (or game floor)
        const minY = floorY + crateHalf;
        if (c.y <= minY && io.gravity >= 0) {
          c.y = minY;
          if (!c.onBelt) {
            c.onBelt = true;
            c.glint = 1;
            c.vy = Math.abs(c.vy) > 0.8 ? -c.vy * bounceK : 0;
            c.spin *= 0.25;
          } else {
            c.vy = 0;
          }
          // Belt carries crates rightward until they hit the right stop or nudge the crate ahead
          c.vx += (beltTargetSpeed - c.vx) * Math.min(1, dt * 6.5);
          c.rot += (0 - c.rot) * Math.min(1, dt * 12);
        } else {
          c.rot += c.spin * dt;
        }

        // Clamp against right bumper stop and left belt lip
        const maxX = beltRightX - crateHalf;
        if (c.onBelt && c.x > maxX) {
          c.x = maxX;
          c.vx = Math.min(0, c.vx);
        }
        if (c.x < beltLeftX) {
          c.x = beltLeftX;
          c.vx = Math.max(0, c.vx);
        }
      }

      // Pairwise crowding & nudge chain along the conveyor belt: each arriving crate nudges the crate before it
      const n = state.crates.length;
      for (let i = 0; i < n; i += 1) {
        const a = state.crates[i];
        if (a && a.onBelt) {
          for (let j = i + 1; j < n; j += 1) {
            const b = state.crates[j];
            if (b && b.onBelt) {
              const dx = b.x - a.x;
              const dy = Math.abs(b.y - a.y);
              if (dy < crateHalf * 1.6 && Math.abs(dx) < spacing) {
                const push = (spacing - Math.abs(dx)) * 0.52;
                const dir = dx >= 0 ? 1 : -1;
                const maxX = beltRightX - crateHalf;
                const minX = beltLeftX + crateHalf;
                a.x = Math.max(minX, Math.min(maxX, a.x - dir * push));
                b.x = Math.max(minX, Math.min(maxX, b.x + dir * push));
                // Transfer forward nudge momentum and flash a tiny tinplate clink glint
                const avgVx = (a.vx + b.vx) * 0.5;
                a.vx = avgVx;
                b.vx = avgVx + dir * 0.18;
                if (Math.abs(dx) < spacing * 0.92) {
                  a.glint = Math.max(a.glint, 0.75);
                  b.glint = Math.max(b.glint, 0.75);
                }
              }
            }
          }
        }
      }

      // Final batch-merge pull (t > 1.02 s): crowded crates gently align into a tight merged line before exiting
      if (t > 1.02) {
        const mergeU = clamp01((t - 1.02) / 0.24);
        for (const c of state.crates) {
          if (c.onBelt) {
            c.y += (floorY + crateHalf - c.y) * Math.min(1, dt * 14);
            c.rot += (0 - c.rot) * Math.min(1, dt * 16);
            c.glint = Math.max(c.glint, Math.sin(mergeU * Math.PI) * 0.85);
          }
        }
      }
    },
    draw: (state, pen, t) => {
      // Smooth snappy exit shrink between 1.14 s and 1.28 s (clears completely inside the full-size conveyor belt!)
      if (t >= 1.29) return;
      const exitScale = t < 1.14 ? 1 : t < 1.18 ? 1 + 0.08 * ease.out((t - 1.14) / 0.04) : 1.08 * (1 - ease.in(clamp01((t - 1.18) / 0.10)));
      if (exitScale <= 0.02) return;
      const alphaOut = flat ? 1 : t < 1.19 ? 1 : 1 - ease.in(clamp01((t - 1.19) / 0.09));
      const zipX = t < 1.18 ? 1 : 0.45 + 0.55 * clamp01(exitScale);

      for (const c of state.crates) {
        const age = t - c.spawnAt;
        const popIn = age < 0.06 ? 0.35 + 0.65 * ease.outCubic(clamp01(age / 0.06)) : 1;
        const s = visualR * popIn * exitScale;
        if (s > 0.008) {
          const drawX = c.x * zipX;
          // Main bright square tinplate crate
          pen.mark({
            x: drawX,
            y: c.y,
            size: s,
            sprite: 'square',
            color: c.role,
            alpha: alphaOut,
            rot: c.rot,
            glow: flat ? 0 : 0.78,
            rand: c.rand,
          });

          // Metallic tinplate corner glint flashing on drop, landing, nudges, and batch merge
          const glintAmp = (0.38 + 0.62 * c.glint) * glintScale;
          const gs = s * 0.46 * glintAmp;
          if (gs > 0.015) {
            const ox = Math.cos(c.rot) * (-s * 0.32) - Math.sin(c.rot) * (s * 0.32);
            const oy = Math.sin(c.rot) * (-s * 0.32) + Math.cos(c.rot) * (s * 0.32);
            pen.mark({
              x: drawX + ox,
              y: c.y + oy,
              size: gs,
              sprite: flat ? 'diamond' : 'flare',
              color: 'core',
              alpha: flat ? 1 : Math.min(1, (0.65 + 0.35 * c.glint) * alphaOut),
              rot: c.rot,
              glow: flat ? 0 : 0.98,
              rand: c.rand,
            });
          }
        }
      }
    },
  });

  // ---- 4. Batch-merge glowing weld bracket locking over the crowded tinplate line
  if (mergeStrength > 0) {
    const mergeY = beltTopY + crateR * 1.05;
    fx.shape(batchMergeFlash, {
      name: 'batchMergeBar',
      at: 0.86,
      dur: 0.46,
      pos: [0, mergeY],
      size: [
        (u) => halfW * 0.94 * (u < 0.16 ? 0.85 + 0.15 * ease.outBack(u / 0.16) : u > 0.78 ? 1 - ease.in((u - 0.78) / 0.22) : 1),
        (u) => (crateR * 2.5 + 0.14) * (u < 0.16 ? 0.75 + 0.25 * ease.outBack(u / 0.16) : u > 0.78 ? 1 - ease.in((u - 0.78) / 0.22) : 1),
      ],
      color: 'primary',
      color2: 'accent',
      color3: 'core',
      alpha: flat ? 1 : keys([0, 0.25], [0.15, 1], [0.76, 0.92], [0.96, 0]),
      glow: flat ? 0 : 0.92,
      p: {
        sweep: ramp(0, 1, ease.inOut),
        weight: (u) => mergeStrength * keys([0, 0.35], [0.18, 1], [0.74, 0.95], [0.96, 0])(u),
        solid: flat ? 1 : 0,
      },
    });
  }
  fx.light({
    name: 'batchMergeBar',
    at: 0.92,
    dur: 0.46,
    pos: [0, beltTopY + crateR],
    color: 'primary',
    intensity: (u) => keys([0, 0], [0.25, 1], [1, 0])(u) * (0.45 + 0.45 * mergeStrength) * k,
    radius: halfW * 1.5,
  });

  // ---- 5. Crisp metallic clink sparks & glint flares as crates land and nudge along the belt (real gravity)
  if (sparkCount > 0) {
    const landX = chuteTipX + 0.26 * halfW;
    // Landing clink sparks bouncing off the conveyor landing zone
    fx.sprites({
      name: 'clinkSparks',
      at: 0.18,
      emit: Math.min(0.68, lastSpawn + 0.12),
      sprite: 'spark',
      count: sparkCount * 0.55 * fx.intensity,
      life: [0.18, 0.34],
      from: { shape: 'box', w: halfW * 0.48, h: 0.08, at: [landX + 0.12 * halfW, beltTopY + crateR * 0.6] },
      dir: Math.PI / 2,
      spread: 2.1,
      speed: [1.3, 2.7],
      drag: 3.2,
      gravity: 6.8,
      size: [0.042 * glintScale, 0.068 * glintScale],
      aspect: flat ? [1.6, 2.4] : [2.4, 3.8],
      rot: 'velocity',
      sizeOver: fall(0.32, ease.out),
      color: ['core', 'accent'],
      alpha: flat ? 1 : 0.92,
      alphaOver: fall(0.42),
      glow: flat ? 0 : 0.9,
    });
    // Batch-lock sparkle glint burst sweeping along the crowded line
    fx.sprites({
      name: 'clinkSparks',
      at: 0.94,
      emit: 0.16,
      sprite: 'flare',
      count: sparkCount * 0.45 * fx.intensity,
      life: [0.20, 0.36],
      from: { shape: 'line', from: [beltLeftX + 0.15, beltTopY + crateR * 1.1], to: [beltRightX - 0.15, beltTopY + crateR * 1.1] },
      dir: Math.PI / 2,
      spread: 1.8,
      speed: [0.7, 1.8],
      drag: 3.0,
      gravity: 4.5,
      size: [0.055 * glintScale, 0.095 * glintScale],
      sizeOver: keys([0, 0.4], [0.22, 1], [0.72, 0.7], [1, 0]),
      spin: calm ? 0 : [-4, 4],
      color: ['core', 'primary', 'secondary'],
      alpha: flat ? 1 : 0.95,
      alphaOver: fall(0.45),
      glow: flat ? 0 : 0.95,
    });
  }

  // ---- Audio & subtle tactile lock feel
  fx.sound('pop', { at: 0.14, volume: 0.55, pitch: 1.18 });
  fx.sound('pop', { at: 0.36, volume: 0.5, pitch: 1.28 });
  fx.sound('coin', { at: 0.94, volume: 0.65, pitch: 1.05 });
  if (!calm) {
    fx.feel({ at: 0.94, shake: 0.05, zoom: 0.014 });
  }
}

export default defineEffect({
  id: 'tech.draw-call-batch-merge',
  title: 'Draw call batch merge',
  category: 'tech',
  kind: 'debris',
  objects: ['conveyorBelt'],
  source: 'draw-call-batch-merge/tinplate-crate-drizzle',
  use: 'Dozens of bright square tinplate crates tumble off a feed chute onto a conveyor belt, nudging into a crowded queue before locking together into a single glowing batch.',
  find: {
    en: ['draw call', 'batch merge', 'conveyor', 'tinplate crates', 'render queue', 'gpu batching', 'box stream', 'tech queue', 'factory belt'],
    zh: ['合批', '绘制调用合并', '传送带', '铁皮箱', '渲染队列', '工业流水线', '批处理'],
  },
  events: ['ui.ready', 'item.drop'],
  elemental: true,
  timing: 'once',
  duration: TOTAL_DUR,
  extent: 1.88,
  extentMax: 2.75,
  params: {
    crateCount: {
      default: 16,
      min: 8,
      max: 30,
      about: 'Number of bright square tinplate crates tumbling off the feed conveyor onto the lower belt; rounded to a whole number.',
    },
    dropGap: {
      default: 0.032,
      min: 0.012,
      max: 0.052,
      about: 'Time gap in seconds between consecutive crates tumbling off the upper chute lip.',
    },
    glintSize: {
      default: 1,
      min: 0.35,
      max: 2,
      about: 'Size and brightness of the metallic tinplate corner glints and clink sparks across the crates.',
    },
    beltLength: {
      default: 1.7,
      min: 1.05,
      max: 2.35,
      about: 'Half-length of the horizontal roller conveyor belt catching the crates, in units.',
    },
    crateSize: {
      default: 0.165,
      min: 0.105,
      max: 0.225,
      about: 'Half-width of each square tinplate crate on the belt, in units.',
    },
    mergeGlow: {
      default: 1,
      min: 0,
      max: 1.8,
      about: 'Strength and thickness of the glowing batch-merge weld bracket locking over the crowded belt; 0 for none.',
    },
    clinkSparks: {
      default: 18,
      min: 0,
      max: 40,
      about: 'Metallic clink sparks thrown off as crates land and lock into the merged batch; 0 for none.',
    },
    chuteArc: {
      default: 1,
      min: 0,
      max: 1.8,
      about: 'Width of the curved feed-chute trajectory guide ribbon trailing behind falling crates; 0 for none.',
    },
  },
  variants: {
    tinplateBatch: {
      about: 'Bright silver-cyan tinplate squares tumbling briskly onto a steel-blue roller belt with crisp metallic glints.',
      colors: ['#7be3ff', '#3a5678', '#e6fbff'],
      params: { crateCount: 22, glintSize: 1.55, dropGap: 0.026, mergeGlow: 1.35 },
    },
    amberFactory: {
      about: 'Warm brass-and-copper crates pouring steadily down an iron warehouse chute with lively metallic sparks.',
      colors: ['#ffba42', '#594238', '#ffe98a'],
      params: { crateCount: 20, crateSize: 0.175, clinkSparks: 34, beltLength: 2.0, dropGap: 0.038 },
    },
    emeraldQueue: {
      about: 'Sleek neon-green GPU draw-call blocks packing rapidly into one glowing locked batch bar with minimal sparks.',
      colors: ['#4dff91', '#224f4a', '#b8ff6b'],
      params: { crateCount: 26, dropGap: 0.016, mergeGlow: 1.75, clinkSparks: 8, chuteArc: 1.45 },
      glow: 1.35,
    },
    sparseDrizzle: {
      about: 'A slow, widely spaced trickle of small crates with no merge weld or chute guide for lightweight debug queues.',
      colors: ['#9ec8ff', '#4c5b75', '#d6e6ff'],
      params: { crateCount: 9, dropGap: 0.05, crateSize: 0.11, mergeGlow: 0, chuteArc: 0, clinkSparks: 6 },
      volume: 0.55,
    },
    rushOverflow: {
      about: 'A dense high-volume torrent of large crates crowding a long conveyor belt under blazing orange-magenta sparks.',
      colors: ['#ff5c8d', '#48286b', '#ffcf4d'],
      params: { crateCount: 28, crateSize: 0.19, beltLength: 2.25, dropGap: 0.02, glintSize: 1.7, clinkSparks: 38 },
      shake: 1.6,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
