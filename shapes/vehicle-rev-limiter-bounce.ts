// Shapes for vehicle.rev-limiter-bounce: a short bevel-cut steel exhaust pipe with heat-blued collar,
// a stuttering supersonic exhaust flame jet with Mach shock diamonds, and oval exhaust pressure rings.
// Every animated term reads U (0..1) periodically so loops close seamlessly without jumps.
import { defineShape } from '../core/define.ts';

const REV_GLSL = `
float revRBoxSd(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 revOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
// Computes the current stutter burst envelope vec3(lengthFactor, heatFactor, burstPhase) over U (0..1).
// Fires p_bursts bursts in a tight cadence; each successive burst is shorter and paler than the last.
vec3 revStutter(float u, float bursts, float rate) {
  float n = clamp(floor(bursts + 0.5), 2.0, 5.0);
  // Active stutter train spans across the loop; higher rate sharpens the fuel-cut gaps between bursts.
  float slot = 1.0 / n;
  float idx = floor(u / max(slot, 1e-4));
  float local = clamp((u - idx * slot) / max(slot, 1e-4), 0.0, 1.0);
  // Sharpness of each fuel-cut burst controlled by stutterRate (0.65..1.5).
  float duty = clamp(1.05 - 0.32 * clamp(rate, 0.55, 1.6), 0.48, 0.92);
  float env = smoothstep(0.0, 0.1, local) * smoothstep(duty, duty * 0.25, local);
  // Each subsequent burst in the train is progressively shorter and paler than the one before.
  float decay = 1.0 - (idx / max(n, 1.0)) * 0.44;
  float lenF = 0.32 + 0.68 * env * decay;
  float heatF = 0.36 + 0.64 * env * decay;
  return vec3(lenF, heatF, local);
}`;

/**
 * Short bevel-cut steel exhaust tailpipe pointing along +x, with heat-blued collar weld ring
 * and a superheated glowing bore mouth.
 * c0: brushed steel barrel (secondary), c1: upper metallic highlight & hot bore lip (primary), c2: heat-blued titanium tip collar (accent).
 */
export const revExhaustPipe = defineShape({
  name: 'rev-exhaust-pipe',
  about: 'A short steel race exhaust tailpipe pointing +x with a heat-blued tip collar and glowing bore.',
  params: {
    /** Number of limiter bursts per cycle (2..5) for bore heat pulsing. */
    bursts: 3,
    /** Stutter cadence tightness (0.65..1.5). */
    rate: 1,
    /** 1 for flat themes (fx.look.solid > 0); 0 for soft themes. */
    solid: 0,
  },
  glsl: `${REV_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float edgeFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  vec3 st = revStutter(U, p_bursts, p_rate);
  float heat = st.y;

  // Main cylindrical steel pipe barrel (x in [-0.7, +0.46], y in [-0.3, +0.3]) with bevelled outlet tip.
  float bevelX = 0.46 - uv.y * 0.12;
  float dBarrel = max(revRBoxSd(uv - vec2(-0.12, 0.0), vec2(0.58, 0.29), 0.04), uv.x - bevelX);
  // Flared mounting flange ring on the left end.
  float dFlange = revRBoxSd(uv - vec2(-0.62, 0.0), vec2(0.08, 0.36), 0.03);
  float dPipe = min(dBarrel, dFlange);

  // Heat-blued titanium tip collar band near the outlet mouth.
  float dTipBand = max(dBarrel, abs(uv.x - (bevelX - 0.14)) - 0.12);
  // Elliptical foreshortened exhaust outlet bore opening at the right mouth.
  vec2 boreQ = vec2((uv.x - (bevelX - 0.04)) / 0.11, uv.y / 0.24);
  float dBore = (length(boreQ) - 1.0) * 0.14;
  float dBoreRim = abs(dBore) - max(0.02, 0.75 * PIXEL);

  // Cylindrical metallic reflection sheen along upper barrel.
  float sheen = smoothstep(-0.28, 0.2, uv.y) * (1.0 - smoothstep(0.06, 0.32, uv.y));

  float pipeFill = fill(dPipe);
  float tipFill = fillw(dTipBand, 0.08);
  float boreFill = fillw(dBore, 0.08);
  float rimFill = fillw(dBoreRim, 0.06);
  float mouthHalo = (1.0 - S) * EDGE * 0.65 * halo(max(dBore, 0.0), 0.22) * heat * edgeFade;

  vec3 metalRgb = mix(c0 * 0.72, c1, sheen * 0.75);
  metalRgb = mix(metalRgb, c2, tipFill * 0.85);
  metalRgb = mix(metalRgb, mix(c1, c2, 0.4), rimFill * 0.9);
  vec3 boreRgb = mix(c2, c1 * 1.25, heat);
  metalRgb = mix(metalRgb, boreRgb, boreFill);

  vec4 softCol = vec4(c1, mouthHalo);
  softCol = revOver(vec4(metalRgb, pipeFill * 0.96), softCol);

  // Flat-theme crisp graphic steel muffler pipe with bold heat-blued collar & glowing outlet bore.
  vec3 flatRgb = mix(c0, c1, step(0.45, sheen) * 0.8);
  flatRgb = mix(flatRgb, c2, tipFill);
  flatRgb = mix(flatRgb, c1, max(rimFill, boreFill * step(0.42, heat)));
  vec4 flatCol = vec4(inked(flatRgb, dPipe), pipeFill);

  return mix(softCol, flatCol, S);
}`,
});

