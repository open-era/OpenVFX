import { defineShape } from '../core/define.ts';

/** Orthographic view down onto a beetle. Each pass uses the same local shell coordinates. */
export const stripedBeetle = defineShape({
  name: 'striped-beetle',
  about: 'Jointed feet, a domed wing case and speckled crossbars mapped onto its surface.',
  params: { pass: 0, breadth: 0.48, bars: 4, coverage: 0.52, grain: 0.019, contrast: 0.37,
    phase: 0, drift: 0, wobble: 0, salt: 0 },
  glsl: `float legSegment(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 axis = b - a;
  float f = clamp(dot(p - a, axis) / dot(axis, axis), 0.0, 1.0);
  return length(p - a - f * axis) - mix(ra, rb, f);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  float side = sign(uv.x);
  if (p_pass < 0.5) {
    float stepY = side * 0.034 * p_wobble;
    float d = 2.0;
    float joint = 2.0;
    for (int i = 0; i < 3; i++) {
      float j = float(i) - 1.0;
      vec2 root = vec2(0.18, 0.05 + 0.22 * j);
      vec2 knee = vec2(p_breadth + 0.17 - 0.086*j*j, 0.01 + 0.34*j + 0.3*stepY);
      vec2 heel = vec2(knee.x + 0.08 - 0.13*j*j, -0.07 + 0.56*j + stepY*(2.0*j*j-1.0));
      vec2 toe = heel + vec2(0.082, 0.078*j - 0.026);
      d = min(d, legSegment(q, root, knee, 0.052, 0.03));
      d = min(d, legSegment(q, knee, heel, 0.024, 0.04));
      d = min(d, legSegment(q, heel, toe, 0.019, 0.012));
      joint = min(joint, length(q - knee) - 0.039);
    }
    vec2 base = vec2(0.12, 0.57);
    vec2 bend = vec2(0.21 + stepY, 0.8);
    vec2 tip = vec2(0.37 + 1.5*stepY, 0.89 - stepY);
    d = min(d, legSegment(q, base, bend, 0.019, 0.012));
    d = min(d, legSegment(q, bend, tip, 0.012, 0.021));
    joint = min(joint, length(q - tip) - 0.035);
    d = min(d, joint);
    vec3 paint = mix(c0 * 0.62, c1, fillw(joint, 0.05));
    return vec4(inked(paint, 3.8*d), fillw(d, 0.09));
  }
  // Intersect the view ray with the ellipsoid and use the front hit for both light and texture.
  vec2 axes = vec2(p_breadth, 0.67);
  vec2 xy = (uv + vec2(0.0, 0.185)) / axes;
  float z = sqrt(max(0.0, 1.0 - dot(xy, xy)));
  vec3 n = normalize(vec3(xy / axes, z / 0.37));
  float key = max(0.0, dot(n, normalize(vec3(-0.48, 0.46, 0.76))));
  float edge = max((length(xy) - 1.0) * axes.x, uv.y - 0.30 + 0.40*q.x*q.x);
  float groove = q.x - 0.011;
  if (p_pass < 1.5) {
    float head = (length((uv - vec2(0.0, 0.51)) / vec2(0.246, 0.197)) - 1.0) * 0.2;
    float collar = (length((uv - vec2(0.0, 0.329)) / vec2(0.365, 0.218)) - 1.0) * 0.23;
    float eye = length(q - vec2(0.208, 0.557)) - 0.075;
    vec3 face = c0 * (0.35 + 0.48*fillw(head+0.043, 0.14));
    face = mix(face, mix(c1, c0 * 0.26, fillw(eye+0.019, 0.05)), fillw(eye, 0.09));
    face = mix(face, c2, fillw(length(q-vec2(0.191,0.575))-0.018, 0.03));
    face = mix(face, mix(c1, c0 * 0.49, fillw(collar+0.034, 0.08)), fillw(collar, 0.15));
    float rim = fillw(edge + 0.029, 0.1);
    vec3 shell = mix(c1 * 0.82, c0 * (0.19 + 0.41 * key), rim);
    shell *= 0.55 + 0.45 * fillw(-groove, 0.03);
    float boundary = min(min(head, eye), min(collar, edge));
    return vec4(inked(mix(face, shell, fillw(edge, 0.13)), 2.4*boundary), fillw(boundary, 0.19));
  }
  // Keep the last pair clear of the tapered tail and roll the ends down the flanks.
  float arc = (uv.y + 0.728 + 0.105*(1.0-z) + 0.026 * sin(13.0*q.x)) / 1.005;
  float band = clamp(floor(arc * p_bars), 0.0, p_bars - 1.0);
  float bar = abs(arc * p_bars - band - 0.5) - 0.5 * p_coverage;
  float mask = max(max(edge + 0.045, -groove + 0.006), bar * 1.005 / p_bars);
  // Fine scales stay at their surface coordinates. Only their individual reflectance changes.
  vec2 skin = vec2(asin(clamp(xy.x, -1.0, 1.0)), asin(clamp(xy.y, -1.0, 1.0))) * axes;
  vec2 cell = floor(skin / max(p_grain, PIXEL) + p_salt);
  float r = hash21(cell);
  float bias = hash21(cell + 19.43);
  float noise = 0.46*(r-0.5) + 0.60*sin(6.283185*bias + p_phase) + 0.28*cos(6.283185*r + p_drift);
  vec3 pigment = mix(c1, c0, 0.3 + 0.7*key);
  pigment = mix(pigment, c2, clamp(noise*p_contrast, 0.0, 0.85));
  pigment *= 1.0 + min(noise*p_contrast, 0.0);
  return vec4(pigment, fillw(mask, 0.07));
}`,
});
