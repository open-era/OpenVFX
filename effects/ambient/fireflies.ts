import { clamp01, defineEffect, ease, hash01, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Rgb, Role } from '../../core/index.ts';

type Params = 'count' | 'area' | 'height' | 'blinkRate' | 'wander' | 'size' | 'glow' | 'darts';

/**
 * Six seconds: a whole number of drawings in every stepped theme (90 at 15 fps in toon, 72 at 12 fps in pixel),
 * so the wandering paths and blink cycles wrap without stutter or seam.
 */
const PERIOD = 6;
/** Seconds after stop() for the fireflies to wink out one by one. */
const RELEASE = 1.2;
/** Staggered groups so the fireflies fade out cohort by cohort on stop rather than all at once. */
const COHORTS = 5;
/** Sharpness of the periodic speed-surge warp used for short darting bursts (~0.55 s out of 6 s). */
const DART_K = 16;
const DART_NORM = Math.tanh(0.5 * DART_K);

const lum = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** Periodic signed distance on a 0..1 circle, in [-0.5, 0.5). */
function wrapDelta(u: number, center: number): number {
  const d = (u - center) % 1;
  const w = d < 0 ? d + 1 : d;
  return w >= 0.5 ? w - 1 : w;
}

/**
 * Organic firefly blink over one cycle of `PERIOD / blinks` seconds:
 * quick warm rise (~0.18 s), glowing brightly for ~0.5 s, then a soft tail (~0.55 s) down to a dim rest.
 */
function blinkPulse(u: number, blinks: number, phase: number, calm: boolean): number {
  const cycleSec = PERIOD / blinks;
  const cyc = (u * blinks + phase) % 1;
  const t = (cyc < 0 ? cyc + 1 : cyc) * cycleSec;
  if (calm) {
    const span = Math.min(cycleSec * 0.72, 1.8);
    if (t >= span) return 0;
    return Math.sin((t / span) * Math.PI) ** 1.3;
  }
  const rise = Math.min(0.18, cycleSec * 0.14);
  const hold = Math.min(0.68, cycleSec * 0.42);
  const end = Math.min(1.22, cycleSec * 0.76);
  if (t >= end) return 0;
  if (t < rise) return ease.outCubic(t / rise);
  if (t < hold) return 1 - 0.1 * ((t - rise) / Math.max(1e-4, hold - rise));
  const tail = clamp01((t - hold) / Math.max(1e-4, end - hold));
  return 0.9 * (1 - ease.inOut(tail)) ** 1.35;
}

interface FireflyState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  blink: number;
  dart: number;
  scale: number;
}

/**
 * Pure closed-loop firefly position, velocity, blink intensity (0..1) and darting factor (0..1) at period phase `u`.
 * Every harmonic is an integer multiple of TAU so the 6 s loop closes identically in both normal and seamless play.
 */
