import { defineEffect, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { dampPaper } from '../../shapes/damp-paper-curl.ts';

const duration = 3.2;
const HALF_W = 0.69;
const HALF_H = 0.88;
const CORNERS = [
  { sx: -1, sy: 1, major: true },
  { sx: 1, sy: 1, major: false },
  { sx: -1, sy: -1, major: false },
  { sx: 1, sy: -1, major: true },
] as const;

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'ambient.damp-paper-curl', category: 'ambient', title: 'Damp paper corners curling',
  use: 'Play at the centre of a letter or journal page when water seeps through and its corners roll inward.',
  find: {
    en: ['paper corners curling from moisture', 'wet page curling up', 'damp letter', 'water stains spreading on paper', 'humidity warping a sheet'],
    zh: ['纸张受潮卷角', '湿纸翘边', '纸上水渍扩散', '信纸受潮卷曲'],
  },
  kind: 'peel', objects: ['paper'], events: ['pickup.item'],
  timing: 'once', duration, extent: 1.55, extentMax: 2.15,
  params: {
    radius: { default: 1.38, min: 0.88, max: 1.84, about: 'Half-size of the page and its curled edges.' },
    angle: { default: -0.11, min: -0.36, max: 0.36, about: 'Turn of the whole sheet in radians.' },
    curl: { default: 0.52, min: 0.27, max: 0.66, about: 'Reach of the largest rolled corner across the paper.' },
    spread: { default: 0.76, min: 0.48, max: 1.04, about: 'Distance the damp front wicks into the page.' },
    soak: { default: 0.42, min: 0.22, max: 0.56, about: 'Fraction of the play spent soaking through before the folds settle.' },
    lines: { default: 8, min: 4, max: 12, about: 'Number of rows of writing on the sheet.' },
    beadSize: { default: 0.083, min: 0.048, max: 0.126, about: 'Radius of the largest water bead as a fraction of page size.' },
  },
  variants: {
    downpour: { about: 'Large drops quickly buckle a rain-soaked letter.', params: { curl: 0.65, spread: 1.04, soak: 0.24, beadSize: 0.12 }, colors: ['#94c6da', '#24496c', '#5aa3b9', '#ecfbff'] },
    oldNote: { about: 'A few lines on a small sepia note slowly curl at the tips.', params: { radius: 1.04, angle: 0.24, lines: 4, soak: 0.55, curl: 0.31 }, colors: ['#dbb470', '#613e31', '#ac7748', '#fff1c9'] },
    blotter: { about: 'An upright sheet absorbs a broad stain without visible beads.', params: { angle: 0.01, spread: 1, curl: 0.43 }, parts: { beads: { off: true } }, speed: 0.8 },
  },
  build(fx) {
    const { radius, angle, curl, spread, soak, lines, beadSize } = fx.p as Record<'radius' | 'angle' | 'curl' | 'spread' | 'soak' | 'lines' | 'beadSize', number>;
    const seed = fx.rand.range(1, 21);
    const rot = angle + fx.rand.range(-0.035, 0.035);
    const cosR = Math.cos(rot);
    const sinR = Math.sin(rot);
    const scale = radius * Math.sqrt(fx.intensity);
    const fadeEnv = (u: number) => smooth(u / 0.12) * smooth((0.97 - u) / 0.2);
    const size = (u: number) => scale * fadeEnv(u);
    const progress = (u: number) => (u - 0.065) / soak;
    const curlEff = curl * (fx.reduced ? 0.68 : 1);
    const toWorld = (px: number, py: number, pz: number, u: number): Vec3 => {
      const sz = size(u);
      return [sz * (px * cosR - py * sinR), sz * (px * sinR + py * cosR), sz * pz];
    };
    const rollOf = (sx: number, sy: number, u: number) => {
      const rightSide = sx > 0 ? 1 : 0;
      const upper = sy > 0 ? 1 : 0;
      const major = Math.abs(rightSide - upper);
      const strength = 0.38 + (0.87 - 0.38) * major + 0.13 * rightSide;
      const lag = (1 - strength) * 0.58 + 0.04 * upper;
      const lift = smooth((progress(u) - lag - 0.2) / 0.84);
      return curlEff * strength * (0.018 + 0.982 * lift);
    };
    const sheet = { dur: duration, size, rot, glow: 0, facing: 'upright' as const };
    const ribbonClose = { size: keys([0, 1], [0.06, 0]) };
    const inputs = { seed, progress, spread, lines: Math.round(lines), beadSize, curl: curlEff };
    fx.shape(dampPaper, { ...sheet, name: 'paper', color: 'core', color2: 'primary', color3: 'secondary', pos: [0, 0, 0], p: { ...inputs, layer: 0 } });
    fx.shape(dampPaper, { ...sheet, name: 'stains', color: 'primary', color2: 'accent', color3: 'secondary', pos: (u) => [0, 0, size(u) * 0.01], p: { ...inputs, layer: 1 } });
    fx.shape(dampPaper, { ...sheet, name: 'corners', color: 'accent', color2: 'core', color3: 'secondary', pos: (u) => [0, 0, size(u) * 0.022], p: { ...inputs, layer: 2 } });
    fx.shape(dampPaper, { ...sheet, name: 'beads', color: 'primary', color2: 'core', color3: 'secondary', pos: (u) => [0, 0, size(u) * 0.036], p: { ...inputs, layer: 3 } });

    const edgeTaper = (q: number) => 0.45 + 0.55 * Math.sin(Math.PI * q) ** 0.4;
    const edgeSpecs = [
      (q: number, u: number) => {
        const a = Math.min(0.6, rollOf(-1, 1, u));
        const b = Math.min(0.6, rollOf(1, 1, u));
        return toWorld(-HALF_W + a + q * (2 * HALF_W - a - b), HALF_H, -0.026, u);
      },
      (q: number, u: number) => {
        const a = Math.min(0.75, rollOf(1, 1, u));
        const b = Math.min(0.75, rollOf(1, -1, u));
        return toWorld(HALF_W, HALF_H - a - q * (2 * HALF_H - a - b), -0.026, u);
      },
      (q: number, u: number) => {
        const a = Math.min(0.6, rollOf(1, -1, u));
        const b = Math.min(0.6, rollOf(-1, -1, u));
        return toWorld(HALF_W - a - q * (2 * HALF_W - a - b), -HALF_H, -0.026, u);
      },
      (q: number, u: number) => {
        const a = Math.min(0.75, rollOf(-1, -1, u));
        const b = Math.min(0.75, rollOf(-1, 1, u));
        return toWorld(-HALF_W, -HALF_H + a + q * (2 * HALF_H - a - b), -0.026, u);
      },
    ];
    for (const edgePath of edgeSpecs) {
      fx.ribbon({
        name: 'paper', dur: duration, segments: 10, glow: 0,
        color: ['secondary', 'primary'],
        width: (u) => size(u) * 0.032,
        alpha: (u) => 0.55 * fadeEnv(u),
        taper: edgeTaper, path: edgePath, close: ribbonClose,
      });
    }

    const rollTaper = (q: number) => 0.25 + 0.75 * Math.sin(Math.PI * q) ** 0.5;
    for (const { sx, sy, major } of CORNERS) {
      fx.ribbon({
        name: 'corners', dur: duration, segments: 18, glow: 0,
        color: ['accent', 'core'],
        width: (u) => size(u) * (0.02 + 0.075 * rollOf(sx, sy, u)),
        alpha: (u) => 0.76 * fadeEnv(u) * smooth((rollOf(sx, sy, u) - 0.01) / 0.035),
        taper: rollTaper, close: ribbonClose,
        path: (q, u) => {
          const r = rollOf(sx, sy, u);
          const s = (q * 2 - 1) * 0.96;
          const dome = Math.sin(Math.PI * q);
          const ridge = r * (1 - 0.14 * (1 - s * s));
          const mx = Math.max(0, 0.5 * (ridge + s * r));
          const my = Math.max(0, 0.5 * (ridge - s * r));
          const pz = 0.02 + 0.22 * r * dome;
          return toWorld(sx * (HALF_W - mx), sy * (HALF_H - my), pz, u);
        },
      });
      if (major) {
        fx.ribbon({
          name: 'corners', dur: duration, segments: 18, glow: 0,
          color: ['secondary', 'accent'],
          width: (u) => size(u) * (0.018 + 0.068 * rollOf(sx, sy, u)),
          alpha: (u) => 0.68 * fadeEnv(u) * smooth((rollOf(sx, sy, u) - 0.025) / 0.045),
          taper: rollTaper, close: ribbonClose,
          path: (q, u) => {
            const r = rollOf(sx, sy, u);
            const s = (q * 2 - 1) * 0.94;
            const dome = Math.sin(Math.PI * q);
            const smoothArc = Math.max(0, 1 - s * s);
            const ridge = r * (1 - 0.14 * smoothArc);
            const depth = ridge + r * smoothArc * (0.52 + 0.36 * smoothArc);
            const mx = Math.max(0, 0.5 * (depth + s * r * 0.96));
            const my = Math.max(0, 0.5 * (depth - s * r * 0.96));
            const pz = 0.02 + 0.14 * r * dome;
            return toWorld(sx * (HALF_W - mx), sy * (HALF_H - my), pz, u);
          },
        });
      }
    }

    fx.sound('hit', { at: duration * 0.12, volume: 0.12, pitch: 1.8 });
    fx.sound('whoosh', { at: duration * (0.1 + soak * 0.35), volume: 0.1, pitch: 1.4 });
  },
});
