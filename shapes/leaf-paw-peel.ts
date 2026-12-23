import { defineShape } from '../core/define.ts';

// Shared leaf geometry. The blade runs along local x from its base (xb) to its pointed tip (xt), with a
// narrow stem (petiole) trailing from x0 to xb. The midrib bows with `bend` and ripples with `wave`, and
// the peeled share rolls up from the tip toward the base as a tube that narrows into the base.
const leafFrame = `
float leafWidth(float s, float L, float breadth) {
  float p = pow(sin(3.14159265 * pow(clamp(s, 0.0, 1.0), 0.74)), 1.05);
  float serr = 1.0 + 0.07 * sin(s * 34.0) * smoothstep(0.08, 0.28, s) * (1.0 - 0.45 * s);
  return breadth * L * p * serr;
}
`;

export const leafPeel = defineShape({
  name: 'leaf-paw-peel',
  about: 'An intact leaf with a pointed serrated blade, midrib and side veins, rolling up from its tip into a pale scroll.',
  params: {
    layer: 0, span: 0.82, breadth: 0.42, bend: 0.4, peel: 0, roll: 0.6, back: 0, wave: 0, phase: 0, grain: 0.5,
  },
  glsl: `${leafFrame}
vec4 shape(vec2 uv) {
  float L = p_span;
  float xb = -0.58 * L, xt = 0.92 * L, x0 = -0.98 * L;
  float x = uv.x, y = uv.y;
  float s = clamp((x - xb) / (xt - xb), 0.0, 1.0);
  float yc = p_bend * L * (0.95 * s * s - 0.12 * s) + p_wave * L * s * s * sin(s * 5.2 - p_phase);
  float w = y - yc;
  float hw = leafWidth(s, L, p_breadth);
  float peel = clamp(p_peel, 0.0, 1.0);
  float sFold = 1.0 - peel;
  float xFold = xb + (xt - xb) * sFold;
  float rRoll = p_roll * L * 0.22 * smoothstep(0.0, 0.10, peel) * (1.0 - 0.28 * peel);
  float rSafe = max(rRoll, 1e-4);
  float H = leafWidth(max(sFold, 0.41), L, p_breadth) * 0.97;
  float dx = x - (xFold - rRoll);
  float tStem = clamp((xb - x) / (xb - x0), 0.0, 1.0);
  float hwStem = 0.045 * L * (1.0 - 0.35 * tStem);
  float stY = -0.07 * L * tStem * tStem;
  if (p_layer < 0.5) {
    // ---- blade and stem
    float dBlade = max(abs(w) - hw, max(-s, s - 1.0) * (xt - xb));
    dBlade = max(dBlade, x - xFold);
    float dStem = max(abs(y - stY) - hwStem, max(x0 - x, x - xb));
    float inside = min(dBlade, dStem);
    if (inside > 0.12) return vec4(0.0);
    float t = clamp(w / max(hw, 0.0001), -1.0, 1.0);
    float lit = smoothstep(-0.85, 0.75, t);
    float tex = vnoise(uv * vec2(11.0, 15.0) + p_grain * 17.0);
    vec3 top = mix(c1, c0, 0.22 + 0.78 * lit);
    top *= 0.90 + 0.17 * tex;
    top = mix(top, c2, 0.38 * smoothstep(0.68, 1.0, abs(t)));
    vec3 under = mix(c0, c2, 0.30 + 0.16 * (1.0 - t));
    under *= 0.92 + 0.15 * tex;
    float bk = step(0.5, p_back);
    vec3 col = mix(top, under, bk);
    // midrib
    float midW = 0.05 * L * (1.0 - 0.55 * s);
    float mid = fillw(abs(w) - midW, 0.12) * smoothstep(0.0, 0.05, s) * (1.0 - smoothstep(0.94, 1.0, s));
    col = mix(col, c2, (0.86 - 0.30 * bk) * mid);
    // side veins
    float nV = 5.0;
    float vv = s * nV + abs(w) / max(hw, 0.01) * 1.35;
    float vf = abs(fract(vv) - 0.5);
    float vd = vf * ((xt - xb) / nV) * 0.55;
    float vW = max(0.017 * L, PIXEL * 0.45);
    float vein = fillw(vd - vW, 0.12) * smoothstep(0.05, 0.14, s) * (1.0 - smoothstep(0.78, 0.95, s))
      * (1.0 - smoothstep(0.68, 1.0, abs(t))) * smoothstep(midW * 0.8, midW * 1.8, abs(w));
    col = mix(col, c2, (0.64 - 0.22 * bk) * vein);
    // shade cast by the rolling scroll onto the flat blade
    float sh = smoothstep(-2.6 * rSafe, -0.9 * rSafe, dx) * (1.0 - smoothstep(-1.0 * rSafe, -0.2 * rSafe, dx));
    col *= 1.0 - 0.34 * sh * step(0.02, peel);
    vec3 stem = mix(c1, c2, 0.35 + 0.25 * tStem) * (0.92 + 0.11 * tex);
    col = mix(stem, col, step(dBlade, dStem));
    return vec4(inked(col, inside), fillw(inside, 0.24));
  }
  // ---- rolled scroll layer
  if (peel < 0.012) return vec4(0.0);
  float seg = max(H - rSafe, 0.0);
  float dRoll = length(vec2(dx, max(abs(w) - seg, 0.0))) - rSafe;
  if (dRoll > 0.12) return vec4(0.0);
  float ty = clamp(dx / rSafe, -1.0, 1.0);
  float litR = (1.0 - smoothstep(-0.65, 0.85, ty));
  vec3 roll = mix(c0, c1, 0.10 + 0.42 * litR);
  roll = mix(roll, c1, 0.5 * smoothstep(0.55, 1.0, -ty));
  float seam = abs(fract(ty * 0.9 + abs(w) / max(H, 0.01) * 0.42 + 0.18) - 0.5);
  float seamD = seam * rSafe * 0.55;
  roll = mix(roll, c2, 0.62 * fillw(seamD - max(0.009 * L, PIXEL * 0.34), 0.14));
  float rollEdge = smoothstep(0.55, 1.0, abs(ty));
  roll = mix(roll, c2, 0.36 * rollEdge);
  return vec4(inked(roll, dRoll), fillw(dRoll, 0.22));
}`,
});

