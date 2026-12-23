// Shapes for the sunset statue climb: the low dusk sun, the cast shadow on the ground, the dusk bands
// that wrap the statue, and the 2D fallback pieces for the solid statue meshes.
// Colours arrive as roles: c0, c1 and c2 are the layer's color, color2 and color3.
import { defineShape } from '../core/define.ts';

/** A low warm sun with horizontal dusk slits across its lower half; soft halo in soft styles, crisp in flat ones. */
export const sunsetDisc = defineShape({
  name: 'sunset-disc',
  about: 'A low warm sun with horizontal dusk slits across its lower half and a soft halo in soft styles.',
  params: { sun: 0.5, level: 0.0, slits: 3, soft: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 d = uv - vec2(0.0, p_level);
  float r = length(d);
  float sd = r - p_sun;
  float s = clamp((p_level - uv.y) / max(p_sun, 0.02), 0.0, 1.0);
  float k = fract(s * p_slits + 0.08);
  float gap = (uv.y < p_level) ? smoothstep(0.24, 0.36, k) * (1.0 - smoothstep(0.74, 0.86, k)) : 0.0;
  vec3 disc = mix(c2, c0, smoothstep(-p_sun, p_sun * 0.55, d.y));
  vec3 rim = mix(disc, c1, 1.0 - smoothstep(0.80, 1.0, r / max(p_sun, 0.02)));
  vec3 discCol = inked(rim, sd * 1.6 * SIZE.y);
  float inside = fillw(sd, 0.7);
  float insideA = inside * (1.0 - gap);
  float haloA = p_soft * exp(-max(sd, 0.0) / 0.26) * 0.55 * (1.0 - smoothstep(0.72, 1.0, r));
  vec3 col = mix(c1, discCol, inside);
  return vec4(col, max(insideA, haloA * (1.0 - inside)));
}`,
});

/** The long cast shadow of a statue laid across the ground: wide rock base at one end, crowned head and tip at the other. */
export const groundCast = defineShape({
  name: 'ground-cast',
  about: 'The long cast shadow of a statue laid across the ground, from its wide base to its crowned tip.',
  params: { aspect: 2.6 },
  glsl: `float boxSd(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
float ellSd(vec2 p, vec2 r) { return (length(p / r) - 1.0) * min(r.x, r.y); }
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_aspect, uv.y);
  float L = p_aspect;
  float base = ellSd(q - vec2(-L * 0.70, 0.0), vec2(0.16 * L, 0.78));
  float shaft = boxSd(q - vec2(-L * 0.20, 0.0), vec2(0.44 * L, 0.42), 0.20);
  float head = ellSd(q - vec2(L * 0.36, 0.0), vec2(0.15 * L, 0.58));
  float dx = q.x - L * 0.42;
  float hw = 0.40 * max(1.0 - dx / (L * 0.46), 0.0);
  float tip = max(abs(q.y) - hw, max(-dx, dx - L * 0.46));
  float d = min(min(base, shaft), min(head, tip));
  vec3 col = mix(c1, c0, (1.0 - smoothstep(-0.02, 0.34, d)));
  return vec4(col, fill(d));
}`,
});

/** One dusk band wrapping the front of the statue: a tapered crescent that shades from a dark lower edge to a bright upper rim. */
export const duskBand = defineShape({
  name: 'dusk-band',
  about: 'A wrapped dusk band across a statue: a tapered crescent that shades from a dark lower edge to a bright upper rim.',
  params: { bow: 0.26, thin: 0.34 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x / 0.94;
  float span = sqrt(max(1.0 - x * x, 0.0));
  float yc = -p_bow * (1.0 - x * x) + p_bow * 0.10;
  float th = p_thin * span;
  float dy = uv.y - yc;
  float d = abs(dy) - th;
  float across = dy / max(th, 0.02);
  vec3 col = mix(c0, c1, smoothstep(-0.55, 0.45, across));
  col = mix(col, c2, smoothstep(0.30, 0.88, across) * 0.8);
  float mask = 1.0 - smoothstep(0.86, 0.94, abs(uv.x));
  return vec4(inked(col, d * 1.5 * SIZE.y), fillw(d, 0.5) * mask);
}`,
});

/** 2D-host fallback for one solid stone piece of the statue: plinth, shaft, shoulders, head, crown spire or raised arm. */
export const statuePiece = defineShape({
  name: 'statue-piece',
  about: 'A shaded stone piece of a statue silhouette (plinth, shaft, shoulders, head, crown or raised arm) for 2D hosts.',
  params: { piece: 0, aspect: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_aspect, uv.y);
  float d = 1.0;
  if (p_piece < 0.5) {
    float hw = mix(0.92, 0.60, clamp((q.y + 0.92) / 1.84, 0.0, 1.0));
    d = max(abs(q.x) - hw, abs(q.y) - 0.88) - 0.06;
  } else if (p_piece < 1.5) {
    float hw = mix(0.82, 0.66, clamp((q.y + 0.9) / 1.8, 0.0, 1.0));
    d = max(abs(q.x) - hw, abs(q.y) - 0.90) - 0.05;
  } else if (p_piece < 2.5) {
    float e = (length(vec2(q.x / 0.95, (q.y + 0.88) / 1.78)) - 1.0) * 0.95;
    d = max(e, -q.y - 0.88);
  } else if (p_piece < 3.5) {
    d = length(q * vec2(1.08, 1.0)) - 0.86;
  } else if (p_piece < 4.5) {
    float hw = 0.56 * clamp((0.94 - q.y) / 1.84, 0.0, 1.0);
    d = max(abs(q.x) - hw, abs(q.y) - 0.92);
  } else {
    float hh = 0.54 * clamp((0.94 - q.x) / 1.84, 0.0, 1.0);
    d = max(abs(q.y) - hh, abs(q.x) - 0.92);
  }
  float shade = 0.80 + 0.20 * (1.0 - smoothstep(-0.9, 0.9, q.x));
  vec3 col = mix(c1, c0, shade);
  return vec4(inked(col, d * 1.6 * SIZE.y), fillw(d, 0.55));
}`,
});
