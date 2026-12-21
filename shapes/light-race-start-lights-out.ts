// Shapes for light.race-start-lights-out: a horizontal steel start-gantry bar with recessed round lamp sockets,
// a row of round start lamps that snap on one by one and cut out together, and the light wash on the packed snow
// beneath the bar. All distances are computed in effect units (uv * SIZE) and converted to uv heights with SIZE.y
// so ink outlines stay clean on the wide quads. No fixed colours: only c0, c1 and c2.
import { defineShape } from '../core/define.ts';
import type { Vec2 } from '../core/types.ts';

/** Custom solid geometry passed to fx.mesh: [right, away, up] positions, zero-based triangle indices and normals. */
type SolidGeometry = { kind: 'custom'; positions: number[]; indices: number[]; normals: number[] };

/**
 * Height of the play's origin above the packed snow when the snow is at intensity 1, in effect units: the play is
 * grounded so its origin sits on the floor, and every layer is lifted by this amount while `center` is lifted with it
 * so the flat 2D projection keeps its exact place.
 */
export const RACE_FLOOR_LIFT = 0.62;
/** Depth across the scene of the extruded solid steel gantry slab, in effect units at intensity 1. */
export const GANTRY_DEPTH = 0.4;
/** How far each solid round lens stands proud of the gantry's front face, in effect units at intensity 1. */
export const LENS_PROUD = 0.08;

/**
 * In flat hosts a solid's cutout is squashed by cos 30 and its `away` approach drops it vertically; placing the solid
 * this far back in depth puts the squashed cutout back on the drawn card while keeping its true 3D height.
 */
export function gantryAway(height: number): number {
  return 2 * (1 - Math.sqrt(0.75)) * height;
}

/** Rounded rectangle outline in [right, up], counterclockwise, `segs` steps per corner. */
function roundedRect(hw: number, hh: number, r: number, segs = 3): Vec2[] {
  const rad = Math.max(0.001, Math.min(r, hw * 0.95, hh * 0.95));
  const pts: Vec2[] = [];
  const corners: readonly (readonly [number, number, number])[] = [
    [hw - rad, hh - rad, 0],
    [-hw + rad, hh - rad, Math.PI / 2],
    [-hw + rad, -hh + rad, Math.PI],
    [hw - rad, -hh + rad, Math.PI * 1.5],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= segs; i += 1) {
      const a = a0 + (i / segs) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
    }
  }
  return pts;
}

/**
 * Solid steel gantry for 3D in one custom mesh (one draw item): the rounded gantry silhouette with its end brackets
 * as an extruded slab, plus a short solid lens cylinder per lamp standing proud of its front face. Coordinates are
 * [right, away, up] in effect units, with `away` negative toward the viewer. The slab sits a hair inside the drawn
 * gantry frame so its flat 2D cutout stays hidden behind the drawn card while the 3D slab matches the outline and
 * proportions of the drawing. Returns the geometry and the slab's depth in effect units.
 */
