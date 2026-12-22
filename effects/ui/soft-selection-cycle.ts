import { defineEffect, keys } from '../../core/index.ts';
import { selectionFrame, selectionGlints, selectionHalo, selectionRow } from '../../shapes/soft-selection-cycle.ts';

type Builder = Parameters<typeof defineEffect>[0]['build'];
const TAU = Math.PI * 2;
const DURATION = 2;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const frac = (x: number) => x - Math.floor(x);
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const close = { size: keys([0, 1], [0.25, 0.95], [0.72, 0], [1, 0]) };

function selector(calm: boolean): Builder {
  return function build(fx) {
    const { icons, spacing, tile, corner, glide, line, halo, ripple, glints } = fx.p as Record<
      'icons' | 'spacing' | 'tile' | 'corner' | 'glide' | 'line' | 'halo' | 'ripple' | 'glints', number>;
    const n = Math.max(3, Math.min(6, Math.round(icons)));
    const phase = fx.rand.range(0, 1);
    const tileR = tile;
    const cornerR = Math.max(0.04, Math.min(0.5, corner)) * tileR;
    const slotX = (i: number) => (i - (n - 1) / 2) * spacing;
    const fixedIndex = Math.floor(phase * n) % n;

    // The selection advances one icon per beat: it rests, glides to the next (a soft arc back to the first
    // after the last icon), and lands with a ripple and a few sparkles.
    const state = (u: number) => {
      const s = frac(u + phase) * n;
      const k = Math.floor(s);
      return { k, f: s - k };
    };
    const activeIndex = (u: number) => (calm ? fixedIndex : Math.round(frac(u + phase) * n) % n);
    const dwell = 1 - glide;
    const selectionPos = (u: number): [number, number] => {
      if (calm) return [slotX(fixedIndex), 0];
      const { k, f } = state(u);
      const x0 = slotX(k);
      if (f <= dwell) return [x0, 0];
      const g = clamp((f - dwell) / glide);
      const e = smooth(g);
      const wrap = k === n - 1;
      const x1 = wrap ? slotX(0) : slotX(k + 1);
      return [x0 + (x1 - x0) * e, tileR * (wrap ? 0.5 : 0.15) * Math.sin(Math.PI * g)];
    };
    const landing = (u: number) => (calm ? 1 : Math.exp(-state(u).f * 5));

    // Soft halo behind the chosen icon.
    const haloReach = tileR * halo;
    const haloHalf = tileR * 1.22;
    const kHalo = haloHalf + haloReach + 0.04;
    const haloSize = (u: number) => kHalo * (calm ? 1 + 0.05 * Math.sin(TAU * u) : 1 + 0.08 * landing(u));
    fx.shape(selectionHalo, {
      name: 'halo', dur: DURATION, pos: u => selectionPos(u), size: haloSize, close, glow: 0,
      color: 'accent', color2: 'primary', color3: 'secondary',
      p: { halfW: haloHalf / kHalo, halfH: haloHalf / kHalo, corner: (cornerR + haloHalf - tileR) / kHalo, blur: haloReach / kHalo },
    });

    // The row of icon tiles.
    const rowPad = tileR * 0.34;
    const rowHalfH = tileR + rowPad;
    const rowHalfW = ((n - 1) / 2) * spacing + tileR + rowPad;
    fx.shape(selectionRow, {
      name: 'icons', dur: DURATION, pos: [0, 0], size: [rowHalfW, rowHalfH], close, glow: 0,
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: {
        count: n, gap: spacing / rowHalfH, half: tileR / rowHalfH, corner: cornerR / rowHalfH,
        border: 0.045, rim: (tileR * 0.18) / rowHalfH, glyph: 0.68, active: u => activeIndex(u),
      },
    });

    // The soft selection outline that travels from tile to tile.
    const pad = tileR * 0.28 + 0.012;
    const outHalf = tileR + pad + line;
    const outCorner = cornerR + pad;
    const outGlow = tileR * halo * 0.5;
    const outInner = tileR * halo * 0.2;
    const kOut = outHalf + line + outGlow + 0.03;
    fx.shape(selectionFrame, {
      name: 'outline', dur: DURATION, pos: u => selectionPos(u), size: kOut, close, glow: 0.25,
      color: 'primary', color2: 'core', color3: 'accent',
      p: {
        halfW: outHalf / kOut, halfH: outHalf / kOut, corner: outCorner / kOut,
        width: line / kOut,
        glow: u => (outGlow / kOut) * (calm ? 1 : 0.65 + 0.55 * landing(u)),
        inner: outInner / kOut, core: 0.34,
      },
    });

    // A ripple that expands from the tile the outline has just reached.
    const maxExtra = tileR * 0.5 * ripple;
    const pb = tileR * 0.1 + line * 1.5;
    const kPulse = tileR + pb + maxExtra + line + tileR * halo * 0.35 + 0.04;
    const pulseCentre = (u: number): [number, number] => {
      if (calm) return [slotX(fixedIndex), 0];
      return [slotX(state(u).k), 0];
    };
    const pulseF = (u: number) => (calm ? 0.5 : state(u).f);
    const pulseGap = (u: number) => {
      const base = tileR * 0.06 + line * 0.6;
      if (calm) return base + maxExtra * 0.4;
      return base + maxExtra * smooth(clamp(pulseF(u) / 0.78));
    };
    const pulseAlpha = (u: number) => (calm ? 0.58 : 1 - smooth(clamp(pulseF(u) / 0.82)));
    fx.shape(selectionFrame, {
      name: 'pulse', dur: DURATION, pos: u => pulseCentre(u), size: kPulse, close, glow: 0,
      color: 'accent', color2: 'core', color3: 'secondary', alpha: u => pulseAlpha(u),
      p: {
        halfW: u => (tileR + pulseGap(u)) / kPulse, halfH: u => (tileR + pulseGap(u)) / kPulse,
        corner: u => (cornerR + pulseGap(u)) / kPulse,
        width: u => (line * (calm ? 0.7 : 1 - 0.55 * clamp(pulseF(u) / 0.78))) / kPulse,
        glow: (tileR * halo * 0.35) / kPulse, inner: 0, core: 0.36,
      },
    });

    // Four-point sparkles that pop around the icon the outline lands on.
    const gHalfH = tileR * 2.75 + 0.03;
    const gHalfW = ((n - 1) / 2) * spacing + gHalfH;
    fx.shape(selectionGlints, {
      name: 'glints', dur: DURATION, pos: [0, 0], size: [gHalfW, gHalfH], close, glow: 0.45,
      color: 'core', color2: 'accent', color3: 'primary',
      p: {
        count: n, gap: spacing / gHalfH, half: tileR / gHalfH, size: (tileR * 0.36) / gHalfH,
        glints: Math.max(1, Math.min(3, Math.round(glints))), phase, calm: calm ? 1 : 0,
      },
    });

    fx.sound('tick', { at: 0, volume: 0.22 });
  };
}

