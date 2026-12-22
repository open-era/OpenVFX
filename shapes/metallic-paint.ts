import { defineShape } from '../core/define.ts';

// A puddle of metallic paint lying on the ground. Two passes share the same surface:
// the body with swirling brushed bands inside a soft lobed rim, and the glossy
// metallic sheen that sweeps across and catches the settled ridges.
export const metallicPaint = defineShape({
  name: 'metallic-paint',
  about: 'A pool of metallic paint on the ground with swirling brushed bands and a glossy sheen.',
  params: { rim: 0.92, lobes: 8, bulge: 0.1, swirl: 1, spin: 0, settle: 0, sweep: 0, gloss: 1, phase: 0, layer: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.000001);
  float cs = cos(a * p_lobes + p_phase);
  float bump = pow(0.5 + 0.5 * cs, 1.5);
  float R = p_rim * (1.0 + p_bulge * (bump - 0.44));
  float d = r - R;
  float t = clamp(r / max(R, 0.001), 0.0, 1.0);
  float tau = 6.2831853;
  float arm = (a + p_spin) * 3.0 * p_swirl;
  float band = sin(t * (3.2 + 1.5 * p_swirl) * tau - arm - p_phase * 0.7);
  float ridge = 0.5 + 0.5 * band;
  float crisp = mix(0.5, 0.16, p_settle);
  float sheen = smoothstep(0.5 - crisp, 0.5 + crisp, ridge);
  float brush = 0.5 + 0.5 * sin(t * 26.0 - p_spin * 1.3 + a * 3.0);
  float core = 1.0 - smoothstep(0.25, 1.0, t);
  vec3 body = mix(c1, c0, clamp(0.1 + 0.52 * sheen + 0.2 * core, 0.0, 1.0));
  body = mix(body, c2, smoothstep(0.66, 0.96, ridge) * (0.32 + 0.3 * p_settle));
  body *= 0.74 + 0.26 * brush;
  body = mix(body, c1, smoothstep(0.72, 1.0, t) * 0.62);
  float inPool = fillw(d + 0.015, 0.45);
  if (p_layer < 0.5) {
    float op = EDGE > 0.2 ? 0.88 + 0.12 * core : 1.0;
    return vec4(inked(body, d), fillw(d, 0.45) * op);
  }
  float dir = uv.x * 0.78 + uv.y * 0.62 + 0.36 * (uv.x * uv.x - uv.y * uv.y);
  float bx = (dir - mix(-1.05, 1.05, p_sweep)) / (0.12 * p_gloss + 0.035);
  float sweep = exp(-bx * bx) * inPool;
  float glint = smoothstep(0.74, 0.97, ridge) * (0.25 + 0.75 * p_settle);
  float rimLine = 1.0 - smoothstep(0.0, 0.04, abs(d + 0.05));
  float shine = clamp(sweep * 0.95 + glint * 0.7 + rimLine * 0.42, 0.0, 1.6) * inPool;
  vec3 gl = mix(c2, c1, smoothstep(0.08, 0.5, shine));
  gl = mix(gl, c0, smoothstep(0.45, 0.95, shine));
  float cov = fillw(0.4 - shine * 0.85, 0.16) * inPool;
  return vec4(gl, cov);
}`,
});
