// Shapes for ink on water: an uneven dark ring that spreads and thins, and the drop that starts it.
import { defineShape } from '../core/define.ts';

/**
 * A ring of ink with an uneven body and a feathered outer edge. radius and width are fractions of the quad's
 * half-size. c0 is the ink, c1 the thin pale edge it thins to, c2 the tint of the feathered fringe.
 */
export const inkRing = defineShape({
  name: 'ink-ring',
  about: 'A ring of spreading ink: wobbling body, feathered outside edge, thinning to a pale rim. c0 ink, c1 rim, c2 fringe.',
  params: { radius: 0.7, width: 0.2, wobble: 0.06, lobes: 5, feather: 0.8, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float ph = PLAY * 6.2831853 + SEED * 3.0;
  float L = floor(p_lobes + 0.5);
  float n = 0.5 * sin(a * L + ph) + 0.3 * sin(a * (2.0 * L + 1.0) + ph * 2.3) + 0.2 * sin(a * (3.0 * L + 2.0) + ph * 3.7);
  float rr = r - p_wobble * n * (0.4 + p_radius);
  float w = max(p_width, 0.004);
  vec2 q = vec2(cos(a), sin(a)) * (3.0 + L * 0.9) + vec2(PLAY * 31.0, SEED * 17.0);
  float f = vnoise(q) * 0.65 + vnoise(q * 2.3 + 7.0) * 0.35;
  float ext = 1.0 + p_feather * (2.2 * f - 0.8);
  float dOut = rr - p_radius - 0.5 * w * ext;
  float dIn = p_radius - 0.5 * w - rr;
  float d = max(dOut, dIn);
  float rim = smoothstep(0.1, 1.0, (rr - p_radius) / (0.5 * w * ext) * 0.5 + 0.5);
  float fringe = EDGE * 0.5 * p_bloom * halo(max(d, 0.0), w * 1.2 + 0.02) * (0.3 + 0.7 * f);
  float inkD = d * max(1.0, 0.1 / max(w, 1e-4));
  vec3 col = mix(c0, c1, rim * 0.85);
  float body = fillw(d, w);
  col = mix(c2, col, body);
  return vec4(inked(col, inkD), max(body, fringe));
}`,
});

/** A falling drop of ink, pointed at the top. c0 is the ink, c1 a glint. */
export const inkDrop = defineShape({
  name: 'ink-drop',
  about: 'A teardrop falling point up: round belly, tapered tip. c0 ink, c1 glint.',
  params: { radius: 0.8, tail: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 c = vec2(0.0, -0.2);
  float body = length(uv - c) - 0.55 * p_radius;
  float tipH = 0.95;
  float cone = max((abs(uv.x) - 0.55 * p_radius * (tipH - uv.y) / (tipH + 0.2)) * 0.9, -(uv.y + 0.2));
  cone = max(cone, uv.y - tipH * mix(0.4, 1.0, clamp(p_tail, 0.0, 1.0)));
  float k = 0.18;
  float h = clamp(0.5 + 0.5 * (cone - body) / k, 0.0, 1.0);
  float d = mix(cone, body, h) - k * h * (1.0 - h);
  float glint = (1.0 - smoothstep(0.0, 0.16, length(uv - vec2(-0.2, -0.05))));
  return vec4(inked(mix(c0, c1, glint * 0.6), d), fill(d));
}`,
});