export function gantrySolid(o: { hsx: number; hsy: number; k: number; count: number; span: number; radius: number }): { geometry: SolidGeometry; depth: number } {
  const { k, count, span, radius } = o;
  const margin = 0.022 * k;
  const hw = Math.max(0.02, o.hsx * 0.98 - margin);
  const hh = Math.max(0.02, o.hsy * 0.90 - margin);
  const r = Math.max(0.012 * k, Math.min(o.hsy * 0.18 - margin * 0.5, hh * 0.9));
  const depth = GANTRY_DEPTH * k;
  const outline = roundedRect(hw, hh, r, 3);
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  // ---- extruded steel slab: smooth-shaded rounded sides and flat front and back caps.
  const n = outline.length;
  const slabF = -depth * 0.5;
  const slabB = depth * 0.5;
  const sideNormal: [number, number][] = [];
  for (let i = 0; i < n; i += 1) {
    const a = outline[(i + n - 1) % n]!;
    const b = outline[i]!;
    const c = outline[(i + 1) % n]!;
    const e1x = b[0] - a[0], e1z = b[1] - a[1];
    const e2x = c[0] - b[0], e2z = c[1] - b[1];
    const l1 = Math.hypot(e1x, e1z) || 1, l2 = Math.hypot(e2x, e2z) || 1;
    const nx0 = e1z / l1 + e2z / l2;
    const nz0 = -e1x / l1 - e2x / l2;
    const ln = Math.hypot(nx0, nz0) || 1;
    sideNormal.push([nx0 / ln, nz0 / ln]);
  }
  const sideF = positions.length / 3;
  for (let i = 0; i < n; i += 1) {
    const [x, z] = outline[i]!, [nx, nz] = sideNormal[i]!;
    positions.push(x, slabF, z);
    normals.push(nx, 0, nz);
  }
  const sideB = positions.length / 3;
  for (let i = 0; i < n; i += 1) {
    const [x, z] = outline[i]!, [nx, nz] = sideNormal[i]!;
    positions.push(x, slabB, z);
    normals.push(nx, 0, nz);
  }
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    indices.push(sideF + i, sideB + i, sideB + j);
    indices.push(sideF + i, sideB + j, sideF + j);
  }
  const capF = positions.length / 3;
  positions.push(0, slabF, 0);
  normals.push(0, -1, 0);
  for (let i = 0; i < n; i += 1) {
    const [x, z] = outline[i]!;
    positions.push(x, slabF, z);
    normals.push(0, -1, 0);
  }
  const capB = positions.length / 3;
  positions.push(0, slabB, 0);
  normals.push(0, 1, 0);
  for (let i = 0; i < n; i += 1) {
    const [x, z] = outline[i]!;
    positions.push(x, slabB, z);
    normals.push(0, 1, 0);
  }
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    indices.push(capF, capF + 1 + i, capF + 1 + j);
    indices.push(capB, capB + 1 + j, capB + 1 + i);
  }

  // ---- solid round lenses standing proud of the slab's front face.
  const yF = -(depth * 0.5 + LENS_PROUD * k);
  const yB = -(depth * 0.5 - 0.03 * k);
  const R = radius * 1.05;
  const N = 12;
  for (let i = 0; i < count; i += 1) {
    const frac = count === 1 ? 0.5 : i / (count - 1);
    const cx = -span + 2 * span * frac;
    const base = positions.length / 3;
    // Side walls: front ring then back ring, radial normals for smooth round sides.
    for (let ring = 0; ring < 2; ring += 1) {
      const y = ring === 0 ? yF : yB;
      for (let j = 0; j < N; j += 1) {
        const a = (j / N) * Math.PI * 2;
        const c = Math.cos(a), s = Math.sin(a);
        positions.push(cx + c * R, y, s * R);
        normals.push(c, 0, s);
      }
    }
    const frontSide = base;
    const backSide = base + N;
    // Front cap (toward the viewer, local -away) and back cap (+away), flat normals.
    const frontCap = positions.length / 3;
    positions.push(cx, yF, 0);
    normals.push(0, -1, 0);
    for (let j = 0; j < N; j += 1) {
      const a = (j / N) * Math.PI * 2;
      positions.push(cx + Math.cos(a) * R, yF, Math.sin(a) * R);
      normals.push(0, -1, 0);
    }
    const backCap = positions.length / 3;
    positions.push(cx, yB, 0);
    normals.push(0, 1, 0);
    for (let j = 0; j < N; j += 1) {
      const a = (j / N) * Math.PI * 2;
      positions.push(cx + Math.cos(a) * R, yB, Math.sin(a) * R);
      normals.push(0, 1, 0);
    }
    for (let j = 0; j < N; j += 1) {
      const jn = (j + 1) % N;
      // Side quad, wound outward from the light of the cylinder.
      indices.push(frontSide + j, backSide + j, backSide + jn);
      indices.push(frontSide + j, backSide + jn, frontSide + jn);
      // Front cap (normal -away) and back cap (normal +away).
      indices.push(frontCap, frontCap + 1 + j, frontCap + 1 + jn);
      indices.push(backCap, backCap + 1 + jn, backCap + 1 + j);
    }
  }
  return { geometry: { kind: 'custom', positions, indices, normals }, depth };
}

const ROUND_BOX = `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}`;

