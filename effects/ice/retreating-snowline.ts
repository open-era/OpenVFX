import { defineEffect, keys } from '../../core/index.ts';
import { snowSlope } from '../../shapes/snow-slope.ts';

type Context = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
type Solid = { kind: 'custom'; positions: number[]; indices: number[] };

// The solid mountain range stands behind the painted face. Margins in the shader's y units keep each solid
// inside the opaque part of the painted silhouette (past the crag spread and the soft painted edge), so at a
// straight-on view the painted face covers it and the 2D projection looks exactly as it did.
const SKY_MARGIN = 0.155;
const BASE_MARGIN = 0.13;
const SIDE_LIMIT = 0.885;
const SEGMENTS = 12;
const FRONT_GAP = 0.006;

function tent(x: number, peak: number): number {
  return peak === 0 ? 0.74 - Math.abs(x + 0.09) * 1.52
    : peak === 1 ? 0.37 - Math.abs(x - 0.44) * 1.77
    : 0.19 - Math.abs(x + 0.54) * 1.91;
}

function foothill(x: number): number {
  return -0.66 + 0.22 * x * x;
}

/** One solid peak ridge cut from the painted skyline: a convex front outline tapering back and inward. */
function ridge(peak: number, relief: number, depth: number, taper: number): Solid | null {
  const top = (x: number) => tent(x, peak) - SKY_MARGIN;
  const bottom = (x: number) => foothill(x) + BASE_MARGIN;
  const span = (x: number) => top(x) - bottom(x);
  let left = NaN;
  let right = NaN;
  const steps = 240;
  for (let i = 0; i <= steps; i++) {
    const x = -SIDE_LIMIT + (2 * SIDE_LIMIT * i) / steps;
    if (span(x) > 0) {
      if (Number.isNaN(left)) left = x;
      right = x;
    }
  }
  if (!Number.isFinite(left) || right - left < 1e-4) return null;
  const inset = (right - left) * 0.004;
  const l = left + inset;
  const r = right - inset;
  const xs: number[] = [];
  for (let i = 0; i <= SEGMENTS; i++) xs.push(l + ((r - l) * i) / SEGMENTS);
  // Bottom edge left to right, then top edge right to left: counterclockwise seen from the front.
  const outline: [number, number][] = [];
  for (const x of xs) outline.push([x, bottom(x) * relief]);
  for (let i = SEGMENTS; i >= 0; i--) {
    const x = xs[i]!;
    outline.push([x, top(x) * relief]);
  }
  const n = outline.length;
  const apexX = peak === 0 ? -0.09 : peak === 1 ? 0.44 : -0.54;
  const floorZ = (foothill(0) + BASE_MARGIN) * relief;
  const positions: number[] = [];
  for (const [x, z] of outline) positions.push(x, FRONT_GAP, z);
  for (const [x, z] of outline) {
    positions.push(apexX + (x - apexX) * taper, depth + FRONT_GAP, floorZ + (z - floorZ) * taper);
  }
  const indices: number[] = [];
  for (let i = 1; i < n - 1; i++) {
    indices.push(0, i, i + 1);
    indices.push(n, n + i + 1, n + i);
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    indices.push(i, n + i, j, j, n + i, n + j);
  }
  return { kind: 'custom', positions, indices };
}

