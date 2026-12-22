import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { amberPool, SCAFFOLD_SOLID, scaffoldFront } from '../../shapes/light-amber-scaffold-chase.ts';

type Params =
  | 'height' | 'lamps' | 'chase' | 'hold' | 'glow' | 'flicker' | 'sparks' | 'sparkSize' | 'spill';

/** Whole play length in seconds. The last lamp is lit before the fade-out starts. */
const DURATION = 2.8;
/** Seconds into the play when the bottom tier's first lamp ignites. */
const START = 0.1;
/** The scaffold and the lit lamps start fading out here, and are gone before the play ends. */
const FADE_START = 2.36;
const END_VIS = 2.752;
/** Heights of the four lamp tiers, in the scaffold model's own units (tower height is 1). */
const TIER_Z = [0.24, 0.49, 0.74, 0.98] as const;
/** Side reach of the normalised scaffold model, used to frame the front-elevation fallback shape. */
const MODEL_X = 0.44;
const MODEL_Y = 0.53;

interface LampState {
  /** One random phase per lamp so the flicker and ignition sparks are seeded differently every play. */
  phases: number[];
  /** One random size offset per lamp. */
  jitters: number[];
}

interface LampDraw {
  age: number;
  level: number;
  x: number;
  y: number;
  z: number;
  phase: number;
  jit: number;
}

