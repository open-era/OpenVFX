// Pond footstep shapes: a pointed floating leaf that dips, and the quick water splash kicked up by a step.
import { defineShape } from '../core/define.ts';

export const pondLeaf = defineShape({
  name: 'leaf-bob-leaf',
  about: 'A pointed floating leaf folded into two tones, with a curved midrib and side veins; it darkens and sinks as it is pushed under the water.',
  params: { breadth: 0.46, bend: 0.06, sink: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Keep the pointed tips just inside the quad so the outline is never clipped.
  vec2 p = uv / 0.94;
  p.y += p_bend * (p.x * p.x - 0.33);
  // Pointed blade: the intersection of two circles, a vesica leaf.
  float h = clamp(p_breadth, 0.18, 0.9);
  float c = (1.0 - h * h) / (2.0 * h);
  float R = 0.5 * (h + 1.0 / h);
  float d = (max(length(p - vec2(0.0, c)), length(p + vec2(0.0, c))) - R) * 0.94;
  float sub = clamp(p_sink, 0.0, 1.0);

  // The upper face catches the light; the lower lies in shade, and both sink into the deep tone under water.
  float lit = smoothstep(-0.16, 0.14, p.y);
  vec3 blade = mix(c1, c0, lit);
  blade = mix(blade, c1, 0.62 * sub);

  // Midrib and two pairs of diagonal side veins.
  float rib = fillw(abs(p.y) - 0.05 * (1.0 - 0.5 * p.x * p.x), 0.1);
  float sideA = fillw(abs(abs(p.y) - 0.92 * (p.x + 0.5)) - 0.032, 0.08);
  float sideB = fillw(abs(abs(p.y) - 1.0 * (p.x + 0.02)) - 0.028, 0.08);
  float veins = clamp(max(rib, max(sideA, sideB)), 0.0, 1.0) * (1.0 - 0.55 * sub);
  vec3 col = mix(blade, c2, 0.85 * veins);

  // A pale rim on the lit half keeps the leaf readable over dark and light water.
  col = mix(col, c2, 0.28 * lit * (1.0 - sub) * smoothstep(-0.2, -0.03, d));
  return vec4(inked(col, d), fill(d));
}`,
});

export const stepCrown = defineShape({
  name: 'leaf-bob-step-splash',
  about: 'A quick upward fan of water prongs kicked up where a foot meets the pond.',
  params: { open: 0.24, thick: 1.1, span: 1.08, prongs: 5 },
  thin: 'thick',
  glsl: `vec4 shape(vec2 uv) {
  // The fan opens upward from a pivot near the bottom of the quad.
  vec2 q = uv - vec2(0.0, -0.7);
  float r = length(q);
  float ang = atan(q.x, q.y);
  float na = clamp(ang / max(p_span, 0.08), -1.0, 1.0);
  float env = cos(na * 1.5707963);
  float k = max(2.0, floor(p_prongs + 0.5));
  float prong = 0.5 + 0.5 * cos(na * k * 3.14159265);
  float crest = (0.42 + 0.58 * pow(prong, 1.35)) * pow(max(env, 0.0), 0.65);
  float rIn = max(p_open, 0.0);
  float rOut = rIn + max(p_thick, 0.0) * crest;
  float d = max(rIn - r, r - rOut);
  d = max(d, (abs(ang) - p_span) * max(r, 0.22));
  float a = fill(d) * step(0.002, p_thick);

  // Deeper c2 at the water line, c0 through the wall, c1 foam on the crest.
  float t = clamp((r - rIn) / max(rOut - rIn, 0.02), 0.0, 1.0);
  vec3 col = mix(mix(c2, c0, smoothstep(0.0, 0.45, t)), c1, smoothstep(0.5, 0.96, t));
  float inkD = d * max(1.0, 0.14 / max(max(p_thick, 0.0) * max(crest, 0.2), 0.03));
  return vec4(inked(col, inkD), a);
}`,
});
