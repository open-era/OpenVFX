import { defineShape } from '../core/define.ts';

// An upright ice pop: rounded slab of frozen sweetness on a wooden stick. The quad's uv runs -1..1,
// one uv unit is the effect's shape size, so the body and stick keep their proportions at any size.
export const icePop = defineShape({
  name: 'ice-pop',
  about: 'An ice pop slab on a wooden stick with a glossy syrup band across its face.',
  params: { band: 1 },
  glsl: `
float sdRound(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 b = uv - vec2(0.0, 0.17);
  float body = sdRound(b, vec2(0.305, 0.455), 0.155);
  float stick = sdRound(uv - vec2(0.0, -0.55), vec2(0.048, 0.32), 0.035);
  float d = min(body, stick);
  float isStick = step(stick, body);

  // Left side in shadow (c1), lit face (c0), a wavy syrup band and a bevel highlight in c2.
  vec3 col = mix(c1, c0, smoothstep(-0.30, 0.24, b.x));
  float wave = -0.15 + 0.055 * sin(b.x * 9.0 + 1.2);
  float stripe = fillw(abs(b.y - wave) - 0.032 * p_band, 0.12);
  float inBody = step(body, 0.0);
  col = mix(col, c2, stripe * 0.85 * inBody);
  float shine = 1.0 - smoothstep(0.0, 0.07, abs(b.x + 0.19 + 0.12 * sin(b.y * 3.0 + 0.6)));
  col = mix(col, c2, shine * 0.55 * inBody);

  vec3 stickCol = mix(c2, c1, 0.3 + 0.35 * smoothstep(-0.05, 0.05, uv.x));
  col = mix(col, stickCol, isStick);
  return vec4(inked(col, d * 1.1), fill(d));
}`,
});

// The crystal crust on the face: faceted cells that creep up from the bottom edge, with bright seams
// and a few twinkling diamond glints inside the facets.
export const iceCoat = defineShape({
  name: 'ice-pop-crust',
  about: 'A crust of faceted ice crystals that covers an ice pop face from the bottom up with glinting seams.',
  params: { grow: 1, cover: 1, scale: 1 },
  glsl: `
float sdRound(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 b = uv - vec2(0.0, 0.17);
  float body = sdRound(b, vec2(0.285, 0.435), 0.155);
  float jag = (fbm(b * 6.0 + vec2(3.7, 1.9)) - 0.5) * 0.17;
  float front = mix(-0.54, 0.60, clamp(p_grow * p_cover, 0.0, 1.0)) + jag;
  float mask = max(body, b.y - front);

  // A full mosaic of faceted crystal cells: each cell is split into eight triangular planes
  // that meet at its centre, lit from the upper left, with bright seams between the planes.
  vec2 r = vec2(0.82 * b.x - 0.57 * b.y, 0.57 * b.x + 0.82 * b.y);
  float sc = 4.4 * p_scale;
  vec2 cv = r * sc;
  vec2 g = floor(cv);
  vec2 f = fract(cv) - 0.5;
  float a = atan(f.y, f.x);
  float oct = floor((a + 3.14159265) / 0.78539816);
  float h1 = hash21(g + vec2(oct * 13.7, oct * 7.1) + 3.1);
  float h2 = hash21(g + 31.7);
  float h3 = hash21(g + 57.3);

  // Lit facet: the octant facing the upper left is brightest, the lower right shaded.
  float ang = (oct + 0.5) * 0.78539816 - 3.14159265;
  float light = 0.5 + 0.5 * dot(vec2(cos(ang), sin(ang)), vec2(-0.6, 0.8));
  vec3 col = mix(c1, c0, 0.18 + 0.62 * h1);
  col = mix(col, c2, smoothstep(0.56, 0.98, h2) * 0.72);
  col = mix(col, c0, smoothstep(0.52, 1.0, light) * 0.55);
  col = mix(col, c1, smoothstep(0.55, 1.0, 1.0 - light) * 0.4);

  // Bright crystal seams along the cell border and between the triangular planes.
  float border = 0.5 - max(abs(f.x), abs(f.y));
  float b1 = 1.0 - smoothstep(0.0, 0.03, border);
  float sb = abs(fract((a + 3.14159265) / 0.78539816) - 0.5) * 0.78539816 * length(f);
  float b2 = (1.0 - smoothstep(0.0, 0.035, sb)) * smoothstep(0.05, 0.2, length(f));
  float seam = max(b1, b2 * 0.8);
  col = mix(col, c0, seam * 0.85);

  // Twinkling four-point star on some crystal cells.
  float cross1 = abs(f.x) * 2.2 + abs(f.y) * 7.5;
  float cross2 = abs(f.y) * 2.2 + abs(f.x) * 7.5;
  float star = 1.0 - smoothstep(0.0, 0.085, min(cross1, cross2));
  float pulse = smoothstep(0.4, 0.95, 0.5 + 0.5 * sin(T * (2.6 + 4.2 * h2) + h3 * 6.2831853 + PLAY * 6.2831853));
  col = mix(col, c0, star * pulse * step(0.66, h3) * 0.95);

  // Bright crystalline lip along the growing front.
  float lip = 1.0 - smoothstep(0.0, 0.05, abs(mask));
  col = mix(col, c0, lip * 0.75);
  return vec4(inked(col, mask), fillw(mask, 0.3));
}`,
});