/** Shared by the normal and the reduced-motion builds so parts, colours and sounds never drift apart. */
function make(fx: Fx<Params>): void {
  const { height, lamps, chase, hold, glow, flicker, sparks, sparkSize, spill } = fx.p as Record<Params, number>;
  const calm = fx.reduced === true;
  const k = Math.sqrt(fx.intensity);
  const S = height * k;
  const n = Math.max(2, Math.round(lamps));
  const soft = fx.look.edge > 0.2;
  const recol = fx.recoloured();
  // In every theme the default look is amber: gold lamps and halos around warm white cores. Once a game recolours
  // the play its own colours take over through the ordinary roles, so a list of three shows all three.
  const warm: Role = recol ? 'primary' : 'gold';
  const deep: Role = recol ? 'secondary' : 'gold';
  const flare: Role = recol ? 'accent' : 'gold';
  const hot: Role = 'core';
  const emberPaint: readonly Role[] = recol ? ['core', 'secondary', 'accent'] : ['core', 'gold', 'gold'];

  const appear = (u: number): number => ease.outCubic(clamp01(u / 0.075));
  const vanish = (u: number): number => ease.inOut(clamp01((u * DURATION - FADE_START) / (END_VIS - FADE_START)));
  const endFade = (u: number): number => 1 - vanish(u);
  const climb = (u: number): number => (calm ? 1 : ease.inOut(clamp01((u * DURATION - START) / Math.max(0.1, chase))));

  // 1. The scaffold tower: one solid mesh with real depth and thickness, rising out of the floor and dissolving at
  // the end. Its front elevation is a flat fallback shape for hosts that draw solids as cutouts; it sinks into
  // the ground as it leaves, so no alpha ghost is left in a flat theme.
  const grow = (u: number): number => appear(u) * endFade(u);
  const frontPos = (u: number): [number, number] => [0, S * 0.5 * grow(u)];
  const frontSize: readonly [(u: number) => number, (u: number) => number] = [
    (u) => S * MODEL_X * grow(u), (u) => S * MODEL_Y * grow(u),
  ];
  fx.mesh({
    name: 'scaffold', geometry: SCAFFOLD_SOLID, size: (u) => S * appear(u), pos: [0, 0, 0], variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.38, emissive: 0.08,
    erode: vanish,
    fallback: {
      shape: scaffoldFront,
      spec: {
        pos: frontPos, size: frontSize,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.18 : 0,
      },
    },
  });

  // 2. The warm pool the lamps throw on the floor: it spreads out as the chase climbs the tower.
  const spillW = spill * k;
  const poolGrow = (u: number): number => (0.52 + 0.48 * climb(u)) * grow(u);
  const poolSize: readonly [(u: number) => number, (u: number) => number] = [
    (u) => spillW * 0.95 * poolGrow(u), (u) => spillW * 0.62 * poolGrow(u),
  ];
  fx.shape(amberPool, {
    name: 'spill', space: 'ground', pos: [0, 0, 0.015], size: poolSize,
    color: warm, color2: deep, color3: flare, glow: 0.35,
  });

  // One point light inside the tower so the solid scaffold catches the amber glow in lit hosts.
  fx.light({
    name: 'spill', color: warm, pos: [0, S * 0.56], radius: spillW * 2.4,
    intensity: (u) => appear(u) * endFade(u) * (0.5 + 0.85 * climb(u)) * (calm ? 0.85 : 1),
  });

  // 3. The amber lamps on the scaffold ledgers. They ignite in sequence up the tower: each tier in zigzag order,
  // the front and back ledgers alternating so the chase climbs through real depth.
  const total = 4 * n;
  const rankOf = (tier: number, i: number): number => tier * n + (tier % 2 === 1 ? n - 1 - i : i);
  const igniteOf = (rank: number): number =>
    calm ? 0.05 + 0.035 * rank : START + chase * (rank / Math.max(1, total - 1));
  const bulbR = 0.054 * S;
  const haloR = glow * k * 1.08;
  fx.sim<LampState>({
    name: 'lamps',
    init: (rng) => ({
      phases: Array.from({ length: total }, () => rng.angle()),
      jitters: Array.from({ length: total }, () => rng.range(-0.14, 0.14)),
    }),
    step: () => {},
    draw(state, pen, t) {
      const u = t / DURATION;
      if (u < 0 || u >= 1) return;
      const env = endFade(u);
      if (env <= 0.002) return;
      const lit: LampDraw[] = [];
      for (let tier = 0; tier < 4; tier += 1) {
        const tz = TIER_Z[tier] ?? 0.98;
        for (let i = 0; i < n; i += 1) {
          const idx = tier * n + i;
          const age = t - igniteOf(rankOf(tier, i));
          if (age > 0) {
            const phase = state.phases[idx] ?? 0;
            const jit = state.jitters[idx] ?? 0;
            const burst = clamp01(age / 0.1);
            const settle = calm ? 1 : clamp01((age - hold) / 0.45);
            const steady = 1 - 0.4 * ease.out(settle) * (calm ? 0 : 1);
            const flick = calm || flicker <= 0
              ? 0
              : flicker * (0.5 + 0.5 * Math.sin(phase + t * (8.2 + 1.9 * Math.sin(phase * 2.7))));
            const level = ease.outCubic(burst) * steady * (1 - 0.52 * flick) * env;
            if (level > 0.004) {
              const front = (tier + i) % 2 === 0;
              const x = (n === 1 ? 0 : -0.26 + (0.52 * i) / (n - 1)) * S;
              const y = (tz + 0.032) * S;
              const z = (front ? 0.235 : -0.235) * S;
              lit.push({ age, level, x, y, z, phase, jit });
            }
          }
        }
      }
      // Halos first, so the hot cores and ignition flares sit on top of them. A flat theme draws solid discs
      // whose size follows the lamp level instead of a see-through fade.
      for (const L of lit) {
        const raise = 0.72 + 0.28 * ease.outCubic(clamp01(L.age / 0.1));
        const hr = haloR * (1 + 0.16 * L.jit) * raise;
        if (soft) {
          pen.mark({ x: L.x, y: L.y, z: L.z, size: hr, sprite: 'glow', color: warm, alpha: 0.6 * L.level, glow: 0.55 });
          if (!calm) {
            pen.mark({ x: L.x, y: L.y, z: L.z, size: hr * 0.66, sprite: 'glow', color: deep, alpha: 0.52 * L.level, glow: 0.8 });
          }
        } else {
          const hs = hr * 0.55 * L.level;
          if (hs > 0.02) {
            pen.mark({ x: L.x, y: L.y, z: L.z, size: hs, sprite: 'mote', color: warm, alpha: 1, glow: 0.45 });
          }
        }
      }
      // Bulbs, plus the ignition flare and ring that race up with the chase.
      for (const L of lit) {
        const raise = 0.78 + 0.22 * ease.outCubic(clamp01(L.age / 0.1));
        const br = bulbR * (1 + 0.22 * L.jit) * raise;
        if (soft) {
          pen.mark({ x: L.x, y: L.y, z: L.z, size: br, sprite: 'mote', color: hot, alpha: clamp01(L.level * 1.15), glow: 0.95 });
        } else {
          const bs = br * clamp01(L.level * 1.15);
          if (bs > 0.018) {
            pen.mark({ x: L.x, y: L.y, z: L.z, size: bs, sprite: 'mote', color: hot, alpha: 1, glow: 0.9 });
          }
        }
        if (!calm) {
          const q = L.age / 0.26;
          if (q > 0 && q < 1) {
            const arc = Math.sin(Math.PI * q);
            const fs = S * (0.1 + 0.3 * arc);
            if (soft) {
              const rs = S * (0.07 + 0.26 * arc);
              pen.mark({
                x: L.x, y: L.y, z: L.z, size: fs, sprite: 'flare', color: flare,
                alpha: (1 - q) * (1 - q) * 0.95, rot: L.phase + q * 1.2, glow: 0.9,
              });
              pen.mark({ x: L.x, y: L.y, z: L.z, size: rs, sprite: 'ring', color: flare, alpha: (1 - q) * 0.62, glow: 0.6 });
            } else {
              const shrink = 1 - q;
              if (fs * shrink > 0.03) {
                pen.mark({
                  x: L.x, y: L.y, z: L.z, size: fs * shrink, sprite: 'flare', color: flare,
                  alpha: 1, rot: L.phase + q * 1.2, glow: 0.8,
                });
              }
            }
          }
        }
      }
    },
  });

  // 4. Warm embers lifting off the lit tower in real depth, seeded from a box that fills the scaffold.
  const maxLife = 0.9;
  const emberCount = Math.max(1, Math.round(sparks * fx.intensity * (calm ? 0.35 : 1)));
  const emitStart = START;
  const emitEnd = calm ? 0.7 : Math.min(START + chase + 0.2, DURATION - 0.14 - maxLife);
  const emitWindow = Math.max(0.18, emitEnd - emitStart);
  fx.field({
    name: 'embers', sprite: 'mote', at: emitStart, emit: emitWindow, count: emberCount,
    life: calm ? [0.9, 1.4] : [0.52, maxLife],
    from3d: { shape: 'box', at: [0, S * 0.56, 0], w: 0.68 * S, h: 0.92 * S, d: 0.48 * S },
    dir: Math.PI / 2, spread: 1.1, tilt: 0.3,
    speed: calm ? [0, 0] : [0.06 * S, 0.36 * S],
    gravity: calm ? 0 : -0.9, drag: 0.8, dragZ: 0.8,
    flow: { strength: calm ? 0.03 : 0.12, scale: 0.36, scroll: 0.9, z: calm ? 0 : 0.16 },
    size: [sparkSize * 0.6 * k, sparkSize * 1.2 * k],
    sizeOver: keys([0, 0.75], [0.2, 1], [0.7, 0.8], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 1], [0.64, 0.85], [1, 0]),
    color: emberPaint, glow: 0.9,
  });

  // Sounds: a rising tick as each lamp ignites, then a chime and a sparkle as the chase reaches the top rail.
  const tune = fx.rand.range(0.94, 1.07);
  for (let rank = 0; rank < total; rank += 1) {
    const share = rank / Math.max(1, total - 1);
    fx.sound('tick', {
      at: igniteOf(rank), pitch: (0.82 + 0.62 * share) * tune, volume: 0.14 + 0.08 * share,
    });
  }
  const lastAt = igniteOf(total - 1);
  fx.sound('chime', { at: lastAt + 0.02, pitch: 1.06 * tune, volume: 0.3 });
  fx.sound('sparkle', { at: Math.min(DURATION - 0.15, lastAt + 0.08), pitch: 1.12 * tune, volume: 0.2 });
}

