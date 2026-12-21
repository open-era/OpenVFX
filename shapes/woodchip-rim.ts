import { defineShape } from '../core/define.ts';

// Both passes share one chip layout, so the fading rim sits on the chips drawn beneath it.
// Chips lie flat in the ground plane (instance ids layer + 3 k), scattered inside a disc in uv units.
const LAYOUT = `
float ch(float j, float s) {
  return hash21(vec2(j * 1.73 + s * 7.19 + 12.7, PLAY * 39.17 + s * 3.31));
}
float edgeD(vec2 p, vec2 a, vec2 b) {
  vec2 e = b - a;
  return dot(p - a, normalize(vec2(e.y, -e.x)));
}
float sdChip(vec2 p, float L, float W, float j) {
  vec2 v0 = vec2(L * (0.92 + 0.16 * ch(j, 6.0)), W * (ch(j, 12.0) * 2.0 - 1.0) * 0.14);
  vec2 v1 = vec2(L * (0.10 + 0.26 * ch(j, 7.0)), W * (0.82 + 0.36 * ch(j, 15.0)));
  vec2 v2 = vec2(-L * (0.34 + 0.28 * ch(j, 8.0)), W * (0.78 + 0.38 * ch(j, 16.0)));
  vec2 v3 = vec2(-L * (0.88 + 0.12 * ch(j, 9.0)), W * (ch(j, 17.0) * 2.0 - 1.0) * 0.36);
  vec2 v4 = vec2(-L * (0.26 + 0.30 * ch(j, 10.0)), -W * (0.76 + 0.38 * ch(j, 18.0)));
  vec2 v5 = vec2(L * (0.26 + 0.30 * ch(j, 11.0)), -W * (0.74 + 0.36 * ch(j, 19.0)));
  float d = edgeD(p, v0, v1);
  d = max(d, edgeD(p, v1, v2));
  d = max(d, edgeD(p, v2, v3));
  d = max(d, edgeD(p, v3, v4));
  d = max(d, edgeD(p, v4, v5));
  d = max(d, edgeD(p, v5, v0));
  return d;
}
vec4 chipAt(float j) {
  float a = 6.2831853 * ch(j, 1.0);
  float r = 0.52 * pow(ch(j, 2.0), 0.62);
  float turn = 6.2831853 * ch(j, 3.0);
  float L = 0.100 * p_girth * (0.68 + 0.62 * ch(j, 4.0)) * p_open;
  return vec4(cos(a) * r, sin(a) * r, turn, L);
}
float chipWave(vec2 c, float j) {
  float along = dot(c, vec2(0.74, 0.67)) / 0.52;
  float ph = fract(0.5 + p_sweep * (0.36 * along + 0.30 * (ch(j, 13.0) - 0.5) + 0.10));
  float x = 0.5 + 0.5 * cos(6.2831853 * (U - ph));
  return pow(x, 5.2 - 3.8 * p_linger);
}
`;

/** Scattered wood chips lying on the ground: jagged flat slivers of wood with grain, a bevel and a contact shadow. */
export const woodChips = defineShape({
  name: 'woodchips',
  about: 'Up to eight jagged wood chips lying scattered on the ground, with wood grain, a shaded bevel and a contact shadow under each.',
  params: { layer: 0, n: 0, girth: 1, open: 1, grain: 0.65, sweep: 0.85, linger: 0.5, width: 0.022, shimmer: 1 },
  glsl: `${LAYOUT}
vec4 shape(vec2 uv) {
  if (p_open < 0.04) return vec4(0.0);
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  vec2 ld = vec2(-0.617, 0.787);
  vec3 bCol = vec3(0.0); float bA = 0.0;
  vec3 sCol = vec3(0.0); float sA = 0.0;
  for (int k = 0; k < 8; k++) {
    float kf = float(k);
    if (kf < p_n) {
      float j = p_layer + 3.0 * kf;
      vec4 info = chipAt(j);
      vec2 c = info.xy; float turn = info.z; float L = info.w;
      float W = L * (0.40 + 0.26 * ch(j, 5.0));
      if (L > 0.002) {
        vec2 lp = rot2(-turn) * (uv - c);
        float d = sdChip(lp, L, W, j);
        // Contact shadow on the floor under the chip, cast away from the light.
        vec2 sp = lp - vec2(-0.11 * L, -0.30 * W);
        float ds = sdChip(sp, L * 1.04, W * 1.14, j) - 0.005;
        float sh = soft > 0.5 ? 0.42 * halo(max(ds, 0.0), 0.045 * p_girth + 0.012) : fillw(ds, 0.16);
        float shCov = sh * step(0.0, d + 0.004);
        if (shCov > 0.002) {
          vec3 sc = c1 * 0.52;
          float na = sA + shCov * (1.0 - sA);
          sCol = na > 1e-4 ? (sCol * sA + sc * shCov * (1.0 - sA)) / na : vec3(0.0);
          sA = na;
        }
        float inside = fillw(d, 0.16);
        if (inside > 0.002) {
          float vy = lp.y / max(W, 1e-4);
          float vx = lp.x / max(L, 1e-4);
          float lit = chipWave(c, j);
          float side = clamp(dot(normalize(lp + vec2(1e-5, 0.0)), rot2(-turn) * ld), -1.0, 1.0);
          float grainB = 0.5 + 0.5 * sin(vy * (4.5 + 6.5 * p_grain)
            + 2.1 * vnoise(vec2(vx * 2.6 + j * 1.7, vy * 1.3 + ch(j, 14.0) * 9.0)) + j * 0.73);
          float face = 0.5 + 0.5 * side;
          vec3 wood = mix(c1, c0, clamp(0.22 + 0.32 * grainB + 0.32 * face * (0.25 + 0.75 * lit), 0.0, 1.0));
          wood = mix(wood, c2, 0.16);
          wood = mix(wood, mix(c2, c0, 0.35), p_grain * 0.45 * smoothstep(0.64, 0.95, grainB));
          float edgeIn = 1.0 - smoothstep(0.0, 0.022 + 0.012 * p_girth, -d);
          wood = mix(wood, c2, edgeIn * smoothstep(0.02, 0.80, side) * (0.06 + 0.72 * lit));
          wood = mix(wood, c1 * 0.62, edgeIn * (1.0 - smoothstep(0.02, 0.80, side)) * 0.5);
          float inkS = 0.24 / max(W, 0.003);
          wood = inked(wood, d * inkS);
          float na = bA + inside * (1.0 - bA);
          bCol = na > 1e-4 ? (bCol * bA + wood * inside * (1.0 - bA)) / na : vec3(0.0);
          bA = na;
        }
      }
    }
  }
  float a = bA + sA * (1.0 - bA);
  vec3 col = a > 1e-4 ? (bCol * bA + sCol * sA * (1.0 - bA)) / a : vec3(0.0);
  return vec4(col, a);
}`,
});

