import { bump, defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { crownRivetBurst, rivetLadder, wroughtSpine } from '../../shapes/ambient-wrought-iron-rivet-figure.ts';

type Params =
  | 'rivetCount'
  | 'popInterval'
  | 'flashBrightness'
  | 'spineHeight'
  | 'frameWidth'
  | 'gapShrink'
  | 'beadSparks'
  | 'crownRing';

// Total duration in seconds.
const DURATION = 1.75;

interface BeadParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  aspect: number;
  rot: number;
  spin: number;
  kind: 'bead' | 'cap';
  colorA: Role;
  colorB: Role;
}

interface BeadSimState {
  nextRivet: number;
  particles: BeadParticle[];
}

/** Normalized accelerating pop time (0..1 of climb window) matching rivetLadder's GLSL formula. */
function popNorm(s: number, accel: number): number {
  return 1 - Math.pow(Math.max(0, 1 - Math.max(0, Math.min(1, s))), Math.max(1, accel));
}

/** Both full and reduced-motion versions share one builder. */
function make(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const k = Math.sqrt(fx.intensity);

  const count = Math.max(4, Math.min(8, Math.round(fx.p.rivetCount)));
  const interval = fx.p.popInterval;
  const flash = fx.p.flashBrightness;
  const spineH = fx.p.spineHeight;
  const frameW = fx.p.frameWidth;
  const accel = fx.p.gapShrink;
  const ringR = fx.p.crownRing;

  // Timing: bottom rivet pops at startAt; gaps shrink according to gapShrink until topPopAt.
  const startAt = 0.08;
  const climbSpan = Math.min(1.02, 0.72 * interval);
  const topPopAt = startAt + climbSpan;
  const frameEnd = Math.min(DURATION - 0.09, topPopAt + 0.56);

  // Shift the spine slightly downward so the top crown burst & spark fountain sit comfortably inside frame.
  const centerY = -0.14 * spineH;
  // Spine quad sizing: keep drawn iron spine + scroll brackets safely inside UV [-0.76, 0.76].
  const quadH = Math.max(spineH * 0.72, frameW * 1.65);
  const halfH = Math.min(0.72, (spineH * 0.5) / quadH);
  const halfW = Math.min(0.28, (frameW * 0.5) / quadH);
  const spanH = halfH * 0.8;
  const topY = centerY + spanH * quadH;
  const botY = centerY - spanH * quadH;
  const rivetR = Math.max(0.036, Math.min(0.072, (frameW * 0.165) / quadH));

  // Layer-normalized climb timings for wroughtSpine & rivetLadder (running from 0 to frameEnd).
  const startU = startAt / frameEnd;
  const endU = topPopAt / frameEnd;

  // Open/close curve for the iron spine & rivet ladder: enters cleanly, holds through climb, cools to quiet.
  const frameOpen = (u: number): number => {
    if (u < 0.08) return 0.25 + 0.75 * ease.outCubic(u / 0.08);
    if (u < 0.82) return 1;
    if (u >= 0.96) return 0;
    return Math.max(0, 1 - ease.in((u - 0.82) / 0.14));
  };
  const climbProgress = (u: number): number => {
    if (u <= startU) return 0;
    if (u >= endU) return 1;
    const lin = (u - startU) / Math.max(endU - startU, 0.05);
    return Math.min(1, 1 - Math.pow(1 - lin, 1 / Math.max(1, accel)));
  };
  const seamHeat = (u: number): number => {
    if (u < startU) return 0.25 + 0.45 * (u / Math.max(startU, 0.01));
    if (u <= endU) return (0.7 + 0.45 * ((u - startU) / Math.max(endU - startU, 0.05))) * Math.min(1.4, flash);
    return Math.max(0, (1 - (u - endU) / Math.max(0.92 - endU, 0.08)) * Math.min(1.3, flash));
  };

  // ---- 1. Grounded forge under-glow / iron mounting plinth behind the wrought-iron spine.
  if (flat) {
    fx.shape(wroughtSpine, {
      name: 'seamGlow',
      at: 0,
      dur: frameEnd * 0.94,
      pos: [0, centerY],
      size: quadH * 1.08,
      color: 'secondary',
      color2: 'accent',
      color3: 'accent',
      glow: 0,
      p: {
        halfH: halfH * 0.96,
        halfW: halfW * 1.24,
        climb: climbProgress,
        heat: seamHeat,
        open: frameOpen,
        scrolls: 0,
      },
    });
  } else {
    fx.shape(glow, {
      name: 'seamGlow',
      at: 0,
      dur: frameEnd,
      pos: [0, centerY],
      size: [frameW * 2.1, spineH * 0.9],
      color: 'secondary',
      color2: 'accent',
      glow: 0.76,
      alpha: keys([0, 0], [0.14, 0.44], [endU, 0.58], [0.88, 0.12], [1, 0]),
      p: { power: 1.55 },
    });
  }

  // ---- 2. Forged wrought-iron vertical spine frame with scrolled collars and climbing heat seam.
  fx.shape(wroughtSpine, {
    name: 'ironSpine',
    at: 0,
    dur: frameEnd,
    pos: [0, centerY],
    size: quadH,
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: flat ? 0 : 0.58,
    alpha: flat ? 1 : keys([0, 0], [0.08, 1], [0.84, 0.96], [0.96, 0.22], [1, 0]),
    p: {
      halfH,
      halfW,
      climb: climbProgress,
      heat: seamHeat,
      open: frameOpen,
    },
  });

  // ---- 3. Climbing rivet ladder (4..8 rivets popping upward with shrinking intervals and flashes).
  fx.shape(rivetLadder, {
    name: 'rivets',
    at: 0,
    dur: frameEnd,
    pos: [0, centerY],
    size: quadH,
    color: 'secondary',
    color2: 'core',
    color3: 'accent',
    glow: flat ? 0 : 0.74,
    alpha: flat ? 1 : keys([0, 0], [0.07, 1], [0.84, 0.96], [0.96, 0.24], [1, 0]),
    p: {
      count,
      spanH,
      rivetR,
      startU,
      endU,
      accel,
      flash: calm ? flash * 0.72 : flash,
      open: frameOpen,
    },
  });

  // ---- 4. Climactic top-rivet burst ring and 6-ray star flash at the crown of the spine.
  const crownDur = Math.min(DURATION - 0.1 - topPopAt, 0.48);
  const crownQuad = ringR / 0.74;
  fx.shape(crownRivetBurst, {
    name: 'crownBurst',
    at: topPopAt,
    dur: crownDur,
    pos: [0, topY],
    size: crownQuad,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: flat ? 0 : 0.94,
    alpha: flat ? 1 : keys([0, 0.45], [0.14, 1], [0.65, 0.55], [1, 0]),
    p: {
      radius: ramp(0.14, 0.72, ease.outCubic),
      width: flat
        ? keys([0, 0.12 * chunk], [0.32, 0.095 * chunk], [0.76, 0.045 * chunk], [0.84, 0], [1, 0])
        : ramp(0.125, 0.018, ease.outCubic),
      star: keys([0, 1.05], [0.16, 0.75], [0.48, 0], [1, 0]),
      flash: calm ? flash * 0.72 : flash,
    },
  });

  // ---- 5. Sequential popped beads of light and iron rivet caps flicking off each rivet under real forces.
  const beadTotal = fx.p.beadSparks;
  const popTimes: number[] = [];
  const popYs: number[] = [];
  for (let i = 0; i < count; i++) {
    const s = count > 1 ? i / (count - 1) : 1;
    popTimes.push(startAt + climbSpan * popNorm(s, accel));
    popYs.push(botY + (topY - botY) * s);
  }
  const perPopBase = beadTotal > 0 ? Math.max(2, Math.round((beadTotal * 0.85) / count)) : 0;
  const beadSizeScale = (pixel ? 0.86 : 1.12) * (0.78 + 0.32 * flash);

  if (beadTotal > 0) {
    fx.sim<BeadSimState>({
      name: 'rivetBeads',
      at: 0,
      init() {
        return { nextRivet: 0, particles: [] };
      },
      step(state, dt, t, rng, io) {
        // Spawn popped beads + iron cap right when each rivet pops on the climbing ladder.
        while (state.nextRivet < count && t >= (popTimes[state.nextRivet] ?? Infinity)) {
          const idx = state.nextRivet++;
          if (io.density > 0) {
            const ry = popYs[idx] ?? 0;
            const isTop = idx === count - 1;
            const side = idx % 2 === 0 ? 1 : -1;
            const nBeads = Math.max(1, Math.round(perPopBase * (isTop ? 1.8 : 1) * k * io.density));
            const maxLifeCap = Math.max(0.18, DURATION - 0.12 - t);

            for (let j = 0; j < nBeads; j++) {
              const ang = isTop
                ? rng.range(Math.PI * 0.08, Math.PI * 0.92)
                : (side > 0 ? rng.range(-0.35, 0.85) : rng.range(Math.PI - 0.85, Math.PI + 0.35));
              const spd = (calm ? 0.55 : 1) * rng.range(1.35, isTop ? 3.2 : 2.55);
              const life = Math.min(maxLifeCap, rng.range(0.32, 0.56));
              const isCap = j === 0;
              state.particles.push({
                x: side * frameW * 0.14,
                y: ry,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd + (calm ? 0.35 : 0.75),
                age: 0,
                life,
                size: (isCap ? rng.range(0.075, 0.115) : rng.range(0.06, 0.11)) * beadSizeScale,
                aspect: isCap ? (pixel ? 1.15 : 1.55) : 1.8,
                rot: pixel ? 0 : rng.range(0, TAU),
                spin: calm || pixel ? 0 : rng.range(-8, 8),
                kind: isCap ? 'cap' : 'bead',
                colorA: isCap ? 'primary' : 'core',
                colorB: isCap ? 'secondary' : 'accent',
              });
            }
          }
        }

        const drag = Math.exp(-1.7 * dt);
        const grav = 4.2 * io.gravity;
        const wind = io.wind;
        const floor = io.floor;
        for (let i = state.particles.length - 1; i >= 0; i--) {
          const p = state.particles[i];
          if (p) {
            p.age += dt;
            if (p.age >= p.life) {
              state.particles.splice(i, 1);
            } else {
              p.vx = (p.vx + wind * dt) * drag;
              p.vy = (p.vy - grav * dt) * drag;
              p.x += p.vx * dt;
              p.y += p.vy * dt;
              p.rot += p.spin * dt;
              if (floor && p.y < floor.y) {
                p.y = floor.y;
                if (p.vy < 0) p.vy = -p.vy * floor.bounce;
                p.vx *= Math.max(0, 1 - floor.friction * dt * 8);
              }
            }
          }
        }
      },
      draw(state, pen) {
        for (const p of state.particles) {
          const u = p.age / p.life;
          const sizeScale = u < 0.12 ? 0.4 + 0.6 * (u / 0.12) : Math.max(0, 1 - (u - 0.12) / 0.88);
          if (sizeScale > 0.04) {
            const col: Role = u < 0.42 ? p.colorA : p.colorB;
            const rot = p.kind === 'bead' ? Math.atan2(p.vy, p.vx) : p.rot;
            pen.mark({
              x: p.x,
              y: p.y,
              size: p.size * sizeScale,
              sprite: p.kind === 'cap' ? 'shard' : 'spark',
              color: col,
              alpha: flat ? 1 : Math.max(0, 1 - u * u),
              rot,
              aspect: p.aspect,
              glow: flat ? 0 : p.kind === 'bead' ? 0.96 : 0.72,
            });
          }
        }
      },
    });
  }

  // ---- 6. Climactic top-rivet spark fountain and glints when the crown rivet bursts.
  const crownSparkCount = beadTotal * 0.72 * k;
  const crownSparkLifeMax = Math.max(0.28, Math.min(0.54, DURATION - 0.1 - topPopAt));
  fx.sprites({
    name: 'crownSparks',
    at: topPopAt,
    sprite: 'spark',
    count: crownSparkCount,
    life: [crownSparkLifeMax * 0.55, crownSparkLifeMax],
    from: { shape: 'ring', r: frameW * 0.24, at: [0, topY] },
    dir: Math.PI * 0.5,
    spread: Math.PI * 1.45,
    speed: calm ? [0.65, 1.35] : [1.45, 3.25],
    drag: 2.0,
    gravity: 4.5,
    size: [0.055 * beadSizeScale, 0.105 * beadSizeScale],
    aspect: pixel ? [1.2, 1.8] : [2.1, 3.6],
    sizeOver: fall(0.32),
    ...(flat ? {} : { alphaOver: fall(0.5) }),
    color: ['core', 'accent'],
    glow: flat ? 0 : 0.96,
  });

  fx.sprites({
    name: 'crownSparks',
    at: topPopAt + 0.02,
    sprite: 'flare',
    count: beadTotal * 0.35 * k,
    life: [crownSparkLifeMax * 0.45, crownSparkLifeMax * 0.82],
    from: { shape: 'disc', r: ringR * 0.52, at: [0, topY] },
    speed: calm ? [0.1, 0.3] : [0.25, 0.75],
    drag: 3.4,
    gravity: 0.4,
    size: [0.11 * beadSizeScale, 0.22 * beadSizeScale],
    sizeOver: bump(0.35),
    ...(flat ? {} : { alphaOver: bump(0.35) }),
    spin: calm ? 0 : [-2.6, 2.6],
    color: ['core', 'primary'],
    glow: flat ? 0 : 0.98,
  });

  // ---- 7. Climbing warm point light peaking at the top rivet burst.
  fx.light({
    name: 'light',
    at: 0,
    dur: frameEnd,
    pos: [0, topY * 0.45],
    color: 'core',
    radius: Math.max(spineH * 1.3, ringR * 2.1),
    intensity: keys([0, 0.1], [startU, 0.55 * flash], [endU, 1.35 * flash], [Math.min(0.95, endU + 0.16), 0.45 * flash], [1, 0]),
  });

  // ---- Audio & camera feel synced to the accelerating pop ladder and top burst.
  fx.sound('pop', { at: popTimes[0], volume: 0.5, pitch: 0.92 });
  if (count >= 5) {
    const midIdx = Math.floor(count * 0.55);
    fx.sound('pop', { at: popTimes[midIdx], volume: 0.58, pitch: 1.18 });
  }
  fx.sound('hit', { at: topPopAt, volume: 0.78, pitch: 1.25 });
  fx.sound('sparkle', { at: topPopAt + 0.03, volume: 0.45, pitch: 1.05 });
  if (!calm) {
    fx.feel({ at: popTimes[0], shake: 0.03 });
    fx.feel({ at: topPopAt, shake: 0.1, zoom: 0.018 });
  }
}

