import { defineShape } from '../core/define.ts';

// One pendant on the strand. The four letterforms are strokes in the face of the tile.
export const rnaBase = defineShape({
  name: 'rna-base',
  about: 'A lettered nucleotide with a short stalk and a pearl at the backbone.',
  params: { letter: 0, lit: 0, weight: 1 },
  glsl: `float rnaLine(vec2 q, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(q - a - v * clamp(dot(q - a, v) / dot(v, v), 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, (uv.y - 0.26) * 2.2);
  vec2 b = abs(q) - vec2(0.59, 0.84);
  float tile = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.24;
  float pin = min(length(q + vec2(0.0, 2.02)) - 0.32, rnaLine(q, vec2(0.0,-1.99), vec2(0.0,-0.85)) - 0.118);
  float glyph;
  vec2 m = vec2(abs(q.x), q.y);
  if (p_letter < 0.5) {
    glyph = min(rnaLine(m, vec2(0.0,0.61), vec2(0.44,-0.61)), rnaLine(m, vec2(0.0,-0.19), vec2(0.28,-0.19)));
  } else if (p_letter < 1.5) {
    glyph = abs(length(vec2(m.x, min(q.y + 0.21, 0.0))) - 0.41);
    glyph = max(glyph, q.y - 0.59);
  } else {
    vec2 r = vec2(q.x, max(abs(q.y) - 0.18, 0.0));
    glyph = max(abs(length(r) - 0.43), min(q.x - 0.18, 0.48 - abs(q.y)));
    if (p_letter > 2.5) {
      glyph = min(glyph, min(rnaLine(q, vec2(0.43,-0.36), vec2(0.43,0.0)), rnaLine(q, vec2(0.43,0.0), vec2(0.05,0.0))));
    }
  }
  vec3 face = mix(mix(c1, c0, 0.16 + 0.12 * q.y), c2, p_lit);
  vec3 rim = mix(c0, c2, p_lit);
  vec3 letter = mix(c2, c1 * 0.24, smoothstep(0.23, 0.66, p_lit));
  vec3 paint = mix(rim, face, fillw(tile + 0.105, 0.15));
  paint = mix(paint, letter, fillw(glyph - max(0.123 * p_weight, PIXEL * 0.54), 0.13));
  paint = mix(paint, rim, fillw(pin, 0.19));
  float d = min(tile, pin);
  return vec4(inked(paint, d), fillw(d, 0.36));
}`,
});

export const rnaReader = defineShape({
  name: 'rna-reader',
  about: 'Two hooked corners, a pointed index and a pool of light over one triplet.',
  params: { power: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  float corner = max(abs(q.x - 0.79) - 0.16, abs(q.y - 0.59) - 0.046);
  corner = min(corner, max(abs(q.x - 0.91) - 0.04, abs(q.y - 0.43) - 0.17));
  float indexMark = max(q.x - (q.y - 0.57) * 0.74, q.y - 0.87);
  float d = min(corner, indexMark);
  float pool = length(vec2(q.x, (q.y + 0.09) * 1.28));
  float shine = EDGE * p_power * 0.47 * halo(pool, 0.96);
  return vec4(mix(c0, c1, fillw(d, 0.08)), max(shine, fillw(d, 0.12)));
}`,
});
