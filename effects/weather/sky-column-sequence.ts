import { clamp01, defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { columnPools, skyBank, skyHalo } from '../../shapes/sky-column-sequence.ts';

type Param = 'columns' | 'span' | 'height' | 'girth' | 'climb' | 'pulse' | 'cloud' | 'embers';

/** Total play length in seconds. */
const DURATION = 3.2;
/** Seconds between the first column's ignition and the next one. */
const LEAD = 0.1;
/** Height the pillar bases reach, relative to the ceiling of the effect, at most. */
const CORE_CAP = 1.3;
/** Seconds one column takes to swell from dim to its first bright pulse. */
const GAP_PEAK = 0.1;
/** Rate at which a pulse's brightness falls away after its peak. */
const DECAY = 3.3;
/** Seconds after ignition of the softer second beat. */
const BEAT = 0.46;
/** Strength of the second beat relative to the first. */
const BEAT_AMP = 0.58;

/** Smooth 0..1 ramp with a cubic ease, matching GLSL smoothstep(0, 1, x). */
function smooth01(x: number): number {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}

/** A column's pulse envelope at time t: a quick rise at ignition, a decay, then a softer second beat. */
function pulseAt(t: number, ignite: number): number {
  const lt = t - ignite;
  if (lt <= 0) return 0;
  const first = smooth01(lt / GAP_PEAK) * Math.exp(-Math.max(lt - GAP_PEAK, 0) * DECAY);
  const l2 = lt - BEAT;
  const second = l2 > 0 ? smooth01(l2 / 0.09) * Math.exp(-Math.max(l2 - 0.09, 0) * 3.5) : 0;
  return first + BEAT_AMP * second;
}

/** Full and reduced-motion builds of the same sequence, so the two cannot drift apart. */
function sequence(fx: Fx<Param>, calm: boolean): void {
  const { columns, span, height, girth, climb, pulse, cloud, embers } = fx.p as Record<Param, number>;
  const n = Math.max(3, Math.min(6, Math.round(columns)));
  const k = Math.sqrt(fx.intensity);
  const amp = calm ? 0.35 : 1;
  // Every column's ground position along the row, and the shared sequence timing.
  const spanK = span * k;
  const girthK = girth * k;
  const Hc = height * k;
  const gap = climb / (n - 1);
  const ignite = (i: number): number => LEAD + i * gap;
  const lastIgnite = ignite(n - 1);
  const fade0 = Math.min(DURATION - 0.42, Math.max(DURATION - 0.95, lastIgnite + 0.62));
  const fade1 = DURATION - 0.06;
  const fadeAt = (t: number): number => 1 - smooth01((t - fade0) / Math.max(0.05, fade1 - fade0));
  const xi = (i: number): number => -spanK + 2 * spanK * (i / (n - 1));
  const appear = (t: number): number => smooth01(t / 0.14);
  const energy = (t: number): number => {
    let sum = 0;
    for (let i = 0; i < n; i += 1) sum += Math.min(1.2, pulseAt(t, ignite(i)));
    return Math.min(1.15, sum / Math.sqrt(n));
  };
  // Per-column seeded depth bow (toward the viewer) and sway, so a play never draws the same way twice.
  const bow = Array.from({ length: n }, () => fx.rand.range(-0.24, 0.24) * k);
  const swayDir = Array.from({ length: n }, () => (fx.rand.next() < 0.5 ? -1 : 1) * fx.rand.range(0.55, 1.25));
  const swayAmp = 0.055 * k * (calm ? 0.4 : 1);
  const cloudPhase = fx.rand.next();
  const cloudTurb = 0.92 + 0.36 * cloud;

  // ---- 1. Pillars: a solid stone plinth and monolith row standing on the ground, one extruded solid
  // with real thickness, drawn in front of the sky and beneath the light columns.
  const spacing = n > 1 ? (2 * spanK) / (n - 1) : 1;
  const pw = Math.min((0.16 + 0.3 * girth) * k, spacing * 0.34);
  const pb = pw * 1.36;
  const wTop = pw * 0.72;
  const pTop = Math.min(CORE_CAP * k, 0.5 * height * k);
  const plinthH = 0.09 * k;
  const baseH = Math.min(0.24 * k, pTop * 0.35);
  const xL = -spanK - pb - 0.12 * k;
  const xR = spanK + pb + 0.12 * k;
  const outline: [number, number][] = [[xL, 0], [xL, plinthH]];
  for (let i = 0; i < n; i += 1) {
    const x = xi(i);
    outline.push([x - pb, plinthH], [x - pb, baseH], [x - pw, baseH], [x - wTop, pTop],
      [x + wTop, pTop], [x + pw, baseH], [x + pb, baseH], [x + pb, plinthH]);
  }
  outline.push([xR, plinthH], [xR, 0]);
  fx.mesh({
    name: 'pillars',
    geometry: { kind: 'extrude', outline, depth: 0.62 * k, bevel: Math.min(0.015 * k, pw * 0.35) },
    size: 1, count: 1, pos: [0, 0, 0], variation: 0, rot: 0, tilt: 0, spin: 0, speed: 0, lift: 0, gravity: 0, drag: 0,
    dur: DURATION, color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.6, emissive: 0.1,
    alpha: (u: number) => fadeAt(u * DURATION),
    fallback: 'none',
  });

  // ---- 2. Light columns: a spatial ribbon rising from each pillar into the cloud deck. Each swells and
  // brightens when its turn in the sequence comes, bows deeper toward the viewer and sways gently.
  const midY = pTop + (Hc - pTop) * 0.55;
  for (let i = 0; i < n; i += 1) {
    const x = xi(i);
    const ig = ignite(i);
    const zBow = bow[i] ?? 0;
    const dir = swayDir[i] ?? 1;
    const yBase = pTop * 0.86 - 0.07 * k;
    const phase = i * 1.7 + cloudPhase * 6.283;
    fx.ribbon({
      name: 'columns', segments: 12, dur: DURATION,
      path: (s: number, u: number): [number, number, number] => {
        const t = u * DURATION;
        const drift = swayAmp * dir * Math.sin(Math.PI * s) * (0.55 + 0.45 * Math.sin(3.1 * s + phase + t * 1.3));
        return [x + drift, yBase + (Hc - yBase) * s, zBow * s * s];
      },
      width: (u: number) => {
        const t = u * DURATION;
        const lit = smooth01((t - ig) / 0.2);
        const pv = pulseAt(t, ig) * amp;
        return girthK * lit * (0.85 + (0.45 + 0.75 * pulse) * pv);
      },
      taper: (s: number) => 0.7 + 0.3 * Math.pow(1 - s, 0.8),
      color: ['primary', 'accent', 'core', 'accent'],
      alpha: (u: number) => {
        const t = u * DURATION;
        return fadeAt(t) * smooth01((t - ig) / 0.14);
      },
      glow: 0.8,
    });
    fx.light({
      name: 'columns', color: 'accent', at: 0, dur: DURATION,
      pos: [x, midY, 0], radius: 2.3 * k,
      intensity: (u: number) => {
        const t = u * DURATION;
        const steady = smooth01((t - ig) / 0.24) * 0.22;
        return Math.max(0, (steady + 1.15 * pulseAt(t, ig) * (calm ? 0.5 : 1)) * fadeAt(t));
      },
    });
  }

  // ---- 3. Ground pools: one flat shape on the floor drawing every column's pool of light and its two
  // expanding ripple rings, lit in sequence in both flat and soft themes.
  const r0 = (0.52 + 0.88 * girth) * k;
  const P = spanK + 1.45 * r0 + 0.15 * k;
  fx.shape(columnPools, {
    name: 'pools', space: 'ground', pos: [0, 0, 0], size: [P, P],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.45,
    // The shader fades its coverage itself; this only clears the layer's own quad by the last frame.
    alpha: (u: number) => 1 - smooth01((u * DURATION - (DURATION - 0.18)) / 0.15),
    p: {
      n, span: spanK, gap, lead: LEAD, fade0, fade1, r0, half: P, swell: amp,
    },
  });

  // ---- 4. Sky: a soft glow behind the deck, then two volumes of billowing cloud at different depths,
  // whose undersides light up above the pulsing column. The fallback shapes mirror that in 2D.
  const cyH = Hc + 0.15 * k;
  fx.shape(skyHalo, {
    name: 'sky', pos: [0, cyH, -1.7 * k],
    size: [spanK + 2.0 * k, (0.85 + 0.18 * cloud) * k],
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.85,
    p: { pulse: (u: number) => Math.min(1, energy(u * DURATION) * fadeAt(u * DURATION)), fade0, fade1 },
  });
  const banks = [
    { y: Hc + 0.58 * k, z: -1.05 * k, hw: spanK + 2.15 * k, hh: (0.86 + 0.34 * cloud) * k, phase: (cloudPhase + 0.37) % 1, r: 1.0 * k, thick: 0.42 },
    { y: Hc + 0.16 * k, z: -0.1 * k, hw: spanK + 1.65 * k, hh: (0.72 + 0.28 * cloud) * k, phase: cloudPhase, r: 0.85 * k, thick: 0.5 },
  ];
  for (const b of banks) {
    fx.volume({
      name: 'sky', material: 'fire', fallback: skyBank,
      at: 0, dur: DURATION, pos: [0, b.y, b.z], size: [b.hw, b.hh],
      thickness: b.thick, density: 1, turbulence: cloudTurb, flow: 0.34 + 0.12 * cloud,
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0.35,
      alpha: (u: number) => {
        const t = u * DURATION;
        return appear(t) * fadeAt(t);
      },
      p: {
        n, span: spanK, gap, lead: LEAD, turb: cloudTurb, phase: b.phase, halfw: b.hw, r: b.r,
      },
    });
  }

  // ---- 5. Embers: a spatial field of hot sparks and motes lifting off the row of columns and drifting
  // up through the red deck, seeded through a volume so they separate in depth.
  const yMid = pTop + (Hc - pTop) * 0.42;
  fx.field({
    name: 'embers', sprite: 'mote',
    count: Math.max(1, Math.round(embers * n * fx.intensity)),
    emit: Math.max(0.2, DURATION - 1.17),
    life: [0.5, 1.05],
    from3d: { shape: 'box', at: [0, yMid, -0.05 * k], w: 2 * spanK + 0.55 * k, h: Math.max(0.3 * k, (Hc - pTop) * 0.8), d: 0.65 * k },
    dir: Math.PI / 2, spread: 0.5,
    speed: [0.45 * k, 1.5 * k],
    gravity: -0.45 * k, drag: 0.45,
    size: [0.045 * k, 0.09 * k],
    sizeOver: (u: number) => 0.55 + 0.45 * Math.sin(Math.PI * u),
    color: ['core', 'accent', 'primary', 'secondary'],
    alphaOver: (u: number) => smooth01(u / 0.14) * (1 - smooth01((u - 0.55) / 0.45)),
    glow: 0.85,
    flow: { strength: 0.5 * k, scale: 0.55 * k, scroll: 1.1, z: 0.25 },
  });

  // ---- Sound and feel: one rising chime note per column, and a small thud as the last one lights.
  for (let i = 0; i < n; i += 1) {
    fx.sound('chime', { at: ignite(i), pitch: 0.78 + 0.1 * i, volume: 0.22 });
  }
  fx.feel({ at: lastIgnite, shake: calm ? 0.05 : 0.14, zoom: calm ? 0.01 : 0.025 });
}

export default defineEffect({
  id: 'weather.sky-column-sequence',
  title: 'Sky columns pulsing in sequence',
  category: 'weather',
  use: 'Play over a row of pillars or a landmark when an ominous red sky telegraph lands: distinct columns of crimson light ignite and pulse one after another into the cloud deck.',
  find: {
    en: ['red sky columns pulse sequentially', 'sky columns light in sequence', 'columns of red light pulse one by one', 'red cloud deck with pulsing light pillars', 'sequential crimson light columns', 'light pillars rising into a red sky'],
    zh: ['红天光柱依次脉冲', '天空光柱依次亮起', '红色天幕光柱', '光柱从地面依次冲向红云', '红色光柱顺序点亮'],
  },
  events: ['attack.warning', 'level.start', 'weather.thunder'],
  timing: 'once',
  duration: DURATION,
  extent: 4.4,
  extentMax: 5.3,
  center: [0, 0.8],
  kind: 'lamprow',
  objects: [],
  elemental: true,
  params: {
    columns: { default: 5, min: 3, max: 6, about: 'Number of sky columns that pulse in sequence.' },
    span: { default: 1.9, min: 1.3, max: 2.5, about: 'Half-width of the row of columns.' },
    height: { default: 2.9, min: 1.9, max: 3.6, about: 'Height the light columns climb into the red cloud deck.' },
    girth: { default: 0.55, min: 0.32, max: 0.8, about: 'Breadth of each light column and its pillar when it pulses.' },
    climb: { default: 1.5, min: 0.9, max: 2.1, about: 'Seconds from the first column to the last.' },
    pulse: { default: 0.7, min: 0.3, max: 1, about: 'How far each column swells and brightens when it pulses.' },
    cloud: { default: 1, min: 0.6, max: 1.4, about: 'Thickness and churn of the red cloud deck.' },
    embers: { default: 20, min: 6, max: 30, about: 'How many embers lift off the columns over the whole row.' },
  },
  variants: {
    crimson: {
      about: 'Six thick blood-red columns surge across a heavy crimson sky.',
      colors: ['#ff2030', '#7a0018', '#ff8a5c', '#ffe9df'],
      params: { columns: 6, girth: 0.78, pulse: 0.95, cloud: 1.15 },
    },
    dawn: {
      about: 'A short row of amber-gold columns lights a low, pale dawn sky quickly.',
      colors: ['#ffb347', '#c2410c', '#ffe08a', '#fff7dd'],
      params: { columns: 4, span: 1.5, height: 2.2, climb: 1.1, cloud: 0.75, embers: 10 },
    },
    mini: {
      about: 'A small close row of quick, slender columns for tight spaces.',
      params: { columns: 3, span: 1.3, height: 1.9, girth: 0.32, climb: 0.9, pulse: 0.45, cloud: 0.6, embers: 6 },
      scale: 0.85,
    },
    monolith: {
      about: 'Three towering pillars throw vast slow light columns into a stormy deck.',
      params: { columns: 3, span: 2.2, height: 3.6, girth: 0.8, climb: 1.9, pulse: 0.85, cloud: 1.4, embers: 24 },
      speed: 0.85,
    },
  },
  build(fx) {
    sequence(fx, false);
  },
  reduced(fx) {
    sequence(fx, true);
  },
});
