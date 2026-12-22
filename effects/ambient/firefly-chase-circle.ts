import { clamp01, defineEffect, ease, hash01, keys, TAU } from '../../core/index.ts';
import type { Fx, Pen, Role, SimIo } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';

type Params = 'count' | 'radius' | 'height' | 'depth' | 'spread' | 'tempo' | 'size' | 'tail' | 'glow' | 'blink';

/**
 * Six seconds: one whole lap round the ring, a whole number of drawings in every stepped theme
 * (90 at 15 fps in toon, 72 at 12 fps in pixel), so the chase and blinks wrap without stutter or seam.
 */
const PERIOD = 6;
/** Seconds after stop() for the fireflies to wink out cohort by cohort. */
const RELEASE = 1.2;
const COHORTS = 5;
/** How far the gaps ahead of each firefly close and open, as a share of the even spacing (keeps gaps positive). */
const GAP_SWING = 0.86;

/** Displacement of the circling lights as they compensate for a gust and settle back into their paths. */
interface Gust {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

const freshGust = (): Gust => ({ x: 0, y: 0, vx: 0, vy: 0 });

/**
 * Organic blink over one cycle of `PERIOD / blinks` seconds: quick warm rise, bright hold, soft tail,
 * then a dim rest so a resting firefly still reads as a faint light. In calm motion it is a slow steady glow.
 */
function blinkPulse(u: number, blinks: number, phase: number, calm: boolean): number {
  const c = (u * blinks + phase) % 1;
  const q = c < 0 ? c + 1 : c;
  if (calm) return 0.62 + 0.38 * (0.5 - 0.5 * Math.cos(q * TAU));
  if (q < 0.12) return 0.2 + 0.8 * ease.outCubic(q / 0.12);
  if (q < 0.42) return 1 - 0.08 * ((q - 0.12) / 0.3);
  if (q < 0.78) return 0.2 + 0.72 * (1 - ease.inOut((q - 0.42) / 0.36)) ** 1.4;
  return 0.2;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { count, radius, height, depth, spread, tempo, size, tail, glow: glowMul, blink } = fx.p;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop === 'dark';
  const playSeed = fx.rand.int(0x7fffffff);
  const ringPhase = fx.rand.angle();
  const k = Math.sqrt(fx.intensity);

  const n = Math.max(3, Math.round(count * fx.intensity));
  const waves = Math.max(1, Math.min(3, Math.round(tempo)));
  const waveM = waves % n === 0 ? waves + 1 : waves;
  const s0 = TAU / n;
  const bunch = spread * GAP_SWING * (calm ? 0.4 : 1);
  const bodyR = 0.108 * size * k;
  const haloReach = (0.24 + 0.2 * glowMul) * size * k;
  const glintBoost = soft ? 1.75 : 1.9;

  // Fixed per-insect traits, all from the play's seed so every seed draws a different chase.
  interface Fly {
    rMul: number;
    yOff: number;
    zMul: number;
    blinkPhase: number;
    blinks: number;
    sizeMul: number;
    p2: number;
    p3: number;
    bodyRole: Role;
  }
  const flies: Fly[] = [];
  for (let i = 0; i < n; i++) {
    const h = (ch: number): number => hash01(playSeed, i, ch);
    flies.push({
      rMul: 0.86 + 0.2 * h(1),
      yOff: (h(2) - 0.5) * 0.14 * radius,
      zMul: 0.78 + 0.44 * h(3),
      blinkPhase: h(4),
      blinks: Math.max(1, Math.round((1.5 + 1.2 * h(5)) * blink)),
      sizeMul: 0.74 + 0.46 * h(6),
      p2: h(7) * TAU,
      p3: h(8) * TAU,
      bodyRole: i % 2 === 0 ? 'core' : 'primary',
    });
  }

  /** Current angle of every insect round the ring, plus how hard each is lunging after the one ahead. */
  const layout = (u: number): { theta: number[]; lunge: number[] } => {
    const theta: number[] = [];
    const lunge: number[] = [];
    let acc = 0;
    for (let i = 0; i < n; i++) {
      const arg = TAU * u - (TAU * waveM * i) / n;
      theta.push(ringPhase + TAU * u + acc);
      const closing = Math.cos(arg);
      lunge.push(calm ? clamp01(0.4 + 0.3 * closing) : clamp01(closing));
      acc += s0 * (1 + bunch * Math.sin(arg));
    }
    return { theta, lunge };
  };

  /** Place of one insect at angle `th`, in right / height / depth: a tilted ring whose depth weaves in z. */
  const place = (i: number, th: number): [number, number, number] => {
    const f = flies[i] as Fly;
    const r = radius * f.rMul * (1 + 0.045 * Math.sin(th + f.p2));
    const x = r * Math.cos(th);
    const y = height + f.yOff + r * Math.sin(th);
    const z = depth * (f.zMul * Math.sin(th) + 0.28 * Math.sin(2 * th + f.p3));
    return [x, Math.max(0.25, y), z];
  };

  const gustStep = (s: Gust, dt: number, _t: number, _rng: unknown, io: SimIo): void => {
    const ax = io.wind - 12 * s.x - 6 * s.vx;
    const ay = fx.look.lift + 0.35 * (1 - io.gravity) - 12 * s.y - 6 * s.vy;
    s.vx += ax * dt;
    s.vy += ay * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
  };

  /** Shared per-insect draw: opening, stop cohort, gust offset and floor all applied identically in every part. */
  const eachFly = (
    pen: Pen,
    t: number,
    io: SimIo,
    s: Gust,
    paint: (i: number, x: number, y: number, z: number, b: number, lunge: number, scale: number) => void,
  ): void => {
    if (io.density <= 0) return;
    const shown = Math.max(1, Math.round(n * io.density));
    const u = ((t / PERIOD) % 1 + 1) % 1;
    const opening = ease.outCubic(clamp01(t / 0.4));
    const { theta, lunge } = layout(u);
    const floorY = io.floor?.y ?? -Infinity;
    const halfW = Math.max(0.5, radius * 1.6);
    const halfH = Math.max(0.5, height + radius * 1.2);
    const dx = s.x / (1 + Math.abs(s.x) / (0.25 * halfW));
    const dy = s.y / (1 + Math.abs(s.y) / (0.25 * halfH));
    for (let i = 0; i < shown; i++) {
      const f = flies[i] as Fly;
      const start = (i % COHORTS) * 0.11;
      const leave = io.stopped ? 1 - ease.smooth(clamp01((io.sinceStop / RELEASE - start) / 0.32)) : 1;
      if (leave > 0) {
        const th = theta[i] as number;
        const lg = lunge[i] as number;
        const [px, py, pz] = place(i, th);
        const b = blinkPulse(u, f.blinks, f.blinkPhase, calm);
        const x = px + dx;
        const y = Math.max(floorY, py + dy);
        paint(i, x, y, pz, b, lg, opening * leave);
      }
    }
  };

  // ---- Floor light: the soft ring of glow the circling fireflies cast on the ground under them.
  const poolX = radius * 1.22 + haloReach * 0.35;
  const poolZ = Math.max(depth * 0.85 + 0.1, radius * 0.26) + haloReach * 0.2;
  const closeSize = keys([0, 1], [0.4, 1], [1, 0]);
  const pulseU = (u: number): number => 0.5 + 0.5 * Math.sin(u * TAU);
  if (soft) {
    fx.shape(glow, {
      name: 'groundGlow', space: 'ground', size: [poolX, poolZ], color: 'secondary', color2: 'primary',
      alpha: u => 0.16 + 0.08 * pulseU(u), glow: 0.6, close: { size: closeSize }, p: { radius: 1, power: 2 },
    });
    fx.shape(ring, {
      name: 'groundGlow', space: 'ground', size: [poolX, poolZ], color: 'secondary', color2: 'primary',
      alpha: u => 0.36 + 0.14 * pulseU(u), glow: 0.7, close: { size: closeSize }, p: { radius: 0.74, width: 0.12 },
    });
  } else {
    fx.shape(ring, {
      name: 'groundGlow', space: 'ground', size: [poolX, poolZ], color: 'secondary', color2: 'primary',
      alpha: 1, glow: 0.5, close: { size: closeSize }, p: { radius: 0.8, width: 0.12, bloom: 0 },
    });
  }

  // ---- Loose sparks and pollen in the air around and inside the ring (3D volume emission).
  const boxH = Math.min(radius * 2, Math.max(0.4, height * 1.9));
  const boxY = Math.max(boxH / 2 + 0.12, height);
  fx.field({
    name: 'embers', sprite: 'mote', rate: 16 * fx.intensity, life: [0.9, 2], size: [0.032, 0.075],
    color: ['secondary', 'primary', 'accent', 'core'], alphaOver: (u) => Math.sin(Math.PI * clamp01(u)) ** 0.7,
    sizeOver: (u) => 0.7 + 0.5 * Math.sin(u * Math.PI), glow: 0.85,
    from3d: { shape: 'box', w: radius * 2.1, h: boxH, d: depth * 2.2 + 0.4, at: [0, boxY, 0] },
    speed: [0.02, 0.14], gravity: -0.28, drag: 0.7, flow: { strength: 0.16, scale: 0.9, z: 0.22, scroll: 0.8 },
  });

  // ---- Soft halos behind every firefly in the soft themes.
  if (soft) {
    fx.sim<Gust>({
      name: 'halos', init: freshGust, step: gustStep,
      draw(s, pen, t, io) {
        eachFly(pen, t, io, s, (i, x, y, z, b, lg, scale) => {
          const f = flies[i] as Fly;
          const halo = haloReach * f.sizeMul * (0.42 + 0.7 * b) * (0.85 + 0.3 * lg) * scale;
          if (halo <= 0) return;
          pen.mark({
            x, y, z, sprite: 'glow', color: 'accent', glow: 1,
            size: halo, alpha: (0.06 + (0.24 + 0.22 * glowMul) * b) * (onDark ? 1 : 0.84) * Math.min(1, scale),
          });
        });
      },
    });
  }

  // ---- Comet tails: a short curved drape of glowing motes behind each firefly, longer while it lunges.
  if (tail > 0.02) {
    const steps = 5;
    fx.sim<Gust>({
      name: 'trails', init: freshGust, step: gustStep,
      draw(s, pen, t, io) {
        const u = ((t / PERIOD) % 1 + 1) % 1;
        const { theta, lunge } = layout(u);
        eachFly(pen, t, io, s, (i, x, y, _z, _b, lg, scale) => {
          const f = flies[i] as Fly;
          const span = tail * 0.4 * (0.6 + 0.55 * lg);
          const base = theta[i] as number;
          const [bx, by] = place(i, base);
          const gx = x - bx;
          const gy = y - by;
          const floorY = io.floor?.y ?? -Infinity;
          for (let j = 1; j <= steps; j++) {
            const frac = j / steps;
            const th = base - span * frac;
            const [tx, ty, tz] = place(i, th);
            const size = bodyR * f.sizeMul * (0.9 * (1 - 0.72 * frac)) * (0.65 + 0.55 * lg) * scale;
            if (size >= 0.012) {
              pen.mark({
                x: tx + gx, y: Math.max(floorY, ty + gy), z: tz,
                sprite: 'spark', rot: th + Math.PI / 2, aspect: 2.1 - 0.5 * frac,
                color: frac <= 0.42 ? 'primary' : 'secondary', glow: 0.9,
                size, alpha: soft ? (0.72 * lg + 0.06) * (1 - frac) ** 1.1 : 1,
              });
            }
          }
        });
      },
    });
  }

  // ---- The fireflies themselves: bright blinking bodies circling, bunching and surging after each other.
  fx.sim<Gust>({
    name: 'fireflies', init: freshGust, step: gustStep,
    draw(s, pen, t, io) {
      eachFly(pen, t, io, s, (i, x, y, z, b, lg, scale) => {
        const f = flies[i] as Fly;
        const body = bodyR * f.sizeMul * (0.5 + 0.62 * b) * (0.9 + 0.3 * lg) * scale;
        if (body <= 0) return;
        pen.mark({
          x, y, z, sprite: 'mote', color: f.bodyRole, glow: 1, size: body,
          alpha: soft ? Math.min(1, 0.34 + 0.7 * b) : 1, rand: hash01(playSeed, i, 9),
        });
      });
    },
  });

  // ---- Star glints at the crest of each blink.
  fx.sim<Gust>({
    name: 'glints', init: freshGust, step: gustStep,
    draw(s, pen, t, io) {
      const threshold = soft ? 0.72 : 0.56;
      eachFly(pen, t, io, s, (i, x, y, z, b, lg, scale) => {
        const f = flies[i] as Fly;
        const crest = clamp01((b - threshold) / (1 - threshold));
        if (crest <= 0.06) return;
        const g = bodyR * f.sizeMul * glintBoost * (0.45 + 0.78 * ease.outCubic(crest)) * (1 + 0.25 * lg) * scale;
        pen.mark({
          x, y, z, sprite: 'flare', color: 'accent', glow: 1, size: g,
          alpha: soft ? (onDark ? 0.92 : 0.95) * crest : 1,
          rot: pixel ? 0 : hash01(playSeed, i, 11) * 0.6 - 0.3,
        });
      });
    },
  });

  // Warm ambient light breathing over the ring for hosts with lighting.
  fx.light({
    name: 'fireflies', color: 'primary', radius: radius * 2 + 1.5,
    intensity: (u) => (0.34 + 0.14 * Math.sin(u * TAU) + 0.07 * Math.cos(u * TAU * 2)) * Math.min(1.5, 0.6 + 0.4 * glowMul),
    close: { alpha: keys([0, 1], [0.2, 0.85], [0.9, 0]) },
  });

  fx.sound('sparkle', { volume: 0.2, pitch: 1.2 });
  fx.sound('chime', { when: 'stop', volume: 0.16, pitch: 0.82 });
}

export default defineEffect({
  id: 'ambient.firefly-chase-circle',
  title: 'Firefly chase ring',
  category: 'ambient',
  use: 'Place at the centre of a clearing, pond or lantern-lit garden when fireflies gather and chase each other round in a slow ring at night; keep it running until the player leaves.',
  find: {
    en: ['fireflies chasing each other in circles', 'fireflies chasing', 'firefly chase ring', 'fireflies circling each other', 'chasing lightning bugs', 'glow bugs circling', 'meadow chase lights'],
    zh: ['萤火虫互相追逐转圈', '萤火虫追逐', '萤火虫绕圈', '流萤追逐转圈', '萤火虫围成圈', '夜晚萤火虫追逐'],
  },
  events: ['ambient.fireflies'],
  kind: 'flock',
  objects: [],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.4,
  // Default (radius 1.5, height 1.7, depth 0.6, size 1, glow 1, tail 1.1): ring radius ~1.65 + halo 0.68 = 2.33 top,
  // ground pool half-depth ~0.70 below the origin.
  center: [0, 1.77],
  extent: 2.53,
  // All at max (radius 2.4, height 2.6, depth 1.6, size 1.8, glow 2.2, tail 2): x ~3.85, top ~6.45 above origin.
  extentMax: 5.2,
  params: {
    count: { default: 14, min: 4, max: 40, about: 'Number of fireflies chasing one another round the ring.' },
    radius: { default: 1.5, min: 0.7, max: 2.4, about: 'Radius of the circling chase, in units.' },
    height: { default: 1.7, min: 0.6, max: 2.6, about: 'Height of the centre of the ring above the ground.' },
    depth: { default: 0.6, min: 0, max: 1.6, about: 'How far the ring weaves forward and back in depth; 0 keeps it in one plane.' },
    spread: { default: 0.68, min: 0, max: 1, about: 'How tightly adjacent fireflies bunch up as they chase; 0 keeps them evenly spaced.' },
    tempo: { default: 2, min: 1, max: 3, about: 'Chasing surges travelling round the ring each lap; 1 is one steady surge, 3 a busy scramble.' },
    size: { default: 1, min: 0.6, max: 1.8, about: 'Size of each firefly body and its halo.' },
    tail: { default: 1.1, min: 0, max: 2, about: 'Length of the glowing tail behind each firefly; 0 for none.' },
    glow: { default: 1, min: 0.2, max: 2.2, about: 'Strength and reach of the soft glow around each firefly.' },
    blink: { default: 1, min: 0.4, max: 2.5, about: 'How often each firefly blinks; 1 is every two to three seconds, 2.5 a lively twinkle.' },
  },
  variants: {
    midsummer: {
      about: 'A dense golden-green midsummer swarm rushing round a wide ring in a busy scramble.',
      colors: ['#ffe24a', '#4a9b2e', '#9cff57', '#fffbd0'],
      params: { count: 28, radius: 1.85, spread: 0.78, tempo: 3, size: 1.22, tail: 1.35, blink: 1.8, glow: 1.1 },
    },
    bluebog: {
      about: 'Ghostly cyan marsh lights weaving a low, deep ring over dark water.',
      colors: ['#58ffe0', '#0c6e8f', '#8f7bff', '#e0fff8'],
      params: { count: 16, height: 0.95, radius: 1.35, depth: 1.25, spread: 0.45, tail: 1.55, glow: 1.7, blink: 0.7 },
    },
    lanterns: {
      about: 'A few large amber lantern-flies chasing lazily in a tall wide ring with long soft glows.',
      colors: ['#ffb347', '#a34a00', '#ff7b54', '#fff0c4'],
      params: { count: 8, radius: 2.05, height: 2.15, depth: 0.8, spread: 0.28, tempo: 1, size: 1.65, tail: 0.7, glow: 1.9, blink: 0.5 },
      speed: 0.75,
    },
    fairy: {
      about: 'Enchanted violet and rose diamond lights twirling a tight ring of quick star glints.',
      colors: ['#ff7ae5', '#7e4bff', '#5ad4ff', '#fff0ff'],
      shapes: { mote: 'diamond' },
      params: { count: 18, radius: 1.2, height: 1.35, depth: 1.0, spread: 0.65, tempo: 2, size: 1.35, tail: 0.85, glow: 1.45, blink: 1.5 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
