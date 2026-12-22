import { defineEffect, clamp01, ease, keys, TAU } from '../../core/index.ts';
import type { Paint } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';

const DURATION = 1.8;

// A court marking as a floor-space curve: (s 0..1) -> [x, y] on the court plane.
type FloorPath = (s: number) => [number, number];

export default defineEffect({
  id: 'light.court-lines-bulge-rebound',
  title: 'Court lines bulge and rebound',
  category: 'light',
  use: 'Place at midcourt when a heavy landing or floor shock hits the arena and the painted court markings heave outward and spring back to rest.',
  find: {
    en: [
      'court lines bulge and rebound',
      'court markings bow outward and spring back',
      'basketball court floor heave',
      'arena floor bulges then snaps back',
      'court lines ripple outward',
      'gym floor bounce lines',
    ],
    zh: ['球场线条鼓起后回弹', '篮球场标线外扩回弹', '地板鼓起弹回', '球场划线波动回弹', '场地线外张复原'],
  },
  events: ['land.heavy', 'hit.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 4.7,
  extentMax: 6.3,
  kind: 'deform',
  objects: [],
  elemental: true,
  params: {
    length: { default: 3.9, min: 3, max: 5, about: 'Half length of the court in units, from midcourt to a baseline.' },
    depth: { default: 0.55, min: 0.46, max: 0.63, about: 'Court width as a fraction of the full court length.' },
    bulge: { default: 0.34, min: 0.14, max: 0.6, about: 'How far the lines bow outward from midcourt at the peak, in units.' },
    lift: { default: 0.32, min: 0.1, max: 0.55, about: 'How high the floor membrane and the lines heave off the floor at the peak, in units.' },
    spring: { default: 1.25, min: 0.9, max: 1.9, about: 'Number of rebound swings in the spring; higher snaps back more often.' },
    damping: { default: 1.5, min: 0.8, max: 2.6, about: 'How fast the rebound dies away; lower makes the counter-swing deeper.' },
    stripe: { default: 0.14, min: 0.07, max: 0.2, about: 'Thickness of the painted lines in units at the standard court size.' },
    flecks: { default: 26, min: 4, max: 48, about: 'How many glowing paint flecks lift off the floor as it bulges.' },
  },
  variants: {
    bigBounce: {
      about: 'A deep, wide gold floor heave that snaps back hard with thick bright lines.',
      colors: ['#ffb02e', '#ff5a1f', '#ffe89a'],
      params: { bulge: 0.56, lift: 0.52, spring: 1.0, damping: 0.9, stripe: 0.18 },
      speed: 0.9,
    },
    quickTap: {
      about: 'A tight, quick blue spring on a small court with thin lines and a fast double rebound.',
      colors: ['#39d6ff', '#4263ff', '#c6f7ff'],
      params: { length: 3.1, bulge: 0.2, lift: 0.4, spring: 1.85, damping: 2.2, stripe: 0.1, flecks: 8 },
      speed: 1.2,
    },
    paleRebound: {
      about: 'A broad pale violet court with long lines, no paint flecks and one soft rebound.',
      colors: ['#d7b8ff', '#8b5cff', '#fff0ff'],
      params: { length: 4.4, depth: 0.62, bulge: 0.42, lift: 0.22, spring: 0.95, damping: 2.3, stripe: 0.16, flecks: 4 },
      parts: { flecks: { off: true } },
    },
  },
  build(fx) {
    const { length, depth, bulge, lift, spring, damping, stripe, flecks } = fx.p as Record<
      'length' | 'depth' | 'bulge' | 'lift' | 'spring' | 'damping' | 'stripe' | 'flecks',
      number
    >;
    const L = length;
    const W = length * depth;
    const halfDiag = Math.hypot(L, W);
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const calm = fx.reduced;
    // Seeded lean: one side of the court heaves a little more, so no two plays are the same picture.
    const twist = fx.rand.range(0, TAU);
    const twistX = Math.cos(twist);
    const twistY = Math.sin(twist);
    const lean = calm ? 0.12 : fx.rand.range(0.18, 0.32);
    const bright = fx.rand.range(0.92, 1.08);

    // Damped spring: fast outward heave, then a recovering counter-swing, exactly zero at both ends.
    // Reduced motion keeps one gentle heave and settle, without the ringing rebounds.
    const raw = (x: number): number => (calm
      ? Math.sin(Math.PI * x)
      : Math.exp(-damping * 1.25 * x) * Math.sin(TAU * spring * x) * (1 - x * x * x));
    let peakRaw = 1e-6;
    let peakX = calm ? 0.5 : 0.2;
    for (let i = 1; i < 240; i += 1) {
      const x = i / 480;
      const v = raw(x);
      if (v > peakRaw) { peakRaw = v; peakX = x; }
    }
    const wob = (u: number): number => raw(clamp01(u)) / peakRaw;
    // The membrane and the lines ride the same dome: radius and height both scale with the heave.
    const sc = (u: number): number => Math.pow(Math.max(0, wob(u)), 0.75);
    const settle = (u: number): number => 1 - ease.smooth(clamp01((u - 0.62) / 0.26));
    const dome = (u: number): number => sc(u) * settle(u);
    const endFade = (u: number): number => 1 - ease.smooth(clamp01((u - 0.74) / 0.26));
    const memR = halfDiag * 0.9;

    // 1. The floor membrane: a shallow lit dome that inflates on the heave and snaps flat.
    // Drawn first so the lit court lines always read on top of it in flat hosts too.
    const hR = lift / memR;
    const profile: [number, number][] = [
      [1, 0],
      [0.95, 0.0305 * hR],
      [0.87, 0.12 * hR],
      [0.75, 0.2894 * hR],
      [0.6, 0.512 * hR],
      [0.42, 0.7474 * hR],
      [0.22, 0.9282 * hR],
      [0, hR],
    ];
    const rimBand = (u: number): number => dome(u) * (0.4 + 1.2 * lift / 0.55);
    const ringR = Math.min(memR, W * 1.3);
    fx.mesh({
      name: 'membrane',
      geometry: { kind: 'lathe', profile, segments: 20 },
      size: (u) => memR * dome(u),
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      rim: 0.24,
      emissive: 0.03,
      alpha: () => 0.7,
      fallback: {
        shape: ring,
        spec: {
          space: 'ground',
          size: (u) => ringR * dome(u) * 1.02,
          color: 'secondary',
          color2: 'primary',
          glow: 0.5,
          p: { radius: 0.84, width: (u) => 0.06 * rimBand(u) },
        },
      },
    });

    // 2. The painted court lines: every marking bows outward on the heaving floor and springs back.
    const warp = (x: number, y: number, u: number): [number, number, number] => {
      const w = wob(u);
      const r = Math.hypot(x, y);
      const t = r / halfDiag;
      const f = Math.max(0, 1 - t * t);
      const lopsided = r > 1e-5 ? 1 + lean * ((x * twistX + y * twistY) / r) : 1;
      const bow = bulge * w * Math.sqrt(f) * lopsided;
      const dx = r > 1e-5 ? x / r : 0;
      const dy = r > 1e-5 ? y / r : 0;
      const R = memR * sc(u);
      let z = 0;
      if (R > 1e-4) {
        const td = r / R;
        if (td < 1) z = lift * sc(u) * Math.pow(1 - td * td, 1.5);
      }
      return [x + dx * bow, y + dy * bow, z > 0 ? z + 0.02 * sc(u) : 0];
    };
    const wBase = stripe * k * bright;
    const line = (path: FloorPath, segments: number, colors: Paint, widthScale = 1) => {
      fx.ribbon({
        name: 'lines',
        space: 'ground',
        dur: DURATION,
        segments,
        color: colors,
        glow: 0.7,
        path: (s, u) => {
          const [x, y] = path(s);
          return warp(x, y, u);
        },
        width: (u) => wBase * widthScale * (0.82 + 0.42 * Math.max(0, wob(u))) * endFade(u),
        alpha: (u) => (flat ? 1 : endFade(u)),
        // Flat themes keep full opacity and end cleanly: the band retracts to nothing with its width.
        tail: (u) => (flat ? ease.inCubic(clamp01((u - 0.68) / 0.3)) : 0),
        taper: () => 1,
      });
    };
    // Boundary rectangle as one closed loop.
    const boundary: FloorPath = (s) => {
      const q = clamp01(s) * 4;
      const t = q - Math.floor(q);
      if (q <= 1) return [-L + 2 * L * t, -W];
      if (q <= 2) return [L, -W + 2 * W * t];
      if (q <= 3) return [L - 2 * L * t, W];
      return [-L, W - 2 * W * t];
    };
    line(boundary, 64, ['core', 'primary', 'secondary'], 1.12);
    // Midcourt line: straight across, arching up and springing down on the dome.
    line((s) => [0, -W + 2 * W * clamp01(s)], 24, ['accent', 'primary', 'core'], 1);
    // Center circle.
    const rc = W * 0.28;
    line((s) => [rc * Math.cos(TAU * clamp01(s)), rc * Math.sin(TAU * clamp01(s))], 32, ['core', 'accent', 'primary'], 1);
    // Free-throw keys and three-point lines on both halves.
    const keyLen = L * 0.36;
    const kw = W * 0.28;
    const yStart = W * 0.86;
    const R3 = W * 1.18;
    const bx = L - L * 0.14;
    for (const side of [-1, 1] as const) {
      const sx = side;
      const keyPath: FloorPath = (s) => {
        const q = clamp01(s);
        const cx = sx * (L - keyLen);
        if (q < 0.2) {
          const t = q / 0.2;
          return [sx * L + (cx - sx * L) * t, -kw];
        }
        if (q < 0.8) {
          const a = -Math.PI * 0.5 + Math.PI * ((q - 0.2) / 0.6);
          return [cx - sx * kw * Math.cos(a), kw * Math.sin(a)];
        }
        const t = (q - 0.8) / 0.2;
        return [cx + (sx * L - cx) * t, kw];
      };
      line(keyPath, 36, ['secondary', 'primary', 'accent'], 0.92);
      const xa = sx * bx - sx * Math.sqrt(R3 * R3 - yStart * yStart);
      const phi = Math.asin(yStart / R3);
      const arcPath: FloorPath = (s) => {
        const q = clamp01(s);
        if (q < 0.18) {
          const t = q / 0.18;
          return [sx * L + (xa - sx * L) * t, -yStart];
        }
        if (q < 0.82) {
          const a = -phi + 2 * phi * ((q - 0.18) / 0.64);
          return [sx * bx - sx * R3 * Math.cos(a), R3 * Math.sin(a)];
        }
        const t = (q - 0.82) / 0.18;
        return [xa + (sx * L - xa) * t, yStart];
      };
      line(arcPath, 36, ['secondary', 'accent', 'core'], 0.92);
    }

    // 3. A ground pulse ring around the dome rim and a hot burst at midcourt at the peak.
    fx.shape(ring, {
      name: 'pulse',
      space: 'ground',
      dur: DURATION,
      size: (u) => ringR * dome(u) * 1.03,
      color: 'primary',
      color2: 'accent',
      glow: 0.8,
      alpha: (u) => (flat ? 1 : clamp01(0.3 + 0.7 * dome(u))),
      p: { radius: 0.9, width: (u) => 0.03 * rimBand(u) },
    });
    const burstAt = Math.max(0, peakX * DURATION - 0.04);
    fx.shape(burst, {
      name: 'pulse',
      space: 'ground',
      at: burstAt,
      dur: 0.48,
      size: (u) => Math.max(W, L * 0.42) * 0.92 * k * (0.65 + 0.6 * lift / 0.55) * Math.pow(Math.sin(Math.PI * clamp01(u)), 0.7),
      rot: twist * 0.35,
      color: 'core',
      color2: 'accent',
      color3: 'primary',
      glow: 0.9,
      alpha: (u) => (flat ? 1 : Math.pow(Math.sin(Math.PI * clamp01(u)), 0.5)),
      p: { spikes: 10, sharp: 2.4, inner: 0.16, jitter: 0.22 },
    });

    // 4. Glowing paint flecks lift off the heaving floor in a spatial cloud and settle back.
    fx.field({
      name: 'flecks',
      sprite: 'spark',
      at: 0.05,
      emit: 0.52,
      count: Math.max(1, Math.round(flecks * fx.intensity * (calm ? 0.5 : 1))),
      life: [0.42, 0.95],
      from: { shape: 'box', w: 2 * L * 0.88, h: 2 * W * 0.88 },
      from3d: { shape: 'box', at: [0, Math.max(0.18, lift * 1.15), 0], w: 2 * L * 0.88, h: Math.max(0.1, lift * 0.45), d: 2 * W * 0.88 },
      speed: [0.25, 1.35],
      drag: 1.1,
      gravity: 1.8,
      size: [0.055, 0.12],
      sizeOver: keys([0, 0.6], [0.15, 1], [0.7, 0.7], [1, 0]),
      aspect: [1.4, 2.4],
      rot: 'velocity',
      color: ['core', 'primary', 'accent'],
      alphaOver: keys([0, 0], [0.12, 1], [0.6, 0.85], [1, 0]),
      glow: 0.9,
    });

    fx.light({ name: 'pulse', color: 'primary', radius: memR, intensity: (u) => dome(u) * 2.4 });
    fx.feel({ shake: 0.16, zoom: 0.03 });
    fx.sound('heavy', { pitch: 0.8, volume: 0.38 });
    fx.sound('pop', { at: DURATION * 0.62, pitch: 1.2, volume: 0.22 });
  },
});
