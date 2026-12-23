// Custom shapes for tech.polygon-mesh-unfold: a sleek hollow blueprint calibration frame and a
// true 3D-projected six-face glass-tinted cuboid that unfolds along its glowing wireframe hinges
// into a flat cross net of six square panels and refolds closed.
import { defineShape } from '../core/define.ts';

/**
 * Sleek hollow geometric CAD calibration frame resting beneath the unfolding cuboid:
 * - c0 (`primary`): outer chamfered blueprint frame and subtle cardinal axis ticks
 * - c1 (`secondary`): inner registration ticks and recessed measurement ring
 * - c2 (`accent`): bright corner lock brackets pulsing when the net settles flat
 */
export const unfoldWorkGrid = defineShape({
  name: 'unfold-work-grid',
  about:
    'A hollow geometric blueprint calibration frame beneath the cuboid: c0 frame & axes, c1 inner ticks, c2 glowing corner registration brackets.',
  params: { open: 1, glow: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.02) return vec4(0.0);

  float edgeM = (1.0 - smoothstep(0.84, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.98, abs(uv.y)));
  float flatMode = step(EDGE, 0.2);

  // Clean hollow chamfered blueprint frame inside [-0.78, 0.78] (never a heavy solid slab blocking the cuboid!).
  float sc = 0.35 + 0.65 * op;
  vec2 q = abs(uv) - vec2(0.76 * sc, 0.72 * sc);
  float dBox = max(q.x, q.y);
  float dChamfer = (abs(uv.x) + abs(uv.y)) * 0.7071 - 0.96 * sc;
  float dOuter = max(dBox, dChamfer);

  float frameW = mix(0.050, 0.092, flatMode) * sc;
  float dFrame = abs(dOuter) - frameW * 0.5;

  // Inner concentric registration ring + 4 cardinal alignment ticks.
  float dInnerRing = abs(length(uv) - 0.44 * sc) - mix(0.020, 0.048, flatMode) * sc;
  float dTickX = max(abs(uv.y) - mix(0.022, 0.042, flatMode) * sc, abs(abs(uv.x) - 0.60 * sc) - 0.14 * sc);
  float dTickY = max(abs(uv.x) - mix(0.022, 0.042, flatMode) * sc, abs(abs(uv.y) - 0.56 * sc) - 0.14 * sc);

  float dAll = min(min(dFrame, dInnerRing), min(dTickX, dTickY));
  float mask = fillw(dAll, 0.24);

  // Corner lock brackets highlighted in c2 accent, inner ring in c1 secondary, main frame in c0 primary!
  float isCorner = step(0.38 * sc, abs(uv.x)) * step(0.36 * sc, abs(uv.y)) * step(dFrame, 0.02);
  float isInner = step(dInnerRing, dFrame);

  vec3 rgb = mix(c0 * 0.96, c1 * 0.92, isInner);
  rgb = mix(rgb, c2 * (1.06 + 0.25 * p_glow), clamp(isCorner + step(min(dTickX, dTickY), 0.015) * 0.5, 0.0, 1.0));
  // Keep ink outline crisp and thin on narrow calibration frame bands so flat-theme recolours stay vivid.
  rgb = inked(rgb, dAll * 2.2);

  float softGlow = halo(max(dAll, 0.0), 0.09) * 0.32 * p_glow * op * (1.0 - flatMode);
  if (mask < 0.01) rgb = mix(c0, c2, 0.6);

  float a = clamp(mask * (0.85 + 0.15 * flatMode) * op + softGlow, 0.0, 1.0);
  a = mix(a, step(0.5, mask) * step(0.18, op), flatMode);
  a *= mix(edgeM, step(0.5, edgeM), flatMode);
  return vec4(rgb, a);
}`,
});

/**
 * True 3D-projected six-face glass-tinted cuboid that unfolds along its wireframe hinges into a
 * flat cross net of six square panels, holds level with glowing fold seams, and refolds closed:
 * - c0 (`primary`): sunlit glass-tinted polygon panel faces
 * - c1 (`secondary`): shaded 3D angled panel faces and subtle diagonal mesh triangulation
 * - c2 (`accent`): bright glowing wireframe fold hinges, panel rims and specular facet glints
 */
export const cuboidCrossNet = defineShape({
  name: 'cuboid-cross-net',
  about:
    'A 3D-projected six-face cuboid unfolding along glowing hinges into a flat cross of square panels: c0 glass panels, c1 shaded facets, c2 lit hinge seams.',
  params: { open: 1, fold: 0.5, gap: 0.024, edgeGlow: 1, tilt: 0.55, yaw: 0.32 },
  glsl: `vec3 rotX3(vec3 v, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec3(v.x, c * v.y - s * v.z, s * v.y + c * v.z);
}

vec3 rotY3(vec3 v, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec3(c * v.x + s * v.z, v.y, -s * v.x + c * v.z);
}

vec3 camXform(vec3 v, float pitch, float yaw) {
  return rotX3(rotY3(v, yaw), pitch);
}

// Evaluates exact ray-plane intersection with one hinged square face of half-size halfP.
// Returns vec4(dist2D, tHit, localX, localY).
vec4 testFace(vec3 ro, vec3 rd, vec3 fc, vec3 fu, vec3 fv, vec3 fn, float halfP) {
  float denom = dot(rd, fn);
  if (abs(denom) < 0.03) return vec4(10.0, 100.0, 0.0, 0.0);
  float t = dot(fc - ro, fn) / denom;
  if (t <= 0.0) return vec4(10.0, 100.0, 0.0, 0.0);
  vec3 hp = ro + rd * t;
  vec3 rel = hp - fc;
  float lx = dot(rel, fu);
  float ly = dot(rel, fv);
  vec2 q = abs(vec2(lx, ly)) - vec2(halfP);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  return vec4(d, t, lx, ly);
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.02) return vec4(0.0);

  float edgeM = (1.0 - smoothstep(0.86, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.98, abs(uv.y)));
  float flatMode = step(EDGE, 0.2);

  float fold = clamp(p_fold, 0.0, 1.0);
  float gap = clamp(p_gap, 0.004, 0.065);
  float eGlow = clamp(p_edgeGlow, 0.25, 2.0);
  // Camera smoothly tilts steeper when folded as a 3D cuboid and levels gently as the flat cross opens.
  float pitch = clamp(p_tilt, 0.1, 1.0) * (0.42 + 0.58 * fold);
  float yaw = p_yaw * (0.24 + 0.76 * fold);

  // Generous square face half-size scaled by open; gap tightens smoothly as the cube seals shut!
  float a = 0.215 * (0.34 + 0.66 * op);
  float effGap = gap * (1.0 - 0.55 * fold);
  float halfP = max(a - effGap * (0.4 + 0.6 * op), 0.045);
  float theta = fold * 1.5707963; // 0 = flat cross net, PI/2 = closed 3D cuboid

  // Center the cross net vertically (base at y = +0.52*a when unfolded, shifting cleanly to 0 when folded into a cube).
  vec3 offset = vec3(0.0, mix(0.52 * a, 0.0, fold), -a * fold);

  // Camera ray with mild perspective for authentic 3D cuboid depth.
  vec3 ro = vec3(uv.x, uv.y, 4.0);
  vec3 rd = normalize(vec3(uv.x * 0.15, uv.y * 0.15, -1.0));
  vec3 lightDir = normalize(vec3(-0.48, 0.64, 0.84));

  float c1t = cos(theta);
  float s1t = sin(theta);
  float c2t = cos(2.0 * theta);
  float s2t = sin(2.0 * theta);
  float z0 = 0.0;
  float u1 = 1.0;
  vec3 axX = vec3(u1, z0, z0);
  vec3 axY = vec3(z0, u1, z0);
  vec3 axZ = vec3(z0, z0, u1);

  // Define all 6 faces in model space, then transform by camera rotation (zero loops!).
  // Face 0: Center Base
  vec3 f0u = camXform(axX, pitch, yaw);
  vec3 f0v = camXform(axY, pitch, yaw);
  vec3 f0n = camXform(axZ, pitch, yaw);
  vec3 f0c = camXform(offset, pitch, yaw);

  // Face 1: Left Wing (hinged at x = -a)
  vec3 u1m = vec3(c1t, z0, -s1t);
  vec3 v1m = axY;
  vec3 n1m = vec3(s1t, z0, c1t);
  vec3 c1m = offset - a * axX - a * u1m;
  vec3 f1u = camXform(u1m, pitch, yaw);
  vec3 f1v = camXform(v1m, pitch, yaw);
  vec3 f1n = camXform(n1m, pitch, yaw);
  vec3 f1c = camXform(c1m, pitch, yaw);

  // Face 2: Right Wing (hinged at x = +a)
  vec3 u2m = vec3(c1t, z0, s1t);
  vec3 v2m = axY;
  vec3 n2m = vec3(-s1t, z0, c1t);
  vec3 c2m = offset + a * axX + a * u2m;
  vec3 f2u = camXform(u2m, pitch, yaw);
  vec3 f2v = camXform(v2m, pitch, yaw);
  vec3 f2n = camXform(n2m, pitch, yaw);
  vec3 f2c = camXform(c2m, pitch, yaw);

  // Face 3: Top Wing (hinged at y = +a)
  vec3 u3m = axX;
  vec3 v3m = vec3(z0, c1t, s1t);
  vec3 n3m = vec3(z0, -s1t, c1t);
  vec3 c3m = offset + a * axY + a * v3m;
  vec3 f3u = camXform(u3m, pitch, yaw);
  vec3 f3v = camXform(v3m, pitch, yaw);
  vec3 f3n = camXform(n3m, pitch, yaw);
  vec3 f3c = camXform(c3m, pitch, yaw);

  // Face 4: Bottom Wing (hinged at y = -a)
  vec3 u4m = axX;
  vec3 v4m = vec3(z0, c1t, -s1t);
  vec3 n4m = vec3(z0, s1t, c1t);
  vec3 c4m = offset - a * axY - a * v4m;
  vec3 f4u = camXform(u4m, pitch, yaw);
  vec3 f4v = camXform(v4m, pitch, yaw);
  vec3 f4n = camXform(n4m, pitch, yaw);
  vec3 f4c = camXform(c4m, pitch, yaw);

  // Face 5: Top Lid (hinged at outer edge of Face 4, swings 2*theta to seal the cube top!)
  vec3 u5m = axX;
  vec3 v5m = vec3(z0, c2t, -s2t);
  vec3 n5m = vec3(z0, s2t, c2t);
  vec3 hinge5 = offset - a * axY - 2.0 * a * v4m;
  vec3 c5m = hinge5 - a * v5m;
  vec3 f5u = camXform(u5m, pitch, yaw);
  vec3 f5v = camXform(v5m, pitch, yaw);
  vec3 f5n = camXform(n5m, pitch, yaw);
  vec3 f5c = camXform(c5m, pitch, yaw);

  vec4 h0 = testFace(ro, rd, f0c, f0u, f0v, f0n, halfP);
  vec4 h1 = testFace(ro, rd, f1c, f1u, f1v, f1n, halfP);
  vec4 h2 = testFace(ro, rd, f2c, f2u, f2v, f2n, halfP);
  vec4 h3 = testFace(ro, rd, f3c, f3u, f3v, f3n, halfP);
  vec4 h4 = testFace(ro, rd, f4c, f4u, f4v, f4n, halfP);
  vec4 h5 = testFace(ro, rd, f5c, f5u, f5v, f5n, halfP);

  // Find frontmost hit inside any panel (z-buffered) AND closest outer SDF distance for crisp anti-aliasing & halo.
  float bestT = 100.0;
  float bestD = 10.0;
  vec2 bestL = vec2(0.0);
  vec3 bestN = f0n;
  float bestId = 0.0;
  float minOutD = 10.0;
  float backWire = 0.0;

  float edgeBand = mix(0.028, 0.036, flatMode) * (0.65 + 0.35 * eGlow);

  minOutD = min(minOutD, h0.x);
  if (h0.x < 0.015) {
    backWire = max(backWire, smoothstep(edgeBand, 0.0, abs(h0.x)));
    if (h0.y < bestT) { bestT = h0.y; bestD = h0.x; bestL = h0.zw; bestN = f0n; bestId = 0.0; }
  }
  minOutD = min(minOutD, h1.x);
  if (h1.x < 0.015) {
    backWire = max(backWire, smoothstep(edgeBand, 0.0, abs(h1.x)));
    if (h1.y < bestT) { bestT = h1.y; bestD = h1.x; bestL = h1.zw; bestN = f1n; bestId = 1.0; }
  }
  minOutD = min(minOutD, h2.x);
  if (h2.x < 0.015) {
    backWire = max(backWire, smoothstep(edgeBand, 0.0, abs(h2.x)));
    if (h2.y < bestT) { bestT = h2.y; bestD = h2.x; bestL = h2.zw; bestN = f2n; bestId = 2.0; }
  }
  minOutD = min(minOutD, h3.x);
  if (h3.x < 0.015) {
    backWire = max(backWire, smoothstep(edgeBand, 0.0, abs(h3.x)));
    if (h3.y < bestT) { bestT = h3.y; bestD = h3.x; bestL = h3.zw; bestN = f3n; bestId = 3.0; }
  }
  minOutD = min(minOutD, h4.x);
  if (h4.x < 0.015) {
    backWire = max(backWire, smoothstep(edgeBand, 0.0, abs(h4.x)));
    if (h4.y < bestT) { bestT = h4.y; bestD = h4.x; bestL = h4.zw; bestN = f4n; bestId = 4.0; }
  }
  minOutD = min(minOutD, h5.x);
  if (h5.x < 0.015) {
    backWire = max(backWire, smoothstep(edgeBand, 0.0, abs(h5.x)));
    if (h5.y < bestT) { bestT = h5.y; bestD = h5.x; bestL = h5.zw; bestN = f5n; bestId = 5.0; }
  }

  // Subtle glowing fold-hinge seam bridges right between adjacent panels on the base plane (visible when panelGap opens!).
  float dHinge = 10.0;
  float hingeHit = 0.0;
  if (h0.y < 99.0) {
    vec2 bp = h0.zw;
    float hl = max(abs(bp.x + a) - 0.014, abs(bp.y) - halfP * 0.72);
    float hr = max(abs(bp.x - a) - 0.014, abs(bp.y) - halfP * 0.72);
    float ht = max(abs(bp.y - a) - 0.014, abs(bp.x) - halfP * 0.72);
    float hb = max(abs(bp.y + a) - 0.014, abs(bp.x) - halfP * 0.72);
    dHinge = min(min(hl, hr), min(ht, hb));
    if (dHinge < 0.01 && bestT >= 99.0) {
      hingeHit = 1.0;
    }
  }

  float useD = (bestT < 99.0) ? bestD : min(minOutD, dHinge);
  float mask = fillw(useD, 0.22);

  // Two-sided lighting on the hit panel normal + crisp diagonal mesh triangulation crease across each square!
  vec3 nn = (dot(bestN, -rd) < 0.0) ? -bestN : bestN;
  float ndl = clamp(dot(nn, lightDir) * 0.5 + 0.5, 0.0, 1.0);
  float flatLit = mix(ndl, 0.35 + 0.65 * step(0.46, ndl), flatMode);

  float diagDist = abs(bestL.x - bestL.y) * 0.7071;
  float diagLine = (1.0 - smoothstep(0.004, 0.016, diagDist)) * step(abs(bestL.x), halfP * 0.86) * step(abs(bestL.y), halfP * 0.86);
  float rimWire = smoothstep(edgeBand, 0.002, abs(useD));

  // Glass-tinted panel face shading: sunlit faces show bright c0, angled/lower faces show rich c1, seams gleam c2!
  float triSplit = step(bestL.y, bestL.x);
  vec3 panelLight = c0 * (0.88 + 0.24 * flatLit + 0.08 * triSplit);
  vec3 panelShade = c1 * (0.80 + 0.32 * flatLit);
  float faceTint = clamp(0.28 + 0.52 * flatLit + 0.14 * sin(bestId * 2.1), 0.16, 0.95);
  vec3 rgb = mix(panelShade, panelLight, faceTint);

  // Paint diagonal triangulation crease, glowing fold-hinge bridges and crisp luminous outer seams in c2!
  rgb = mix(rgb, c2 * (0.98 + 0.24 * eGlow), clamp(diagLine * 0.45 * eGlow, 0.0, 0.78));
  rgb = mix(rgb, c2 * (1.08 + 0.32 * eGlow), clamp(max(max(rimWire, hingeHit), backWire * (1.0 - flatMode) * 0.65) * clamp(eGlow * 0.88, 0.38, 1.25), 0.0, 1.0));
  rgb = inked(rgb, useD);

  float wireHalo = halo(max(min(minOutD, dHinge), 0.0), 0.11) * (0.34 + 0.26 * eGlow) * op * (1.0 - flatMode);
  if (mask < 0.01) rgb = mix(c0, c2, 0.72);

  // Translucent glass feel in soft themes (stronger at edges/seams); 100% opaque solid panels in flat themes!
  float glassA = clamp(mask * (0.80 + 0.20 * rimWire) * op + wireHalo, 0.0, 1.0);
  float solidA = step(0.5, mask) * step(0.16, op);
  float outA = mix(glassA, solidA, flatMode);
  outA *= mix(edgeM, step(0.5, edgeM), flatMode);
  return vec4(rgb, outA);
}`,
});
