import { defineShape } from '../core/define.ts';

// Project a finite patch of point-up hexagons. The lower silhouette is also the
// top of the cut face, so changing the pitch never separates it from the cells.
export const honeycombCutaway = defineShape({
  name: 'honeycomb-cutaway',
  about: 'Open hexagonal wells, their exposed prismatic walls and a crest of light sinking down the bores.',
  params: { rings: 2, pitch: 0.72, depth: 2.4, lip: 0.1, decay: 2, wave: 0, seed: 0, pass: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float span = (p_rings + 0.5) * 1.732051 + 0.42;
  vec2 pt = uv * span;
  pt.y -= p_depth * 0.5;
  float x = abs(pt.x);
  float edge = 100.0;
  float face = 0.0;
  float rib = 0.0;
  float key = 0.0;
  // For each row intersected by this vertical ray, find its lowest V.
  for (int j = 0; j < 4; j++) {
    float row = float(j);
    float halfRow = p_rings - row * 0.5;
    float col = clamp(floor(x / 1.732051 + halfRow + 0.5) - halfRow, -halfRow, halfRow);
    float dx = x - col * 1.732051;
    float bottom = -1.5 * row - 1.0 + abs(dx) * 0.57735;
    if (row <= p_rings && abs(dx) <= 0.866026 && bottom < edge) {
      edge = bottom;
      face = step(0.0, dx * sign(pt.x));
      rib = min(abs(dx), 0.866026 - abs(dx));
      key = col * sign(pt.x) + 5.0 * row;
    }
  }
  float side = x - (p_rings + 0.5) * 1.732051;
  float z = edge * p_pitch - pt.y;
  if (p_pass < 0.5) {
    float grain = hash21(vec2(key, p_seed));
    float len = p_depth * (0.78 + 0.22 * grain);
    float t = clamp(z / len, 0.0, 1.0);
    // Tuck the wall under the bevel so the two antialiased edges don't expose the backdrop.
    float d = max(side, max(-z - 0.6 * p_lip, z - len));
    float shine = exp(-p_decay * t) * (0.54 + 0.46 * face);
    float seam = 1.0 - smoothstep(0.01, 0.045 + 0.3 * p_lip, rib);
    float crest = halo(abs(t - p_wave + 0.11 * grain), 0.13);
    vec3 wall = mix(c0 * 0.13, mix(c1, c2, face), shine);
    wall += (seam * 0.7 + crest * 0.45) * shine * c1;
    float cut = EDGE > 0.2 ? 1.0 - smoothstep(0.46, 1.0, t) : 1.0;
    return vec4(inked(wall, 3.0 * d / span), fillw(d / span, 0.16) * cut);
  }
  // Nearest hex centre from the two interlocking rectangular sublattices.
  vec2 q = pt / vec2(1.0, p_pitch);
  vec2 grid = vec2(1.732051, 3.0);
  vec2 a = mod(q + grid * 0.5, grid) - grid * 0.5;
  vec2 b = mod(q, grid) - grid * 0.5;
  vec2 h = dot(a, a) < dot(b, b) ? a : b;
  vec2 cell = q - h;
  float seed = hash21(cell + vec2(p_seed, 2.71));
  float boundary = max(side, abs(pt.y) + edge * p_pitch);
  float cover = fillw(boundary / span, 0.14);
  float across = abs(h.x);
  float slope = 0.5 * across + 0.8660254 * abs(h.y);
  float gap = 0.8660254 - max(across, slope);
  float travel = p_wave - 0.12 * length(cell) - 0.14 * seed;
  if (p_pass > 1.5) {
    float bevel = p_lip * (0.60 + 0.32 * seed + 0.44 * halo(abs(travel), 0.35));
    float w = max(bevel, min(0.18, 0.56 * PIXEL * span));
    float line = fillw((gap - w) / span, 0.05);
    float haze = EDGE * 0.55 * halo(gap, w * 3.2);
    float glint = halo(abs(travel), 0.24);
    vec3 rim = mix(c0, c1, 0.22 + seed * 0.52);
    rim = mix(rim, c2, 0.7 * glint + 0.28 * (1.0 - smoothstep(0.0, w, gap)));
    return vec4(rim, cover * max(line, haze));
  }
  // Intersect a tapered shaft. At depth t its centre has slipped downward
  // by 0.46 t; solve each of the three visible plane pairs for t.
  float mouth = 0.8660254 - p_lip;
  float top = (mouth - 0.5 * across - 0.8660254 * h.y) / (mouth + 0.39837);
  float base = (mouth - 0.5 * across + 0.8660254 * h.y) / (mouth - 0.39837);
  float flank = (mouth - across) / mouth;
  float t = clamp(min(flank, min(top, base)), 0.0, 1.0);
  float facet = flank < min(top, base) ? 0.55 : (top < base ? 0.96 : 0.32);
  float beam = halo(abs(t - travel), 0.14);
  float reach = exp(-p_decay * 1.65 * t);
  // A distinct cool return on the left face keeps the shade colour visible
  // above the dark floor, even when the cut face is hidden.
  vec3 lit = h.x < 0.0 ? c0 : mix(c1, c2, flank < top ? 0.86 : 0.22);
  vec3 well = mix(c0 * (0.09 + 0.10 * seed), lit, reach * facet);
  well += mix(lit, c1, 0.32) * (beam * 0.64 * (1.0 - t) + 0.12 * reach);
  return vec4(inked(well, boundary * 2.0 / span), cover);
}`,
});
