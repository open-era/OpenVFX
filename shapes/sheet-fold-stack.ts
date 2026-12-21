// Folding sheet into a stack (ambient.sheet-fold-stack): one flat sheet folded three times in a 3/4
// orthographic view (right half over left, near half over far, then the outer strips over the inner ones)
// until it rests as a thick stack of eight alternating layer bands. Every fragment walks the eight cells
// of the original sheet, maps each through the fold rotations and picks the highest one.
import { defineShape } from '../core/define.ts';

export const foldSheet = defineShape({
  name: 'sheet-fold-stack',
  about: 'A flat sheet folding in three passes into a layered stack, seen from a 3/4 top view.',
  params: {
    f1: 0, f2: 0, f3: 0,
    lift: 1, depth: 0.48, thick: 0.045, fan: 0.012, pack: 0, crease: 0.75, gone: 0, yaw: 0.36, pitch: 0.62,
  },
  glsl: `const float PI = 3.14159265;
const float RATIO = 1.25;
const vec2 PC = vec2(0.0, 0.46);

// Sheet-space point to world: x = u in -1..1, z = v in -d..d, y up. Each fold rotates a fixed part of the
// sheet about its crease; at t = PI the moving part lands folded flat on the other side.
vec3 foldPoint(vec2 q, float k1, float m1, float k2, float m2, float k3, float m3, float lift) {
  float x = q.x;
  float y = 0.0;
  float z = q.y;
  if (x > 0.0) {
    x = q.x * k1;
    y = q.x * m1 * lift;
  }
  if (q.y > 0.0) {
    z = q.y * k2;
    y += q.y * m2 * lift;
  }
  if (abs(q.x) > 0.5) {
    float dx = x + 0.5;
    x = -0.5 + dx * k3;
    y += (-dx) * m3 * lift;
  }
  return vec3(x, y, z);
}

// Orthographic 3/4 camera: returns screen position (x, y in sheet half-width units) and depth (front larger).
vec3 camPoint(vec3 P, vec4 cam) {
  float ca = cam.x;
  float sa = cam.y;
  float cp = cam.z;
  float sp = cam.w;
  float xr = P.x * ca + P.z * sa;
  float zr = -P.x * sa + P.z * ca;
  float sy = P.y * cp - zr * sp;
  float dep = P.y * sp + zr * cp;
  return vec3(xr, sy, dep);
}

vec4 shape(vec2 uv) {
  float scl = 1.0 - clamp(p_gone, 0.0, 1.0);
  if (scl <= 0.002) return vec4(c0, 0.0);

  float ca = cos(p_yaw), sa = sin(p_yaw), cp = cos(p_pitch), sp = sin(p_pitch);
  vec4 cam = vec4(ca, sa, cp, sp);
  float d = max(p_depth, 0.05);
  float a1 = PI * clamp(p_f1, 0.0, 1.0);
  float a2 = PI * clamp(p_f2, 0.0, 1.0);
  float a3 = PI * clamp(p_f3, 0.0, 1.0);
  float k1 = cos(a1), m1 = sin(a1), k2 = cos(a2), m2 = sin(a2), k3 = cos(a3), m3 = sin(a3);

  // Collapse the settled stack toward its own centre at the end.
  vec3 stackW = vec3(-0.25, -3.5 * p_thick * p_pack, -0.5 * d);
  vec2 cstack = camPoint(stackW, cam).xy;
  vec2 q = cstack + (uv * RATIO + PC - cstack) / scl;

  float bestDep = -1e9;
  float bestRank = -1.0;
  float bestPy = 0.0;
  vec3 bestBase = c0;
  vec2 bestLoc = vec2(0.0);
  float minSd = 1e9;

  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float strip = mod(fi, 4.0);
    float row = floor(fi / 4.0);
    float uc = -0.75 + 0.5 * strip;
    float hu = 0.25;
    float vc = row < 0.5 ? -0.5 * d : 0.5 * d;
    float hv = 0.5 * d;

    float b3 = abs(uc) > 0.5 ? 1.0 : 0.0;
    float b2 = vc > 0.0 ? 1.0 : 0.0;
    float b1 = uc > 0.0 ? 1.0 : 0.0;
    float rank = 4.0 * b3 + 2.0 * b2 + b1;

    vec3 W0 = foldPoint(vec2(uc - hu, vc - hv), k1, m1, k2, m2, k3, m3, p_lift);
    vec3 W1 = foldPoint(vec2(uc + hu, vc - hv), k1, m1, k2, m2, k3, m3, p_lift);
    vec3 W2 = foldPoint(vec2(uc - hu, vc + hv), k1, m1, k2, m2, k3, m3, p_lift);
    float oy = -(7.0 - rank) * p_thick * p_pack;
    float ox = (rank - 3.5) * p_fan * p_pack;
    W0 += vec3(ox, oy, 0.0);
    W1 += vec3(ox, oy, 0.0);
    W2 += vec3(ox, oy, 0.0);

    vec3 S0 = camPoint(W0, cam);
    vec3 S1 = camPoint(W1, cam);
    vec3 S2 = camPoint(W2, cam);
    vec3 Sc = 0.5 * (S1 + S2);
    vec2 A = (S1.xy - S0.xy) / (2.0 * hu);
    vec2 B = (S2.xy - S0.xy) / (2.0 * hv);
    float det = A.x * B.y - A.y * B.x;

    if (abs(det) > 1e-5) {
      vec2 r = q - Sc.xy;
      vec2 loc = vec2((B.y * r.x - B.x * r.y) / det, (-A.y * r.x + A.x * r.y) / det);
      float insideU = hu - abs(loc.x);
      float insideV = hv - abs(loc.y);
      float gu = length(B) / abs(det);
      float gv = length(A) / abs(det);
      float du = insideU / max(gu, 1e-6);
      float dv = insideV / max(gv, 1e-6);
      float sd = max(-du, -dv);
      minSd = min(minSd, sd);
      vec3 A3 = (S1 - S0) / (2.0 * hu);
      vec3 B3 = (S2 - S0) / (2.0 * hv);
      float dep = Sc.z + A3.z * loc.x + B3.z * loc.y;
      float yc = 0.5 * (W1.y + W2.y);
      float yu = (W1.y - W0.y) / (2.0 * hu);
      float yv = (W2.y - W0.y) / (2.0 * hv);
      float py = yc + yu * loc.x + yv * loc.y;
      if (insideU >= 0.0 && insideV >= 0.0 && (dep > bestDep + 1e-4 || (abs(dep - bestDep) <= 1e-4 && rank > bestRank))) {
        bestDep = dep;
        bestRank = rank;
        bestPy = py;
        bestBase = det < 0.0 ? c0 : c1;
        bestLoc = loc + vec2(uc, vc);
      }
    }
  }

  float sdC = clamp(minSd * scl, -2.0, 4.0);
  float duv = sdC / RATIO;
  float dCov = duv * 14.0;

  vec3 base = bestBase;
  float hi = clamp(bestPy / max(0.25, p_lift), 0.0, 1.0);
  vec3 col = mix(base, c2, 0.3 * hi);

  float lw = max(0.015, PIXEL * RATIO * 0.4);
  float cm1 = 1.0 - smoothstep(lw * 0.45, lw * 1.6, abs(bestLoc.x));
  float cm2 = 1.0 - smoothstep(lw * 0.45, lw * 1.6, abs(bestLoc.y));
  float cm3 = 1.0 - smoothstep(lw * 0.45, lw * 1.6, abs(abs(bestLoc.x) - 0.5));
  float bd = min(1.0 - abs(bestLoc.x), d - abs(bestLoc.y));
  float hemW = max(0.085, PIXEL * RATIO * 1.4);
  float hem = 1.0 - smoothstep(hemW * 0.72, hemW, bd);
  float lines = max(max(cm1, max(cm2, cm3)), hem * 0.9);
  vec3 outCol = inked(col, duv);
  outCol = mix(outCol, c2, clamp(p_crease * lines, 0.0, 1.0) * 0.95);

  float wC = max(fwidth(dCov) * 0.75 + 0.0005, EDGE * 0.12);
  float cov = fill(dCov - (EDGE > 0.2 ? 2.0 * wC : 0.0));
  return vec4(outCol, cov);
}`,
});
