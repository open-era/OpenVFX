import { defineShape } from '../core/define.ts';

// Shared leaf and stem silhouettes, reused by the standing bough and by the darkened leaves on the floor.
const leafFns = `
float leafShape(vec2 p, vec2 o, float ang, float len, float wid) {
  vec2 q = rot2(-ang) * (p - o);
  float t = q.x / max(len, 1e-4);
  float h = wid * pow(max(1.0 - t * t, 0.0), 0.72);
  float d = abs(q.y) - h;
  return max(d, abs(q.x) - len);
}
float ribShape(vec2 p, vec2 o, float ang, float len, float wid) {
  vec2 q = rot2(-ang) * (p - o);
  float t = q.x / max(len, 1e-4);
  float h = wid * pow(max(1.0 - t * t, 0.0), 0.72);
  float d = abs(q.y) - 0.055 * h - 0.004;
  return max(d, abs(q.x) - len * 0.86);
}
float stemLine(vec2 p, float width) {
  float x = 0.055 * sin((p.y + 0.9) * 1.75 + 0.35);
  float w = width * (1.0 - 0.42 * clamp((p.y + 0.9) / 1.8, 0.0, 1.0));
  float d = abs(p.x - x) - w;
  return max(d, max(-0.9 - p.y, p.y - 0.8));
}
`;

/** An upright cluster of pointed leaves on a slender stem: fresh, then sooty and drooping as smoke passes through. */
export const leafCluster = defineShape({
  name: 'leaf-cluster',
  about: 'An upright cluster of pointed leaves on a slender stem that darkens and droops as soot settles on it.',
  params: { seed: 1, darken: 0, droop: 0, soot: 0, lit: 1 },
  glsl: leafFns + `
vec4 shape(vec2 uv) {
  float sd = p_seed;
  float stemCov = fillw(stemLine(uv, 0.04), 0.05);
  vec3 stemCol = mix(c1 * 0.55, c2 * 0.45, 0.22 + 0.2 * p_lit);
  vec3 col = stemCol;
  float a = stemCov;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float h1 = hash21(vec2(fi * 1.7 + 2.0, sd));
    float h2 = hash21(vec2(fi * 2.9 + 5.0, sd + 3.1));
    float side = 1.0;
    float ang = 0.0;
    float len = 0.0;
    float wid = 0.108;
    vec2 o = vec2(0.0);
    if (i < 6) {
      side = mod(fi, 2.0) < 0.5 ? -1.0 : 1.0;
      float tier = floor(fi * 0.5);
      float level = 0.16 + 0.28 * tier;
      float sy = -0.9 + 1.68 * level;
      o = vec2(0.055 * sin((sy + 0.9) * 1.75 + 0.35), sy);
      float raise = 0.56 + 0.24 * tier + 0.16 * h1;
      float sagged = raise - p_droop * 1.12;
      len = (0.50 - 0.06 * tier) * (0.9 + 0.2 * h2);
      ang = side > 0.0 ? sagged : (3.14159 - sagged);
    } else {
      float sy = 0.60;
      o = vec2(0.055 * sin((sy + 0.9) * 1.75 + 0.35), sy);
      len = 0.30 * (0.92 + 0.16 * h1);
      ang = 1.5708 + (h1 - 0.5) * 0.22 - p_droop * 0.30;
      wid = 0.09;
    }
    float d = leafShape(uv, o, ang, len, wid);
    float cov = fillw(d, 0.06);
    if (cov > 0.001) {
      float hv = hash21(vec2(fi * 4.3 + 1.0, sd + 7.0));
      float freshTone = 0.30 + 0.70 * hv;
      vec3 fresh = mix(c0, c2, clamp((0.16 + 0.44 * freshTone) * (0.4 + 0.6 * p_lit), 0.0, 0.85));
      vec3 dried = mix(c1 * 0.62, c0, 0.04);
      vec3 body = mix(fresh, dried, clamp(p_darken, 0.0, 1.0));
      float edge = smoothstep(-0.055, -0.006, d);
      vec3 edgeTone = mix(c1 * 0.55, c2 * 0.60, 0.22 * (1.0 - p_darken));
      body = mix(body, edgeTone, edge * 0.6);
      float sp = vnoise(uv * 6.5 + vec2(fi * 3.1, sd * 2.3));
      float sootAmt = clamp(p_soot * (0.28 + 0.72 * p_darken) * (0.35 + 0.9 * sp), 0.0, 1.0);
      body = mix(body, mix(c1 * 0.30, c2 * 0.25, 0.10), 0.86 * sootAmt);
      float rv = fillw(ribShape(uv, o, ang, len, wid), 0.045);
      vec3 veinCol = mix(c2 * 0.85, c1 * 0.45, clamp(p_darken * 0.95 + 0.05, 0.0, 1.0));
      body = mix(body, veinCol, 0.85 * rv);
      col = mix(col, body, cov);
      a = max(a, cov);
    }
  }
  return vec4(col, a);
}`,
});

/** A ragged soot patch on the floor with fallen darkened leaves scattered through it. */
export const sootStain = defineShape({
  name: 'soot-stain',
  about: 'A ragged soot patch spreading on the floor with darkened fallen leaves lying in it.',
  params: { seed: 1, grow: 1, fade: 1, leaves: 6 },
  glsl: leafFns + `
vec4 shape(vec2 uv) {
  float sd = p_seed;
  float rr = length(uv);
  float n1 = vnoise(uv * 2.5 + sd * 0.7) - 0.5;
  float n2 = vnoise(uv * 5.4 - sd * 1.1) - 0.5;
  float n3 = vnoise(uv * 11.5 + sd * 1.9) - 0.5;
  float edge = (0.80 + 0.19 * n1 + 0.13 * n2 + 0.06 * n3) * p_grow;
  float d = rr - edge;
  float blot = fillw(d, 0.24) * p_fade;
  float swirl = fbm(uv * 3.1 + sd * 1.7);
  vec3 col = mix(c0 * 0.55, c1 * 0.30, 0.32 + 0.52 * swirl);
  col = mix(col, c0 * 0.72, smoothstep(0.6, 1.0, rr / max(edge, 0.05)) * 0.42);
  col *= 0.82 + 0.28 * vnoise(uv * 9.0 + sd);
  float a = blot;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < p_leaves) {
      float hx = hash21(vec2(fi * 1.3 + 1.0, sd));
      float hy = hash21(vec2(fi * 2.1 + 4.0, sd + 2.7));
      float hr = hash21(vec2(fi * 3.7 + 8.0, sd + 5.1));
      vec2 o = (vec2(hx, hy) - 0.5) * 1.16 * p_grow;
      float ang = hr * 6.2832;
      float len = 0.22 + 0.12 * hash21(vec2(fi + 3.0, sd));
      float lvD = leafShape(uv, o, ang, len, len * 0.34);
      float lvCov = fillw(lvD, 0.055);
      if (lvCov > 0.001) {
        vec3 leafCol = mix(c0 * 0.30, c1 * 0.38, 0.28 + 0.28 * hr);
        float vein = fillw(ribShape(uv, o, ang, len, len * 0.34), 0.045);
        leafCol = mix(leafCol, c2 * 0.6, 0.45 * vein);
        col = mix(col, leafCol, lvCov);
        a = max(a, lvCov * p_fade);
      }
    }
  }
  return vec4(col, a);
}`,
});
