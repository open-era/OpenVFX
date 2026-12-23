// Custom shaders for ambient.glossy-handprint-slide: a wet glossy handprint with a plump palm and five
// fanned digits, a polished rounded handrail, and a turned lacquered stair spindle.
import { defineShape } from '../core/define.ts';

/**
 * A glossy wet handprint. Fingers point along +x and the thumb hangs below, so the print reads as a palm
 * pressed flat along a rail. c0 deep wet rim, c1 main print body, c2 hard catchlights and wet specular pools.
 */
export const glossyHandprint = defineShape({
  name: 'glossy-handprint',
  about: 'A splayed glossy handprint with a plump palm and five fanned digits, a deep wet rim and sharp catchlights.',
  params: { scale: 1, fan: 1, gloss: 1 },
  thin: '',
  glsl: `float ghSeg(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b - a;
  float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0);
  return length(p - a - ab * t);
}
float ghSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float ghDigit(vec2 p, vec2 root, vec2 tip, float r, float fan) {
  vec2 t = vec2(tip.x, root.y + (tip.y - root.y) * fan);
  return ghSeg(p, root, t) - r;
}
float ghHand(vec2 p, float fan) {
  vec2 e = (p - vec2(-0.16, 0.12)) / vec2(0.38, 0.38);
  float palm = (length(e) - 1.0) * 0.38;
  float wrist = ghSeg(p, vec2(-0.68, 0.06), vec2(-0.40, 0.10)) - 0.22;
  float fingers = ghDigit(p, vec2(-0.08, 0.38), vec2(0.68, 0.56), 0.082, fan);
  fingers = min(fingers, ghDigit(p, vec2(-0.02, 0.17), vec2(0.82, 0.20), 0.088, fan));
  fingers = min(fingers, ghDigit(p, vec2(-0.03, -0.04), vec2(0.76, -0.14), 0.084, fan));
  fingers = min(fingers, ghDigit(p, vec2(-0.10, -0.24), vec2(0.58, -0.42), 0.074, fan));
  float thumb = ghDigit(p, vec2(-0.38, -0.10), vec2(-0.14, -0.62), 0.094, fan);
  float d = ghSmin(palm, wrist, 0.07);
  d = ghSmin(d, fingers, 0.055);
  d = ghSmin(d, thumb, 0.075);
  return d;
}
float ghEll(vec2 p, vec2 c, vec2 r, float ang) {
  float cs = cos(ang);
  float sn = sin(ang);
  vec2 d = p - c;
  vec2 q = vec2(d.x * cs + d.y * sn, -d.x * sn + d.y * cs) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  float sc = max(0.01, p_scale);
  if (p_scale < 0.08) return vec4(0.0);
  bool cel = EDGE < 0.2;
  float soft = smoothstep(0.15, 0.4, EDGE);
  vec2 p = uv / sc;
  float fan = clamp(p_fan, 0.65, 1.45);
  float d = ghHand(p, fan);
  float duv = d * sc;
  float eps = 0.014;
  vec2 g = vec2(
    ghHand(p + vec2(eps, 0.0), fan) - ghHand(p - vec2(eps, 0.0), fan),
    ghHand(p + vec2(0.0, eps), fan) - ghHand(p - vec2(0.0, eps), fan));
  vec2 n = g / max(length(g), 1e-4);
  float ndl = dot(n, normalize(vec2(-0.52, 0.85)));
  float gloss = clamp(p_gloss, 0.0, 2.0);
  float pool = ghEll(p, vec2(-0.30, 0.28), vec2(0.16, 0.055), -0.15);
  pool = min(pool, ghEll(p, vec2(-0.42, 0.02), vec2(0.075, 0.034), 0.55));
  pool = min(pool, ghEll(p, vec2(0.43, 0.49), vec2(0.13, 0.020), 0.233));
  pool = min(pool, ghEll(p, vec2(0.56, 0.185), vec2(0.15, 0.022), 0.036));
  pool = min(pool, ghEll(p, vec2(0.50, -0.085), vec2(0.14, 0.020), -0.126));
  pool = min(pool, ghEll(p, vec2(0.38, -0.335), vec2(0.11, 0.018), -0.259));
  pool = min(pool, ghEll(p, vec2(-0.22, -0.44), vec2(0.09, 0.021), -1.14));
  float crescent = smoothstep(0.25, 0.85, ndl) * smoothstep(-0.17, -0.085, d) * (1.0 - smoothstep(-0.07, -0.045, d));
  vec3 col;
  if (cel) {
    col = mix(c1, c0, step(-0.045, d));
    float rimShine = step(0.35, ndl) * step(-0.16, d) * step(d, -0.085);
    float blob = step(pool, 0.018 * gloss);
    col = mix(col, c2, max(rimShine, blob));
  } else {
    float lit = clamp(0.5 + 0.5 * ndl, 0.0, 1.0);
    float rim = smoothstep(-0.11, -0.005, d);
    col = mix(c0, c1, clamp(0.34 + 0.60 * lit - 0.22 * rim, 0.0, 1.0));
    col = mix(col, c0, rim * clamp(0.5 - 0.6 * ndl, 0.0, 0.55));
    float hl = max(smoothstep(-0.030 * gloss, 0.008, -pool), crescent * 0.5 * min(1.0, gloss + 0.15));
    col = mix(col, c2, clamp(hl * (0.45 + 0.55 * gloss), 0.0, 1.0));
  }
  float body = fill(duv);
  float edgeFade = (1.0 - smoothstep(0.88, 0.99, max(abs(uv.x), abs(uv.y))));
  float bloom = cel ? 0.0 : soft * 0.14 * (0.5 + 0.5 * gloss) * halo(max(duv, 0.0), 0.13) * edgeFade;
  float a = max(body * edgeFade, bloom);
  float inkD = duv * 1.8;
  vec3 outCol = mix(c0, inked(col, inkD), smoothstep(0.0, 0.5, body));
  return vec4(outCol, a);
}`,
});