/**
 * Stuttering supersonic exhaust flame plume spitting along +x with Mach shock diamonds,
 * progressively shorter and paler on each limiter burst.
 * c0: blue-white outer flame sheath (primary), c1: incandescent white-hot inner core & Mach diamonds (core), c2: backfire fringe (accent).
 */
export const revLimiterFlame = defineShape({
  name: 'rev-limiter-flame',
  about: 'Stuttering supersonic exhaust flame jet pointing +x with Mach shock diamonds.',
  params: {
    /** Number of stuttering bursts per 2 s cycle (2..5). */
    bursts: 3,
    /** Stutter cadence tightness (0.65..1.5). */
    rate: 1,
    /** Width multiplier of the flame plume (0.5..1.8). */
    width: 1,
    /** Per-play flutter seed offset, 0..1. */
    phase: 0,
    /** 1 for flat themes; 0 for soft themes. */
    solid: 0,
  },
  thin: 'width',
  glsl: `${REV_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float edgeFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));

  float wParam = max(p_width, 0.0);
  if (wParam <= 0.01) return vec4(0.0);

  vec3 st = revStutter(U, p_bursts, p_rate);
  float lenF = st.x;
  float heat = st.y;

  // Flame originates at x = -0.82 (right inside exhaust mouth) and stretches right up to x = -0.82 + 1.56 * lenF.
  float jetSpan = max(1.54 * lenF, 0.14);
  float sx = (uv.x + 0.82) / jetSpan;
  if (sx < -0.15 || sx > 1.25) return vec4(0.0);

  // Fast subtle supersonic turbulence flutter along the plume (periodic in U!).
  float flutter = 0.045 * sin(sx * 14.0 - U * 6.2831853 * 6.0 + p_phase * 6.2831853) * sx;
  float wy = uv.y + flutter;

  // Sleek spear-cone supersonic exhaust profile: scales proportionally with lenF so short bursts stay crisp pointed tongues.
  float prop = 0.42 + 0.58 * lenF;
  float halfH = (0.12 + 0.14 * sin(clamp(sx, 0.0, 1.0) * 3.14159265)) * pow(max(1.0 - clamp(sx, 0.0, 1.0), 0.0), 0.55) * clamp(wParam, 0.0, 2.0) * prop;
  float flatWidthOk = step(0.08, wParam) * step(0.75 * px, max(halfH, 0.001));
  halfH = max(halfH, 0.85 * PIXEL * S * flatWidthOk);
  float inX = smoothstep(-0.04, 0.06, sx) * (1.0 - smoothstep(0.9, 1.04, sx));
  float dFlame = (abs(wy) - halfH) * inX + (1.0 - inX) * 0.25;

  // Mach shock diamonds pulsing along the supersonic jet axis (3 bright diamond nodes).
  float dMach = 10.0;
  for (int i = 0; i < 3; i++) {
    float mx = 0.22 + float(i) * 0.26;
    vec2 dp = vec2((sx - mx) * 2.2, wy / max(halfH * 0.65, 0.03));
    float dDia = (abs(dp.x) + abs(dp.y) - 0.55) * 0.12;
    dMach = min(dMach, dDia);
  }
  float machA = fillw(dMach, 0.08) * step(0.04, sx) * step(sx, 0.92);

  // Soft-theme luminous afterburner jet: accent backfire fringe + primary blue-white sheath + core Mach diamonds.
  float outerA = max(fillw(dFlame, 0.08), EDGE * 0.68 * halo(max(dFlame, 0.0), 0.09 * clamp(wParam, 0.0, 1.8) + 0.035)) * smoothstep(0.0, 0.15, wParam) * edgeFade;
  float innerCore = fillw(abs(wy) - halfH * 0.45, 0.08) * inX;
  vec3 softRgb = mix(c2, c0, (1.0 - smoothstep(0.2, 0.95, sx)) * 0.75 + 0.2);
  // Each later burst becomes slightly paler toward c1 while keeping vivid role presence.
  softRgb = mix(softRgb, c1, clamp(max(innerCore * 0.72, machA * 0.92) + (1.0 - heat) * 0.22, 0.0, 0.96));

  vec4 softCol = vec4(softRgb, clamp(outerA * (0.58 + 0.42 * heat), 0.0, 1.0));

  // Flat-theme razor-crisp comic/pixel exhaust flame spear with accent fringe and hot core diamonds.
  float flatOn = flatWidthOk * step(0.01, sx) * step(sx, 0.98);
  float flatOuter = fillw(abs(wy) - halfH, 0.06) * flatOn;
  float flatMid = fillw(abs(wy) - halfH * 0.68, 0.06) * flatOn;
  float flatCore = max(fillw(abs(wy) - halfH * 0.34, 0.06) * flatOn, machA * flatOn);
  vec3 flatRgb = mix(c2, c0, flatMid);
  flatRgb = mix(flatRgb, c1, flatCore);
  vec4 flatCol = vec4(inked(flatRgb, (abs(wy) - halfH) * 1.4), flatOuter);

  return mix(softCol, flatCol, S);
}`,
});

