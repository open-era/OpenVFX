import { clamp01, defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { owlSilhouette } from '../../shapes/owl-aurora-silhouette.ts';

type Params =
  | 'span' | 'arch' | 'beats' | 'owlSize' | 'wingSweep'
  | 'trailLength' | 'trailWidth' | 'bands' | 'bandWidth' | 'sway'
  | 'sparkles' | 'stars';

const D = 2.4;
const FLY_START = 0.06;
const FLY_END = 1.82;
const FLY_SPAN = FLY_END - FLY_START;
const RIB_D = D * 0.9;

/** Both the full play and the calm reduced-motion play are built here so parts, colours and sound never drift. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { span, arch, beats, owlSize, wingSweep, trailLength, trailWidth, bands, bandWidth, sway, sparkles, stars } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;

  const phase = fx.rand.range(0, TAU);
  const drift = fx.rand.range(-1, 1);
  const tilt = fx.rand.range(-0.1, 0.1);
  const waveCalm = calm ? 0.38 : 1;

  const spanX = span * 0.5 + 0.45;
  const headAt = (t: number): number => clamp01((t - FLY_START) / FLY_SPAN);

  // Flight in space: right across the sky, arcing up, sweeping toward the viewer at mid-flight.
  const fly = (u: number): Vec3 => {
    const v = clamp01(u);
    const x = (v - 0.5) * span;
    const arc = Math.pow(Math.sin(Math.PI * v), 0.85);
    const bob = 0.045 * Math.sin(TAU * beats * v + phase) * (calm ? 0.25 : 1);
    const y = -0.18 + arch * arc + tilt * (v - 0.5) + bob;
    const z = 0.92 * Math.sin(Math.PI * v) - 0.10;
    return [x, y, z];
  };
  const heading = (u: number): number => {
    const a = fly(u - 0.025);
    const b = fly(u + 0.025);
    return Math.atan2(b[1] - a[1], b[0] - a[0]) * 0.85;
  };
  const flap = (u: number): number => {
    const g = clamp01((u * D - FLY_START) / FLY_SPAN);
    return Math.sin(TAU * beats * g + phase) * (calm ? 0.32 : 1);
  };

  // ---- Aurora curtains: wavy luminous bands at distinct depths, flowing across the sky.
  const waveT = (u: number) => (calm ? 0.30 * Math.sin(TAU * u) : TAU * 0.5 * u + 0.55 * Math.sin(TAU * u));
  const auroraEnv = (u: number) => ease.smooth(clamp01(u / 0.14)) * ease.smooth(clamp01((1.0 - u) / 0.16));
  type Band = { y: number; z: number; ph: number; wf: number; pal: readonly Role[] };
  const bandCount = Math.max(1, Math.round(bands));
  const bandList: Band[] = [];
  const palettes: readonly (readonly Role[])[] = [
    ['secondary', 'primary', 'accent', 'primary'],
    ['primary', 'accent', 'core', 'accent'],
    ['accent', 'secondary', 'primary', 'core'],
    ['secondary', 'accent', 'primary', 'accent'],
  ];
  for (let i = 0; i < bandCount; i += 1) {
    const f = bandCount === 1 ? 0.5 : i / (bandCount - 1);
    const y = lerp(0.95, -0.35, f) + fx.rand.range(-0.06, 0.06);
    const z = lerp(-1.35, 1.05, f) + fx.rand.range(-0.12, 0.12);
    const ph = fx.rand.range(0, 1);
    const wf = (i % 2 === 0 ? 1.0 : 0.74) + fx.rand.range(-0.08, 0.08);
    bandList.push({ y, z, ph, wf, pal: palettes[i % palettes.length]! });
  }
  bandList.sort((a, b) => a.z - b.z);
  for (const band of bandList) {
    const { y: y0, z: z0, ph, wf, pal } = band;
    fx.ribbon({
      name: 'aurora', dur: RIB_D, segments: 30,
      path: (s, u) => {
        const t = waveT(u) + phase * 0.22 + drift;
        const x = (s * 2 - 1) * spanX;
        const yy = y0 + sway * waveCalm * (
          0.62 * Math.sin(TAU * (1.05 * s + ph) + t) +
          0.38 * Math.sin(TAU * (2.2 * s - 0.6 * ph) - 1.4 * t)
        );
        const zz = z0 + 0.26 * Math.sin(TAU * (0.8 * s + 0.3 * ph) + 1.15 * t);
        return [x, yy, zz];
      },
      width: (u) => Math.max(0, bandWidth * k * wf * auroraEnv(u) * (0.9 + 0.1 * Math.sin(TAU * (1.3 * u + ph)))),
      taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.55) * (0.76 + 0.24 * Math.sin(TAU * (1.8 * s + ph))),
      color: pal,
      alpha: flat ? 1 : 0.66,
      glow: soft ? 0.62 : 0.5,
    });
  }

  // ---- The owl silhouette itself, gliding right along the same spatial path.
  const owlEnv = (u: number) => ease.smooth(clamp01((u - 0.025) / 0.09)) * ease.smooth(clamp01((0.88 - u) / 0.13));
  fx.shape(owlSilhouette, {
    name: 'owl', dur: D, facing: 'upright',
    pos: (u) => fly(headAt(u * D)),
    size: (u) => Math.max(0, owlSize * k * owlEnv(u)),
    rot: (u) => heading(headAt(u * D)),
    color: 'primary', color2: 'accent', color3: 'core', glow: 0,
    p: { beat: (u) => flap(u), sweep: wingSweep, glow: soft ? 1.0 : 0.15 },
  });

  // ---- The wake: a broad luminous band and a hotter core filament trailing behind the owl.
  const trailEnv = (u: number) => ease.smooth(clamp01((u - 0.02) / 0.10)) * ease.smooth(clamp01((1.0 - u) / 0.16));
  const wake = (s: number, u: number): Vec3 => {
    const h = headAt(u * RIB_D);
    const p = fly(clamp01(h - trailLength * (1 - s)));
    return [p[0], p[1] - 0.03 * owlSize, p[2]];
  };
  fx.ribbon({
    name: 'trail', dur: RIB_D, segments: 34,
    path: (s, u) => {
      const q = wake(s, u);
      const h = headAt(u * RIB_D);
      const behind = clamp01(h - trailLength * (1 - s));
      const wob = 0.05 * owlSize * Math.sin(TAU * (1.6 * s) + TAU * 1.1 * u + phase) * (1 - s);
      return [q[0], q[1] + wob, q[2] + 0.08 * Math.cos(TAU * (1.4 * s) - behind * 3)];
    },
    width: (u) => Math.max(0, trailWidth * k * trailEnv(u)),
    taper: (s) => Math.sqrt(s) * (1.3 - 0.35 * s),
    color: ['secondary', 'primary', 'accent', 'primary'],
    alpha: flat ? 1 : 0.78,
    glow: 0.58,
  });
  fx.ribbon({
    name: 'trail', dur: RIB_D, segments: 34,
    path: (s, u) => wake(s, u),
    width: (u) => Math.max(0, trailWidth * k * 0.36 * trailEnv(u)),
    taper: (s) => Math.sqrt(s) * (1.2 - 0.28 * s),
    color: ['primary', 'accent', 'core'],
    alpha: flat ? 1 : 0.82,
    glow: 0.66,
  });

  // ---- Two thin wisps braided around the wake.
  for (let i = 0; i < 2; i += 1) {
    fx.ribbon({
      name: 'wisps', dur: RIB_D, segments: 26,
      path: (s, u) => {
        const p = wake(s, u);
        const tw = TAU * 1.35 * s + (i ? Math.PI : 0) - (calm ? 0.5 * Math.sin(TAU * u) : 3.6 * u + phase);
        const fadeIn = Math.min(1, s * 6);
        const off = trailWidth * k * 0.72 * Math.sin(tw) * (1 - 0.3 * s) * fadeIn;
        return [p[0], p[1] + off, p[2] + 0.06 * Math.cos(tw) * fadeIn];
      },
      width: (u) => Math.max(0, trailWidth * k * 0.22 * trailEnv(u) * (0.72 + 0.28 * Math.sin(TAU * (2 * u + i)))),
      taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.8),
      color: i ? ['accent', 'secondary', 'primary'] : ['secondary', 'primary', 'accent'],
      alpha: flat ? 1 : 0.68,
      glow: 0.5,
    });
  }

  // ---- Glints shed along the wake, launched in space and drifting down on the breeze.
  const stations = [0.2, 0.42, 0.64] as const;
  for (let i = 0; i < stations.length; i += 1) {
    const f = stations[i]!;
    const t0 = FLY_START + f * FLY_SPAN;
    const p = fly(Math.max(0, f - 0.07));
    const jx = fx.rand.range(-0.08, 0.08);
    const jy = fx.rand.range(-0.06, 0.06);
    const cx = p[0] + jx;
    const cy = p[1] + 0.03 + jy;
    fx.sprites({
      name: 'sparkles', sprite: 'mote',
      at: t0, count: (sparkles * fx.intensity) / stations.length,
      life: [0.5, 0.95],
      from: { shape: 'box', at: [cx, cy], w: 0.72 * owlSize + 0.2, h: 0.42 * owlSize + 0.16 },
      flight: { from3d: { shape: 'sphere', at: [cx, cy, p[2]], r: 0.24 }, dragZ: 0.5, flowZ: 0.14 },
      dir: Math.PI + 0.15, spread: 1.2, speed: [0.2, 0.85], gravity: 0.5, drag: 1.15,
      size: [0.028 * k, 0.07 * k], aspect: [1, 1.25],
      rot: [0, TAU], spin: [-2.4, 2.4],
      sizeOver: keys([0, 0.15], [0.16, 1], [0.7, 0.78], [1, 0]),
      alphaOver: keys([0, 0], [0.1, 1], [0.55, 0.85], [1, 0]),
      color: ['accent', 'primary', 'secondary', 'core'], glow: 0.78,
    });
  }

  // ---- A field of faint drifting star motes fills the night sky in depth.
  fx.field({
    name: 'stars', sprite: 'mote',
    count: stars * fx.intensity, emit: 0.35,
    life: [0.9, 1.6],
    from3d: { shape: 'box', w: 2 * (spanX - 0.1), h: 2.1, d: 2.0, at: [0, 0.52, 0] },
    flow: { strength: 0.06, scale: 0.8, scroll: 0.7, z: 0.05 },
    speed: [0, 0.12], drag: 0.4, gravity: 0,
    size: [0.022 * k, 0.05 * k],
    sizeOver: keys([0, 0.2], [0.2, 1], [0.72, 0.9], [1, 0]),
    alphaOver: keys([0, 0], [0.22, 1], [0.7, 0.85], [1, 0]),
    color: ['core', 'primary', 'accent', 'secondary'], glow: 0.95,
  });

  fx.sound('whoosh', { at: 0.10, pitch: 0.86, volume: 0.42 });
  fx.sound('shimmer', { at: 0.55, pitch: 1.08, volume: 0.28 });
}

export default defineEffect({
  id: 'trail.owl-silhouette-aurora',
  title: 'Owl silhouette across aurora',
  category: 'trail',
  use: 'Place in the night sky behind a gliding spirit owl as it crosses a wide aurora, leaving a luminous wake.',
  find: {
    en: [
      'owl silhouette trails across aurora',
      'owl flying across northern lights',
      'owl gliding through aurora trail',
      'silhouette owl aurora sky',
      'aurora owl wake',
    ],
    zh: ['猫头鹰剪影穿过极光', '飞越极光的猫头鹰', '极光下的猫头鹰拖尾', '猫头鹰极光尾迹', '夜空中掠过的猫头鹰剪影'],
  },
  events: ['spell.cast', 'dash'],
  timing: 'once',
  duration: D,
  extent: 3.0,
  extentMax: 4.4,
  center: [0, 0.3],
  elemental: true,
  kind: 'trail',
  objects: ['owl'],
  params: {
    span: { default: 4.3, min: 3.0, max: 5.2, about: 'Distance the owl crosses from left to right.' },
    arch: { default: 0.85, min: 0.25, max: 1.35, about: 'Height of the gliding arc above the entry line.' },
    beats: { default: 2.6, min: 1.2, max: 4.2, about: 'Wingbeats made across the crossing.' },
    owlSize: { default: 1.05, min: 0.75, max: 1.25, about: 'Half-height of the owl silhouette in units.' },
    wingSweep: { default: 0.35, min: 0, max: 1, about: 'How far the wing quills fan back; 0 keeps them narrow.' },
    trailLength: { default: 0.64, min: 0.35, max: 0.86, about: 'Fraction of the flight the luminous wake stretches behind.' },
    trailWidth: { default: 0.52, min: 0.26, max: 0.8, about: 'Width of the bright core of the wake.' },
    bands: { default: 4, min: 2, max: 6, about: 'Number of flowing aurora bands across the sky.' },
    bandWidth: { default: 0.62, min: 0.34, max: 0.85, about: 'Full width of a single aurora band.' },
    sway: { default: 0.46, min: 0.12, max: 0.68, about: 'How far the aurora bands undulate up and down.' },
    sparkles: { default: 54, min: 16, max: 96, about: 'Glints shed along the wake across the crossing.' },
    stars: { default: 110, min: 40, max: 220, about: 'Faint star motes filling the night sky.' },
  },
  variants: {
    greenStorm: {
      about: 'A small swift owl beats fast through a bright green storm aurora with many bands.',
      speed: 1.22,
      colors: ['#39f5a4', '#1f8f74', '#b8ff5c', '#f4fff0'],
      params: { span: 5.0, arch: 1.12, beats: 4.0, owlSize: 0.84, wingSweep: 0.65, trailWidth: 0.34, bands: 6, bandWidth: 0.52, sway: 0.58, sparkles: 86, stars: 160 },
    },
    violetDusk: {
      about: 'A broad dark owl glides low on a thick warm wake through violet and rose bands.',
      speed: 0.86,
      colors: ['#ff8ad8', '#6f3df5', '#ffc85a', '#fff3dd'],
      params: { span: 4.9, arch: 0.55, beats: 1.8, owlSize: 1.22, trailWidth: 0.8, trailLength: 0.84, bands: 3, bandWidth: 0.82, sway: 0.66, sparkles: 70, stars: 90 },
    },
    amberDrift: {
      about: 'A calm amber aurora drifts behind an owl with slow wide wingbeats and few embers.',
      speed: 1.05,
      colors: ['#ffbf55', '#c9502b', '#ffe690', '#fffaf0'],
      params: { span: 3.8, arch: 0.95, beats: 3.2, owlSize: 0.84, wingSweep: 0.15, trailWidth: 0.34, trailLength: 0.5, bands: 4, bandWidth: 0.55, sway: 0.24, sparkles: 36, stars: 70 },
      parts: { stars: { off: true } },
    },
    silverFrost: {
      about: 'A pale silver-blue owl glides high over faint icy curtains with a thin white wake.',
      speed: 1.1,
      colors: ['#d9f1ff', '#6f9ad6', '#b9e2ff', '#ffffff'],
      params: { span: 4.6, arch: 0.7, beats: 2.2, owlSize: 0.96, wingSweep: 0.85, trailWidth: 0.28, trailLength: 0.72, bands: 5, bandWidth: 0.4, sway: 0.5, sparkles: 48, stars: 190 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