export default defineEffect({
  id: 'light.amber-scaffold-chase',
  title: 'Amber lights chasing up scaffolding',
  category: 'light',
  use: 'Place on a scaffold tower when its amber work lamps chase alight tier by tier from the ground to the top.',
  find: {
    en: [
      'amber lights chasing up scaffolding',
      'lights chase up a scaffold tower',
      'scaffolding work lamps lighting up in sequence',
      'lamps climbing a scaffold',
      'amber work lights igniting tier by tier',
      'scaffold tower lights chasing upward',
    ],
    zh: ['脚手架琥珀灯向上追逐', '脚手架上的灯依次点亮', '灯光沿脚手架往上爬', '脚手架工作灯逐层亮起', '工地脚手架亮灯'],
  },
  events: ['level.start', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  center: [0, 1.0],
  extent: 2.3,
  extentMax: 3.2,
  kind: 'lamprow',
  objects: ['scaffold'],
  params: {
    height: { default: 2.4, min: 1.8, max: 3.1, about: 'Height of the scaffold tower in effect units.' },
    lamps: { default: 3, min: 2, max: 4, about: 'Lamps hung on each tier, rounded to a whole number.' },
    chase: { default: 1.45, min: 0.85, max: 1.7, about: 'Seconds the lighting front takes to climb from the bottom tier to the top.' },
    hold: { default: 0.5, min: 0.22, max: 0.85, about: 'Seconds each lamp holds at full brightness before it settles to a steady glow.' },
    glow: { default: 0.42, min: 0.26, max: 0.62, about: 'Radius of the halo around each lit lamp.' },
    flicker: { default: 0.35, min: 0, max: 1, about: 'Warm flicker of the lit lamps; 0 keeps them steady.' },
    sparks: { default: 26, min: 8, max: 48, about: 'Number of embers lifting off the lit scaffold.' },
    sparkSize: { default: 0.1, min: 0.06, max: 0.15, about: 'Size of each ember.' },
    spill: { default: 1.15, min: 0.7, max: 1.55, about: 'Reach of the warm pool of light on the ground.' },
  },
  variants: {
    festive: {
      about: 'A dense string of small red-orange bulbs ripples upward quickly with heavy warm flicker.',
      colors: ['#ff5a1f', '#ffb347', '#ffe6a3'],
      params: { lamps: 4, chase: 0.95, hold: 0.3, glow: 0.32, flicker: 0.85, sparks: 40, sparkSize: 0.085, spill: 1.05 },
      speed: 1.06,
    },
    floodlight: {
      about: 'A slow climb of large bright halos throws a wide pool of light across the floor.',
      params: { lamps: 3, chase: 1.6, hold: 0.8, glow: 0.62, flicker: 0.12, sparks: 12, sparkSize: 0.13, spill: 1.55 },
    },
    steady: {
      about: 'Two steady lamps per tier climb in quiet amber with barely a flicker or an ember.',
      params: { lamps: 2, chase: 1.25, hold: 0.85, glow: 0.38, flicker: 0, sparks: 8, sparkSize: 0.08, spill: 0.9 },
      speed: 0.92,
    },
  },
  build(fx) {
    make(fx);
  },
});
