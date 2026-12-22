import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { turningTankard } from '../../shapes/turning-tankard.ts';

type Dial = 'size' | 'spacing' | 'depth' | 'flutes' | 'grip' | 'polish' | 'gleam' | 'turns';

const TANKARD_HEIGHT = 1.15;
const TANKARD_INSET = TANKARD_HEIGHT * (2 - Math.sqrt(3));

/** Build a closed cylindrical ring stack around z with optional vertical flutes. */
function ringStack(
  rings: readonly [number, number, number][],
  segs: number,
  flutes: number,
  capBotZ?: number,
  capTopZ?: number,
): { kind: 'custom'; positions: number[]; indices: number[] } {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const [r, z, amp] of rings) {
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * TAU;
      const rad = r * (1 + amp * Math.cos(a * flutes));
      positions.push(Math.cos(a) * rad, Math.sin(a) * rad, z);
    }
  }
  for (let j = 0; j < rings.length - 1; j++) {
    for (let i = 0; i < segs; i++) {
      const k = (i + 1) % segs;
      const a = j * segs + i, b = j * segs + k, c = (j + 1) * segs + k, d = (j + 1) * segs + i;
      indices.push(a, b, c, a, c, d);
    }
  }
  if (capBotZ !== undefined) {
    const c = positions.length / 3;
    positions.push(0, 0, capBotZ);
    for (let i = 0; i < segs; i++) indices.push(c, (i + 1) % segs, i);
  }
  if (capTopZ !== undefined) {
    const c = positions.length / 3;
    positions.push(0, 0, capTopZ);
    const last = (rings.length - 1) * segs;
    for (let i = 0; i < segs; i++) indices.push(c, last + i, last + ((i + 1) % segs));
  }
  return { kind: 'custom', positions, indices };
}

/** C-handle tube along -y (toward viewer at angle 0), matching turning-tankard.ts curve. */
function handleSolid(grip: number): { kind: 'custom'; positions: number[]; indices: number[] } {
  const positions: number[] = [];
  const indices: number[] = [];
  const hSteps = 8;
  const hSides = 6;
  const hRad = 0.064;
  const hPts: [number, number][] = [];
  for (let s = 0; s <= hSteps; s++) {
    const t = (s / hSteps) * Math.PI;
    const reach = 0.45 + grip * Math.sin(t) + 0.018 * (1 - Math.cos(t));
    hPts.push([-reach, 0.38 * Math.cos(t) - 0.03]);
  }
  for (let s = 0; s <= hSteps; s++) {
    const [py, pz] = hPts[s]!;
    const [py0, pz0] = hPts[Math.max(0, s - 1)]!;
    const [py1, pz1] = hPts[Math.min(hSteps, s + 1)]!;
    const len = Math.hypot(py1 - py0, pz1 - pz0) || 1;
    const ty = (py1 - py0) / len;
    const tz = (pz1 - pz0) / len;
    for (let i = 0; i < hSides; i++) {
      const a = (i / hSides) * TAU;
      const ca = Math.cos(a) * hRad;
      const sa = Math.sin(a) * hRad;
      positions.push(ca, py + sa * tz, pz - sa * ty);
    }
  }
  for (let s = 0; s < hSteps; s++) {
    for (let i = 0; i < hSides; i++) {
      const k = (i + 1) % hSides;
      const a = s * hSides + i, b = s * hSides + k, c = (s + 1) * hSides + k, d = (s + 1) * hSides + i;
      indices.push(a, b, c, a, c, d);
    }
  }
  return { kind: 'custom', positions, indices };
}

