import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Pen, RngLike, SimIo, Vec3 } from '../../core/index.ts';
import { fingerprintChart, whorlStar } from '../../shapes/fingerprint-star-map.ts';

type Params = 'ridges' | 'radius' | 'spin' | 'unfold' | 'stars' | 'tilt' | 'chart' | 'dust';

const DURATION = 3.0;
// Seconds when the print starts unfolding into the star globe, and how far the globe keeps spinning after it.
const MORPH_AT = 0.58;
const SPIN_RAMP = 0.6;
// Everything shrinks out before the last frame so every theme ends on an empty frame.
const FADE_AT = 2.38;
const FADE_DUR = 0.47;
// The chart shader keeps its outer rim at this share of its quad.
const RIM = 0.9;
const STAR_SLOTS = 96;
const STAR_ROLES: readonly ('core' | 'accent' | 'primary' | 'secondary')[] = ['core', 'accent', 'primary', 'secondary'];

interface StarSeed {
  r: number;
  phi: number;
  inc: number;
  speed: number;
  size: number;
  frac: number;
  tw: number;
  role: number;
}

interface StarState {
  seeds: StarSeed[];
}

function mix3(a: Vec3, b: Vec3, k: number): Vec3 {
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

/** Eased progress of the print unfolding into the star map: 0 before it starts, 1 when the globe is whole. */
function unfoldAt(t: number, unfold: number): number {
  return ease.smooth(clamp01((t - MORPH_AT) / unfold));
}

/** Turn of the map: 0 while the print is still, easing up to 1 at the end of the play. */
function spinProgress(t: number): number {
  const horizon = DURATION - MORPH_AT;
  const ramp = Math.min(SPIN_RAMP, horizon * 0.6);
  const total = ramp * 0.5 + (horizon - ramp);
  const x = t - MORPH_AT;
  if (x <= 0) return 0;
  if (x < ramp) {
    const p = x / ramp;
    return (ramp * (p * p * p - 0.5 * p * p * p * p)) / total;
  }
  return Math.min(1, (ramp * 0.5 + (x - ramp)) / total);
}

/** Shrinks to nothing before the play ends, so nothing lingers past the last frame. */
function closeAt(t: number): number {
  return 1 - ease.smooth(clamp01((t - FADE_AT) / FADE_DUR));
}

/** A ridge of the fingerprint: a loop of the oval whorl, domed toward the viewer. */
function printPoint(i: number, n: number, s: number, R: number, wob: number, roll: number): Vec3 {
  const f = (i + 1.6) / (n + 0.6);
  const rx = R * 0.76 * f;
  const ry = R * 0.97 * f;
  const th = s * TAU;
  const cs = Math.cos(th);
  const sn = Math.sin(th);
  const taper = 0.80 + 0.20 * (0.5 + 0.5 * cs);
  const ripple = 1 + 0.032 * Math.sin(3 * th + i * 1.4 + wob) + 0.018 * Math.sin(5 * th - i * 2.1 + wob * 1.7);
  const x0 = rx * sn * taper * ripple;
  const y0 = ry * cs * ripple - 0.025 * ry * (1 - cs);
  const q2 = Math.min(1, (x0 / (R * 0.80)) ** 2 + (y0 / (R * 1.03)) ** 2);
  const z0 = R * 0.16 * Math.sqrt(1 - q2);
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);
  return [x0 * cr - y0 * sr, x0 * sr + y0 * cr, z0];
}