export default defineEffect({
  id: 'ui.soft-selection-cycle',
  title: 'Soft selection outline cycle',
  category: 'ui',
  use: 'Play over a row of menu or ability icons to show a soft rounded selection outline moving from one icon to the next.',
  find: {
    en: ['soft selection outline cycling icons', 'selection cycling through icons', 'rounded focus outline moves between icons', 'menu selection cycle', 'soft glow selection frame'],
    zh: ['柔和选中框循环图标', '选中轮廓逐个切换', '图标选择循环高亮', '菜单选择框轮播'],
  },
  events: ['ui.target'],
  timing: 'loop',
  duration: DURATION,
  release: 0.32,
  extent: 3.15,
  extentMax: 5.35,
  kind: 'hud',
  objects: ['icons'],
  params: {
    icons: { default: 4, min: 3, max: 6, about: 'Number of icon tiles the selection cycles through.' },
    spacing: { default: 1.22, min: 1.02, max: 1.48, about: 'Distance between the centers of neighbouring icons.' },
    tile: { default: 0.46, min: 0.34, max: 0.56, about: 'Half-size of each rounded icon tile.' },
    corner: { default: 0.3, min: 0.12, max: 0.5, about: 'Corner roundness of the tiles and outline as a share of the tile size.' },
    glide: { default: 0.42, min: 0.18, max: 0.78, about: 'Share of each beat the outline spends gliding to the next icon.' },
    line: { default: 0.058, min: 0.03, max: 0.09, about: 'Half-width of the selection outline stroke in units.' },
    halo: { default: 0.5, min: 0.25, max: 0.85, about: 'Reach of the soft glow around the selection as a share of the tile size.' },
    ripple: { default: 0.45, min: 0.15, max: 1, about: 'How far the landing ripple spreads beyond the tile.' },
    glints: { default: 2, min: 1, max: 3, about: 'Number of sparkles that pop around each newly reached icon.' },
  },
  variants: {
    compact: {
      about: 'A small tight row of three thin cool blue outlines with a single sparkle.',
      colors: ['#2f6fed', '#1f3f8f', '#8fd3ff'],
      params: { icons: 3, spacing: 1.06, tile: 0.38, line: 0.036, halo: 0.35, glints: 1, glide: 0.34 },
    },
    bold: {
      about: 'A broad warm amber frame sweeps five large rounded tiles with a heavy glow.',
      colors: ['#ff8a2a', '#b3401f', '#ffe08a'],
      params: { icons: 5, spacing: 1.34, tile: 0.54, corner: 0.42, line: 0.078, halo: 0.78, ripple: 0.85, glints: 3 },
    },
    rapid: {
      about: 'Six small mint tiles are picked quickly by a brisk slender outline.',
      colors: ['#3cff9a', '#0d7a55', '#d6ffe8'],
      speed: 1.6,
      params: { icons: 6, spacing: 1.16, tile: 0.42, line: 0.042, glide: 0.28, halo: 0.35, glints: 2 },
    },
    gentle: {
      about: 'A slow violet outline drifts across four softly rounded tiles with a wide halo.',
      colors: ['#a06bff', '#4b2a99', '#e8d6ff'],
      speed: 0.7,
      params: { icons: 4, spacing: 1.3, tile: 0.5, corner: 0.48, glide: 0.74, line: 0.06, halo: 0.8, ripple: 0.7, glints: 1 },
    },
  },
  build: selector(false),
  reduced: selector(true),
});