function sampleFirefly(
  seed: number,
  id: number,
  u: number,
  halfW: number,
  halfH: number,
  wander: number,
  blinkRate: number,
  isDarter: boolean,
  calm: boolean,
  out: FireflyState,
): void {
  const h = (ch: number): number => hash01(seed, id, ch);

  // Softly scattered anchor across an organic meadow ellipse, leaving margin for wander and glow.
  const angle0 = h(1) * TAU;
  const rad = Math.sqrt(0.05 + 0.95 * h(2));
  const ax = Math.cos(angle0) * rad * halfW * 0.78;
  const ay = Math.sin(angle0) * rad * halfH * 0.78;
  const halfD = halfW * 0.58;
  const zRoom = Math.sqrt(Math.max(0.08, 1 - Math.min(0.92, rad * rad)));
  const az = (h(24) * 2 - 1) * halfD * (0.45 + 0.55 * zRoom);

  // Periodic phase warp for darting fireflies: lazy drift most of the cycle, two short curved bursts per 6 s.
  let s = u;
  let dsdu = 1;
  let dart = 0;
  if (isDarter && !calm) {
    const c1 = h(14);
    const c2 = (c1 + 0.43 + 0.16 * h(16)) % 1;
    const amp = 0.16 + 0.06 * h(15);
    const d1 = wrapDelta(u, c1);
    const d2 = wrapDelta(u, c2);
    const th1 = Math.tanh(d1 * DART_K);
    const th2 = Math.tanh(d2 * DART_K);
    const w1 = 0.5 * (th1 / DART_NORM) - d1;
    const w2 = 0.5 * (th2 / DART_NORM) - d2;
    const dw1 = (0.5 * DART_K * (1 - th1 * th1)) / DART_NORM - 1;
    const dw2 = (0.5 * DART_K * (1 - th2 * th2)) / DART_NORM - 1;
    s = u + amp * (w1 + w2);
    dsdu = 1 + amp * (dw1 + dw2);
    dart = clamp01((dsdu - 1.15) / 1.85);
  }

  // Integer harmonics (1x, 2x, 3x) of the 6 s period give slow, looping, curving wander paths.
  const roam = calm ? 0.24 * wander : wander;
  const wxAmp = Math.min(halfW * 0.24 + 0.2 * roam, (0.35 + 0.22 * h(3)) * roam);
  const wyAmp = Math.min(halfH * 0.28 + 0.16 * roam, (0.28 + 0.18 * h(4)) * roam);
  const ph1 = h(5) * TAU;
  const ph2 = h(6) * TAU;
  const ph3 = h(7) * TAU;
  const ph4 = h(8) * TAU;
  const ph5 = h(9) * TAU;
  const ph6 = h(10) * TAU;

  const th = s * TAU;
  const th2 = th * 2;
  const th3 = th * 3;
  const dx = wxAmp * (0.58 * Math.sin(th + ph1) + 0.29 * Math.sin(th2 + ph2) + 0.13 * Math.cos(th3 + ph3));
  const dy = wyAmp * (0.56 * Math.cos(th + ph4) + 0.30 * Math.sin(th2 + ph5) + 0.14 * Math.sin(th3 + ph6));
  const wzAmp = Math.min(halfD * 0.3 + 0.16 * roam, (0.3 + 0.2 * h(25)) * roam);
  const ph7 = h(26) * TAU;
  const ph8 = h(27) * TAU;
  const ph9 = h(28) * TAU;
  const dz = wzAmp * (0.56 * Math.sin(th + ph7) + 0.30 * Math.cos(th2 + ph8) + 0.14 * Math.sin(th3 + ph9));

  // Analytic velocity along the curving path (units per second), scaled by ds/du during darts.
  const k = (TAU / PERIOD) * dsdu;
  const vx = wxAmp * k * (0.58 * Math.cos(th + ph1) + 0.58 * Math.cos(th2 + ph2) - 0.39 * Math.sin(th3 + ph3));
  const vy = wyAmp * k * (-0.56 * Math.sin(th + ph4) + 0.60 * Math.cos(th2 + ph5) + 0.42 * Math.cos(th3 + ph6));
  const vz = wzAmp * k * (0.56 * Math.cos(th + ph7) - 0.60 * Math.sin(th2 + ph8) + 0.42 * Math.cos(th3 + ph9));

  // Individual blink rhythm: integer blinks per 6 s period, each firefly on its own phase.
  const baseBlinks = 1.6 + 1.4 * h(11);
  const blinks = Math.max(1, Math.round(baseBlinks * blinkRate));
  const blinkPhase = h(12);
  let blink = blinkPulse(u, blinks, blinkPhase, calm);
  if (dart > 0) blink = Math.max(blink, 0.35 + 0.65 * dart);

  out.x = ax + dx;
  out.y = ay + dy;
  out.z = az + dz;
  out.vx = vx;
  out.vy = vy;
  out.vz = vz;
  out.blink = blink;
  out.dart = dart;
  out.scale = 0.76 + 0.42 * h(13);
}

/** Displacement of the meadow lights as they compensate for a gust and settle back into their paths. */
interface Gust { x: number; y: number; vx: number; vy: number }

