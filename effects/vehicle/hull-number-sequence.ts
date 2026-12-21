import { clamp01, defineEffect, ease, keys, lerp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { hullHalo, hullPlate, hullPool } from '../../shapes/hull-number-sequence.ts';

type Params = 'height' | 'spacing' | 'sequence' | 'afterglow' | 'plate' | 'bloom' | 'motes' | 'rise' | 'trace';

const DURATION = 2.5;
const T_FIRST = 0.22;
const OUT_SPAN = 0.6;

/** Shared builder for the full and the calm (reduced motion) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const P = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const D = DURATION;

  // Hull plate, digits and conduit share one layout in hull-height units (H).
  const H = P.plate * k;
  const halfW = 1.42 * H;
  const hullCy = 0.08 + 0.93 * H;
  const digitY = hullCy + 0.10 * H;
  const traceY = hullCy - 0.50 * H;

  // The game's hull serial comes in as the play's text; a plain 4-digit stencil is the default.
  const label = fx.label.trim().replace(/^\+(?=\d)/, '');
  const chars = Array.from(label || '2047');
  const n = chars.length;
  const wide = chars.some(ch => ch.charCodeAt(0) > 255);
  const target = P.height * k;
  const pitchRaw = target * P.spacing * (wide ? 1.28 : 1.0);
  const availHalf = 0.96 * H;
  const halfTotal = pitchRaw * (n - 1) * 0.5 + target * (wide ? 0.62 : 0.36);
  const fitW = Math.min(1, availHalf / Math.max(halfTotal, 1e-4));
  const fitH = Math.min(1, 0.74 * H / Math.max(target, 1e-4));
  const fit = Math.min(fitW, fitH);
  const cap = target * fit * (1 + 0.22 * (1 - fit));
  const pitch = pitchRaw * fit;
  const xAt = (i: number): number => (i - (n - 1) * 0.5) * pitch;
  const rowHalf = pitch * (n - 1) * 0.5 + cap * (wide ? 0.52 : 0.34);
  const wellW = Math.min(1.05, Math.max(0.56, rowHalf / H + 0.24));

  const ti = (i: number): number => (n > 1 ? T_FIRST + P.sequence * i / (n - 1) : T_FIRST);
  const tLast = ti(n - 1);
  const outStart = D - OUT_SPAN - 0.06;
  const outSoft = (t: number): number => 1 - ease.smooth(clamp01((t - outStart) / OUT_SPAN));
  const outFlat = (t: number): number => 1 - ease.in(clamp01((t - outStart) / OUT_SPAN));

  const charge = (t: number, i: number): number =>
    calm ? ease.smooth(clamp01((t - ti(i)) / 0.30)) : ease.outCubic(clamp01((t - ti(i)) / 0.17));
  const settle = (t: number, i: number): number => clamp01((t - ti(i)) / Math.max(0.08, P.afterglow));
  const flare = (t: number, i: number): number => (calm ? 0 : Math.sin(Math.PI * Math.sqrt(settle(t, i))));

  // The plate carries the wave of light: it sweeps across the well as the digits light, then flashes as it locks.
  const sweepProg = (t: number): number => clamp01((t - T_FIRST + 0.06) / Math.max(0.10, P.sequence + 0.06));
  const litAt = (u: number): number => {
    const t = u * D;
    return ease.smooth(sweepProg(t)) * outSoft(t);
  };
  const sweepAt = (u: number): number => {
    const t = u * D;
    return 1 - ease.smooth(clamp01((t - tLast) / Math.max(0.2, P.afterglow * 0.6)));
  };
  const frontAt = (u: number): number => {
    const t = u * D;
    const p = clamp01((t - T_FIRST) / Math.max(0.05, P.sequence));
    const edge = rowHalf / H;
    return n > 1 ? lerp(-edge, edge, p) : 0;
  };
  const lockAt = (u: number): number => {
    const t = u * D;
    const x = (t - tLast) / 0.40;
    return x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x);
  };
  const wear = fx.rand.range(0.25, 0.85);

  // ---- 1. Light pooled on the deck beneath the hull (ground), swelling as the digits ignite. ----
  const poolGrow = (u: number): number => ease.outCubic(clamp01((u * D - T_FIRST) / Math.max(0.25, P.sequence + 0.25)));
  const poolScale = flat ? 0.70 : 1;
  fx.shape(hullPool, {
    name: 'bloom', space: 'ground', pos: [0, -0.34 * H * poolScale],
    size: [
      (u: number) => 1.50 * H * poolScale * poolGrow(u) * (flat ? outFlat(u * D) : 1),
      (u: number) => 0.72 * H * poolScale * poolGrow(u) * (flat ? outFlat(u * D) : 1),
    ],
    color: 'accent', color2: 'core', glow: soft ? 0.62 : 0,
    alpha: flat ? 1 : (u: number) => clamp01(poolGrow(u) * (0.66 + 0.24 * P.bloom) * outSoft(u * D)),
    p: { power: 2.1 },
  });

  // ---- 2. The armored hull plate (object), washing with the numbers' glow. ----
  const plateSize = (u: number): number => (flat ? ease.outBack(clamp01(u * D / 0.17)) * outFlat(u * D) : 1);
  fx.shape(hullPlate, {
    name: 'hull', dur: D, pos: [0, hullCy],
    size: [(u: number) => halfW * plateSize(u), (u: number) => H * plateSize(u)],
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.26 : 0, alpha: flat ? 1 : (u: number) => ease.smooth(clamp01(u * D / 0.10)) * outSoft(u * D),
    p: { lit: litAt, front: frontAt, sweep: sweepAt, lock: lockAt, wear, wellW },
  });

  // ---- 3. Per-digit backlight halo (soft bloom, or a flat backlit stencil tile) and its point light. ----
  const haloX = cap * (flat ? 0.38 + 0.10 * P.bloom : 0.62 + 0.40 * P.bloom);
  const haloY = cap * (flat ? 0.58 + 0.12 * P.bloom : 0.62 + 0.40 * P.bloom);
  for (let i = 0; i < n; i++) {
    const at0 = Math.max(0, ti(i) - 0.05);
    const dur = D - at0;
    const tOf = (u: number): number => at0 + u * dur;
    const x = xAt(i);
    const appear = (t: number): number => ease.outBack(clamp01((t - ti(i)) / 0.16));
    fx.shape(hullHalo, {
      name: 'bloom', at: at0, dur, pos: [x, digitY],
      size: [
        (u: number) => { const t = tOf(u); return haloX * (flat ? appear(t) * outFlat(t) : 1 + 0.10 * flare(t, i)); },
        (u: number) => { const t = tOf(u); return haloY * (flat ? appear(t) * outFlat(t) : 1 + 0.10 * flare(t, i)); },
      ],
      color: 'accent', color2: 'core', glow: soft ? 0.9 : 0,
      alpha: flat ? 1 : (u: number) => { const t = tOf(u); return clamp01(charge(t, i) * (0.40 + 0.56 * flare(t, i)) * outSoft(t)); },
      p: { power: 2.0 },
    });
    fx.light({
      name: 'bloom', at: at0, dur, color: 'primary', pos: [x, digitY], radius: 1.7 * H,
      intensity: (u: number) => {
        const t = tOf(u);
        return (0.32 + 1.35 * flare(t, i)) * charge(t, i) * outSoft(t) * (calm ? 0.7 : 1);
      },
    });
  }

  // ---- 4. The conduit etched below the well, lighting along the row in step with the digits. ----
  const traceHalf = Math.min((wellW - 0.10) * H, 0.98 * H);
  const traceAt = 0.10;
  const traceDur = D - traceAt;
  const traceT = (u: number): number => traceAt + u * traceDur;
  fx.ribbon({
    name: 'trace', at: traceAt, dur: traceDur,
    path: (s: number): [number, number] => [lerp(-traceHalf, traceHalf, s), traceY],
    head: (u: number): number => ease.smooth(clamp01((traceT(u) - T_FIRST + 0.12) / Math.max(0.12, P.sequence + 0.16))),
    tail: 0,
    width: (u: number): number => {
      const t = traceT(u);
      const glowUp = 0.85 + 0.25 * Math.sin(Math.PI * clamp01((t - T_FIRST) / Math.max(0.12, P.sequence)));
      return P.trace * H * glowUp;
    },
    taper: (s: number): number => 0.55 + 0.45 * Math.pow(Math.sin(Math.PI * s), 0.5),
    segments: 12,
    color: ['accent', 'core'], alpha: (u: number): number => outSoft(traceT(u)), glow: soft ? 0.85 : 0,
  });

  // ---- 5. The stenciled hull numbers, one glyph per layer, igniting left to right. ----
  for (let i = 0; i < n; i++) {
    const at0 = Math.max(0, ti(i) - 0.05);
    const dur = D - at0;
    const tOf = (u: number): number => at0 + u * dur;
    fx.text({
      name: 'digits', text: chars[i]!, pos: [xAt(i), digitY], at: at0, dur,
      color: flat ? 'core' : 'primary',
      size: (u: number): number => {
        const t = tOf(u);
        return cap * (flat ? ease.outBack(clamp01((t - ti(i)) / 0.17)) * outFlat(t) : 1 + 0.04 * flare(t, i));
      },
      alpha: flat ? 1 : (u: number) => clamp01(charge(tOf(u), i) * outSoft(tOf(u))),
    });
  }

  // ---- 6. 3D sparks thrown off each digit as it ignites, in depth around the hull face. ----
  const sparkN = Math.max(1, Math.round(P.motes * fx.intensity));
  const mv = (calm ? 0.45 : 1) * P.rise;
  for (let i = 0; i < n; i++) {
    const at0 = ti(i) + 0.005;
    fx.field({
      name: 'motes', sprite: 'spark', at: at0, emit: calm ? 0.26 : 0.15,
      count: sparkN, life: calm ? [0.5, 0.9] : [0.38, 0.8],
      from3d: { shape: 'box', w: cap * 0.72, h: cap * 0.9, d: 0.12, at: [xAt(i), digitY, 0.07] },
      speed: [0.48 * mv, 1.22 * mv], tilt: calm ? 0.28 : 0.7,
      gravity: 0.5, gravityZ: -0.7, drag: 0.95, dragZ: 1.0,
      size: [0.045 * k, 0.085 * k], aspect: [1.3, 3.0], rot: 'velocity',
      color: ['core', 'accent', 'primary'],
      alphaOver: keys([0, 0], [0.12, 1], [0.55, 0.82], [1, 0]),
      glow: 0.95,
    });
  }

  // ---- 7. Sounds: a relay tick per digit, a chime when the serial locks, a click on power down. ----
  for (let i = 0; i < n; i++) {
    fx.sound('tick', { at: ti(i), pitch: 0.92 + 0.26 * i / Math.max(1, n - 1), volume: 0.22 });
  }
  fx.sound('chime', { at: tLast + 0.07, pitch: 1.04, volume: 0.28 });
  fx.sound('click', { at: outStart + 0.02, pitch: 0.82, volume: 0.14 });
}

export default defineEffect({
  id: 'vehicle.hull-number-sequence',
  title: 'Sequential glowing hull numbers',
  category: 'vehicle',
  use: 'Place at the base of an upright armored hull panel or vehicle side to light its stenciled registration number digit by digit, with light spilling onto the deck.',
  find: {
    en: ['sequential glowing hull numbers', 'hull registration lights up', 'armored hull serial number glowing', 'ship hull number lights in order', 'tank hull stencil digits light', 'vehicle number plate glow sequence'],
    zh: ['船体编号依次亮起', '舰体舷号逐个发光', '装甲车车体编号点亮', '船身数字依次亮起', '车体编号顺序点亮'],
  },
  events: ['spawn', 'ui.confirm'],
  timing: 'once', duration: DURATION, extent: 1.62, extentMax: 2.25, center: [0, 0.5],
  kind: 'lamprow', objects: ['hull'], needs: ['text'],
  params: {
    height: { default: 0.6, min: 0.44, max: 0.78, about: 'Cap height of the stenciled hull numerals before fitting the well.' },
    spacing: { default: 0.78, min: 0.66, max: 1.02, about: 'Distance between digit centres as a multiple of the cap height.' },
    sequence: { default: 0.8, min: 0.4, max: 1.3, about: 'Seconds from the first digit igniting to the last.' },
    afterglow: { default: 0.4, min: 0.22, max: 0.62, about: 'Seconds for a newly lit digit to settle to its steady glow.' },
    plate: { default: 1, min: 0.84, max: 1.18, about: 'Scale of the armored hull plate and its well.' },
    bloom: { default: 1, min: 0.55, max: 1.5, about: 'Size and strength of the glow around each lit digit.' },
    motes: { default: 8, min: 3, max: 20, about: 'Sparks thrown off each digit as it ignites.' },
    rise: { default: 1, min: 0.5, max: 1.6, about: 'Speed of the sparks leaving the hull face.' },
    trace: { default: 0.12, min: 0.07, max: 0.18, about: 'Width of the etched conduit line under the digits.' },
  },
  variants: {
    warship: {
      about: 'A broad crimson battle hull with tall stencil digits, heavy slow beats and a thick spray of sparks.',
      colors: ['#ff6a3d', '#8c1f2e', '#ffd166', '#fff2cf'],
      params: { plate: 1.12, height: 0.68, spacing: 0.92, sequence: 1.05, afterglow: 0.55, motes: 15, bloom: 1.2, trace: 0.16 }, speed: 0.94,
    },
    drone: {
      about: 'A small mint scout plate whose thin numbers light quickly with only a few spark flicks.',
      colors: ['#38f2c0', '#0e6a62', '#c6ff6a', '#f0ffe1'],
      parts: { trace: { off: true } },
      params: { plate: 0.86, height: 0.48, spacing: 0.72, sequence: 0.44, afterglow: 0.24, motes: 4, rise: 0.72, bloom: 0.82, trace: 0.08 },
    },
    bareLights: {
      about: 'Only the glowing serial, its halo and cast light appear, for an existing hull the game already draws.',
      colors: ['#8fd8ff', '#2d4f9e', '#e6f7ff', '#ffffff'],
      parts: { hull: { off: true } },
      params: { sequence: 1.05, afterglow: 0.5, motes: 11, bloom: 1.15, spacing: 0.86 },
    },
    memorial: {
      about: 'A slow solemn amber dedication with wide spaced digits and only a few drifting sparks.',
      colors: ['#ffd27a', '#7c4a1e', '#ffefc2', '#fffaf0'],
      params: { sequence: 1.25, afterglow: 0.6, spacing: 0.98, height: 0.62, motes: 4, rise: 0.62, bloom: 1.08 }, speed: 0.82,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