export default defineEffect({
  id: 'ambient.wrought-iron-rivet-figure',
  title: 'Wrought Iron Rivet Figure',
  source: 'wrought-iron-rivet-figure/cordwain-spine-rivet-ladder',
  category: 'ambient',
  kind: 'lamprow',
  objects: ['ironSpine', 'rivets'],
  use:
    'A forged wrought-iron spine frame pops its rivets one after another from base to crown with shrinking intervals, ' +
    'flicking bright beads of light before the top rivet bursts and the ironwork settles quiet.',
  find: {
    en: [
      'wrought iron', 'rivet pop', 'rivet ladder', 'iron spine', 'forged construct',
      'metal sparks', 'clockwork iron', 'forge seam', 'steam iron', 'anvil rivet', 'popping studs',
    ],
    zh: ['锻铁铆钉', '铁脊爆裂', '铆钉弹射', '锻造机关', '铁框火花', '连锁崩钉'],
  },
  events: ['charge.release', 'spawn'],
  timing: 'once',
  duration: DURATION,
  attack: 0.14,
  extent: 2.0,
  extentMax: 3.1,
  params: {
    rivetCount: {
      default: 6, min: 4, max: 8,
      about: 'Number of wrought-iron rivets popping sequentially up the spine ladder; rounded to a whole number.',
    },
    popInterval: {
      default: 1.0, min: 0.5, max: 1.55,
      about: 'Base time spacing between rivet pops before gaps shrink toward the top; smaller climbs faster.',
    },
    flashBrightness: {
      default: 1.0, min: 0.35, max: 1.85,
      about: 'Brightness and size of each rivet pop flash and the climactic crown burst.',
    },
    spineHeight: {
      default: 2.05, min: 1.2, max: 2.65,
      about: 'Height of the forged wrought-iron spine frame from base scroll to crown rivet, in units.',
    },
    frameWidth: {
      default: 0.66, min: 0.38, max: 0.9,
      about: 'Width of the wrought-iron spine plate and decorative scroll collars, in units.',
    },
    gapShrink: {
      default: 1.85, min: 1.0, max: 3.0,
      about: 'How sharply the gap between pops shrinks as the chain climbs; 1 is even steps, 3 accelerates dramatically.',
    },
    beadSparks: {
      default: 20, min: 0, max: 44,
      about: 'Glowing beads and iron flecks flicked off each rivet and the crown burst; 0 for none.',
    },
    crownRing: {
      default: 0.92, min: 0.45, max: 1.45,
      about: 'Radius of the shock ring and starburst when the top rivet finally pops, in units.',
    },
  },
  variants: {
    forgeEmber: {
      about: 'White-hot forge iron: burnished bronze spine popping fiery amber rivets with a blazing crown burst and heavy sparks.',
      colors: ['#c46a34', '#7a4a3a', '#ff9d2e', '#fff4cc'],
      params: { flashBrightness: 1.45, beadSparks: 36, crownRing: 1.15 },
    },
    verdigrisGate: {
      about: 'Weathered ironwork: oxidized patina spine popping turquoise-mint rivets in a slow deliberate climb.',
      colors: ['#4b8a78', '#2e5d58', '#6bf0d4', '#e8fff9'],
      params: { popInterval: 1.35, gapShrink: 1.25, rivetCount: 7, flashBrightness: 1.1 },
    },
    rapidChain: {
      about: 'Overloaded snap cascade: eight tightly packed rivets ripping up a tall spine in a blistering accelerating burst.',
      colors: ['#6b7fa8', '#485678', '#ffd24d', '#ffffff'],
      params: { rivetCount: 8, popInterval: 0.58, gapShrink: 2.8, spineHeight: 2.45, beadSparks: 40, crownRing: 1.3 },
      shake: 1.5, pitch: 1.2,
    },
    compactClasp: {
      about: 'A short four-rivet iron clasp popping cleanly with restrained sparks for a small latch or hinge.',
      params: { rivetCount: 4, spineHeight: 1.35, frameWidth: 0.44, crownRing: 0.65, beadSparks: 10 },
      volume: 0.7, shake: 0.5, pitch: 1.15,
    },
    coldFrame: {
      about: 'Just the wrought-iron spine bar, climbing rivet flashes and crown ring with flying beads and sparks switched off.',
      params: { beadSparks: 0, flashBrightness: 1.15 },
      volume: 0.65, shake: 0,
    },
    steelFlash: {
      about: 'A slim steel bar lit by a bright sweeping light flash and crisp specular glint with rivets and sparks switched off.',
      colors: ['#384659', '#4f6b8c', '#8ed4ff', '#ffffff'],
      speed: 1.5,
      glow: 1.15,
      intensity: 1.3,
      stretch: [0.64, 1],
      params: {
        frameWidth: 0.44,
        spineHeight: 2.35,
        popInterval: 0.92,
        gapShrink: 1.0,
        flashBrightness: 1.85,
        beadSparks: 0,
        crownRing: 0.62,
      },
      parts: {
        rivets: { off: true },
        crownBurst: { size: 0.9, stretch: [1.56, 1] },
      },
      volume: 0.5,
      shake: 0,
      pitch: 1.35,
    },
    rivetBloom: {
      about: 'A single white-hot rivet opening like a flower into a radial bloom of glowing petals and a golden shock ring, with the iron spine and climbing rivets switched off.',
      colors: ['#ff6a14', '#ffb13d', '#fff3c8'],
      scale: 1.15,
      glow: 1.3,
      intensity: 1.1,
      params: {
        rivetCount: 4,
        popInterval: 0.5,
        gapShrink: 1.0,
        flashBrightness: 1.5,
        crownRing: 1.45,
        beadSparks: 44,
      },
      parts: {
        seamGlow: { off: true },
        ironSpine: { off: true },
        rivets: { off: true },
        rivetBeads: { off: true },
        crownBurst: { delay: -0.44, speed: 0.38, size: 1.1, rotation: 0.26 },
        crownSparks: { delay: -0.44, speed: 0.42, size: 1.9 },
      },
    },
    implantSpine: {
      about: 'A sleek steely-blue implant spine lighting glowing cyan nodes one after another from the lower back up to a bright bloom at the neck, with the forged iron frame switched off.',
      colors: ['#2e4d6b', '#1f7a9c', '#38e8ff', '#f0ffff'],
      glow: 1.2,
      intensity: 1.1,
      parts: {
        ironSpine: { off: true },
        crownBurst: { size: 0.8 },
        crownSparks: { size: 0.75 },
      },
      params: {
        rivetCount: 7,
        popInterval: 1.05,
        gapShrink: 2.3,
        spineHeight: 2.45,
        frameWidth: 0.44,
        flashBrightness: 1.12,
        beadSparks: 12,
        crownRing: 0.64,
      },
      volume: 0.85,
      shake: 0.6,
      pitch: 1.08,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
