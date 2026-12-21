import { defineEffect, keys } from '../../core/index.ts';
import type { MeshSpec } from '../../core/index.ts';
import { copperSpire } from '../../shapes/copper-spire.ts';

type Pt = [number, number];

const TAU = Math.PI * 2;
const ROOF_TIP = 0.65;
// The original drawing is centred on its origin. For the solid steeple the same tower stands on the floor at z = 0.
const BASE_SHIFT = 0.75;

/** Reach of the flared copper roof at a height in the original shape coordinates. */
function roofRadius(span: number, y: number): number {
  const t = Math.max(0, Math.min(1, (ROOF_TIP - y) / 1.15));
  return span * (0.048 + t * (0.67 + 0.282 * t * t * t));
}

/** Height where the swept eave meets the roof's curved side. */
function roofBase(span: number): number {
  let lo = -0.75;
  let hi = ROOF_TIP;
  for (let i = 0; i < 24; i += 1) {
    const mid = (lo + hi) / 2;
    if (mid - (-0.55 + 0.16 * roofRadius(span, mid)) < 0) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** A curved lathe roof profile with one overlapping copper course per step. */
function roofProfile(span: number, courses: number, phase: number): Pt[] {
  const base = roofBase(span);
  const n = Math.max(2, Math.round(courses));
  const lip = span * 1.045;
  const pts: Pt[] = [
    [lip, base - 0.032 + BASE_SHIFT],
    [lip * 0.998, base - 0.004 + BASE_SHIFT],
    [roofRadius(span, base + 0.006) + 0.002, base + 0.006 + BASE_SHIFT],
  ];
  for (let c = 0; c < n; c += 1) {
    const ya = base + (ROOF_TIP - base) * c / n;
    const yb = base + (ROOF_TIP - base) * (c + 1) / n;
    const eps = (ROOF_TIP - base) / (n * 8);
    const lip = 0.005 * (0.65 + 0.35 * Math.sin(phase * TAU + c * 1.7));
    pts.push([roofRadius(span, ya + eps) + lip, ya + eps + BASE_SHIFT]);
    pts.push([roofRadius(span, yb - eps), yb - eps + BASE_SHIFT]);
  }
  return pts;
}

/** An open faceted cone shell of the lit copper roof over a height range, with no end caps. */
function roofShell(span: number, y0: number, y1: number, outset: number, segments: number): MeshSpec['geometry'] {
  const rows = 4;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j < rows; j += 1) {
    const y = y0 + (y1 - y0) * (j / (rows - 1));
    const r = roofRadius(span, y) + outset;
    for (let i = 0; i < segments; i += 1) {
      const a = i * TAU / segments;
      positions.push(r * Math.cos(a), r * Math.sin(a), y + BASE_SHIFT);
    }
  }
  const at = (j: number, i: number): number => j * segments + (i % segments);
  for (let i = 0; i < segments; i += 1) {
    for (let j = 0; j < rows - 1; j += 1) {
      indices.push(at(j, i), at(j, i + 1), at(j + 1, i + 1), at(j, i), at(j + 1, i + 1), at(j + 1, i));
    }
  }
  return { kind: 'custom', positions, indices };
}

const COLLAR_PROFILE: Pt[] = [
  [0.072, 0.583 + BASE_SHIFT], [0.082, 0.605 + BASE_SHIFT],
  [0.074, 0.633 + BASE_SHIFT], [0.034, 0.642 + BASE_SHIFT],
];
const POLE_PROFILE: Pt[] = [[0.016, 0.542 + BASE_SHIFT], [0.016, 0.858 + BASE_SHIFT]];
const ORB_PROFILE: Pt[] = [
  [0, 0.73 - 0.061 + BASE_SHIFT], [0.0305, 0.73 - 0.0528 + BASE_SHIFT],
  [0.0528, 0.73 - 0.0305 + BASE_SHIFT], [0.061, 0.73 + BASE_SHIFT],
  [0.0528, 0.73 + 0.0305 + BASE_SHIFT], [0.0305, 0.73 + 0.0528 + BASE_SHIFT],
  [0, 0.73 + 0.061 + BASE_SHIFT],
];

export default defineEffect({
  id: 'light.copper-spire',
  title: 'First light on a copper spire',
  category: 'light',
  use: 'Place at the centre of a steeple as the rising sun clears its tip and sweeps the shadow down the copper roof.',
  find: {
    en: ['copper spire clearing morning shadow', 'sunrise on a steeple', 'first light on a copper roof', 'dawn glint on a tower'],
    zh: ['晨光照亮铜尖塔', '尖塔阴影退去', '日出照亮塔顶', '铜屋顶反光'],
  },
  events: ['level.start'],
  timing: 'once', duration: 3.2, extent: 2.6, extentMax: 3.1, center: [0, 1.9],
  kind: 'sweep', objects: ['steeple'], elemental: true,
  params: {
    height: { default: 2.5, min: 1.85, max: 3, about: 'Half height of the scene in world units.' },
    span: { default: 0.51, min: 0.34, max: 0.69, about: 'Reach of the flared copper eaves relative to height.' },
    radius: { default: 0.36, min: 0.23, max: 0.47, about: 'Radius of the rising disc relative to height.' },
    courses: { default: 7, min: 3, max: 12, about: 'Number of overlapping courses of copper panels.' },
    slant: { default: 0.44, min: 0.12, max: 0.78, about: 'Slope of the shadow across the roof.' },
    sweep: { default: 0.62, min: 0.4, max: 0.73, about: 'Fraction of the play taken by sunrise.' },
    gleam: { default: 0.095, min: 0.045, max: 0.18, about: 'Breadth of the reflection at the edge of the shadow.' },
  },
  variants: {
    burnished: { about: 'Polished red copper catches a broad stripe of gold at sunrise.', colors: ['#df7437', '#6e2f2c', '#ffbd59', '#fff0b9'], params: { gleam: 0.17, span: 0.65, courses: 5 } },
    verdigris: { about: 'A narrow weathered tower emerges slowly into cool sea light.', colors: ['#51c8a9', '#19505d', '#faa952', '#fff2b4'], params: { span: 0.35, sweep: 0.72, courses: 11 }, speed: 0.8 },
    highSummer: { about: 'A large low sun sends a steep quick reflection over the eaves.', params: { radius: 0.47, slant: 0.76, sweep: 0.41 }, speed: 1.28 },
  },
  build(fx) {
    const { height, span, radius, courses, slant, sweep, gleam } = fx.p as Record<
      'height' | 'span' | 'radius' | 'courses' | 'slant' | 'sweep' | 'gleam', number>;
    const phase = fx.rand.next();
    const size = keys([0, 0], [0.1, height], [0.82, height], [0.98, 0]);
    const day = keys([0, 0], [0.1, 0], [0.1 + sweep, 1], [1, 1]);
    const p = { span, radius, courses, slant, day, phase, shine: gleam };
    const lift = (u: number): number => BASE_SHIFT * size(u);
    const base = roofBase(span);
    const heightRange = ROOF_TIP - base;
    const travel = 1.64 + span * slant + gleam;
    const phaseTurn = phase * TAU;
    // The sun sits behind the steeple in space; a rising sun is a distant, camera-facing disc.
    fx.shape(copperSpire, {
      name: 'sun', size, color: 'accent', color2: 'gold', glow: 0,
      pos: (u) => [0, lift(u), -1.35], p: { ...p, layer: 0 },
    });
    const steepleFallback: MeshSpec['fallback'] = {
      shape: copperSpire,
      spec: { name: 'steeple', size, glow: 0, color: 'secondary', color2: 'primary', p: { ...p, layer: 1 } },
    };
    const reflectionFallback: MeshSpec['fallback'] = {
      shape: copperSpire,
      spec: { name: 'reflection', size, glow: 0, color: 'gold', color2: 'secondary', color3: 'core', p: { ...p, layer: 2 } },
    };

    // ---- 1. Steeple in space: square tower, lathe roof and eave, collar, pole and orb finial.
    const tw = span * 0.77;
    const towerTop = BASE_SHIFT - 0.46;
    const towerGeo: MeshSpec['geometry'] = {
      kind: 'extrude',
      outline: [[-tw, 0], [tw, 0], [tw, towerTop], [-tw, towerTop]],
      depth: tw * 2,
    };
    fx.mesh({
      name: 'steeple', geometry: towerGeo, size, fallback: 'none',
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.12,
    });
    const roofGeo: MeshSpec['geometry'] = { kind: 'lathe', profile: roofProfile(span, courses, phase), segments: 12 };
    fx.mesh({
      name: 'steeple', geometry: roofGeo, size, rot: phaseTurn, fallback: 'none',
      color: 'secondary', color2: 'primary', color3: 'gold', rim: 0.62, emissive: 0.08,
    });
    const collarGeo: MeshSpec['geometry'] = { kind: 'lathe', profile: COLLAR_PROFILE, segments: 10 };
    fx.mesh({
      name: 'steeple', geometry: collarGeo, size, fallback: 'none',
      color: 'gold', color2: 'primary', color3: 'core', rim: 0.66, emissive: 0.12,
    });
    const poleGeo: MeshSpec['geometry'] = { kind: 'lathe', profile: POLE_PROFILE, segments: 8 };
    fx.mesh({
      name: 'steeple', geometry: poleGeo, size, fallback: 'none',
      color: 'gold', color2: 'secondary', color3: 'primary', rim: 0.6, emissive: 0.12,
    });
    const orbGeo: MeshSpec['geometry'] = { kind: 'lathe', profile: ORB_PROFILE, segments: 10 };
    fx.mesh({
      name: 'steeple', geometry: orbGeo, size, fallback: steepleFallback,
      color: 'gold', color2: 'core', color3: 'primary', rim: 0.72, emissive: 0.22,
    });

    // ---- 2. First light: three courses of the roof light up as the shadow edge passes their lower edge,
    // and the square tower turns gold once the light reaches its foot.
    const edgeAt = (u: number): number => 0.84 - day(u) * travel;
    for (let k = 2; k >= 0; k -= 1) {
      const y0 = base + heightRange * k / 3;
      const y1 = base + heightRange * (k + 1) / 3;
      const onDay = Math.min(1, Math.max(0, (0.84 - y0) / travel));
      const geo = roofShell(span, y0, y1, 0.008, 12);
      fx.mesh({
        name: 'reflection', geometry: geo, size, rot: phaseTurn,
        alpha: (u) => (day(u) >= onDay ? 1 : 0), fallback: 'none',
        color: 'gold', color2: 'secondary', color3: 'core', rim: 0.58, emissive: 0.08,
      });
    }
    const goldTw = tw + 0.006;
    const goldTowerGeo: MeshSpec['geometry'] = {
      kind: 'extrude',
      outline: [[-goldTw, 0], [goldTw, 0], [goldTw, towerTop], [-goldTw, towerTop]],
      depth: goldTw * 2,
    };
    const towerOnDay = Math.min(1, Math.max(0, (0.84 + 0.75) / travel));
    fx.mesh({
      name: 'reflection', geometry: goldTowerGeo, size,
      alpha: (u) => (day(u) >= towerOnDay ? 1 : 0), fallback: reflectionFallback,
      color: 'gold', color2: 'secondary', color3: 'core', rim: 0.58, emissive: 0.08,
    });

    // ---- 3. The rising edge of the shadow: a slanted band wrapping the front of the roof in space.
    const bandPath = (outset: number) => (s: number, u: number): [number, number, number] => {
      const sc = size(u);
      const e0 = Math.min(ROOF_TIP, Math.max(base - 0.05, edgeAt(u)));
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 16; i += 1) {
        const m = (lo + hi) / 2;
        const y = Math.min(ROOF_TIP, Math.max(base, e0 - slant * m));
        if (m <= roofRadius(span, y)) lo = m;
        else hi = m;
      }
      const right = lo;
      lo = 0;
      hi = 1;
      for (let i = 0; i < 16; i += 1) {
        const m = (lo + hi) / 2;
        const y = Math.min(ROOF_TIP, Math.max(base, e0 + slant * m));
        if (m <= roofRadius(span, y)) lo = m;
        else hi = m;
      }
      const left = lo;
      const x = -left + (right + left) * s;
      const y = e0 - slant * x;
      const yy = Math.min(ROOF_TIP, Math.max(base, y));
      const R = roofRadius(span, yy) + outset;
      const z = Math.sqrt(Math.max(0, R * R - x * x));
      return [x * sc, (y + BASE_SHIFT) * sc, z * sc];
    };
    const bandVisible = (u: number): number => {
      const e = edgeAt(u);
      const enter = Math.max(0, Math.min(1, (0.67 - e) / 0.09));
      const leave = Math.max(0, Math.min(1, (e - (base - 0.02)) / 0.09));
      return enter * leave;
    };
    fx.ribbon({
      name: 'reflection', path: bandPath(0.014), segments: 36,
      width: (u) => (2 * gleam + 0.02) * size(u) * bandVisible(u),
      color: ['gold', 'core', 'gold'], alpha: (u) => (bandVisible(u) > 0 ? 1 : 0), glow: 0.34,
    });
    fx.ribbon({
      name: 'reflection', path: bandPath(0.018), segments: 28,
      width: (u) => (1.1 * gleam + 0.012) * size(u) * bandVisible(u),
      color: 'core', alpha: (u) => (bandVisible(u) > 0 ? 1 : 0), glow: 0.58,
    });

    // ---- 4. The glint at the tip of the finial.
    const peak = 0.1 + sweep * 0.09;
    fx.shape(copperSpire, {
      name: 'glint', size, color: 'core', color2: 'primary', glow: 0.8,
      pos: (u) => [0, lift(u), 0.3],
      p: { ...p, layer: 3, shine: keys([0, 0.01], [0.1, 0.01], [peak, 1], [peak + 0.17, 0.01]) },
    });
    fx.sound('sweep', { at: 0.32, pitch: 0.68, volume: 0.18 });
  },
});