/** A great-circle rib of the star globe, around the tilted spin axis spanned by axis and its equator frame. */
function mapPoint(phi: number, s: number, R: number, axis: Vec3, e1: Vec3, e2: Vec3): Vec3 {
  const th = s * TAU;
  const cs = Math.cos(th);
  const sn = Math.sin(th);
  const cp = Math.cos(phi);
  const sp = Math.sin(phi);
  const dx = e1[0] * cp + e2[0] * sp;
  const dy = e1[1] * cp + e2[1] * sp;
  const dz = e1[2] * cp + e2[2] * sp;
  return [R * (sn * axis[0] + cs * dx), R * (sn * axis[1] + cs * dy), R * (sn * axis[2] + cs * dz)];
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { ridges, radius, spin, unfold, stars, tilt, chart, dust } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const cy = R * 1.04;
  const chartR = chart * k;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const turns = calm ? 0.09 : spin;
  const amp = Math.min(tilt, Math.PI / 2);

  // The spin axis leans toward +x from upright; e1 and e2 span the globe's equator plane.
  const axis: Vec3 = [Math.sin(amp), Math.cos(amp), 0];
  const e1: Vec3 = [Math.cos(amp), -Math.sin(amp), 0];
  const e2: Vec3 = [0, 0, 1];
  const basePhi = fx.rand.range(0, Math.PI);
  const wobble = fx.rand.range(0, TAU);
  const roll = fx.rand.range(-0.11, 0.11);
  const chartBase = fx.rand.angle();
  const hubPhase = fx.rand.angle();
  const spinAngle = (t: number): number => TAU * turns * spinProgress(t);
  const spinAt = (u: number): number => spinAngle(u * DURATION);
  const ridgeWidth = R * (flat ? 0.072 : 0.046) * (pix ? 1.1 : 1);
  const nRib = Math.max(3, Math.round(ridges));

  // ---- The floor: a fingerprint print that unrolls outward into the star chart.
  fx.shape(fingerprintChart, {
    name: 'chart', space: 'ground', dur: DURATION,
    size: u => {
      const t = u * DURATION;
      return (chartR / RIM) * ease.outCubic(clamp01(t / 0.36)) * closeAt(t);
    },
    rot: u => chartBase + TAU * turns * 0.45 * spinAt(u),
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: {
      rim: RIM,
      weight: 1,
      stars: Math.max(3, Math.round(stars * 0.75 + 4)),
      ticks: 24,
      ridges: Math.max(3, Math.round(ridges) + 1),
      print: u => 1 - unfoldAt(u * DURATION, unfold),
    },
  });

  // ---- The ridges: a 3D domed fingerprint whorl that unfolds into the meridian ribs of a spinning star globe.
  for (let i = 0; i < nRib; i++) {
    const phi0 = basePhi + ((i + 0.5) * Math.PI) / nRib;
    const start = i * 0.028;
    fx.ribbon({
      name: 'ridges', dur: DURATION, segments: 34,
      path: (s: number, u: number): Vec3 => {
        const t = u * DURATION;
        const m = unfoldAt(t, unfold);
        const fp = printPoint(i, nRib, s, R, wobble, roll);
        const mp = mapPoint(phi0 + spinAngle(t), s, R, axis, e1, e2);
        const bloom = 1 + 0.07 * Math.sin(Math.PI * m);
        const p = mix3(fp, mp, m);
        return [p[0] * bloom, cy + p[1] * bloom, p[2] * bloom];
      },
      head: u => ease.outCubic(clamp01((u * DURATION - start) / 0.4)),
      tail: 0,
      width: u => {
        const t = u * DURATION;
        return ridgeWidth * (1 - 0.25 * unfoldAt(t, unfold)) * closeAt(t);
      },
      taper: () => 1,
      color: i === 0 ? ['accent', 'core', 'primary'] : ['secondary', 'primary', 'accent'],
      alpha: u => closeAt(u * DURATION),
      glow: flat ? 0 : 0.52,
    });
  }

  // ---- The hub: the whorl core of the print, later the pole star of the chart.
  fx.shape(whorlStar, {
    name: 'hub', pos: [0, cy, 0], facing: 'camera', dur: DURATION,
    size: u => {
      const t = u * DURATION;
      const pop = ease.outCubic(clamp01(t / 0.22));
      const swell = ease.smooth(clamp01((t - MORPH_AT) / (unfold * 0.8)));
      return R * 0.66 * pop * (1 + 0.10 * Math.sin(Math.PI * swell)) * closeAt(t);
    },
    rot: u => hubPhase + 0.35 * spinAt(u),
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.55,
    p: { rays: 4, inner: 0.24, sharp: 2.2, ring: 0.60, weight: 1 },
  });

  fx.light({
    name: 'hub', pos: [0, cy * 0.8], color: 'accent', radius: chartR * 2.2,
    intensity: u => {
      const t = u * DURATION;
      return 0.9 * ease.outCubic(clamp01(t / 0.3)) * closeAt(t);
    },
  });

  // ---- Stardust: motes lifting off the print through the 3D volume as it unfolds.
  fx.field({
    name: 'stardust', sprite: 'mote', dur: DURATION,
    count: Math.max(4, Math.round(dust * fx.intensity)),
    emit: 0.32 + 0.88 * unfold, life: [0.65, 1.15],
    from3d: { shape: 'sphere', at: [0, cy, 0], r: R * 0.56 },
    speed: [0.05 * R, 0.95 * R], drag: 1.25, gravity: -0.4,
    flow: { strength: 0.22, scale: 0.55, scroll: 0.8, z: 0.28 },
    size: [R * 0.024, R * 0.07],
    sizeOver: keys([0, 0.05], [0.16, 1], [0.68, 0.78], [1, 0]),
    alphaOver: keys([0, 0.15], [0.12, 1], [0.65, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: 0.8,
  });

  // ---- The orbiting stars of the chart: marks on tilted 3D paths around the hub, appearing as the ribs ignite.
  fx.sim<StarState>({
    name: 'stars',
    init(rng: RngLike): StarState {
      const seeds: StarSeed[] = [];
      for (let i = 0; i < STAR_SLOTS; i++) {
        seeds.push({
          r: rng.range(0.36, 1.14),
          phi: rng.angle(),
          inc: rng.range(-1, 1),
          speed: rng.range(0.78, 1.26),
          size: rng.range(0, 1),
          frac: rng.next(),
          tw: rng.range(0.85, 2.2),
          role: i % STAR_ROLES.length,
        });
      }
      return { seeds };
    },
    step(): void {
      // The stars ride the map clock analytically, so seeking draws the same sky as stepping.
    },
    draw(state: StarState, pen: Pen, t: number, io: SimIo): void {
      const fade = closeAt(t);
      if (fade <= 0.001) return;
      const count = Math.max(3, Math.min(state.seeds.length, Math.round(stars * io.intensity * io.density)));
      const prog = spinProgress(t);
      const turn = TAU * turns;
      for (let i = 0; i < count; i++) {
        const st = state.seeds[i]!;
        const birth = MORPH_AT + (0.12 + 0.78 * st.frac) * unfold;
        const grown = ease.outCubic(clamp01((t - birth) / 0.34));
        if (grown > 0.002) {
          const ang = st.phi + turn * st.speed * prog;
          const inc = st.inc * (0.35 + 0.85 * amp);
          const ci = Math.cos(inc);
          const si = Math.sin(inc);
          const u2: Vec3 = [axis[0] * si, axis[1] * si, ci];
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const rr = R * st.r;
          const x = rr * (ca * e1[0] + sa * u2[0]);
          const y = rr * (ca * e1[1] + sa * u2[1]);
          const z = rr * (ca * e1[2] + sa * u2[2]);
          const tw = 0.72 + 0.28 * Math.sin(TAU * (st.tw * 0.45 * t + st.frac));
          const base = R * (0.06 + 0.06 * st.size) * (flat ? 1.12 : 1) * (pix ? 1.15 : 1);
          pen.mark({
            x, y: cy + y, z,
            size: base * grown * tw * fade,
            sprite: i % 7 === 0 ? 'flare' : 'mote',
            color: STAR_ROLES[st.role]!,
            alpha: 1,
            glow: 0.85,
          });
        }
      }
    },
  });

  fx.sound('sweep', { at: 0.02, volume: 0.26, pitch: 1.12 });
  fx.sound('shimmer', { at: MORPH_AT, volume: 0.34, pitch: 1.05 });
}

export default defineEffect({
  id: 'cosmic.fingerprint-star-map',
  title: 'Fingerprint becomes spinning star map',
  category: 'cosmic',
  use: 'Play over a scanned print or at a character\'s feet when a fingerprint lifts off and unfolds into a spinning star chart.',
  find: {
    en: ['fingerprint becomes spinning star map', 'fingerprint turns into star chart', 'ridges unfold into constellation map', 'thumbprint to spinning star map', 'print becomes armillary star chart'],
    zh: ['指纹变成旋转星图', '指纹化为星空图', '指纹展开成星盘', '指纹旋转星图', '指印变星座图'],
  },
  events: ['spell.cast', 'levelup'],
  timing: 'once',
  duration: DURATION,
  extent: 2.2,
  extentMax: 2.8,
  center: [0, 0.86],
  kind: 'orbit',
  objects: [],
  params: {
    ridges: { default: 7, min: 5, max: 9, about: 'Number of fingerprint ridges that unfold into ribs of the star globe.' },
    radius: { default: 0.92, min: 0.72, max: 1.12, about: 'Radius of the fingertip print and the star globe in units.' },
    spin: { default: 1.3, min: 0.6, max: 2.0, about: 'Turns the star globe makes while the map spins.' },
    unfold: { default: 0.92, min: 0.55, max: 1.25, about: 'Seconds the print takes to unfold into the star globe.' },
    stars: { default: 16, min: 8, max: 28, about: 'Number of stars orbiting the globe on tilted paths.' },
    tilt: { default: 0.42, min: 0.12, max: 0.85, about: 'Tilt of the globe spin axis in radians.' },
    chart: { default: 1.22, min: 0.92, max: 1.62, about: 'Radius of the star chart on the floor.' },
    dust: { default: 170, min: 60, max: 360, about: 'Stardust motes lifting off the print as it unfolds.' },
  },
  variants: {
    deepSky: {
      about: 'A wide night-blue globe with a dense constellation, a larger floor chart and a brisk spin.',
      colors: ['#59c8ff', '#1b2a78', '#ffd56a', '#f2fbff'],
      params: { stars: 26, radius: 1.06, spin: 1.8, chart: 1.45, dust: 260 },
    },
    brassOrrery: {
      about: 'A warm brass armillary with fewer ribs, a slow heavy turn and a wide floor chart.',
      colors: ['#ffb347', '#7c3a1e', '#ffe9a0', '#fff7e0'],
      speed: 0.9,
      params: { ridges: 5, spin: 0.75, tilt: 0.72, radius: 0.86, chart: 1.52, stars: 12, dust: 130 },
    },
    pocketScan: {
      about: 'A small quick reading in cool blue with a few ridges and no stardust, for tight spaces.',
      scale: 0.78, speed: 1.35,
      colors: ['#2f7bff', '#16327a', '#ff9a3c', '#fff4cf'],
      parts: { stardust: { off: true } },
      params: { ridges: 6, stars: 10, chart: 1.08, radius: 0.84, unfold: 0.62, dust: 60 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
