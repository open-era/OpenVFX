import { clamp01, defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { burst, disc, ring } from '../../shapes/basic.ts';
import { scorch } from '../../shapes/matter.ts';

type Param = 'span' | 'rise' | 'thickness' | 'depth' | 'breakAt' | 'snapTime' | 'chunks' | 'sparks';

const DURATION = 2.2;

/**
 * The solar plasma arch snaps and breaks off: a glowing loop rooted on the floor at two feet, bowing through
 * depth, strains until it splits and the right-hand piece tumbles free and lands on the floor while plasma
 * clods and sparks spray from the break. `calm` is the reduced-motion build: softer ripple, slower tumble, no shake.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const { span, rise, thickness, depth, breakAt, snapTime, chunks, sparks } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const S = span * k;
  const R = rise * k;
  const T = thickness * k;
  const Dp = depth * k;
  const b = clamp01(breakAt);
  const tSnap = snapTime;
  const ph = fx.rand.range(0, TAU);
  const lean = fx.rand.range(-0.12, 0.12);
  const pulseRate = calm ? 4.2 : 7.6;
  const rippleRate = calm ? 2.2 : 4.2;
  const Tf = calm ? 0.56 : 0.52;

  // The arch's plain 3D curve: feet on the floor at (-S, 0, 0) and (S, 0, 0), crown R high, bowing out in depth.
  const archPlain = (q: number, t: number): Vec3 => {
    const ang = Math.PI * clamp01(q);
    const env = Math.sin(ang);
    const time = Math.min(t, tSnap);
    const strain = ease.in(clamp01(time / tSnap));
    let x = -S * Math.cos(ang) * (1 + 0.07 * lean * env);
    let y = R * Math.pow(env, 0.8) * (1 + 0.07 * strain * strain);
    let z = Dp * (0.62 * env + 0.33 * Math.sin(2 * ang) * (1 + lean * 0.5));
    // Living plasma ripple along the whole loop; the feet stay on the floor.
    const amp = env * (calm ? 0.4 : 1);
    y += amp * (0.05 * R * Math.sin(6 * ang + ph + t * rippleRate) + 0.018 * R * strain * Math.sin(t * 26 + 4 * ang));
    x += amp * 0.035 * S * Math.sin(4 * ang + ph * 0.7 + t * rippleRate * 0.7);
    z += amp * 0.07 * Dp * Math.cos(5 * ang + ph * 1.3 + t * rippleRate * 0.85);
    return [x, Math.max(0, y), z];
  };

  // The break point and the centroid of the piece that snaps off.
  const snapPoint = archPlain(b, tSnap);
  let cx = 0;
  let cy = 0;
  let cz = 0;
  const samples = 7;
  for (let i = 0; i < samples; i += 1) {
    const p = archPlain(b + (i + 0.5) / samples * (1 - b), tSnap);
    cx += p[0]; cy += p[1]; cz += p[2];
  }
  const c0: Vec3 = [cx / samples, cy / samples, cz / samples];
  const throwX = 0.46 * S * (calm ? 0.7 : 1);
  const throwZ = 0.32 * Dp * (calm ? 0.55 : 1);

  // Width curves: both ribbons share the pre-snap body so the loop reads as one arch, then split at the snap.
  const archBodyAt = (t: number): number => {
    const grow = ease.outCubic(clamp01(t / 0.16));
    const pulse = 1 + 0.085 * Math.sin(t * pulseRate + ph);
    const strain = ease.smooth(clamp01(t / tSnap));
    return T * grow * pulse * (1 + 0.09 * strain);
  };
  const bodySnap = archBodyAt(tSnap);
  const standBodyWidth = (u: number): number => {
    const t = u * DURATION;
    if (t <= tSnap) return archBodyAt(t);
    const tau = t - tSnap;
    const swell = 1 + 0.3 * (1 - Math.exp(-9 * tau)) * Math.exp(-4 * tau);
    const fade = 1 - ease.smooth(clamp01(tau / 0.78));
    return bodySnap * swell * Math.max(0, fade);
  };
  const fragBodyWidth = (u: number): number => {
    const t = u * DURATION;
    if (t <= tSnap) return archBodyAt(t);
    const tau = t - tSnap;
    const swell = 1 + 0.16 * (1 - Math.exp(-9 * tau)) * Math.exp(-3 * tau);
    const fade = 1 - ease.smooth(clamp01((tau - Tf * 0.9) / 0.42));
    return bodySnap * swell * Math.max(0, fade);
  };
  const taperQ = (q: number): number => 0.34 + 0.66 * Math.pow(Math.max(0, Math.sin(Math.PI * clamp01(q))), 0.45);

  // Attached left part: anchored at the left foot, it recoils and reels back toward its foot after the snap.
  const standingPath = (s: number, u: number): Vec3 => {
    const t = u * DURATION;
    const q = s * b;
    const p = archPlain(q, Math.min(t, tSnap));
    if (t <= tSnap) return p;
    const tau = t - tSnap;
    const pull = ease.outCubic(clamp01(tau / 0.66));
    const e = Math.exp(-3.2 * tau);
    const pe = Math.pow(s, 1.6);
    const whip = Math.sin(tau * 11.5 + 0.6) * e * pe;
    const leftX = -S;
    const x = leftX + (p[0] - leftX) * (1 - 0.72 * pull) + (calm ? 0.3 : 1) * 0.22 * S * whip;
    const y = p[1] * (1 - 0.7 * pull) + (calm ? 0.12 : 0.3) * R * whip * (0.4 + 0.6 * pe);
    const z = p[2] * (1 - 0.72 * pull) - (calm ? 0.1 : 1) * 0.25 * Dp * whip;
    return [x, Math.max(0.03, y), z];
  };

  // Detached right piece: it swings down off the break, tumbles through depth and lands on the floor.
  const fragPoint = (s: number, u: number): Vec3 => {
    const t = u * DURATION;
    const q = b + s * (1 - b);
    if (t <= tSnap) return archPlain(q, t);
    const tau = t - tSnap;
    const base = archPlain(q, tSnap);
    const lx = base[0] - c0[0];
    const ly = base[1] - c0[1];
    const lz = base[2] - c0[2];
    const landed = clamp01(tau / Tf);
    const eo = ease.outCubic(landed);
    const ei = ease.in(landed);
    const theta = (calm ? 0.88 : 1.06) * eo;
    const phi = (calm ? 0.28 : 0.62) * Math.sin(Math.PI * landed);
    const cT = Math.cos(theta);
    const sT = Math.sin(theta);
    const cP = Math.cos(phi);
    const sP = Math.sin(phi);
    const rx = lx * cT - ly * sT;
    const ry0 = lx * sT + ly * cT;
    const ry = ry0 * cP - lz * sP;
    const rz = ry0 * sP + lz * cP;
    const hopT = tau - Tf;
    const hop = hopT > 0 ? (calm ? 0.05 : 0.1) * R * Math.sin(Math.PI * clamp01(hopT / 0.24)) * Math.exp(-3 * hopT) : 0;
    const px = c0[0] + throwX * eo;
    const py = c0[1] * (1 - ei) + hop;
    const pz = c0[2] + throwZ * eo;
    return [px + rx, Math.max(0.03, py + ry), pz + rz];
  };

  // ---- 1. The plasma arch itself: a broad band and its hot inner filament, rooted on the floor.
  const archAlpha = keys([0, 1], [0.86, 1], [0.975, 0], [1, 0]);
  fx.ribbon({
    name: 'arch', dur: DURATION, segments: 44,
    path: standingPath, width: standBodyWidth,
    taper: s => taperQ(s * b),
    color: ['secondary', 'primary', 'accent'], alpha: archAlpha, glow: 0.55,
  });
  fx.ribbon({
    name: 'arch', dur: DURATION, segments: 40,
    path: standingPath, width: u => standBodyWidth(u) * 0.32,
    taper: s => taperQ(s * b),
    color: ['primary', 'accent', 'core'], alpha: archAlpha, glow: 0.95,
  });

  // ---- 2. The piece that breaks off: the right-hand arc, joined to the arch until the snap, then tumbling free.
  fx.ribbon({
    name: 'fragment', dur: DURATION, segments: 28,
    path: fragPoint, width: fragBodyWidth,
    taper: s => taperQ(b + s * (1 - b)),
    color: ['accent', 'primary', 'secondary'], alpha: archAlpha, glow: 0.55,
  });
  fx.ribbon({
    name: 'fragment', dur: DURATION, segments: 24,
    path: fragPoint, width: u => fragBodyWidth(u) * 0.32,
    taper: s => taperQ(b + s * (1 - b)),
    color: ['core', 'accent', 'primary'], alpha: archAlpha, glow: 0.95,
  });

  // ---- 3. Glowing plasma clods breaking off the snapped end, tumbling down from the break in three dimensions.
  const chunkDur = Math.min(1.15, DURATION - tSnap);
  fx.mesh({
    name: 'chunks', geometry: 'chunks',
    count: Math.max(2, Math.round(chunks * (calm ? 0.55 : 1) * fx.intensity)),
    at: tSnap, dur: chunkDur,
    pos: [snapPoint[0], -snapPoint[2], snapPoint[1]],
    radius: u => (0.05 + 0.36 * ease.outCubic(clamp01(u / 0.5))) * k,
    size: u => 0.17 * k * (1 - 0.32 * u),
    speed: 1.05 * k, lift: 0.85 * k, gravity: 5.8, drag: 0.75,
    spin: calm ? 2.2 : 5.2, variation: 0.55,
    color: 'primary', color2: 'accent', color3: 'core', rim: 0.65, emissive: 0.85,
    erode: u => clamp01((u - 0.38) / 0.42),
    fallback: {
      shape: burst,
      spec: {
        name: 'chunks', at: tSnap, dur: 0.5, pos: [snapPoint[0], snapPoint[1], snapPoint[2]],
        size: u => (0.22 + 0.28 * ease.outCubic(u)) * k * (1 - 0.4 * u),
        color: 'primary', color2: 'accent', alpha: fall(0.2, ease.out), glow: 0.8,
        p: { radius: 0.85, spikes: 7, sharp: 1.5, inner: 0.2, jitter: 0.6 },
      },
    },
  });

  // ---- 4. Plasma sparks thrown out of the break in every direction, cooling as they fall under gravity.
  fx.field({
    name: 'sparks', sprite: 'spark',
    count: Math.max(4, Math.round(sparks * (calm ? 0.5 : 1) * fx.intensity)),
    at: tSnap, emit: 0.1,
    life: [0.38, 0.88],
    from3d: { shape: 'box', w: 0.52 * S, h: 0.56 * k, d: 0.56 * k, at: [snapPoint[0], snapPoint[1], snapPoint[2]] },
    speed: [0.7 * k, 3.4 * k],
    gravity: 3.4,
    drag: 0.9,
    size: [0.048 * k, 0.1 * k],
    aspect: [1.5, 3.0],
    sizeOver: u => 1 - 0.55 * u * u,
    alphaOver: keys([0, 1], [0.55, 0.92], [1, 0]),
    rot: 'velocity',
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: 0.85,
    flow: { strength: 0.22, scale: 0.65, scroll: 0.5, z: 0.12 },
  });

  // ---- 5. The snap flash: a starburst and hot core right at the break, plus a flare light on the scene.
  fx.shape(burst, {
    name: 'flash', at: tSnap, dur: 0.24,
    pos: [snapPoint[0], snapPoint[1], snapPoint[2]],
    rot: ph,
    size: u => (0.32 + 0.5 * ease.outCubic(clamp01(u / 0.42))) * k * (1 - 0.14 * u),
    color: 'accent', color2: 'core',
    alpha: keys([0, 1], [0.32, 0.95], [1, 0]),
    glow: 0.95,
    p: { radius: 0.9, spikes: 10, sharp: 1.85, inner: 0.2, jitter: 0.5 },
  });
  fx.shape(disc, {
    name: 'flash', at: tSnap, dur: 0.18,
    pos: [snapPoint[0], snapPoint[1], snapPoint[2]],
    size: u => (0.24 + 0.28 * ease.outCubic(u)) * k * (1 - 0.3 * u),
    color: 'core', color2: 'accent',
    alpha: keys([0, 1], [0.35, 1], [1, 0]),
    glow: 1,
    p: { radius: 0.72, hole: -0.12, bloom: 1.2 },
  });
  fx.light({
    name: 'flare', color: 'primary', at: tSnap, dur: 0.5,
    radius: 4.4 * k, pos: [snapPoint[0], snapPoint[1]],
    intensity: keys([0, 0], [0.1, 2.2], [0.45, 0.8], [1, 0]),
  });

  // ---- 6. Floor contact: a sun-baked scorch under the arch's feet that flares at the snap and cools,
  // and the shock ring where the broken-off piece lands.
  const landAt = tSnap + Tf;
  const landX = c0[0] + throwX;
  const landZ = c0[2] + throwZ;
  fx.shape(scorch, {
    name: 'scar', space: 'ground', dur: DURATION,
    size: S * 1.12,
    color: 'core', color2: 'primary', color3: 'secondary',
    alpha: keys([0, 0], [0.08, 1], [0.72, 1], [0.97, 0], [1, 0]),
    glow: 0.25,
    p: {
      radius: 0.86,
      cracks: Math.round(8 + (calm ? 0 : 4 * Math.min(1.2, S))),
      heat: u => {
        const t = u * DURATION;
        const pre = 0.34 + 0.12 * Math.sin(t * pulseRate * 0.8 + ph);
        const base = t <= tSnap
          ? pre
          : pre * Math.exp(-1.4 * (t - tSnap)) + 0.5 * Math.exp(-5 * (t - tSnap));
        const cool = 1 - ease.smooth(clamp01((t - (DURATION - 0.6)) / 0.55));
        return clamp01(base * cool);
      },
    },
  });
  fx.shape(ring, {
    name: 'scar', space: 'ground', at: landAt, dur: 0.4,
    pos: [landX, -landZ, 0.03],
    size: u => 0.7 * S * (0.28 + 0.72 * ease.outCubic(u)),
    color: 'accent', color2: 'core',
    alpha: fall(0.45, ease.out),
    glow: 0.7,
    p: { radius: 0.7, width: ramp(0.14, 0.03, ease.out), bloom: 1.05 },
  });

  // ---- 7. Sound and feel: the low roar of the loop and the crack of the snap.
  fx.feel(calm ? { at: tSnap, hitstop: 40 } : { at: tSnap, shake: 0.32, zoom: 0.02, hitstop: 40 });
  fx.sound('fire', { volume: 0.55, pitch: 0.85 });
  fx.sound('boom', { at: tSnap, volume: 0.72, pitch: 0.78 });
}

export default defineEffect({
  id: 'cosmic.solar-plasma-arch-break',
  title: 'Solar plasma arch breaking off',
  category: 'cosmic',
  use: 'Play over a sun surface or star field when a plasma arch strains, snaps and breaks off in a tumble of glowing plasma.',
  find: {
    en: ['solar plasma arch breaking off', 'solar prominence snap', 'plasma loop breaking', 'coronal arch breaks', 'sun plasma arch snaps', 'solar flare arch'],
    zh: ['太阳等离子弧断裂', '日珥断裂', '等离子拱环断开', '太阳耀斑弧', '日面等离子弧'],
  },
  events: ['explode.large', 'charge.release'],
  timing: 'once',
  duration: DURATION,
  extent: 2.5,
  extentMax: 3.4,
  center: [0.35, 1],
  kind: 'cord',
  objects: [],
  elemental: true,
  params: {
    span: { default: 1.2, min: 0.85, max: 1.65, about: 'Half the distance between the arch\'s two feet on the floor.' },
    rise: { default: 1.9, min: 1.3, max: 2.55, about: 'Height of the arch\'s crown above the floor.' },
    thickness: { default: 0.4, min: 0.24, max: 0.56, about: 'Width of the plasma band.' },
    depth: { default: 0.72, min: 0.25, max: 1, about: 'How far the arch bows toward the viewer in depth.' },
    breakAt: { default: 0.58, min: 0.4, max: 0.72, about: 'Point along the arch, from the left foot, where it snaps.' },
    snapTime: { default: 0.92, min: 0.62, max: 1.2, about: 'Seconds the arch strains before it snaps.' },
    chunks: { default: 9, min: 4, max: 16, about: 'How many glowing plasma clods break off the snapped end.' },
    sparks: { default: 90, min: 30, max: 170, about: 'How many plasma sparks fly from the break.' },
  },
  variants: {
    superFlare: {
      about: 'A huge blazing prominence that snaps early and showers the field with heavy plasma clods.',
      colors: ['#ff9d1f', '#ff3d00', '#ffd75e', '#fff8d6'],
      params: { span: 1.6, rise: 2.5, thickness: 0.54, depth: 0.95, breakAt: 0.48, snapTime: 0.72, chunks: 16, sparks: 165 },
    },
    slowCrawl: {
      about: 'A thick slow arch that strains for longer before its heavy upper section breaks away.',
      colors: ['#ff5a7a', '#7a0f3c', '#ffb37a', '#fff0e6'], speed: 0.82,
      params: { thickness: 0.56, snapTime: 1.12, breakAt: 0.66, chunks: 6, sparks: 55, depth: 0.85, rise: 2.05 },
    },
    coldFilament: {
      about: 'A lean blue-white filament that snaps late and throws a wide spray of fine sparks.',
      colors: ['#5c9dff', '#172f7a', '#bfe9ff', '#f4fdff'], speed: 1.25,
      params: { span: 1.02, rise: 1.55, thickness: 0.24, depth: 0.5, breakAt: 0.52, snapTime: 0.66, chunks: 5, sparks: 150 },
    },
    miniLoop: {
      about: 'A small tight plasma loop breaking quickly for a compact enemy or turret.',
      scale: 0.6,
      params: { span: 0.92, rise: 1.4, thickness: 0.32, depth: 0.45, breakAt: 0.6, snapTime: 0.62, chunks: 5, sparks: 40 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