/**
 * Horizontal start-gantry housing: a beveled steel beam held by end brackets, top and bottom trim rails, and one
 * recessed round socket per lamp. Each socket rim catches primary light as that lamp snaps on, then all go dark
 * together at the cut. `p_clearAt` starts a clean shrink/fade closure once the snow burst is underway.
 * c0 = secondary steel body, c1 = primary lit rail & socket rim, c2 = accent end brackets & lower rail.
 */
export const startGantry = defineShape({
  name: 'race-start-gantry',
  about: 'Horizontal steel start-gantry bar with end brackets, trim rails and a row of round lamp sockets.',
  thin: '',
  params: {
    count: 5,
    first: 0.06,
    step: 0.18,
    cut: 1.18,
    span: 1.1,
    radius: 0.16,
    solid: 0,
    clearAt: 0.74,
  },
  glsl: `${ROUND_BOX}
vec4 shape(vec2 uv) {
  float hsY = max(SIZE.y, 0.02);
  float envIn = smoothstep(0.0, 0.08, T);
  float envOut = 1.0 - smoothstep(p_clearAt, 1.0, U);
  float env = envIn * envOut;
  float solidify = p_solid > 0.5 ? 1.0 : 0.0;
  float scl = solidify > 0.5 ? (0.14 + 0.86 * env) : 1.0;
  vec2 uvs = uv / max(scl, 0.05);
  vec2 q = uvs * SIZE;
  vec2 hs = SIZE;
  float bx = hs.x * 0.888;
  float by = hs.y * 0.84;

  float bodyD = sdRoundBox(q, vec2(bx, by), by * 0.30);
  float bracketD = sdRoundBox(vec2(abs(q.x) - hs.x * 0.925, q.y), vec2(hs.x * 0.055, hs.y * 0.90), hs.y * 0.18);
  float frameD = min(bodyD, bracketD);
  float railD = sdRoundBox(vec2(q.x, abs(q.y) - by * 0.86), vec2(bx * 0.985, by * 0.075), by * 0.05);

  // Steel body: lighter top bevel, darker underside.
  float bevel = 1.0 - smoothstep(-by * 0.95, by * 0.95, q.y);
  vec3 col = mix(c0 * 0.50, c0 * 0.92, bevel);

  // End brackets in accent, each with a small primary bolt stud.
  float brMask = 1.0 - smoothstep(-hsY * 0.012, hsY * 0.012, bracketD);
  col = mix(col, mix(c2 * 0.74, c2, bevel), brMask);
  float boltD = length(vec2(abs(q.x) - hs.x * 0.925, q.y)) - hs.y * 0.16;
  col = mix(col, c1, (1.0 - smoothstep(-hsY * 0.010, hsY * 0.010, boltD)) * 0.7);

  // Top rail in primary, bottom rail in accent.
  float railMask = 1.0 - smoothstep(-hsY * 0.012, hsY * 0.012, railD);
  col = mix(col, q.y > 0.0 ? c1 : c2, railMask * 0.86);

  // Recessed sockets and their rim rings, lit in sequence until the shared cut time.
  float n = clamp(floor(p_count + 0.5), 3.0, 7.0);
  float socketR = p_radius * 1.13;
  float wellMask = 0.0;
  float rimMask = 0.0;
  float rimGlow = 0.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float used = step(fi + 0.5, n);
    float frac = fi / max(n - 1.0, 1.0);
    vec2 cc = vec2(mix(-p_span, p_span, frac), 0.0);
    float d = length(q - cc);
    float well = (1.0 - smoothstep(socketR - hsY * 0.012, socketR + hsY * 0.012, d)) * used;
    wellMask = max(wellMask, well);
    float rim = (1.0 - smoothstep(socketR * 0.20, socketR * 0.30, abs(d - socketR * 1.06))) * used;
    rimMask = max(rimMask, rim);
    float litAt = p_first + fi * p_step;
    float lit = smoothstep(litAt - 0.010, litAt + 0.030, T) * (1.0 - smoothstep(p_cut - 0.012, p_cut, T)) * used;
    rimGlow = max(rimGlow, rim * lit);
  }
  col = mix(col, c0 * 0.16, wellMask * 0.95);
  col = mix(col, c0 * 0.50, rimMask * (1.0 - rimGlow) * 0.8);
  col = mix(col, c1, clamp(rimGlow * 0.95, 0.0, 1.0));

  float inkD = frameD / hsY;
  if (solidify > 0.5) {
    float cut = step(0.14, env);
    return vec4(inked(col, inkD), fillw(frameD / hsY, 0.55) * cut);
  }

  float quadSafe = (1.0 - smoothstep(0.86, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.86, 1.0, abs(uv.y)));
  float cov = fillw(frameD / hsY, 0.55) * env * quadSafe;
  return vec4(inked(col, inkD), clamp(cov, 0.0, 0.98));
}`,
});

