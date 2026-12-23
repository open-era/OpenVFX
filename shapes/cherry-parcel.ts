import { defineShape } from '../core/define.ts';

export const parcelLining = defineShape({
  name: 'parcel-lining',
  about: 'Square tissue lining with diagonal valleys and shade beneath the lifted folds.',
  params: { shade: 0.5, grain: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv) * 1.2;
  float edge = (max(a.x, a.y) - 0.91) / 1.2;
  float valley = a.x - a.y;
  float facet = smoothstep(-0.03, 0.03, valley);
  vec3 paper = mix(c0, c1, 0.14 + 0.12 * facet + 0.09 * uv.y);
  paper *= 0.92 + 0.08 * vnoise(uv * 44.0 + p_grain);
  paper *= 1.0 - (0.1 + p_shade * 0.48) * smoothstep(0.52, 0.94, max(a.x, a.y));
  paper = mix(paper, c2, 0.35 * stroke(valley, 0.014));
  return vec4(inked(paper, edge * 2.0), fillw(edge, 0.3));
}`,
});

export const parcelFold = defineShape({
  name: 'parcel-fold',
  about: 'A triangular corner hinged to the lining, with a scored spine and double printed margin.',
  params: { angle: 0, reach: 0.52, grain: 1, bias: 0.05, band: 0.06 },
  glsl: `vec4 shape(vec2 uv) {
  // Project a rotating flap onto the paper plane. The raised tip leans towards the viewer.
  float lift = sin(p_angle);
  float run = -cos(p_angle) * p_reach;
  float dy = uv.y - 0.445;
  float t = dy / (abs(run) < 0.001 ? 0.001 : run);
  float x = uv.x - t * (p_bias + 0.085 * lift);
  float halfBase = 0.447 * (1.0 - t) * (1.0 + 0.15 * lift);
  float slope = abs(run) / length(vec2(run, 0.447));
  float seam = (abs(x) - halfBase) * slope;
  float d = max(seam, max(-t, t - 1.0) * abs(run));
  float panel = smoothstep(-0.006, 0.006, x);
  float back = smoothstep(-0.02, 0.02, run);
  vec3 face = mix(c0, c1, 0.15 + 0.26 * panel + 0.12 * t);
  face = mix(face, c2, back * (0.32 + 0.22 * panel));
  face *= 0.82 + 0.11 * t + 0.11 * lift + 0.06 * vnoise(uv * 87.0 + p_grain);
  face *= 1.0 - 0.26 * exp(-abs(dy) * 42.0);
  float lines = max(stroke(seam + p_band, 0.013), stroke(seam + p_band * 0.55, 0.005));
  face = mix(face, mix(c2, c1, back), 0.82 * lines);
  face = mix(face, c2, 0.34 * stroke(x, 0.008));
  return vec4(inked(face, d * 3.0), fillw(d, 0.12) * smoothstep(0.001, 0.024, abs(run)));
}`,
});

export const cherryPair = defineShape({
  name: 'parcel-cherries',
  about: 'Two dimpled cherries with curved joined stems, a veined leaf and glossy rounded skins.',
  params: { radius: 0.37, leaf: 0.57, lean: 0.09, gloss: 0.8, tone: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 joinPt = vec2(p_lean, 0.68);
  vec2 q = uv - joinPt;
  float a = -q.x / p_leaf;
  float crossLeaf = q.y + 0.2 * a - 0.045 * sin(3.14159 * a);
  float leaf = abs(crossLeaf) - 0.14 * (4.0 * a * (1.0 - a));
  vec3 leafColor = mix(c0, c1, 0.48 + 0.42 * step(0.0, crossLeaf));
  leafColor = mix(leafColor, c2, 0.54 * stroke(crossLeaf, 0.017));
  vec3 rgb = inked(leafColor, leaf * 2.7);
  float alpha = fillw(leaf, 0.18);
  for (int i = 0; i < 2; ++i) {
    float side = i == 0 ? -1.0 : 1.0;
    vec2 center = vec2(side * 0.33, -0.24 - 0.086 * side);
    float r = p_radius * (1.0 + 0.054 * side);
    vec2 stem = center + vec2(-side * 0.035, r * 0.72);
    float s = clamp((uv.y - stem.y) / (joinPt.y - stem.y), 0.0, 1.0);
    vec2 curve = mix(stem, joinPt, s);
    curve.x += side * 0.34 * s * (1.0 - s);
    float twig = length(uv - curve) - 0.026 - 0.009 * s;
    float wire = fillw(twig, 0.07);
    rgb = mix(rgb, mix(c0, c1, 0.36) * 0.44, wire);
    alpha = max(alpha, wire);
    vec2 shadow = (uv - center - vec2(0.055, -0.064)) / r;
    float shade = fillw((length(shadow * vec2(0.98, 1.07)) - 1.0) * r, 0.35);
    rgb = mix(rgb, c0 * 0.39, shade * (1.0 - alpha));
    alpha = max(alpha, shade * (EDGE > 0.2 ? 0.46 : 1.0));
    vec2 v = (uv - center) / r;
    v.x += side * 0.09 * v.y;
    v.y *= 1.06;
    v.y += 0.2 * exp(-18.0 * v.x * v.x) * smoothstep(0.32, 0.82, v.y);
    float edge = (length(v) - 1.0) * r;
    float z = sqrt(max(0.0, 1.0 - dot(v,v)));
    vec3 n = vec3(v, z);
    float key = max(0.0, dot(n, vec3(-0.52, 0.61, 0.59)));
    float rim = pow(abs(1.0 - z), 2.0);
    vec3 skin = mix(c0, c1, 0.09 + 0.24 * key + 0.25 * rim);
    skin *= p_tone * (0.24 + 0.77 * key + 0.74 * rim);
    vec2 glint = (v - vec2(-0.42, 0.47)) * vec2(1.0, 1.65);
    glint.y -= glint.x * 0.55;
    float shine = max(fillw(length(glint) - 0.19, 0.19), fillw(length(v - vec2(-0.67, 0.18)) - 0.074, 0.08));
    vec3 reflection = mix(c2, c1, 0.32) * 1.23;
    skin = mix(skin, reflection, p_gloss * (0.8 * shine + 0.2 * pow(key, 12.0)));
    float cover = fillw(edge, 0.19);
    rgb = mix(rgb, inked(skin, edge * 2.4), cover);
    alpha = max(alpha, cover);
  }
  return vec4(rgb, alpha);
}`,
});
