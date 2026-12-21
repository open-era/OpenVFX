import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { glassGlints } from '../../shapes/scarf-over-glasses.ts';

type P = 'stack' | 'glassSize' | 'width' | 'length' | 'wraps' | 'pour' | 'sway' | 'glints';

const TAU = Math.PI * 2;

// A short-stemmed goblet: flat foot, slim stem, rounded bowl, all turned around the up axis.
const GLASS_PROFILE: readonly (readonly [number, number])[] = [
  [0, 0], [0.42, 0], [0.44, 0.025], [0.3, 0.06], [0.09, 0.105],
  [0.055, 0.22], [0.06, 0.44], [0.17, 0.56], [0.32, 0.68], [0.39, 0.84], [0.42, 1],
];

const GLASS = { kind: 'lathe', profile: GLASS_PROFILE, segments: 14 } as const;

export default defineEffect({
  id: 'ambient.scarf-over-stacked-glasses',
  title: 'Scarf spilling over stacked glasses',
  category: 'ambient',
  use: 'Play at a stack of glasses on a table as a long narrow scarf slides over the top and cascades down around them onto the surface.',
  find: {
    en: ['scarf spilling over stacked glasses', 'scarf cascading over glass stack', 'cloth draping over stacked glasses', 'long scarf spilling down goblets', 'fabric sliding over stacked tumblers'],
    zh: ['围巾滑落到叠放的玻璃杯上', '长围巾披在玻璃杯摞上', '布条垂落玻璃杯', '围巾从杯塔上滑下'],
  },
  events: ['item.drop'],
  timing: 'once',
  duration: 2.8,
  extent: 2.2,
  extentMax: 2.65,
  center: [0, 1.05],
  kind: 'strips',
  objects: ['glasses'],
  params: {
    stack: { default: 3, min: 2, max: 4, about: 'Number of glasses in the stack.' },
    glassSize: { default: 0.92, min: 0.74, max: 1.06, about: 'Height of the bottom glass; each glass above steps down in size.' },
    width: { default: 0.34, min: 0.22, max: 0.46, about: 'Width of the scarf band.' },
    length: { default: 0.95, min: 0.62, max: 1.24, about: 'How far the scarf spills out across the surface after wrapping the stack.' },
    wraps: { default: 2, min: 1, max: 3, about: 'How many turns the scarf winds down around the stack.' },
    pour: { default: 0.56, min: 0.34, max: 0.78, about: 'Fraction of the play the scarf takes to finish cascading down.' },
    sway: { default: 0.6, min: 0.18, max: 1, about: 'How much the loose hanging end sways and settles.' },
    glints: { default: 7, min: 0, max: 14, about: 'Sparkling glints catching the glass rims, 0 for none.' },
  },
  variants: {
    silk: { about: 'A narrow rose silk scarf winds three turns around the stack and trails far across the table.', colors: ['#ff9ec4', '#7c2f64', '#ffe1a8'], params: { width: 0.24, length: 1.18, wraps: 3, pour: 0.66, sway: 0.85 } },
    quickPour: { about: 'A wider crimson scarf tumbles down a tall stack in a fast, short spill.', speed: 1.2, colors: ['#ff4b4b', '#8f1f2e', '#ffd76a'], params: { stack: 4, glassSize: 0.86, width: 0.4, length: 0.82, wraps: 1, pour: 0.36, glints: 4 } },
    velvet: { about: 'A heavy violet velvet scarf drapes a short pair of large glasses slowly.', speed: 0.82, colors: ['#8a5cff', '#2f1668', '#ffd166'], params: { stack: 2, glassSize: 1.04, width: 0.46, length: 1.08, pour: 0.72, sway: 1 } },
  },
  build(fx) {
    const p = fx.p as Record<P, number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const motion = calm ? 0.22 : 1;
    const D = fx.duration;
    const ratio = 0.78;
    const n = Math.max(2, Math.min(4, Math.round(p.stack)));
    const base = p.glassSize * k;

    // Stack of turned glasses: each one's foot nests onto the bowl rim below it.
    const sizes: number[] = [];
    const heights: number[] = [];
    const offX: number[] = [];
    const offAway: number[] = [];
    let y = 0;
    for (let i = 0; i < n; i += 1) {
      const s = base * ratio ** i;
      sizes.push(s);
      heights.push(y);
      offX.push(base * 0.052 * Math.sin(i * 2.1 + 0.7 + fx.rand.range(-0.3, 0.3)));
      offAway.push(base * 0.048 * Math.cos(i * 1.7 + 0.4 + fx.rand.range(-0.3, 0.3)));
      y += s * 0.965;
    }
    const H = heights[n - 1]! + sizes[n - 1]!;
    const yTop = H * 0.975;
    const Rtop = 0.05 * base + 0.42 * sizes[n - 1]!;
    const Rbot = 0.05 * base + 0.42 * base;
    const yBot = 0.055 * base + 0.045 * H;
    const Rof = (t: number) => Rtop + (Rbot - Rtop) * t;

    // Scarf timing: the band unrolls from the top rim, winds down the stack, then spills out over the surface.
    const start = 0.055;
    const pour = p.pour;
    const wrapEnd = 0.72;
    const sTotal = (u: number) => clamp01((u - start) / pour);
    const headWrap = (u: number) => clamp01(sTotal(u) / wrapEnd);
    const headSpill = (u: number) => clamp01((sTotal(u) - wrapEnd * 0.92) / (1 - wrapEnd * 0.92));
    const grow = (u: number) => 0.6 + 0.4 * ease.outCubic(clamp01(u / 0.16));
    const retract = (u: number) => 1 - ease.inOut(clamp01((u - 0.8) / 0.14));
    const bandW = (u: number) => p.width * k * grow(u);
    const setBad = (u: number) => ease.inOut(clamp01((u - 0.79) / 0.14));
    const settle = (u: number) => Math.exp(-Math.max(0, u - (start + pour)) * 2.6);
    const wob = (u: number) => motion * p.sway * (0.35 + 0.65 * settle(u));

    const phase = fx.rand.range(0, TAU);
    const salt = fx.rand.next();
    const thetaA = 0.62 + fx.rand.range(-0.22, 0.22);
    const thetaB = -0.68 + fx.rand.range(-0.2, 0.2);
    const wrapsA = Math.max(1, Math.round(p.wraps));
    const wrapsB = Math.max(1, wrapsA - 1);
    const theta0A = thetaA - wrapsA * TAU;
    const theta0B = thetaB + wrapsB * TAU;

    // Wind around the stack in view axes [right, height, depth toward the viewer].
    const wrapPath = (wrap: number, theta0: number, dir: number) => (s: number, u: number): [number, number, number] => {
      const t = s;
      const wave = wob(u);
      const yy = yTop + (yBot - yTop) * t - 0.012 * base * Math.sin(Math.PI * t) * wave;
      const rr = Rof(t) + 0.013 * base * Math.sin(t * wrap * TAU * 0.75 + phase + u * 5.5 * motion) * wave;
      const th = theta0 + dir * t * wrap * TAU + 0.045 * wave * Math.sin(t * 4.2 + u * 7 + phase);
      return [rr * Math.sin(th), yy, rr * Math.cos(th)];
    };

    // Spill across the surface in ground axes [right, away, height]; the band lies flat on the floor.
    const spillPath = (thetaEnd: number, curl: number, len: number, seedPhase: number) => (s: number, u: number): [number, number, number] => {
      const t = s;
      const wave = wob(u);
      const th = thetaEnd + curl * t ** 1.4 + 0.1 * wave * t ** 1.5 * Math.sin(t * 3.6 - u * 9 + seedPhase);
      const rr = Rbot + len * t;
      const floorY = 0.048 * base;
      const drop = (yBot - floorY) * (1 - t) ** 3;
      const fold = 0.028 * base * Math.sin(t * 7.5 - u * 5 + seedPhase) * Math.sin(Math.PI * t) * (0.5 + 0.5 * wave);
      const lift = 0.045 * base * wave * t * t * Math.sin(u * 8 + seedPhase * 1.7);
      return [rr * Math.sin(th), -rr * Math.cos(th), floorY + drop + fold + lift];
    };

    const lenA = p.length * base * 1.18;
    const lenB = p.length * base * 0.78;
    const wrapA = wrapPath(wrapsA, theta0A, 1);
    const wrapB = wrapPath(wrapsB, theta0B, -1);
    const spillA = spillPath(thetaA, 0.8, lenA, phase);
    const spillB = spillPath(thetaB, -0.7, lenB, phase + 1.9);

    // Ground contact shadow beneath the stack and the spilled cloth.
    const spillGrow = (u: number) => ease.outCubic(clamp01(sTotal(u)));
    const retractS = (u: number) => retract(u);
    const shadowX = (u: number) => (base * 1.08 + 0.64 * lenA * spillGrow(u)) * retractS(u);
    const shadowY = (u: number) => (base * 0.78 + 0.28 * lenA * spillGrow(u)) * retractS(u);
    const shadowShift = 0.24 * lenA;
    fx.shape(disc, {
      name: 'shadows', space: 'ground',
      pos: (u: number): [number, number, number] => [Math.sin(thetaA) * shadowShift * spillGrow(u), -Math.cos(thetaA) * shadowShift * spillGrow(u), 0.012],
      size: [shadowX, shadowY], color: 'dark', color2: 'dark', alpha: 0.34,
      p: { radius: 0.78, bloom: 0, hole: -0.1 }, glow: 0,
    });

    // The stacked glasses, turned solids in space (objects): a subtle wobble as the cloth brushes each rim.
    for (let i = 0; i < n; i += 1) {
      const hit = (start + pour * (0.16 + 0.18 * i)) * D;
      const tilt = (u: number) => {
        if (calm) return 0;
        const a = u * D - hit;
        return a <= 0 ? 0 : 0.022 * Math.sin(a * 31 + i * 1.7) * Math.exp(-a * 6.8);
      };
      fx.mesh({
        name: 'glasses', geometry: GLASS, count: 1, variation: 0,
        pos: [offX[i]!, offAway[i]!, heights[i]!],
        size: sizes[i]!, rot: 0.4 + i * 0.8 + phase * 0.3, tilt,
        color: 'primary', color2: 'secondary', color3: 'accent',
        rim: 0.55, emissive: 0.12, erode: setBad,
        fallback: 'none',
      });
    }

    // Main scarf tail: wraps the stack in space, then spills onto the surface on the front right.
    fx.ribbon({
      name: 'scarf', space: 'view', segments: 22, path: wrapA,
      head: headWrap, tail: 0, width: bandW, alpha: retract, taper: s => 0.86 + 0.14 * s,
      color: ['secondary', 'primary', 'accent', 'core'], glow: 0.06,
    });
    fx.ribbon({
      name: 'scarf', space: 'ground', segments: 16, path: spillA,
      head: headSpill, tail: 0, width: bandW, alpha: retract, taper: s => 1 - 0.08 * s,
      color: ['core', 'accent', 'primary', 'secondary'], glow: 0.06,
    });
    // Second tail: wraps the other way and spills out on the front left.
    fx.ribbon({
      name: 'scarf', space: 'view', segments: 16, path: wrapB,
      head: headWrap, tail: 0, width: (u: number) => bandW(u) * 0.8, alpha: retract, taper: s => 0.86 + 0.14 * s,
      color: ['accent', 'secondary', 'primary', 'core'], glow: 0.06,
    });
    fx.ribbon({
      name: 'scarf', space: 'ground', segments: 12, path: spillB,
      head: headSpill, tail: 0, width: (u: number) => bandW(u) * 0.8, alpha: retract, taper: s => 1 - 0.08 * s,
      color: ['core', 'primary', 'accent', 'secondary'], glow: 0.06,
    });

    // Decorative hem stripe laid on the pooled cloth of the main tail.
    const trimPath = (s: number, u: number): [number, number, number] => {
      const q = spillA(0.26 + 0.72 * s, u);
      const r = Math.hypot(q[0], q[1]);
      const kk = r > 1e-4 ? (r + 0.05 * base) / r : 1;
      return [q[0] * kk, q[1] * kk, q[2] + 0.018 * base];
    };
    fx.ribbon({
      name: 'trim', space: 'ground', segments: 12, path: trimPath,
      head: (u: number) => clamp01((headSpill(u) * 1 - 0.26) / 0.72), tail: 0,
      width: (u: number) => 0.16 * bandW(u), alpha: retract, taper: s => 0.8 + 0.2 * s,
      color: ['core', 'accent'], glow: 0.4,
    });

    // Glints catching the rims after the cloth has passed.
    const glintAt = 0.12 * D;
    const glintDur = 0.7 * D;
    fx.shape(glassGlints, {
      name: 'glints', at: glintAt, dur: glintDur,
      pos: [0, H * 0.52, 0.03 * base],
      size: [Rbot + 0.24 * base, H * 0.56 + 0.14 * base] as const,
      facing: 'camera', color: 'core', color2: 'accent', color3: 'primary',
      p: { amount: Math.round(p.glints), phase, salt, spread: 1 }, glow: 0.6,
    });

    const soundScale = fx.reduced ? 0.8 : 1;
    fx.sound('whoosh', { at: start * D, volume: 0.28 * soundScale, pitch: 0.82 });
    fx.sound('click', { at: (start + pour * 0.3) * D, volume: 0.17, pitch: 1.45 });
    fx.sound('sparkle', { at: (start + pour * 0.62) * D, volume: 0.16, pitch: 1.3 });
  },
});
