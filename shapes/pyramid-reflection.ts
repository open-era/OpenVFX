import { defineShape } from '../core/define.ts';

// A still reflecting pool on the ground plane: pass 0 the water body and shore fringe, pass 1 the mirrored
// pyramid silhouette broken up by travelling ripples, pass 2 the bright ripple crests, pass 3 the stone quay
// the pyramid stands on. World units along q: x right, y distance toward the viewer from the waterline.
export const pyramidWater = defineShape({
  name: 'pyramid-water',
  about: 'A reflecting pool whose ripples bend, slice and break up a mirrored pyramid silhouette.',
  params: {
    pass: 0, waveAmp: 0.16, waveFreq: 5, direction: 0.12, reflectStrength: 0.82, rippleSource: 0.32,
    ringReach: 0.82, glitter: 0.65, foamFringe: 0.55, courses: 5, cycles: 2,
    baseY: 0.16, apex: 2.02, baseW: 1.03, keep: 1,
  },
  glsl: `const float TAU = 6.2831853;

// Signed distance (world units, negative inside) to the rounded basin of the pool.
float basin(vec2 q) {
  vec2 p = vec2(q.x / SIZE.x, (q.y - SIZE.y) / (SIZE.y * 0.97));
  float e = pow(abs(p.x) / 0.945, 2.7) + pow(abs(p.y) / 0.97, 2.7);
  float sd = (pow(e, 1.0 / 2.7) - 1.0) * min(SIZE.x, SIZE.y);
  float a = atan(p.y, p.x + 0.0001);
  float w = 0.035 * sin(a * 5.0 + SEED * 6.0) + 0.020 * sin(a * 9.0 - SEED * 4.0);
  sd += w * smoothstep(0.0, 0.25, q.y);
  return sd;
}

vec4 shape(vec2 uv) {
  if (p_keep < 0.02) return vec4(0.0);
  float keep = max(p_keep, 0.02);
  float unit = 0.5 * (SIZE.x + SIZE.y);

  if (p_pass > 2.5) {
    // Stone quay: rounded ledge with a sunlit top face and a shaded front face.
    vec2 u = uv / keep;
    vec2 e = abs(u) - vec2(0.78, 0.62);
    float d = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - 0.12;
    float split = smoothstep(-0.30, 0.08, u.y);
    vec3 top = mix(c0, c2, 0.28 + 0.22 * u.y);
    vec3 front = mix(c1, c0, 0.14) * 0.82;
    vec3 col = mix(front, top, split);
    float seamX = abs(fract(u.x * 5.5 + 0.25) - 0.5);
    float seam = 1.0 - smoothstep(0.03, 0.07, seamX);
    col = mix(col, col * 0.72, seam * 0.8);
    col = mix(col, c2, (1.0 - smoothstep(0.0, 0.09, abs(d + 0.07))) * 0.30);
    return vec4(inked(col, d), fillw(d, 0.22));
  }

  // Pool coordinates in world units, shrunk toward the waterline while the scene closes.
  vec2 q = vec2(uv.x * SIZE.x, (1.0 - uv.y) * SIZE.y) / keep;
  float shore = basin(q);

  float dir = p_direction;
  float kRow = p_waveFreq * 3.14159265 / SIZE.y;
  float rowPhase = (q.y * cos(dir) + q.x * sin(dir)) * kRow - U * TAU * p_cycles + SEED * TAU;
  float row = sin(rowPhase);
  vec2 src = vec2(p_rippleSource * SIZE.x * 0.75, SIZE.y * 0.90);
  vec2 rd = q - src;
  float ringD = length(rd * vec2(1.0, 1.08));
  float reach = p_ringReach * SIZE.x;
  float ringEnv = smoothstep(reach, reach * 0.5, ringD) * smoothstep(0.0, 0.16, ringD);
  float ringPhase = ringD * 7.5 - U * TAU * (p_cycles + 1.0) + SEED * 3.1;
  float ring = sin(ringPhase) * ringEnv;
  float h = 0.55 * row + 0.80 * ring;

  if (p_pass < 0.5) {
    // Water body: deep at the far bank, lighter toward the near edge, with wavelet sheen.
    float near = clamp(q.y / (2.0 * SIZE.y), 0.0, 1.0);
    float broad = vnoise(q * vec2(1.3, 1.7) + vec2(SEED * 7.0, SEED * 2.0));
    vec3 body = mix(c1, c0, 0.05 + 0.38 * smoothstep(0.05, 0.95, near));
    body = mix(body, c2, 0.05 * smoothstep(0.35, 0.95, near));
    float crest = smoothstep(0.15, 0.95, h);
    float trough = (1.0 - smoothstep(-0.95, -0.15, h));
    body = mix(body, mix(c0, c2, 0.30), 0.16 * crest);
    body *= (1.0 - 0.18 * trough) * (0.72 + 0.22 * broad);
    // Foam fringe just inside the shore, broken into wisps.
    float wF = 0.035 + 0.060 * p_foamFringe;
    float breaks = vnoise(vec2(q.x * 2.6 + SEED * 5.0, q.y * 2.8 + SEED * 3.0));
    float foamD = max(shore + 0.035 + wF, -shore - 0.035);
    foamD = max(foamD, (0.42 - breaks) * 0.10);
    vec3 col = inked(body, shore / unit);
    col = mix(col, mix(c0, c2, 0.35), fillw(foamD / unit, 0.14) * (0.34 + 0.40 * p_foamFringe));
    return vec4(col, fillw(shore / unit, 0.18));
  }

  if (p_pass < 1.5) {
    // Mirrored pyramid silhouette: a downward triangle shifted and sliced by the ripples.
    float amp = p_waveAmp;
    float ty0 = clamp((q.y - p_baseY) / max(p_apex - p_baseY, 0.001), 0.0, 1.0);
    float bx = amp * (row * 0.45 + ring * 0.55 + 0.15 * sin(rowPhase * 2.0 + 1.7 * sin(ringPhase * 0.5 + SEED))) * (1.0 - 0.50 * ty0);
    float by = amp * 0.22 * cos(rowPhase + ringPhase * 0.5 + SEED * 1.3);
    vec2 qr = vec2(q.x - bx, q.y - by);
    float baseY = p_baseY;
    float apexY = p_apex;
    float spanY = max(apexY - baseY, 0.001);
    float ty = clamp((qr.y - baseY) / spanY, 0.0, 1.0);
    float halfW = p_baseW * (1.0 - ty);
    float triD = max(abs(qr.x) - halfW, max(baseY - qr.y, qr.y - apexY)) * 0.86;
    float cut = 0.80 * row + 0.65 * ring + 0.20 * sin(rowPhase * 1.7 + q.x * 2.1 + SEED * 5.0);
    float gapThr = mix(0.20, 1.15, p_reflectStrength);
    float gapD = (cut - gapThr) * 0.20;
    float d = max(triD, gapD);
    d = max(d, shore + 0.10);
    float dNorm = d / unit;

    float rightFace = step(0.0, qr.x);
    vec3 lit = mix(c0, c2, 0.06 + 0.16 * (1.0 - ty));
    vec3 shade = mix(c0, c1, 0.10) * (0.62 + 0.06 * (1.0 - ty));
    vec3 col = mix(lit, shade, rightFace);
    // Stone courses across the mirrored faces.
    float cy = qr.y * p_courses / 2.1;
    float fT = abs(fract(cy + 0.5) - 0.5);
    float mortar = 1.0 - smoothstep(0.04, 0.095, fT);
    col = mix(col, c2, mortar * 0.20);
    col = mix(col, mix(c0, c1, 0.40), 0.06 * ty);
    return vec4(inked(col, dNorm), fillw(dNorm, 0.22));
  }

  // Ripple crests: bright broken lines riding the rows and the rings from the source.
  float rowA = rowPhase / TAU - 0.25;
  float rowP = (fract(rowA + 0.5) - 0.5) * TAU;
  float dRow = abs(rowP) / max(kRow, 0.001);
  float nRow = vnoise(vec2(q.x * 1.9 + SEED * 11.0, sin(rowPhase) * 0.7 + 2.3));
  float nRow2 = vnoise(vec2(q.x * 5.3 - SEED * 5.0, cos(rowPhase) * 0.8 + 4.1));
  float bandRow = (0.028 + 0.020 * p_glitter) * (0.45 + 0.65 * nRow) + 0.012 * p_glitter * smoothstep(0.60, 0.92, nRow2);
  float rowLine = max(dRow - bandRow, (0.52 - max(nRow, nRow2 * 0.95)) * 0.20);

  float ringA = ringPhase / TAU - 0.25;
  float ringP = (fract(ringA + 0.5) - 0.5) * TAU;
  float dRing = abs(ringP) / 7.5;
  float nRing = vnoise(vec2(atan(rd.y, rd.x + 0.0001) * 2.2 + SEED * 6.0, ringD * 2.0));
  float bandRing = (0.026 + 0.018 * p_glitter) * (0.45 + 0.60 * nRing) * smoothstep(reach, reach * 0.30, ringD);
  float ringLine = max(dRing - bandRing, (ringD - reach * 0.82) * 0.7);
  ringLine = max(ringLine, (0.42 - nRing) * 0.16);

  float dWorld = min(rowLine, ringLine);
  dWorld = max(dWorld, shore + 0.10);
  float dLine = dWorld / unit;
  float a = fillw(dLine, 0.35);
  if (EDGE > 0.2) a = max(a, EDGE * 0.26 * halo(max(dLine, 0.0), 0.085));
  vec3 col = mix(c1, c0, clamp(1.0 - 2.6 * max(dLine, 0.0) * unit / 0.045, 0.0, 1.0));
  col = mix(col, c2, 0.18 * smoothstep(0.55, 0.95, nRow2));
  return vec4(col, a);
}`,
});