/**
 * A polished rounded handrail seen side-on. The quad is wide and thin, so the shader works in its own
 * isotropic coordinates to keep the rounded ends and the cylindrical gloss band even.
 * c0 deep shaded underside, c1 rail body, c2 bright specular band along the upper face.
 */
export const glossyRail = defineShape({
  name: 'glossy-banister-rail',
  about: 'A polished rounded handrail with a deep underside, long grain, and a bright specular band along its top.',
  params: { thickness: 0.84, gloss: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float a = max(ASPECT, 1.0);
  vec2 q = uv * vec2(a, 1.0);
  float r = clamp(p_thickness, 0.45, 0.96);
  float d = length(vec2(max(abs(q.x) - (a - 0.6 - r), 0.0), q.y)) - r;
  float n = clamp(q.y / r, -1.0, 1.0);
  float g = clamp(p_gloss, 0.0, 2.0);
  vec3 col;
  if (EDGE < 0.2) {
    col = n > 0.26 ? c1 : c0;
    if (n > 0.48 && n < 0.78) col = c2;
  } else {
    col = mix(c0, c1, smoothstep(0.12, 0.82, n) * 0.9);
    col = mix(col, c0, (1.0 - smoothstep(-1.0, -0.35, n)) * 0.55);
    float grain = vnoise(vec2(q.x * 1.35 + PLAY * 6.0, q.y * 2.4));
    col = mix(col, c0, smoothstep(0.56, 0.9, grain) * 0.18);
    float band = smoothstep(0.34, 0.56, n) * (1.0 - smoothstep(0.62, 0.92, n));
    float hot = smoothstep(0.58, 0.68, n) * (1.0 - smoothstep(0.72, 0.84, n));
    col = mix(col, c2, clamp((band * 0.4 + hot * 0.82) * g, 0.0, 1.0));
  }
  float cov = fill(d);
  vec3 outCol = inked(col, d);
  return vec4(outCol, cov);
}`,
});

/**
 * A turned lacquered stair spindle: slender neck, collar bead, swollen vase belly, slim lower stem and a
 * spreading foot. c0 shaded side, c1 lit body, c2 vertical specular streak.
 */
export const glossyBaluster = defineShape({
  name: 'glossy-banister-baluster',
  about: 'A turned lacquered stair spindle with a vase belly and wide foot, shaded with a cylindrical gloss streak.',
  params: { gloss: 1 },
  thin: '',
  glsl: `float bsSeg(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b - a;
  float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0);
  return length(p - a - ab * t);
}
float bsSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(max(ASPECT, 0.05), 1.0);
  float neck = bsSeg(q, vec2(0.0, 0.92), vec2(0.0, 0.66)) - 0.070;
  vec2 eb = (q - vec2(0.0, 0.63)) / vec2(0.110, 0.060);
  float bead = (length(eb) - 1.0) * 0.060;
  vec2 ev = (q - vec2(0.0, 0.14)) / vec2(0.135, 0.400);
  float belly = (length(ev) - 1.0) * 0.135;
  float stem = bsSeg(q, vec2(0.0, -0.22), vec2(0.0, -0.80)) - 0.075;
  vec2 ef = (q - vec2(0.0, -0.88)) / vec2(0.135, 0.085);
  float foot = (length(ef) - 1.0) * 0.085;
  float d = bsSmin(neck, bead, 0.050);
  d = bsSmin(d, belly, 0.100);
  d = bsSmin(d, stem, 0.070);
  d = bsSmin(d, foot, 0.050);
  float nx = clamp(q.x / 0.135, -1.0, 1.0);
  float g = clamp(p_gloss, 0.0, 2.0);
  vec3 col;
  if (EDGE < 0.2) {
    col = nx < -0.28 ? c1 : c0;
    if (nx > -0.70 && nx < -0.44) col = c2;
  } else {
    col = mix(c0, c1, (1.0 - smoothstep(-0.45, 0.42, nx)) * 0.9);
    col = mix(col, c0, smoothstep(0.30, 1.0, nx) * 0.55);
    float band = smoothstep(-0.76, -0.60, nx) * (1.0 - smoothstep(-0.44, -0.28, nx));
    col = mix(col, c2, clamp(band * 0.75 * g, 0.0, 1.0));
  }
  float cov = fill(d);
  vec3 outCol = inked(col, d);
  return vec4(outCol, cov);
}`,
});