export const leafShadow = defineShape({
  name: 'leaf-paw-shadow',
  about: 'A solid leaf-shaped contact shadow, rolled up where the peeling part has curled.',
  params: { span: 0.82, breadth: 0.42, bend: 0.4, peel: 0, roll: 0.6 },
  glsl: `${leafFrame}
vec4 shape(vec2 uv) {
  float L = p_span * 0.9;
  float xb = -0.58 * L, xt = 0.92 * L, x0 = -0.98 * L;
  float x = uv.x, y = uv.y;
  float s = clamp((x - xb) / (xt - xb), 0.0, 1.0);
  float yc = p_bend * L * (0.95 * s * s - 0.12 * s);
  float w = y - yc;
  float hw = leafWidth(s, L, p_breadth);
  float peel = clamp(p_peel, 0.0, 1.0);
  float sFold = 1.0 - peel;
  float xFold = xb + (xt - xb) * sFold;
  float rRoll = p_roll * L * 0.22 * smoothstep(0.0, 0.10, peel) * (1.0 - 0.28 * peel);
  float rSafe = max(rRoll, 1e-4);
  float H = leafWidth(max(sFold, 0.41), L, p_breadth) * 0.97;
  float dBlade = max(abs(w) - hw * 1.03, max(-s, s - 1.0) * (xt - xb));
  dBlade = max(dBlade, x - xFold);
  float tStem = clamp((xb - x) / (xb - x0), 0.0, 1.0);
  float dStem = max(abs(y + 0.07 * L * tStem * tStem) - 0.06 * L, max(x0 - x, x - xb));
  float seg = max(H - rSafe, 0.0);
  float dRoll = length(vec2(x - (xFold - rRoll * 1.15), max(abs(w) - seg, 0.0))) - rSafe * 1.15;
  float d = min(min(dBlade, dStem), dRoll);
  if (d > 0.2) return vec4(0.0);
  vec3 col = mix(c0, c1, 0.45) * (0.46 + 0.16 * (1.0 - smoothstep(-0.35, 0.0, d)));
  return vec4(col, fillw(d, 0.5));
}`,
});

export const padBean = defineShape({
  name: 'paw-pad-bean',
  about: 'A rounded paw pad: a three-lobed main pad or a smooth oval toe bean, shaded from the upper left.',
  params: { lobe: 0, shine: 0.6, grain: 0.5 },
  glsl: `${leafFrame}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float bean;
  if (p_lobe > 0.5) {
    vec2 p = vec2(q.x * 0.88, q.y * 1.02 + 0.04);
    bean = length(p) - 0.80;
    vec2 a = abs(q);
    bean = min(bean, length(vec2(a.x - 0.34, q.y + 0.22) * vec2(1.0, 0.92)) - 0.42);
    bean = max(bean, length(vec2(q.x * 0.72, q.y - 0.66)) - 0.78);
  } else {
    bean = length(vec2(q.x * 1.08, q.y * 0.90)) - 0.80;
  }
  float t = clamp(q.y * 0.68 - q.x * 0.42, -1.0, 1.0);
  float lit = smoothstep(-0.85, 0.85, t);
  vec3 col = mix(c1, c0, 0.24 + 0.76 * lit);
  col = mix(col, c2, 0.36 * smoothstep(0.45, 1.0, t) * p_shine);
  col *= 0.92 + 0.15 * vnoise(uv * 6.0 + p_grain * 9.0);
  col = mix(col, c1, 0.42 * (1.0 - smoothstep(-0.95, -0.42, t)));
  return vec4(inked(col, bean * 1.05), fillw(bean, 0.3));
}`,
});