/**
 * A horizontal row of round start lamps. Each lamp snaps on at its count-up time with a brief ignition pop, stays
 * lit with a hot core, lens disc, halo and thin horizontal flare, and all go dark together at `p_cut` (a hard cut
 * in flat themes, a crisp 10 ms snap in soft ones).
 * c0 = primary lens, c1 = core hot centre & glint, c2 = accent halo & flare.
 */
export const startLampRow = defineShape({
  name: 'race-start-lamp-row',
  about: 'A row of round start lamps that snap on one by one, bloom with a lens flare, and cut out together.',
  thin: '',
  params: {
    count: 5,
    first: 0.06,
    step: 0.18,
    cut: 1.18,
    span: 1.1,
    radius: 0.16,
    glow: 1,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float hsY = max(SIZE.y, 0.02);
  float n = clamp(floor(p_count + 0.5), 3.0, 7.0);
  float spacing = n > 1.0 ? 2.0 * p_span / (n - 1.0) : 10.0;
  float r = p_radius;
  float g = clamp(p_glow, 0.4, 2.0);
  float flatTheme = p_solid > 0.5 ? 1.0 : 0.0;
  float quadSafe = (1.0 - smoothstep(0.80, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.80, 1.0, abs(uv.y)));
  vec2 q = uv * SIZE;

  vec3 col = vec3(0.0);
  float alpha = 0.0;
  float inkD = 1e3;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float used = step(fi + 0.5, n);
    float frac = fi / max(n - 1.0, 1.0);
    vec2 cc = vec2(mix(-p_span, p_span, frac), 0.0);
    vec2 dv = q - cc;
    float d = length(dv);
    float litAt = p_first + fi * p_step;
    float age = T - litAt;
    float pop = exp(-max(age, 0.0) / 0.085) * step(0.0, age);
    float litFlat = step(litAt - 0.0005, T) * (1.0 - step(p_cut - 0.0005, T)) * used;
    float litSoft = smoothstep(litAt - 0.004, litAt + 0.018, T) * (1.0 - smoothstep(p_cut - 0.010, p_cut, T)) * used;
    if (flatTheme > 0.5) {
      float rHalo = min(r * (1.16 + 0.36 * g) * (1.0 + 0.45 * pop), spacing * 0.46);
      float aL = fillw((d - rHalo) / hsY, 0.35) * litFlat;
      float mLens = fillw((d - r) / hsY, 0.28) * litFlat;
      float mCore = fillw((d - r * (0.46 + 0.08 * pop)) / hsY, 0.18) * litFlat;
      float specD = length(dv - vec2(-0.32, 0.34) * r) - 0.20 * r;
      float mSpec = fillw(specD / hsY, 0.12) * mLens;
      vec3 cL = mix(c2, c0, mLens);
      cL = mix(cL, c1, clamp(mCore * 0.92 + mSpec, 0.0, 1.0));
      float aNew = aL + alpha * (1.0 - aL);
      col = (cL * aL + col * alpha * (1.0 - aL)) / max(aNew, 1e-4);
      alpha = aNew;
      inkD = min(inkD, mix(1e3, (d - rHalo) / hsY, step(0.5, litFlat)));
    } else {
      float lens = (1.0 - smoothstep(r - 0.018, r + 0.012, d)) * litSoft;
      float core = exp(-pow(d / max(r * 0.52, 0.04), 2.0)) * (1.0 + 0.55 * pop) * litSoft;
      float haloR = max(r * (1.35 + 0.75 * g) * (1.0 + 0.35 * pop), 0.05);
      float haloA = exp(-pow(d / haloR, 2.0)) * (0.55 + 0.22 * g) * (1.0 + 0.65 * pop) * litSoft;
      float streak = exp(-abs(dv.y) / max(r * 0.22, 0.02))
        * exp(-abs(dv.x) / max(r * (1.55 + 0.65 * g), 0.08))
        * 0.42 * (0.75 + 0.35 * pop) * litSoft;
      vec3 cL = mix(c2, c0, clamp(lens * 0.85 + haloA * 0.42, 0.0, 1.0));
      cL = mix(cL, c1, clamp(core * 0.85 + pop * 0.35 + streak * 0.5, 0.0, 1.0));
      float aL = clamp(lens * 0.92 + haloA * 0.78 + streak, 0.0, 0.98);
      float aNew = aL + alpha * (1.0 - aL);
      col = (cL * aL + col * alpha * (1.0 - aL)) / max(aNew, 1e-4);
      alpha = aNew;
      inkD = min(inkD, mix(1e3, (d - r) / hsY, step(0.002, litSoft)));
    }
  }
  if (alpha <= 0.0001) return vec4(0.0);
  if (flatTheme > 0.5) return vec4(inked(col, inkD), alpha);
  return vec4(inked(col, inkD), clamp(alpha * quadSafe, 0.0, 0.98));
}`,
});

/**
 * The coloured light wash of the lamps on the packed snow below the gantry. It builds as the lamps count up and
 * snaps off together with them at the cut. Flat themes draw crisp concentric snow-light bands; soft themes draw a
 * soft exponential pool with crust ripples.
 * c0 = primary glow, c1 = accent snow-crust ripples, c2 = secondary outer penumbra.
 */
export const snowGlowPool = defineShape({
  name: 'race-start-snow-glow',
  about: 'A pool of lamp light across packed snow under the start bar that builds with the count-up and snaps off at the cut.',
  thin: '',
  params: {
    first: 0.06,
    span: 0.78,
    cut: 1.18,
    glow: 1,
    phase: 0,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float g = clamp(p_glow, 0.4, 2.0);
  float litFrac = clamp((T - p_first) / max(p_span, 0.01), 0.0, 1.0);
  float appear = smoothstep(0.0, 0.08, T);
  float offSoft = 1.0 - smoothstep(p_cut - 0.018, p_cut, T);
  float offFlat = 1.0 - step(p_cut - 0.002, T);
  float strength = appear * (0.22 + 0.78 * litFrac);
  float ridge = 0.5 + 0.5 * cos(uv.y * 9.5 + sin(uv.x * 3.4 + p_phase) * 0.8 + p_phase * 0.6);
  float er = length(uv);

  if (p_solid > 0.5) {
    float env = strength * offFlat;
    float cut = step(0.16, env);
    float outerR = 0.90 * (0.55 + 0.45 * env);
    float midR = 0.66 * (0.55 + 0.45 * env);
    float innerR = 0.38 * (0.55 + 0.45 * env);
    float mOut = fillw(er - outerR, 0.45) * cut;
    float mMid = fillw(er - midR, 0.35) * cut;
    float mIn = fillw(er - innerR, 0.28) * cut;
    float mRidge = step(0.72, ridge) * mMid * (1.0 - mIn * 0.4);
    vec3 col = mix(c2, c0, mMid);
    col = mix(col, c1, clamp(max(mIn, mRidge * 0.85), 0.0, 1.0));
    return vec4(inked(col, (er - outerR) * 1.25), mOut);
  }

  float quadSafe = (1.0 - smoothstep(0.82, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.82, 1.0, abs(uv.y)));
  float pool = exp(-er * er * (2.5 / (0.70 + 0.30 * g)));
  float core = exp(-er * er * 6.5);
  float ridges = smoothstep(0.56, 0.94, ridge) * (1.0 - smoothstep(0.25, 0.88, er));
  float a = clamp((pool * 0.84 + ridges * 0.13) * strength * offSoft * quadSafe, 0.0, 0.94);
  vec3 col = mix(c2, c0, clamp(pool * 1.25, 0.0, 1.0));
  col = mix(col, c1, clamp(core * 0.68 + ridges * 0.38, 0.0, 1.0));
  return vec4(col, a);
}`,
});
