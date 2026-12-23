// A glossy inflated letter body, in two modes of one shape so each is its own named part: mode 0 the puffed body (a
// squircle that rounds into a balloon as `inflate` goes 0 to 1, shaded from a light top to a deeper bottom with a bounce
// of light along its lower lip), mode 1 the bright crescent of light along its upper lip.
//
// The quad's half-size is the letter box: the body fills about 0.78 of it, the rest is room for the glow.
import { defineShape } from '../core/define.ts';

export const puffBody = defineShape({
  name: 'puff-body',
  about:
    'A glossy inflated letter body. mode 0: body shading c0 (top) to c1 (bottom) with a c2 bounce light on the lower lip. ' +
    'mode 1: a c0 crescent of light along the upper lip, hl its width. inflate 0 is a flat slab, 1 a round balloon.',
  params: { mode: 0, inflate: 1, hl: 1, bounce: 0.8, radius: 0.78 },
  thin: '',
  glsl: `float puffDist(vec2 uv, float n, float rad) {
  vec2 a = abs(uv);
  float m = pow(pow(a.x, n) + pow(a.y, n), 1.0 / n);
  return m - rad;
}
vec4 shape(vec2 uv) {
  float n = mix(8.0, 2.3, clamp(p_inflate, 0.0, 1.0));
  float rad = p_radius * mix(1.0, 0.97, clamp(p_inflate, 0.0, 1.0));
  float d = puffDist(uv, n, rad);
  int mode = int(p_mode + 0.5);
  if (mode == 1) {
    // The crescent: a thin lens high on the body, cut by a copy of itself pushed down, so it is brightest at its ends.
    float w = clamp(p_hl, 0.2, 2.0);
    vec2 q1 = (uv - vec2(0.0, 0.4 * rad)) / vec2(0.66 * rad, 0.3 * rad);
    vec2 q2 = (uv - vec2(0.0, 0.4 * rad - 0.13 * rad * w)) / vec2(0.66 * rad, 0.3 * rad);
    float d1 = (length(q1) - 1.0) * 0.3 * rad;
    float d2 = (length(q2) - 1.0) * 0.3 * rad;
    float dc = max(d1, -d2);
    float inside = fill(d + 0.03);
    float cov = fill(dc) * inside;
    float bloom = EDGE * 0.4 * halo(max(dc, 0.0), 0.05) * inside;
    return vec4(c0, max(cov, bloom));
  }
  float t = clamp(uv.y / max(rad, 0.01) * 0.5 + 0.5, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.1, 0.95, t));
  // The bounce of light along the lower lip, as a band just inside the edge.
  float lip = smoothstep(-0.4, -0.06, d) * (1.0 - smoothstep(-0.35, 0.35, uv.y / max(rad, 0.01)));
  float band = EDGE < 0.2 ? step(0.45, lip) * step(0.3, p_bounce + 0.2) : lip * p_bounce;
  col = mix(col, c2, clamp(band, 0.0, 1.0));
  if (EDGE < 0.2) col = t > 0.62 ? c0 : c1;
  if (EDGE < 0.2 && band > 0.3) col = c2;
  float glowOut = EDGE * 0.55 * halo(max(d, 0.0), 0.22);
  float cov = max(fill(d), glowOut);
  vec3 rgb = inked(col, d);
  return vec4(mix(c2, rgb, clamp(fill(d) / max(cov, 0.0001), 0.0, 1.0)), cov);
}`,
});