function build(fx: Fx<Dial>) {
  const { size, spacing, depth, flutes, grip, polish, gleam, turns } = fx.p as Record<Dial, number>;
  const scale = size * Math.sqrt(fx.intensity);
  const close = { size: keys([0, 1], [0.18, 0.97], [0.62, 0.12], [0.74, 0], [1, 0]) };
  const start = fx.rand.range(-0.55, 0.55);
  const offset = fx.rand.range(0.55, 1.15);
  const fluteCount = Math.round(flutes);
  const segs = Math.max(16, Math.min(24, fluteCount * 2));
  // Open cylindrical walls without inner caps so renderer depthWrite:false never shows X-ray floors.
  const bodyGeo = ringStack([
    [0.515, -0.45, 0.032], [0.505, -0.02, 0.032], [0.495, 0.36, 0.032], [0.49, 0.43, 0],
  ], segs, fluteCount);
  const footGeo = ringStack([
    [0.54, -0.59, 0], [0.548, -0.46, 0], [0.515, -0.43, 0],
  ], segs, fluteCount);
  const lipGeo = ringStack([
    [0.525, 0.42, 0], [0.515, 0.57, 0], [0.46, 0.59, 0], [0.405, 0.56, 0],
  ], segs, fluteCount);
  // Give the mouth cap a tiny vertical rim so gl2 projects [x,z] as a thin top strip rather than falling back to [x,y].
  const mouthGeo = ringStack([[0.405, 0.52, 0], [0.405, 0.555, 0]], segs, fluteCount, undefined, 0.555);
  const gripGeo = handleSolid(grip);
  const emissive = fx.look.solid > 0 ? 0.02 : 0.08;
  for (let i = 0; i < 2; i++) {
    const dir = i === 0 ? -1 : 1;
    const px = dir * scale * spacing;
    const py = -dir * 0.21 * scale;
    const radius = scale * (i === 0 ? 0.84 : 1);
    const initial = start + dir * 1.4 + i * offset;
    const angle = (u: number) => initial + dir * (fx.reduced
      ? 0.13 * Math.sin(TAU * u)
      : TAU * Math.round(turns) * u + 0.16 * Math.sin(TAU * u));
    const p = { angle, depth, flutes: fluteCount, grip, polish, gleam };
    const meshBase = {
      name: 'cups', fallback: 'none' as const,
      pos: [px, TANKARD_INSET, TANKARD_HEIGHT + py] as [number, number, number],
      rot: (u: number) => -angle(u), tilt: 0, variation: 0,
      size: radius, close, rim: 0.55, emissive,
    };
    // Emit handle first so body cleanly occludes it from behind and hides it in gl2 [x,z] hull.
    fx.mesh({ ...meshBase, geometry: gripGeo, color: 'accent', color2: 'secondary', color3: 'primary' });
    fx.mesh({ ...meshBase, geometry: bodyGeo, color: 'primary', color2: 'secondary', color3: 'accent' });
    fx.mesh({ ...meshBase, geometry: footGeo, color: 'accent', color2: 'secondary', color3: 'core' });
    fx.mesh({ ...meshBase, geometry: mouthGeo, color: 'secondary', color2: 'secondary', color3: 'primary', rim: 0.1, emissive: 0.02 });
    fx.mesh({ ...meshBase, geometry: lipGeo, color: 'accent', color2: 'secondary', color3: 'core' });
    const frame = {
      size: radius, close, facing: 'camera' as const,
      pos: [px, TANKARD_HEIGHT + py, -TANKARD_INSET] as [number, number, number],
    };
    fx.shape(turningTankard, {
      ...frame, name: 'reflections',
      color: 'core', color2: 'secondary', color3: 'primary', glow: 0.38,
      p: { ...p, pass: 1 },
    });
    fx.shape(turningTankard, {
      ...frame, name: 'rimGlints',
      color: 'core', color2: 'accent', glow: 0.85,
      p: { ...p, pass: 2 },
    });
  }
  fx.sound('sparkle', { loop: true, volume: 0.12 });
}

export default defineEffect({
  id: 'light.turning-tankards', category: 'light', title: 'Turning tankards',
  use: 'Place between two polished tankards in a loot display as their handles turn and the ridges catch the light.',
  find: {
    en: ['rotating metal vessels catch light', 'turning tankards', 'spinning metal mugs', 'light glinting on rotating cups'],
    zh: ['旋转的金属器皿反光', '金属酒杯转动', '旋转杯口闪光'],
  },
  kind: 'glints', objects: ['cups'], events: ['ui.target'],
  timing: 'loop', duration: 4, release: 0.48, center: [0, TANKARD_HEIGHT], extent: 1.95, extentMax: 2.65,
  params: {
    size: { default: 1.12, min: 0.78, max: 1.38, about: 'Half-size of the near cup and its handle in world units.' },
    spacing: { default: 0.79, min: 0.68, max: 0.95, about: 'Distance of each axis from the centre in cup units.' },
    depth: { default: 0.29, min: 0.18, max: 0.4, about: 'Foreshortening of the open mouths and curved bands.' },
    flutes: { default: 10, min: 5, max: 16, about: 'Number of hammered ridges around each vessel.' },
    grip: { default: 0.33, min: 0.23, max: 0.4, about: 'How far each handle bows out from the wall.' },
    polish: { default: 0.19, min: 0.09, max: 0.37, about: 'Breadth of light reflected from the flutes.' },
    gleam: { default: 0.21, min: 0.12, max: 0.3, about: 'Longest ray of the star caught on the lip.' },
    turns: { default: 1, min: 1, max: 3, about: 'Whole turns in one four-second display cycle.' },
  },
  variants: {
    brass: { about: 'Broad amber facets turn slowly on a pair of antique brass mugs.', colors: ['#efaf46', '#70351b', '#ffdd83', '#fff9de'], speed: 0.72, params: { flutes: 6, polish: 0.3, grip: 0.39 } },
    pewter: { about: 'Fine pewter ribs show a thin strip of light across a deep opening.', colors: ['#adc1d0', '#394459', '#d1e5ed', '#ffffff'], params: { depth: 0.4, flutes: 16, gleam: 0.13, polish: 0.1 } },
    prize: { about: 'A close pair of prize cups spins twice with bright catches on the rims.', params: { turns: 2, spacing: 0.69, gleam: 0.3, size: 1.3, depth: 0.2 } },
  },
  build, reduced: build,
});
