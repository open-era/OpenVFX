import { defineShape } from '../core/define.ts';

// The broad planes of the neck meet a narrow, downward-sloping face. Distances
// along and across the face keep the brow, noseband and bit on the same axis.
export const horseRelief = defineShape({
  name: 'horse-relief',
  about: 'A horse head in profile cut into a fluted mane, with a polished eye and incised bridle.',
  params: { beat: 0, grain: 0, locks: 7, depth: 0.06 },
  glsl: `
float cutLine(vec2 p, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(p - a - v * clamp(dot(p - a, v) / dot(v, v), 0.0, 1.0));
}
float earCut(vec2 p) {
  return max(abs(p.x - 0.38 * p.y) + 0.42 * p.y - 0.105, max(-p.y, p.y - 0.24));
}
vec4 shape(vec2 uv) {
  float y = uv.y;
  float t = clamp((y + 0.65) / 1.25, 0.0, 1.0);
  float back = -0.60 + 0.13 * t + 0.49 * pow(t, 5.0);
  float chest = 0.015 + 0.38 * pow(abs(y + 0.13) * 1.74, 2.0);
  float neck = max(max(back - uv.x, uv.x - min(0.31, chest)), max(-0.66 - y, y - 0.58));
  float lock = fract((t + 0.22 * uv.x) * p_locks);
  float flute = uv.x - back - 0.055 + 0.11 * t;
  float mane = max(max(-flute - 0.145 + 0.10 * lock, flute - 0.15), max(-0.57 - y, y - 0.57));
  vec2 q = uv - vec2(0.15, 0.43);
  vec2 face = vec2(dot(q, vec2(0.8, -0.6)), dot(q, vec2(0.6, 0.8)));
  float nose = max(abs(face.y) - (0.225 - 0.12 * face.x), max(-face.x, face.x - 0.71));
  float muzzle = length(face - vec2(0.65, -0.02)) - 0.148;
  float cheek = length(q + vec2(0.035, 0.04)) - 0.298;
  float ear = min(earCut(uv - vec2(0.115, 0.59)), earCut(vec2(-uv.x - 0.038, y - 0.565)));
  float head = min(min(nose, muzzle), min(cheek, ear));
  float d = min(head, min(neck, mane));
  float edge = max(0.009, PIXEL * 0.55);
  float veins = 0.5 + 0.5 * sin(67.0 * (uv.x + 0.17 * y - 0.33 * y * y) + 2.1 * sin(y * 8.0 + p_grain));
  vec3 body = mix(c1, c0, 0.42 + 0.38 * t + 0.10 * veins);
  float bevel = fillw(abs(d + p_depth * 0.5) - p_depth * 0.5, 0.08);
  body = mix(body, c1, fillw(uv.x + 0.24 + 0.34 * y - 0.32 * y * y, 0.1) * 0.65);
  float crest = fillw(max(mane, flute - 0.14), 0.08) * (1.0 - fillw(cheek, 0.08));
  vec3 ridge = mix(c1, c2, (0.55 + 0.45 * p_beat) * smoothstep(0.35, 0.95, lock));
  body = mix(body, ridge, crest);
  body = mix(body, mix(c1 * 0.52, c2, 0.22 + 0.78 * p_beat), bevel * 0.94);
  float facet = max(max(-face.y + 0.028, -face.x + 0.08), face.x - 0.545);
  body = mix(body, c0, 0.74 * fillw(facet, 0.08));
  float jaw = max(abs(cheek + 0.083) - edge, max(y - 0.40, uv.x - 0.27));
  float groove = abs(uv.x + 0.18 + 0.2 * y - 0.67 * y * y) - 1.55 * edge;
  body = mix(body, c1 * 0.48, fillw(min(jaw, max(groove, y - 0.145)), 0.045));
  // A lozenge cut into the shoulder, with opposite facets catching the downbeat.
  vec2 gem = uv + vec2(0.286 + 0.22 * (y + 0.29), 0.29);
  float cut = abs(gem.x) + abs(gem.y) * 0.53;
  float border = abs(cut - 0.124) - 0.012;
  body = mix(body, c1 * 0.42, fillw(border, 0.045));
  vec3 facetTint = mix(c1, c2, 0.26 + 0.74 * abs(step(0.0, gem.x * gem.y) - p_beat));
  body = mix(body, facetTint, fillw(cut - 0.076, 0.067));
  float band = max(abs(face.x - 0.525) - 0.036, abs(face.y) - 0.175);
  float rein = cutLine(uv, vec2(-0.045, 0.55), vec2(0.485, 0.015)) - 0.021;
  float bit = abs(length(uv - vec2(0.485, 0.015)) - 0.06) - 0.018;
  float trim = min(min(rein, bit), band);
  body = mix(body, c1 * 0.4, fillw(trim - 0.016, 0.04));
  body = mix(body, c2, fillw(trim, 0.035));
  float eye = length((uv - vec2(0.247, 0.44)) * vec2(0.84, 1.16)) - 0.059;
  float nostril = length((face - vec2(0.675, 0.038)) * vec2(1.0, 1.45)) - 0.042;
  float mouth = cutLine(face, vec2(0.62, -0.086), vec2(0.78, -0.068)) - 0.012;
  body = mix(body, c1 * 0.18, fillw(min(eye, min(nostril, mouth)), 0.035));
  body = mix(body, c2, fillw(length(uv - vec2(0.263, 0.452)) - max(0.022, edge), 0.02));
  return vec4(inked(body, d * 2.1), fillw(d, 0.16));
}`,
});

export const horsePlinth = defineShape({
  name: 'horse-plinth',
  about: 'A stepped socle with a row of diamond cuts catching the beat.',
  params: { beat: 0, cuts: 7 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv + vec2(0.115, 0.732);
  float lip = max(abs(p.x) - 0.546, abs(p.y - 0.086) - 0.034);
  float foot = max(abs(p.x) - 0.612, abs(p.y + 0.092) - 0.035);
  float block = max(abs(p.x) + 0.28 * p.y - 0.51, abs(p.y) - 0.085);
  float d = min(block, min(lip, foot));
  float diamond = abs(fract(p.x * p_cuts + 0.5) - 0.5) / p_cuts + abs(p.y) - (0.027 + 0.028 * p_beat);
  vec3 wood = mix(c1, c0, 0.45 + 0.4 * p.x);
  wood = mix(wood, c2, fillw(min(lip, diamond), 0.05));
  return vec4(inked(wood, d * 3.0), fillw(d, 0.1));
}`,
});

export const beatCrown = defineShape({
  name: 'horse-beat-crown',
  about: 'A curved bank of sound bars with alternating tall and short cuts.',
  params: { bars: 34, beat: 0, travel: 0.18, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float angle = atan(uv.x, uv.y + 0.00001);
  float spacing = 4.32 / p_bars;
  float sector = floor(angle / spacing + 0.5);
  float x = abs(angle - sector * spacing) * 0.74;
  float rhythm = 0.56 + 0.24 * cos(sector * 3.141593) + 0.20 * cos(sector * 1.27 + p_seed);
  float h = 0.034 + rhythm * (0.045 + 0.83 * p_travel * p_beat);
  float r = length(uv) - 0.716;
  float d = max(max(x - spacing * 0.19, max(-r, r - h)), abs(angle) - 2.18);
  vec3 tint = mix(c0, c1, smoothstep(0.0, h, r));
  tint = mix(tint, c2, fillw(h - r - 0.021, 0.025) * p_beat);
  return vec4(tint, fillw(d, 0.05));
}`,
});