// The standing stone pyramid that the pool mirrors: sunlit left face, shaded right face, courses and capstone.
export const pyramidStone = defineShape({
  name: 'pyramid-stone',
  about: 'A sunlit stone pyramid with two faces, horizontal courses and a bright capstone.',
  params: { courses: 5, keep: 1 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_keep < 0.02) return vec4(0.0);
  float keep = max(p_keep, 0.02);
  // Shrink toward the centre of the base while the scene closes; the triangle sits inside the quad with a margin.
  vec2 s = vec2(uv.x, uv.y + 0.90) / keep;
  float ty = s.y / 1.80;
  float halfW = 0.88 * (1.0 - ty);
  float d = max(abs(s.x) - halfW, max(s.y - 1.80, -s.y)) * keep;
  float t = clamp(ty, 0.0, 1.0);
  float ridge = 1.0 - smoothstep(0.0, 0.065, abs(s.x) * keep);
  float litArg = clamp(0.10 + 0.34 * t + 0.16 * (1.0 - abs(s.x) / max(halfW, 0.001)), 0.0, 1.0);
  vec3 lit = mix(c0, c2, litArg);
  vec3 shade = mix(c1, c0, 0.14) * (0.78 + 0.16 * t);
  vec3 col = mix(lit, shade, step(0.0, s.x));
  float cy = t * p_courses;
  float fT = abs(fract(cy + 0.5) - 0.5);
  float mortar = 1.0 - smoothstep(0.035, 0.085, fT);
  col = mix(col, mix(c2, c0, 0.35), mortar * 0.32);
  col = mix(col, c2, 0.42 * ridge);
  col = mix(col, c2, 0.55 * smoothstep(0.86, 0.99, t));
  return vec4(inked(col, d), fillw(d, 0.16));
}`,
});
