// A tied latex balloon seen close: a rounded bulb, a small knotted neck and a web of wrinkles that fan from the
// knot and bunch around the lower bulb. All four passes share one crease field, its height gradient and one
// swinging light, so the skin, the moving shade inside each crease, the ridge glints and the glossy sheen always
// lie on the same surface.
import { defineShape } from '../core/define.ts';

export const balloonWrinkle = defineShape({
  name: 'balloon-wrinkle',
  about: 'A wrinkled balloon skin with crease shade that slides inside each fold, ridge glints and a glossy sheen.',
  params: {
    pass: 0, folds: 5, crinkles: 4, depth: 0.72, sway: 0, slide: 0, shift: 0, sheen: 0.65, bend: 0.5, salt: 0,
  },
  glsl: `float bwSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float bwCapsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
// Returns (height, valley, crest, 1). Valleys are the creases; pockets of deeper shade slide along them with p_slide.
vec4 bwField(vec2 q) {
  vec2 k = q - vec2(0.0, -0.62);
  float r = length(k);
  float a = atan(k.x, k.y);
  float wob = vnoise(vec2(q.x * 2.2 + p_salt, q.y * 2.6 - p_salt * 0.7)) - 0.5;
  float wob2 = vnoise(vec2(q.x * 3.4 - p_salt * 0.6, q.y * 3.1 + p_salt * 1.1)) - 0.5;
  // Family 1: long folds fanning out from the tied neck, strongest low on the bulb.
  float ph1 = a * p_folds * 3.4 + p_bend * (1.6 * sin(q.y * 4.2 + p_salt + 2.2 * wob) + 5.0 * wob * q.x + 1.3 * sin(r * 6.0 - p_salt + 2.0 * wob2)) + p_salt * 1.7 + p_shift;
  float v1 = abs(sin(ph1 * 0.5));
  float e1 = smoothstep(0.10, 0.34, r) * (1.0 - 0.80 * smoothstep(0.70, 1.30, r));
  // Family 2: cross crinkles bunched around the neck and lower bulb.
  float ph2 = r * p_crinkles * 7.6 + p_bend * (2.4 * sin(a * 3.2 + p_salt * 0.5 + 2.6 * wob2)) + p_salt * 2.3 - 0.62 * p_shift;
  float v2 = abs(sin(ph2 * 0.5));
  float e2 = smoothstep(0.92, 0.12, q.y) * smoothstep(0.04, 0.22, r) * (1.0 - smoothstep(0.52, 0.92, r));
  // Family 3: broad, soft undulation over the upper bulb.
  float ph3 = (q.x * 0.72 + q.y * 0.68) * p_folds * 1.6 + p_bend * 1.8 * sin(q.y * 2.5 - p_salt) + p_salt * 0.7 + 0.35 * p_shift;
  float v3 = abs(sin(ph3 * 0.5));
  float e3 = 0.28 + 0.72 * smoothstep(-0.55, 0.35, q.y);
  float h = (0.62 * e1 * pow(v1 + 0.05, 0.76) + 0.34 * e2 * pow(v2 + 0.05, 0.78) + 0.18 * e3 * pow(v3 + 0.05, 0.82)) * p_depth;
  // Dark pockets travel along the folds as p_slide swings.
  float pock1 = 0.62 + 0.38 * sin(a * 4.6 - p_slide * 2.6 + r * 3.2 + p_salt);
  float pock2 = 0.60 + 0.40 * sin(ph2 * 0.35 + p_slide * 2.2 + p_salt * 1.3);
  float pock3 = 0.66 + 0.34 * sin(ph3 * 0.6 - p_slide * 1.6 + p_salt);
  float vv1 = e1 * exp(-v1 * v1 * 13.0) * pock1;
  float vv2 = 0.74 * e2 * exp(-v2 * v2 * 16.0) * pock2;
  float vv3 = 0.42 * e3 * exp(-v3 * v3 * 21.0) * pock3;
  float valley = max(max(vv1, vv2), vv3);
  float crest = max(max(e1 * pow(v1, 18.0) * (0.55 + 0.45 * pock1), 0.84 * e2 * pow(v2, 18.0) * (0.55 + 0.45 * pock2)), 0.46 * e3 * pow(v3, 12.0) * pock3);
  return vec4(h, clamp(valley, 0.0, 1.0), clamp(crest, 0.0, 1.0), 1.0);
}
vec4 shape(vec2 uv) {
  // Balloon bulb and its small tied knot at the bottom.
  vec2 b = (uv - vec2(0.0, 0.09)) / vec2(0.81, 0.84);
  float dBody = (length(b) - 1.0) * 0.82;
  float dKnot = bwCapsule(uv, vec2(0.0, -0.70), vec2(0.0, -0.87), 0.074);
  float dCollar = length(vec2(uv.x, (uv.y + 0.70) * 2.3)) - 0.102;
  float d = bwSmin(dBody, min(dKnot, dCollar), 0.06);
  float onSkin = smoothstep(0.005, -0.035, dBody);

  float e = max(0.01, PIXEL * 0.8);
  vec4 f0 = bwField(uv);
  float hx = bwField(uv + vec2(e, 0.0)).x;
  float hy = bwField(uv + vec2(0.0, e)).x;
  vec2 grad = clamp(vec2(hx - f0.x, hy - f0.x) / e * 0.12, vec2(-1.7), vec2(1.7)) * onSkin;

  vec2 s = (uv - vec2(0.0, 0.09)) / vec2(0.81, 0.84);
  float r2 = min(dot(s, s), 0.97);
  vec3 bodyN = normalize(vec3(s.x * 0.80, s.y * 0.80, sqrt(1.0 - r2) + 0.12));
  vec3 L = normalize(vec3(0.80 * p_sway - 0.15, 0.64, 0.58));
  vec3 nrm = normalize(bodyN + vec3(-grad.x, -grad.y, 0.0));
  vec3 knotN = normalize(vec3(uv.x * 2.0, (uv.y + 0.78) * 1.1, 0.75));
  float lamSkin = clamp(dot(nrm, L), -0.4, 1.0);
  float lamKnot = clamp(dot(knotN, L), 0.0, 1.0);
  float lam = mix(lamKnot, lamSkin, onSkin);
  float strength = 0.55 + 0.45 * p_depth;

  if (p_pass < 0.5) {
    // The balloon skin: sphere-like shading with soft occluded creases and a tinted bounce near the rim.
    vec3 base = mix(c1, c0, clamp(0.36 + 1.95 * (lam - 0.42), 0.0, 1.0));
    base = mix(base, c2, 0.14 * p_depth * f0.y * onSkin);
    base *= 1.0 - 0.36 * p_depth * f0.y * onSkin;
    float rim = smoothstep(0.60, 0.99, length(s)) * onSkin;
    base = mix(base, c2, 0.12 * rim * (0.5 - 0.5 * lamSkin));
    base *= 1.0 - 0.16 * (1.0 - onSkin);
    return vec4(inked(base, d * 0.9), fillw(d, 0.16));
  }
  if (p_pass < 1.5) {
    // Moving shade: deep in the creases and on the flank turned away from the swinging light.
    float flank = smoothstep(0.14, -0.30, lamSkin);
    float crease = f0.y * (0.52 + 0.48 * clamp(0.5 - lamSkin * 0.9, 0.0, 1.0));
    float shade = clamp(onSkin * (crease + 0.46 * flank) * strength, 0.0, 1.0);
    vec3 col = mix(c1, c0, smoothstep(0.05, 0.55, shade));
    float mask = EDGE < 0.2 ? step(0.24, shade) : smoothstep(0.12, 0.58, shade);
    return vec4(col, mask * fillw(d, 0.12));
  }
  if (p_pass < 2.5) {
    // Thin ridge glints and a small hot specular that slides as the light swings.
    float lit = smoothstep(0.50, 0.90, lamSkin);
    float spec = pow(clamp(dot(nrm, normalize(L + vec3(0.0, 0.0, 1.2))), 0.0, 1.0), 28.0);
    float hi = clamp(onSkin * (1.15 * f0.z * lit + 0.62 * spec) * (0.55 + 0.45 * p_sheen), 0.0, 1.0);
    float mask = EDGE < 0.2 ? step(0.34, hi) : smoothstep(0.10, 0.50, hi);
    vec3 col = mix(c1, c0, smoothstep(0.10, 0.50, hi));
    return vec4(col, mask * fillw(d, 0.10));
  }
  // Glossy sheen: a narrow band of light and a thin rim catch sliding over the lit side.
  float dir = (s.x * 0.74 + s.y * 0.67) * 0.5;
  float sb = (dir + 0.24 * p_sway) / 0.075;
  float band = exp(-sb * sb);
  float catchRim = smoothstep(0.68, 0.99, length(s)) * smoothstep(0.10, 0.70, lamSkin + 0.35);
  float gl = clamp(onSkin * (0.62 * band + 0.34 * catchRim) * (0.65 + 0.35 * p_sheen), 0.0, 1.0);
  float mask = EDGE < 0.2 ? step(0.40, gl) : smoothstep(0.26, 0.72, gl);
  vec3 col = mix(mix(c1, c0, smoothstep(0.22, 0.72, gl)), c2, smoothstep(0.70, 0.95, gl));
  return vec4(col, mask * fillw(d, 0.08));
}`,
});