/** The fading rim light: a bright edge highlight that waxes and fades along the jagged chip outlines, with a warm floor pool. */
export const woodChipRim = defineShape({
  name: 'woodchip-rim',
  about: 'A fading rim highlight tracing the jagged edges of the scattered chips, with a soft pool of light on the floor beneath.',
  params: { layer: 0, n: 0, girth: 1, open: 1, grain: 0.65, sweep: 0.85, linger: 0.5, width: 0.022, shimmer: 1 },
  glsl: `${LAYOUT}
vec4 shape(vec2 uv) {
  if (p_open < 0.04) return vec4(0.0);
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  vec2 ld = vec2(-0.617, 0.787);
  vec3 col = vec3(0.0); float alpha = 0.0;
  if (soft > 0.5) {
    // A soft pool of light on the ground beneath the scatter, swelling with the wave.
    float poolWave = pow(0.5 + 0.5 * cos(6.2831853 * (U - 0.08)), 2.0);
    float pool = halo(length(uv), 0.92) * (0.10 + 0.14 * poolWave) * smoothstep(0.0, 0.5, p_open) * p_open;
    col = mix(c1, c2, 0.25);
    alpha = clamp(pool, 0.0, 1.0);
  }
  for (int k = 0; k < 8; k++) {
    float kf = float(k);
    if (kf < p_n) {
      float j = p_layer + 3.0 * kf;
      vec4 info = chipAt(j);
      vec2 c = info.xy; float turn = info.z; float L = info.w;
      float W = L * (0.40 + 0.26 * ch(j, 5.0));
      if (L > 0.002) {
        vec2 lp = rot2(-turn) * (uv - c);
        float d = sdChip(lp, L, W, j);
        float lit = chipWave(c, j);
        if (lit > 0.02) {
          float side = clamp(dot(normalize(lp + vec2(1e-5, 0.0)), rot2(-turn) * ld), -1.0, 1.0);
          float face = smoothstep(-0.25, 0.75, side);
          float shim = 1.0 - p_shimmer * 0.5 + p_shimmer * 0.5 * sin(lp.x / max(L, 1e-4) * 6.5 + U * 12.56637 + j * 2.3);
          float w = p_width * (0.32 + 0.68 * lit) * (0.60 + 0.40 * shim);
          float edge = abs(d) - 0.008;
          if (soft > 0.5) {
            float band = stroke(edge, w);
            float glow = halo(max(edge, 0.0), w * 2.2 + 0.010);
            float coreA = band * face * clamp(lit * 1.55, 0.0, 1.0);
            float glowA = glow * face * clamp(lit, 0.0, 1.0) * 0.50;
            float ca = clamp(coreA + glowA, 0.0, 1.0);
            if (ca > 0.002) {
              vec3 rc = mix(mix(c1, c2, 0.35), c0, clamp(coreA / max(coreA + glowA, 1e-4), 0.0, 1.0));
              float na = alpha + ca * (1.0 - alpha);
              col = na > 1e-4 ? (col * alpha + rc * ca * (1.0 - alpha)) / na : vec3(0.0);
              alpha = na;
            }
          } else {
            float keep = smoothstep(0.08, 0.55, lit);
            float on = step(0.13, lit) * step(0.32, face);
            float wf = stroke(edge, w * keep);
            float ca = wf * on;
            if (ca > 0.002) {
              vec3 rc = mix(mix(c1, c2, 0.45), c0, clamp(lit * 1.1 + 0.1, 0.0, 1.0));
              float na = alpha + ca * (1.0 - alpha);
              col = na > 1e-4 ? (col * alpha + rc * ca * (1.0 - alpha)) / na : vec3(0.0);
              alpha = na;
            }
          }
        }
      }
    }
  }
  return vec4(col, alpha);
}`,
});