function thaw(fx: Context, calm: boolean) {
  const p = fx.p;
  const scale = p.radius! * Math.sqrt(fx.intensity);
  const envelope = keys([0, 0], [0.09, 1], [0.81, 1], [0.97, 0]);
  const size = (u: number) => {
    const a = envelope(u);
    return scale * a*a*(3-2*a);
  };
  const level = (u: number) => {
    const t = Math.max(0, Math.min(1, (u - 0.07) / p.thawTime!));
    const climb = t*t*(3-2*t);
    return -0.57 + p.rise! * (calm ? 0.24 + 0.5*climb : climb);
  };
  const profile = {
    relief: p.relief!, slope: p.slope!, roughness: p.roughness!, level,
    count: Math.round(p.count!), radius: p.glintSize!, clock: (u: number) => u * (calm ? 0.42 : 2.7),
  };
  // The mountain body: three solid peak ridges staggered in depth behind the painted face, farthest first so the
  // nearer ridges cover them where a turned camera sees them overlap.
  const ridges = [
    { peak: 0, depth: 0.62, taper: 0.36, rim: 0.5 },
    { peak: 1, depth: 0.42, taper: 0.4, rim: 0.42 },
    { peak: 2, depth: 0.26, taper: 0.44, rim: 0.38 },
  ];
  for (const part of ridges) {
    const geometry = ridge(part.peak, p.relief!, part.depth, part.taper);
    if (geometry) {
      fx.mesh({
        name: 'mountain', dur: 3, geometry, size, variation: 0,
        color: 'secondary', color2: 'accent', color3: 'primary',
        rim: part.rim, emissive: 0, fallback: 'none',
      });
    }
  }
  // The painted mountain, snow cover, meltwater lip and glints stay on the front as one upright face fixed in the
  // scene, so the straight-on drawing is unchanged and the solid range shows its depth as the camera turns.
  fx.shape(snowSlope, {
    name: 'mountain', dur: 3, size, color: 'secondary', color2: 'accent', color3: 'primary',
    glow: 0, facing: 'upright', p: { ...profile, pass: 0 },
  });
  fx.shape(snowSlope, {
    name: 'snow', dur: 3, size, color: 'core', color2: 'primary', color3: 'secondary',
    glow: 0, facing: 'upright', p: { ...profile, pass: 1 },
  });
  fx.shape(snowSlope, {
    name: 'meltwater', dur: 3, size, color: 'primary', color2: 'accent',
    glow: 0.08, facing: 'upright', p: { ...profile, pass: 2 },
  });
  fx.shape(snowSlope, {
    name: 'glints', dur: 3, size, color: 'core', color2: 'primary',
    glow: 0.28, facing: 'upright', p: { ...profile, pass: 3, focus: p.focus! },
  });
  fx.sound('chime' as Parameters<typeof fx.sound>[0], { at: 0.31 });
}

export default defineEffect({
  id: 'ice.retreating-snowline',
  title: 'Melting snow line moving uphill',
  category: 'ice',
  use: 'Centre on a mountain to show the spring thaw climbing from the foothills to the last snow on the summit.',
  find: {
    en: ['melting snow line moving uphill', 'retreating alpine snowline', 'spring snowmelt', 'mountain thaw', 'receding snow cover'],
    zh: ['雪线向山顶上移', '山坡积雪消融', '春季融雪', '高山雪线退缩'],
  },
  events: ['achievement'],
  timing: 'once', duration: 3, extent: 2.5, extentMax: 3.25,
  kind: 'sweep', objects: ['mountain'],
  params: {
    radius: { default: 2.5, min: 1.7, max: 3.25, about: 'Half the width of the alpine vista.' },
    relief: { default: 0.98, min: 0.65, max: 1.14, about: 'Vertical scale of the slopes and the snow cover.' },
    rise: { default: 1.02, min: 0.52, max: 1.14, about: 'Distance the snow line climbs up the mountain face.' },
    thawTime: { default: 0.73, min: 0.43, max: 0.85, about: 'Fraction of the play spent uncovering rock.' },
    slope: { default: 0.07, min: -0.32, max: 0.32, about: 'Tilt of the snow line from the west slope to the east.' },
    roughness: { default: 1, min: 0, max: 1.45, about: 'Depth of the scalloped drifts, with 0 for a straight edge.' },
    focus: { default: 1, min: 0, max: 1, about: 'How closely the glints converge on the peak, with 0 for a free line.' },
    count: { default: 10, min: 5, max: 15, about: 'Number of reflections strung along the thaw front.' },
    glintSize: { default: 0.034, min: 0.02, max: 0.077, about: 'Width of each glint relative to the mountain.' },
  },
  variants: {
    warmLights: {
      about: 'A moving line of warm lights sweeps upward on its own for a passing procession.',
      parts: { mountain: { off: true }, snow: { off: true }, meltwater: { off: true } },
      colors: { primary: '#ff851f', core: '#ffeb91' },
      params: { focus: 0, slope: 0, roughness: 0, count: 7, glintSize: 0.077, rise: 0.64, relief: 0.7 },
    },
    blueHour: {
      about: 'Low violet ridges keep a deep blanket of blue snow during a slow evening thaw.',
      colors: ['#8ac9ff', '#282355', '#684085', '#edf8ff'], speed: 0.74,
      params: { relief: 0.7, rise: 0.65, slope: -0.27, count: 6, roughness: 1.35 },
    },
    sunward: {
      about: 'A fast diagonal melt exposes tall copper peaks on the sunny side of the pass.',
      colors: ['#89d9e6', '#813d36', '#eb954c', '#fff9e9'], speed: 1.32,
      params: { relief: 1.14, slope: 0.3, thawTime: 0.49, rise: 1.1, count: 13 },
    },
  },
  build(fx) { thaw(fx, false); },
  reduced(fx) { thaw(fx, true); },
});