/**
 * Foreshortened vertical oval exhaust pressure rings popping out of the tailpipe on each limiter cut.
 * c0: primary pressure ring, c1: core bright front rim, c2: accent trailing wake.
 */
export const revShockRings = defineShape({
  name: 'rev-shock-rings',
  about: 'Oval exhaust pressure shock rings racing along +x with each rev-limiter fuel cut.',
  params: {
    /** Number of stuttering bursts per cycle (2..5). */
    bursts: 3,
    /** Stutter cadence tightness (0.65..1.5). */
    rate: 1,
    /** Ring scale multiplier (0.25..1.8). */
    size: 1,
    /** 1 for flat themes; 0 for soft themes. */
    solid: 0,
  },
  thin: 'size',
  glsl: `${REV_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float edgeFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));

  vec3 st = revStutter(U, p_bursts, p_rate);
  float local = st.z;
  float heat = st.y;

  // Ring launches from x = -0.68 and races along +x across each burst slot, expanding as it travels.
  float invL = 1.0 - clamp(local, 0.0, 1.0);
  float travel = 1.0 - invL * invL;
  float rx = (0.09 + 0.12 * travel) * clamp(p_size, 0.25, 1.8);
  float ry = (0.26 + 0.38 * travel) * clamp(p_size, 0.25, 1.8);
  float cx = mix(-0.66, 0.58, travel);

  vec2 q = vec2((uv.x - cx) / max(rx, 1e-4), uv.y / max(ry, 1e-4));
  float dRing = abs(length(q) - 1.0) * min(rx, ry);
  float ringW = mix(0.036, 0.008, travel) * clamp(p_size, 0.4, 1.6);
  float env = smoothstep(0.0, 0.12, local) * (1.0 - smoothstep(0.25, 0.95, local));

  float softA = max(stroke(dRing, ringW), EDGE * 0.7 * halo(max(dRing, 0.0), ringW * 2.6 + 0.025)) * env * edgeFade;
  vec3 softRgb = mix(c2, c0, smoothstep(-0.04, 0.04, uv.x - cx));
  softRgb = mix(softRgb, c1, clamp(stroke(dRing, ringW * 0.45) * heat, 0.0, 1.0));

  float flatW = max(ringW * (1.0 - 0.6 * travel), 0.85 * PIXEL);
  float flatA = stroke(dRing, flatW) * step(0.75 * px, ringW * env) * step(0.05, env);
  vec3 flatRgb = mix(c0, c1, step(0.0, uv.x - cx) * 0.65);

  return mix(vec4(softRgb, softA), vec4(flatRgb, flatA), S);
}`,
});