function make(fx: Fx<Params>, calm: boolean): void {
  const halfW = fx.p.area * 0.5;
  const halfH = fx.p.height * 0.5;
  const { wander, blinkRate, glow: glowMul, darts } = fx.p;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop === 'dark';
  const hot: Role = lum(fx.look.rgb.core) > lum(fx.look.rgb.gold) ? 'core' : 'gold';
  const playSeed = fx.rand.int(0x7fffffff);
  const total = Math.max(2, Math.round(fx.p.count * fx.intensity));
  const dartCount = calm || darts === 0 ? 0 : Math.max(1, Math.min(total - 1, Math.round(total * darts * 0.85)));
  // Size the lights against the mean spacing, preserving individual blinks and clear
  // gaps even in a short, crowded meadow. Compression is gradual so both size and
  // glow still change the appearance at the dense end of the range.
  const spacing = Math.sqrt(4 * halfW * halfH / total);
  const fill = (0.62 + 0.09 * glowMul) * fx.p.size / spacing;
  const room = (1 + fill ** 4) ** -0.20;
  const sizeMul = fx.p.size * room;
  // On a coarse grid even the dimmest resting light occupies an entire cell.
  // In packed swarms let the least luminous insects blink fully off between peaks.
  const night = pixel && !calm ? Math.max(0, 0.86 - room) : 0;
  const bodySize = (soft ? 0.132 : pixel ? 0.092 : 0.133) * sizeMul;
  const haloReach = (0.32 + 0.2 * glowMul) * sizeMul * (0.7 + 0.3 * room);
  const glintBoost = soft ? 1.75 : pixel ? 1.8 + 0.45 * glowMul : 2.1 + 0.5 * glowMul;
  type Part = 'farFireflies' | 'halos' | 'fireflies' | 'darters' | 'glints';

  // Every layer uses the same flight index, gust response and stop clock. A dimmed or thinned layer leaves the
  // remaining glints, halos and dart streaks attached to their own insects. Keep the gust within the meadow.
  const group = (name: Part, count: number, first: number, dart: boolean): void => {
    if (!count) return;
    const far = name === 'farFireflies';
    const custom = fx.recoloured(name);
    const hues: readonly Role[] = custom ? ['primary', 'secondary', 'accent', 'core'] : ['gold'];
    const sample: FireflyState = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, blink: 0, dart: 0, scale: 1 };
    fx.sim<Gust>({
      name,
      facing: 'upright',
      init: () => ({ x: 0, y: 0, vx: 0, vy: 0 }),
      step(s, dt, _t, _rng, io) {
        const ax = io.wind - 12 * s.x - 6 * s.vx;
        const ay = fx.look.lift + 0.35 * (1 - io.gravity) - 12 * s.y - 6 * s.vy;
        s.vx += ax * dt;
        s.vy += ay * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
      },
      draw(s, pen, t, io) {
        if (io.density <= 0) return;
        const n = Math.max(1, Math.round(count * io.density));
        const dx = s.x / (1 + Math.abs(s.x) / (0.25 * halfW));
        const dy = s.y / (1 + Math.abs(s.y) / (0.25 * halfH));
        const u = (t / PERIOD) % 1;
        const opening = ease.outCubic(clamp01(t / 0.4));
        for (let i = 0; i < n; ++i) {
          const id = first + i;
          const start = (id % COHORTS) * 0.11;
          const leave = io.stopped ? 1 - ease.smooth(clamp01((io.sinceStop / RELEASE - start) / 0.32)) : 1;
          if (leave > 0) {
            sampleFirefly(playSeed, id, u, halfW, halfH, far ? wander * 0.7 : wander,
              far ? blinkRate * 0.8 : blinkRate, dart, calm, sample);
            // One offset per insect keeps its halo, glint and tail attached as it crackles.
            const tick = Math.floor(t * 24 + 1e-6);
            const jitter = 0.24 * fx.look.jitter;
            const jx = jitter ? jitter * (hash01(playSeed, id, 41, tick) - 0.5) : 0;
            const jy = jitter ? jitter * (hash01(playSeed, id, 42, tick) - 0.5) : 0;
            const jz = jitter ? jitter * (hash01(playSeed, id, 43, tick) - 0.5) : 0;
            const x = sample.x + dx + jx;
            const y = Math.max(io.floor?.y ?? -Infinity, sample.y + dy + jy);
            const z = sample.z + (far ? -halfW * 0.2 : 0) + jz;
            const b = sample.blink;
            const d = sample.dart;
            const blink = night > 0 ? ease.smooth(clamp01((b - night * (far ? 1.05 : 0.86)) / 0.12)) : 1;
            const size = bodySize * sample.scale * opening * leave * blink;
            const role = hues[i % hues.length] ?? 'primary';
            if (size > 0 && name === 'halos') {
              pen.mark({ x, y, z, sprite: 'glow', color: role, glow: 1,
                size: haloReach * sample.scale * (0.42 + 0.68 * b) * opening * leave,
                alpha: (0.045 + (0.32 + 0.28 * glowMul) * b) * (0.5 + 0.5 * room) * (onDark ? 1 : 0.86) });
            } else if (size > 0 && name === 'glints') {
              const threshold = (soft ? 0.56 : 0.38) + 0.2 * (1 - room);
              const crest = clamp01((b - threshold) / (1 - threshold));
              if (crest > 0.05) {
                pen.mark({ x, y, z, sprite: 'flare', color: custom ? role : hot,
                  size: size * glintBoost * (0.7 + 0.3 * room) * (0.45 + 0.78 * ease.outCubic(crest)),
                  alpha: soft ? (onDark ? 0.92 : 0.95) * crest : 1,
                  rot: pixel ? 0 : hash01(playSeed, id, 21) * 0.6 - 0.3, glow: 1 });
              }
            } else if (size > 0) {
              const angle = Math.atan2(sample.vy, sample.vx);
              if (dart && d > 0.12) {
                const lag = 0.22 * sizeMul * d;
                const dzLag = Math.max(-lag, Math.min(lag, (-sample.vz / Math.max(0.05, Math.hypot(sample.vx, sample.vy))) * lag));
                pen.mark({ x: x - Math.cos(angle) * lag, y: Math.max(io.floor?.y ?? -Infinity, y - Math.sin(angle) * lag), z: z + dzLag,
                  sprite: 'spark', rot: angle, aspect: 2 + 3 * d, size: size * (0.33 + 0.5 * d),
                  alpha: soft ? 0.88 * d : 1, color: role, glow: 0.95 });
              }
              const swell = 0.5 + 0.64 * b * (0.85 + 0.15 * glowMul);
              const alpha = far ? (onDark ? 0.14 : 0.24) + 0.55 * b : (onDark ? 0.23 : 0.34) + 0.75 * b;
              pen.mark({ x, y, z, sprite: 'mote', color: role, size: size * swell * (far ? 0.72 : dart ? 1.06 : 1),
                alpha: soft ? Math.min(1, alpha) : 1, rot: d > 0.12 ? angle : 0, aspect: 1 + 1.25 * d,
                glow: far ? 0.8 : 1, rand: hash01(playSeed, id, 6) });
            }
          }
        }
      },
    });
  };

  group('farFireflies', Math.round(total * 0.45), 5000, false);
  if (soft) {
    group('halos', total - dartCount, 1000, false);
    group('halos', dartCount, 3000, true);
  }
  group('fireflies', total - dartCount, 1000, false);
  group('darters', dartCount, 3000, true);
  group('glints', total - dartCount, 1000, false);

  // Warm ambient light softly breathing over the meadow for hosts with lighting.
  fx.light({
    name: 'light', color: 'gold', radius: Math.max(halfW, halfH) * 1.8 + 1.5,
    intensity: (u) => (0.45 + 0.18 * Math.sin(u * TAU * 2) + 0.1 * Math.cos(u * TAU * 3)) * Math.min(1.6, 0.55 + 0.45 * glowMul),
    close: { alpha: keys([0, 1], [0.2, 0.85], [0.9, 0]) },
  });

  // Chime at the first glow and again as the lights wink out.
  fx.sound('sparkle', { volume: 0.22, pitch: 1.15 });
  fx.sound('sparkle', { when: 'stop', volume: 0.18, pitch: 0.85 });
}

