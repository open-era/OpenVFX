import { defineShape } from '../core/define.ts';

/** The bouncing droplet: a glossy bead, tapered at the top, with a reflection and a cool lower rim. */
export const bouncingBead = defineShape({
  name: 'water-bouncing-bead',
  about: 'A glossy water bead, tapered at the top, with a bright reflection and a cool lower rim.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float taper = 1.0 - 0.17 * smoothstep(-0.35, 1.0, uv.y);
  vec2 q = vec2(uv.x / taper, uv.y);
  float d = length(q) - 0.82;
  float shade = smoothstep(-0.75, 0.65, dot(uv, vec2(-0.52, 0.68)));
  vec3 body = mix(c1, c0, shade);
  float belly = (1.0 - smoothstep(-0.8, 0.05, uv.y)) * (1.0 - smoothstep(0.1, 0.9, abs(uv.x) / max(taper, 0.001)));
  body = mix(body, c2, 0.3 * belly);
  float gloss = length((uv - vec2(-0.25, 0.3)) * vec2(1.0, 1.42));
  vec3 paint = mix(body, c2, fillw(gloss - 0.17, 0.15));
  float pin = length(uv - vec2(0.28, -0.3));
  paint = mix(paint, c2, 0.85 * fillw(pin - 0.07, 0.12));
  return vec4(inked(paint, d), fill(d));
}`,
});

/** Thin concentric ripple lines on the water surface, with travelling glints along each crest. */
export const rippleCrest = defineShape({
  name: 'water-ripple-crest',
  about: 'Thin concentric ripple lines with travelling glints on a flat water surface.',
  params: { radius: 0.5, width: 0.04, echoes: 2, bend: 0.02, glint: 0.5, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 0.00001);
  float amp = p_bend * smoothstep(0.03, 0.22, r);
  float wave = 0.6 * sin(3.0 * ang + p_phase) + 0.4 * sin(5.0 * ang - p_phase * 1.6);
  float shine = pow(0.5 + 0.5 * cos(2.0 * ang + p_glint * 4.0 + p_phase * 2.1), 3.0);
  float fleck = 0.5 + 0.5 * sin(11.0 * ang - p_phase * 3.0 + 7.0 * r);
  float w1 = max(p_width * (0.6 + 0.85 * shine), 0.85 * PIXEL);
  float r1 = r - p_radius - amp * wave;
  float d = abs(r1) - w1;
  float band = clamp(-r1 / max(w1, 0.0001), -1.0, 1.0);
  if (p_echoes > 1.5) {
    float r2 = r - p_radius * 0.72 - amp * 0.8 * wave;
    float w2 = max(p_width * (0.5 + 0.5 * shine), 0.75 * PIXEL);
    float d2 = abs(r2) - w2;
    if (d2 < d) {
      d = d2;
      band = clamp(-r2 / max(w2, 0.0001) * 0.82, -1.0, 1.0);
    }
  }
  if (p_echoes > 2.5) {
    float r3 = r - p_radius * 0.46 - amp * 0.55 * sin(4.0 * ang - p_phase + 0.7);
    float w3 = max(p_width * 0.75, 0.7 * PIXEL);
    float d3 = abs(r3) - w3;
    if (d3 < d) {
      d = d3;
      band = clamp(-r3 / max(w3, 0.0001) * 0.72, -1.0, 1.0);
    }
  }
  vec3 paint = mix(c1, c0, 0.5 + 0.45 * band);
  paint = mix(paint, c2, 0.9 * shine * smoothstep(-0.9, 0.5, band) * (0.55 + 0.45 * fleck));
  float cov = fillw(d, 0.1);
  if (EDGE > 0.2) cov = max(cov, 0.32 * EDGE * halo(max(d, 0.0), max(p_width, 0.02) * 2.2));
  return vec4(paint, cov);
}`,
});