function pipeMeshes() {
  const segs = 16;
  const bevel = (z: number) => 0.46 - z * 0.12;
  const make = () => ({ positions: [] as number[], normals: [] as number[], indices: [] as number[] });
  const push = (m: { positions: number[]; normals: number[]; indices: number[] }, x: number, y: number, z: number, nx: number, ny: number, nz: number): number => {
    const idx = m.positions.length / 3;
    const len = Math.hypot(nx, ny, nz) || 1;
    m.positions.push(x, y, z);
    m.normals.push(nx / len, ny / len, nz / len);
    return idx;
  };
  const quad = (m: { indices: number[] }, a: number, b: number, c: number, d: number, flip = false): void => {
    if (flip) m.indices.push(a, c, b, a, d, c);
    else m.indices.push(a, b, c, a, c, d);
  };
  const ring = (
    m: { positions: number[]; normals: number[]; indices: number[] },
    r0: number, r1: number,
    x0: (z: number) => number, x1: (z: number) => number,
    nMode: 'out' | 'in' | 'posX' | 'negX' | 'bevel',
  ): void => {
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const s0 = Math.sin(a0), c0 = Math.cos(a0);
      const s1 = Math.sin(a1), c1 = Math.cos(a1);
      const y00 = r0 * s0, z00 = r0 * c0, y01 = r0 * s1, z01 = r0 * c1;
      const y10 = r1 * s0, z10 = r1 * c0, y11 = r1 * s1, z11 = r1 * c1;
      const n0 = nMode === 'out' ? [0, s0, c0] : nMode === 'in' ? [0, -s0, -c0] : nMode === 'posX' ? [1, 0, 0] : nMode === 'negX' ? [-1, 0, 0] : [1, 0, 0.12];
      const n1 = nMode === 'out' ? [0, s1, c1] : nMode === 'in' ? [0, -s1, -c1] : n0;
      const i00 = push(m, x0(z00), y00, z00, n0[0]!, n0[1]!, n0[2]!);
      const i01 = push(m, x0(z01), y01, z01, n1[0]!, n1[1]!, n1[2]!);
      const i10 = push(m, x1(z10), y10, z10, n0[0]!, n0[1]!, n0[2]!);
      const i11 = push(m, x1(z11), y11, z11, n1[0]!, n1[1]!, n1[2]!);
      if (nMode === 'out') quad(m, i00, i10, i11, i01, false);
      else if (nMode === 'in') quad(m, i00, i10, i11, i01, true);
      else if (nMode === 'posX' || nMode === 'bevel') quad(m, i00, i01, i11, i10, false);
      else quad(m, i00, i01, i11, i10, true);
    }
  };
  const disc = (m: { positions: number[]; normals: number[]; indices: number[] }, x: number, r: number, posX: boolean): void => {
    const nx = posX ? 1 : -1;
    const c = push(m, x, 0, 0, nx, 0, 0);
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const i0 = push(m, x, r * Math.sin(a0), r * Math.cos(a0), nx, 0, 0);
      const i1 = push(m, x, r * Math.sin(a1), r * Math.cos(a1), nx, 0, 0);
      if (posX) m.indices.push(c, i1, i0);
      else m.indices.push(c, i0, i1);
    }
  };

  const flange = make();
  disc(flange, -0.7, 0.36, false);
  ring(flange, 0.36, 0.36, () => -0.7, () => -0.56, 'out');
  disc(flange, -0.56, 0.36, true);

  const barrel = make();
  disc(barrel, -0.56, 0.29, false);
  ring(barrel, 0.29, 0.29, () => -0.56, bevel, 'out');
  ring(barrel, 0.22, 0.29, bevel, bevel, 'bevel');
  ring(barrel, 0.22, 0.22, () => -0.44, bevel, 'in');
  disc(barrel, -0.44, 0.22, true);

  const collar = make();
  ring(collar, 0.318, 0.318, z => bevel(z) - 0.25, z => bevel(z) - 0.04, 'out');
  ring(collar, 0.29, 0.318, z => bevel(z) - 0.25, z => bevel(z) - 0.25, 'negX');
  ring(collar, 0.29, 0.318, z => bevel(z) - 0.04, z => bevel(z) - 0.04, 'posX');
  ring(collar, 0.29, 0.29, z => bevel(z) - 0.25, z => bevel(z) - 0.04, 'in');

  return {
    flange: { kind: 'custom' as const, positions: flange.positions, normals: flange.normals, indices: flange.indices },
    barrel: { kind: 'custom' as const, positions: barrel.positions, normals: barrel.normals, indices: barrel.indices },
    collar: { kind: 'custom' as const, positions: collar.positions, normals: collar.normals, indices: collar.indices },
  };
}

const PIPE_MESHES = pipeMeshes();
/** Flared steel mounting flange on the rear end of the exhaust pipe. */
export const revPipeFlangeMesh = PIPE_MESHES.flange;
/** Hollow bevel-cut steel exhaust barrel aligned along +x. */
export const revPipeBarrelMesh = PIPE_MESHES.barrel;
/** Raised heat-blued titanium collar ring wrapping around the bevelled outlet lip. */
export const revPipeCollarMesh = PIPE_MESHES.collar;