export default defineEffect({
  id: 'ambient.fireflies',
  title: 'Fireflies',
  category: 'ambient',
  use: 'Small glowing fireflies drift, blink and occasionally dart over a meadow, swamp or garden at night; play it centred on the area and stop it when the player leaves.',
  find: {
    en: ['fireflies', 'lightning bugs', 'glow bugs', 'meadow lights', 'swamp lights', 'forest lights', 'night ambient', 'blinking lights', 'will o wisp'],
    zh: ['萤火虫', '流萤', '夜光虫', '森林光点', '沼泽光点', '夜晚氛围', '微光'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.4,
  // At defaults (area 5.8, height 4.4, wander 1, size 1, glow 1): anchor 2.26 + wander 0.57 + halo 0.60 ≈ 3.43.
  extent: 3.5,
  // At all parameters at max (area 12, height 8, wander 2, size 2, glow 2.2): anchor 4.68 + wander 1.14 + halo 1.77 ≈ 7.59.
  extentMax: 8.0,
  params: {
    count: { default: 22, min: 8, max: 48, about: 'Number of main fireflies wandering over the area.' },
    area: { default: 5.8, min: 2, max: 12, about: 'Width of the meadow or clearing the fireflies roam across, in units.' },
    height: { default: 4.4, min: 1, max: 8, about: 'Height of the volume the fireflies roam across, in units.' },
    blinkRate: { default: 1, min: 0.4, max: 2.5, about: 'How often each firefly blinks; 1 is every two to four seconds, 2.5 a lively twinkle.' },
    wander: { default: 1, min: 0.25, max: 2, about: 'How widely and briskly the fireflies curve along their paths; 0.25 barely drifts, 2 roams widely.' },
    size: { default: 1, min: 0.6, max: 2, about: 'Size of each firefly light, as a share of the usual size.' },
    glow: { default: 1, min: 0.2, max: 2.2, about: 'Strength and reach of the soft glow cast around each blinking firefly.' },
    darts: { default: 0.3, min: 0, max: 1, about: 'Share of fireflies that make short darting bursts along their paths; 0 leaves every light drifting slowly.' },
  },
  variants: {
    swamp: {
      about: 'Ghostly blue-green marsh lights drifting slowly low over a bog, with wide soft halos and no darting.',
      colors: ['#45ffd2', '#0b6e58', '#d4fff5'],
      params: { area: 7, height: 1.6, count: 18, size: 1.22, blinkRate: 0.6, wander: 0.6, glow: 1.8, darts: 0 },
      parts: { glints: { off: true } },
    },
    swarm: {
      about: 'A thick midsummer swarm: dozens of brisk, darting golden fireflies blinking rapidly across a tall clearing.',
      colors: ['#ffe047', '#b87a00', '#fff8b8'],
      params: { count: 44, area: 6.5, height: 4.5, blinkRate: 2.1, wander: 1.6, darts: 0.75 },
    },
    fairy: {
      about: 'Enchanted violet and rose fae lights: large diamond sparkles with crisp star glints dancing in a compact glade.',
      colors: ['#ff7ae5', '#7e4bff', '#fff0ff'],
      shapes: { mote: 'diamond' },
      params: { count: 16, area: 3.6, height: 3.2, size: 1.5, glow: 1.5, blinkRate: 1.4, darts: 0.55 },
      parts: { glints: { size: 1.5 } },
    },
    lanterns: {
      about: 'Large, serene amber lights drifting lazily in a small garden, pulsing gently with long rests and no glints.',
      colors: ['#ff9c38', '#993d00', '#ffe3a8'],
      speed: 0.65,
      params: { count: 10, area: 3.2, height: 2.4, size: 1.8, glow: 1.7, blinkRate: 0.5, wander: 0.45, darts: 0 },
      parts: { glints: { off: true }, darters: { off: true } },
    },
    emberFlies: {
      about: 'Hot crimson-orange cinder flies zipping in frantic darting bursts with tight halos.',
      colors: ['#ff4f24', '#8f1100', '#ffda57'],
      params: { count: 28, area: 5.5, height: 3.5, size: 1.08, glow: 0.75, blinkRate: 1.8, wander: 1.5, darts: 1 },
      parts: { halos: { opacity: 0.6 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
