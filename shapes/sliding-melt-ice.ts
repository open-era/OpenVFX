import { defineShape } from '../core/define.ts';

// A blocky slab of melting ice: clipped corners, a lit top face, a shaded front face and a wavy wet base.
export const meltIceChunk = defineShape({
  name: 'sliding-melt-ice-chunk',
  about: 'A faceted chunk of melting ice with a bright bevel, a fracture and a wet meniscus at its base.',
  params: { melt: 0.4, gleam: 0.75, facet: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.0, 1.06);
  float ax = abs(q.x);
  float ay = abs(q.y);
  // Blocky slab with clipped corners.
  float box = max(ax - 0.88, ay - 0.80);
  float corner = (ax + ay) - 1.48;
  float d = max(box, corner);
  // The lower rim sags into a shallow meniscus while it melts.
  float base = -q.y - 0.76 - 0.08 * p_melt * (0.5 + 0.5 * cos(q.x * 6.4 + PLAY * 6.2831853));
  d = max(d, base);
  float pen = 0.025 + 0.14 * EDGE;
  // A lit upper face over a shaded front face, with a darker right flank.
  float ridge = q.x * 0.52 + q.y * 0.86 + 0.06;
  float flank = q.x * 0.9 - q.y * 0.44 - 0.5;
  vec3 col = c0;
  col = mix(col, c1, 1.0 - smoothstep(-0.08 - pen, -0.08 + pen, ridge));
  col = mix(col, mix(c1, c0, 0.45), smoothstep(0.03 - pen, 0.03 + pen, flank) * 0.8);
  // Bright bevel along the ridge between the faces.
  float bevel = stroke(ridge - 0.07, 0.045 + 0.02 * p_gleam);
  col = mix(col, c2, bevel * (0.55 + 0.45 * p_gleam));
  // A fracture running down the front face catches light.
  float vein = abs(q.x * 0.54 - q.y * 0.84 + 0.16 + 0.07 * sin(q.y * 9.0 + PLAY * 6.2831853));
  float crack = fillw(vein - 0.022 - 0.012 * p_facet, 0.24);
  col = mix(col, mix(c2, c0, 0.25), crack * (0.4 + 0.4 * p_gleam));
  // A glossy wet streak across the lit top face.
  float sheen = stroke(q.x * 0.74 + q.y * 0.67 + 0.42 + 0.07 * p_facet, 0.05);
  col = mix(col, c2, sheen * smoothstep(0.08, 0.55, ridge) * (0.5 + 0.5 * p_gleam));
  // The melting base picks up a wet glint.
  float rim = (1.0 - smoothstep(-0.84, -0.72, q.y)) * (1.0 - smoothstep(0.72, 0.9, ax));
  col = mix(col, c2, rim * p_melt * 0.5);
  return vec4(inked(col, d), fillw(d, 0.5));
}`,
});

// A row of glossy puddles inside the streak's bounding quad: each cell of the streak holds one puddle that grows as
// the ice passes, holds, and shrinks away as the dry front reaches it.
export const meltPuddles = defineShape({
  name: 'sliding-melt-puddles',
  about: 'Glossy meltwater puddles with bright glints that open along the wet streak and dry away behind the ice.',
  params: { count: 9, run: 3.4, bow: 0.2, width: 0.62, head: 1, tail: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float count = max(p_count, 1.0);
  float s = 0.5 + q.x / max(p_run, 0.001);
  float along = s * count;
  float cell = floor(along);
  float h1 = hash21(vec2(cell * 1.31 + 2.1, 7.3 + PLAY * 11.0));
  float h2 = hash21(vec2(cell * 2.17 + 5.7, 1.9 + PLAY * 7.0));
  float h3 = hash21(vec2(cell * 3.07 + 8.3, 4.1 + PLAY * 5.0));
  float fs = (cell + 0.5 + (h1 - 0.5) * 0.55) / count;
  if (fs > p_head || fs < p_tail) return vec4(0.0);
  vec2 c;
  c.x = (fs - 0.5) * p_run;
  c.y = p_bow * (sin(3.14159265 * fs) - 0.5) + (h2 - 0.5) * p_width * 0.84;
  float grow = smoothstep(0.0, 0.035, p_head - fs);
  float dry = smoothstep(0.0, 0.035, fs - p_tail);
  float vis = grow * dry;
  float rx = p_width * (0.26 + 0.22 * h3) * (0.8 + 0.2 * sin(3.14159265 * fs)) * vis;
  float ry = rx * (0.4 + 0.18 * h2);
  if (vis < 0.002) return vec4(0.0);
  vec2 g = (q - c) / vec2(max(rx, 0.0005), max(ry, 0.0005));
  float rr = length(g);
  float sd = (rr - 1.0) * min(rx, ry);
  float body = fillw(sd, 0.16);
  vec2 gl = (q - c - vec2(-0.14 * rx, 0.2 * ry)) / vec2(max(rx * 0.55, 0.0005), max(ry * 0.5, 0.0005));
  float glint = fillw((length(gl) - 1.0) * min(rx * 0.55, ry * 0.5), 0.12);
  vec3 col = mix(c0, c1, smoothstep(0.25, 0.98, rr) * 0.8);
  col = mix(col, c2, glint * 0.8);
  return vec4(col, body);
}`,
});
