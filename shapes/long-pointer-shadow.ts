import { defineShape } from '../core/define.ts';

/**
 * A mouse-pointer cursor hovering in a light and the long cast shadow it throws across the screen.
 * The shadow is the cursor silhouette stretched far along the shadow direction from the light, so it stays
 * attached to the pointer and streams away from it. Passes: 0 shadow body, 1 penumbra fringe, 2 cursor pointer,
 * 3 halo light around the pointer.
 */
export const longPointerShadow = defineShape({
  name: 'long-pointer-shadow',
  about: 'A cursor arrow hovering in the light with its long cast shadow stretched across the screen.',
  params: {
    pass: 0, px: -0.34, py: 0.28, size: 0.25, spin: 0, tail: 0.9,
    length: 1, width: 1, softness: 0.05, depth: 0.85,
    sweep: 0.55, cycles: 1, phase: 0, glowA: 0.6,
  },
  glsl: `float lpSeg(vec2 p, vec2 a, vec2 b) {
  vec2 e = b - a;
  vec2 w = p - a;
  float h = clamp(dot(w, e) / max(dot(e, e), 1e-5), 0.0, 1.0);
  return length(w - e * h);
}
float lpSide(vec2 p, vec2 a, vec2 b) {
  vec2 e = b - a;
  return dot(p - a, vec2(e.y, -e.x)) / max(length(e), 1e-5);
}
float lpTri(vec2 p, vec2 a, vec2 b, vec2 c) {
  float d = min(lpSeg(p, a, b), min(lpSeg(p, b, c), lpSeg(p, c, a)));
  float s = max(lpSide(p, a, b), max(lpSide(p, b, c), lpSide(p, c, a)));
  return s > 0.0 ? d : -d;
}
float lpCursor(vec2 q, float tail) {
  vec2 a = vec2(-0.32, 1.00);
  vec2 b = vec2(-0.32, -0.56);
  vec2 c = vec2(0.52, -0.38);
  float head = lpTri(q, a, b, c);
  vec2 s0 = vec2(0.18, -0.34);
  vec2 s1 = vec2(0.18 + 0.22 * tail, -0.36 - 0.70 * tail);
  float stem = lpSeg(q, s0, s1) - 0.145;
  return min(head, stem);
}
vec4 shape(vec2 uv) {
  float t = 6.2831853 * U * p_cycles + p_phase;
  float sw = clamp(p_sweep, 0.0, 1.2);
  vec2 P0 = vec2(p_px, p_py);
  float ps = max(p_size, 0.02);
  float tail = clamp(p_tail, 0.05, 1.5);
  float nod = 0.05 * sw;
  float spin = p_spin + nod * sin(t + 0.9);
  float Smid = 0.85 + 2.35 * p_length;
  float W = max(0.2, p_width);

  // One steady zoom and centre fit the pointer and its swept shadow inside the quad.
  float aMax = abs(p_spin) + nod + 0.03;
  float ca = abs(cos(aMax));
  float sa = abs(sin(aMax));
  float ly = max(1.02, 0.51 + 0.70 * tail);
  float lx = max(0.34, 0.33 + 0.22 * tail);
  float hx = ps * (ca * lx + sa * ly);
  float hy = ps * (sa * lx + ca * ly);
  float Smax = Smid * (1.0 + 0.12 * sw);
  float reach = ps * (1.3 * Smax + 1.3);
  float a0 = -0.55;
  float da = 0.22 * sw + 0.02;
  float dxmin = min(cos(a0 - da), cos(a0 + da));
  float dxmax = max(cos(a0 - da), cos(a0 + da));
  float dymin = min(sin(a0 - da), sin(a0 + da));
  float dymax = max(sin(a0 - da), sin(a0 + da));
  float ext = 1.3 * ps * max(1.0, W);
  float pad = 0.05 + 5.5 * p_softness + 0.12 * p_glowA + 0.06 * sw;
  float sxmin = P0.x + reach * dxmin - ext;
  float sxmax = P0.x + reach * dxmax + ext;
  float symin = P0.y + reach * dymin - ext;
  float symax = P0.y + reach * dymax + ext;
  float minX = min(P0.x - hx, sxmin) - pad;
  float maxX = max(P0.x + hx, sxmax) + pad;
  float minY = min(P0.y - hy, symin) - pad;
  float maxY = max(P0.y + hy, symax) + pad;
  vec2 center = vec2((minX + maxX) * 0.5, (minY + maxY) * 0.5);
  float halfExt = max(maxX - minX, maxY - minY) * 0.5;
  float zoom = max(halfExt, 0.05) / 0.92;
  vec2 w = uv * zoom + center;

  vec2 P = P0 + vec2(0.025 * sw * sin(t + 1.7), 0.02 * sw * cos(t + 0.6));
  float ang = a0 + 0.22 * sw * sin(t);
  vec2 dW = vec2(cos(ang), sin(ang));
  float S = Smid * (1.0 + 0.12 * sw * sin(t + 0.9));
  float cs = cos(spin);
  float sn = sin(spin);

  vec2 dp = w - P;
  vec2 qp = vec2(cs * dp.x + sn * dp.y, -sn * dp.x + cs * dp.y) / ps;
  float dLocP = lpCursor(qp, tail);
  float dP = dLocP * ps;

  vec2 dLoc = vec2(cs * dW.x + sn * dW.y, -sn * dW.x + cs * dW.y);
  vec2 nLoc = vec2(-dLoc.y, dLoc.x);
  vec2 s1 = vec2(0.18 + 0.22 * tail, -0.36 - 0.70 * tail);
  float e0 = dot(vec2(-0.32, 1.00), dLoc);
  float e1 = dot(vec2(-0.32, -0.56), dLoc);
  float e2 = dot(vec2(0.52, -0.38), dLoc);
  float e3 = dot(s1, dLoc) - 0.145;
  float emin = min(min(e0, e1), min(e2, e3));
  float along = dot(qp, dLoc);
  float across = dot(qp, nLoc);
  float alongP = emin + (along - emin) / S;
  vec2 lqS = dLoc * alongP + nLoc * (across / W);
  float dLocS = lpCursor(lqS, tail);
  // True world distance from the local gradient, so the blur stays the same width in every direction.
  float ge = 0.02;
  float gx = lpCursor(lqS + vec2(ge, 0.0), tail) - dLocS;
  float gy = lpCursor(lqS + vec2(0.0, ge), tail) - dLocS;
  vec2 g = vec2(gx, gy);
  float gl = max(length(g), 1e-5);
  vec2 gu = g / gl;
  float gd = dot(gu, dLoc);
  float gn = dot(gu, nLoc);
  float dS = dLocS * ps * S * W / max(sqrt(gd * gd * W * W + gn * gn * S * S), 1e-4);

  float far = clamp(length(w - P) / max(0.25, ps * 1.7 * S), 0.0, 1.0);
  float blur = max(0.003, p_softness * (0.55 + 0.85 * far));
  float flatM = EDGE < 0.2 ? 1.0 : 0.0;
  float depth = clamp(p_depth, 0.0, 1.0);

  if (p_pass < 0.5) {
    float cov = flatM > 0.5 ? fillw(dS, 0.16) : 1.0 - smoothstep(-blur, blur, dS);
    if (cov <= 0.002) return vec4(c0, 0.0);
    vec3 deep = c1 * mix(1.0, 0.46, depth);
    vec3 lit = mix(c1, c0, 0.48) * mix(1.0, 0.82, depth);
    float edge = 1.0 - smoothstep(0.0, max(0.10, blur * 3.0), -dS);
    vec3 body = mix(deep, lit, 0.18 + 0.30 * far + 0.26 * edge);
    return vec4(inked(body, dS * 1.6), cov);
  }

  if (p_pass < 1.5) {
    if (flatM > 0.5) {
      float bw = max(0.03 + 0.7 * p_softness * (0.6 + 0.8 * far), 2.2 * PIXEL);
      float band = fillw(dS - bw, 0.16) * (1.0 - fillw(dS - 0.012, 0.14));
      return vec4(mix(c0, c1, 0.35), band);
    }
    float outer = 1.0 - smoothstep(-blur * 0.3, blur * 4.5, dS);
    return vec4(mix(c0, c1, 0.3), 0.5 * outer);
  }

  if (p_pass < 2.5) {
    float cov = fillw(dP, 0.14);
    if (cov <= 0.002) return vec4(c0, 0.0);
    float alongP2 = clamp(qp.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 body = mix(c1, c0, 0.22 + 0.78 * alongP2);
    float rim = smoothstep(-0.34, -0.02, dLocP);
    body = mix(body, mix(c1, c2, 0.45), 0.40 * rim);
    return vec4(inked(body, dP * 2.0), cov);
  }

  float h = halo(max(dP, 0.0), 0.27);
  vec3 col = mix(c0, c1, smoothstep(0.0, 0.6, h));
  if (flatM > 0.5) {
    float hw = max(0.03 + 0.06 * p_glowA, 2.2 * PIXEL);
    float band = fillw(dP - hw, 0.16) * (1.0 - fillw(dP - 0.012, 0.14));
    return vec4(col, band * step(0.02, p_glowA));
  }
  return vec4(col, clamp(p_glowA, 0.0, 1.0) * 0.42 * h * h);
}`,
});
