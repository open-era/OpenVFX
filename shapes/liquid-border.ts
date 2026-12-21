import { defineShape } from '../core/define.ts';

export const liquidBorder = defineShape({
  name: 'liquid-border',
  about: 'Four rolling liquid banks joined by rounded corners, with a lit meniscus and free beads.',
  params: { phase: 0, time: 0, depth: 0.09, swell: 0.34, waves: 12, rim: 0.023, beads: 0.029, push: 0, layer: 0 },
  glsl: `float bank(float s, float side) {
  float a = s * p_waves + p_phase + side;
  float b = sin(a - p_time + 0.6 * sin(1.8 * a + p_time));
  float lobe = 0.5 + 0.5 * sin(a * 0.57 + 2.0 * p_time + side);
  // Limit slope on very deep, closely spaced waves so the lip stays rounded.
  float amplitude = p_depth * p_swell;
  float slope = amplitude * p_waves;
  return p_depth + amplitude * (0.48 * b + lobe * lobe - 0.34) / sqrt(1.0 + 0.38 * slope * slope);
}
vec4 shape(vec2 uv) {
  vec2 halfView = vec2(ASPECT, 1.0) / min(ASPECT, 1.0);
  vec2 q = uv * halfView;
  vec2 edge = halfView - abs(q);
  float sx = q.y * sign(q.x);
  float sy = -q.x * sign(q.y);
  float bx = bank(sx, 2.1 * sign(q.x));
  float by = bank(sy, 4.5 * sign(q.y));
  vec2 gap = edge - vec2(bx, by);
  // A soft union pools more liquid in the corners without a diagonal seam.
  float corner = 0.1 + p_depth * 0.65;
  float h = max(0.0, 1.0 - abs(gap.x - gap.y) / corner);
  float d = min(gap.x, gap.y) - corner * 0.25 * h * h;
  float s = gap.x < gap.y ? sx : sy;
  float side = gap.x < gap.y ? 2.1 * sign(q.x) : 4.5 * sign(q.y);
  float join = smoothstep(-corner, corner, gap.x - gap.y);
  float light = mix(sin(1.6 * p_waves * sx + 2.1 * sign(q.x) - p_time + p_phase),
                    sin(1.6 * p_waves * sy + 4.5 * sign(q.y) - p_time + p_phase), join);
  float w = p_rim * (1.1 + 0.28 * light);
  if (p_layer < 0.5) {
    float z = clamp(1.0 + d / max(0.01, p_depth), 0.0, 1.0);
    float ridge = smoothstep(0.14, 0.46, z) * (1.0 - smoothstep(0.51, 0.82, z));
    vec3 body = mix(c1, c0, clamp(z + 0.23 * ridge * light, 0.0, 1.0));
    body = mix(body, c2, 0.42 * ridge * smoothstep(0.0, 0.85, light));
    return vec4(inked(body, d * 3.0), fillw(d, 0.1) * (1.0 - 0.18 * EDGE));
  }
  if (p_layer < 1.5) {
    float band = stroke(d, w);
    float glow = halo(abs(d), w * (3.6 + 2.0 * p_push));
    float glint = smoothstep(-0.35, 0.78, light) * stroke(d + 0.16 * w, 0.56 * w);
    float reflection = stroke(d + p_depth * (0.37 + 0.12 * light), min(w * 0.65, p_depth * 0.14));
    reflection *= smoothstep(0.1, 0.78, -light);
    vec3 lip = mix(mix(c1, c0, band), c2, max(glint, reflection));
    return vec4(lip, max(max(band, reflection), EDGE * 0.72 * glow));
  }
  // Evaluate the surface at the bead centre, not at the pixel, to keep drops round.
  float stepSize = 4.2 / p_waves;
  float n = floor(s / stepSize);
  vec2 seed = vec2(n, side + p_phase);
  float centre = (n + 0.28 + 0.44 * hash21(seed)) * stepSize;
  float size = min(0.26 * stepSize, p_beads * (0.55 + 0.96 * hash21(seed + 2.0)));
  float lift = 0.5 + 0.5 * sin(p_time - 1.3 + hash21(seed + 4.0) * 4.0);
  float offset = bank(centre, side) + size * (-0.6 + lift * 4.2 + 1.2 * p_push);
  vec2 r = vec2(s - centre, (gap.x < gap.y ? edge.x : edge.y) - offset);
  float freeEdge = smoothstep(0.0, size * 2.5, abs(gap.x - gap.y));
  float drop = length(r) - size * freeEdge;
  vec3 paint = mix(c0, c1, smoothstep(-size, size, r.y));
  paint = mix(paint, c2, fillw(length(r - size * vec2(-0.28, 0.32)) - 0.31 * size, size));
  return vec4(paint, freeEdge * max(fillw(drop, size), EDGE * 0.45 * halo(max(drop, 0.0), size * 1.6)));
}`,
});
