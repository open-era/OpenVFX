import { defineShape } from '../core/define.ts';

export const needleGlint = defineShape({
  name: 'needle-glint',
  about: 'Hollow needle eye and ground point with a moving double reflection and a four-ray catchlight.',
  params: { pass: 0, gauge: 0.043, point: 0.38, travel: 0, span: 0.24, ray: 0.21, silver: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  uv.y *= 0.45;
  float x = uv.x;
  float y = uv.y;
  float g = max(p_gauge, min(0.055, PIXEL * 0.45 * 0.62));
  float h = g * 1.67;
  float crown = 1.0 - smoothstep(-0.71, -0.46, x);
  float taper = clamp((0.935 - x) / p_point, 0.0, 1.0);
  float r = mix(g, h, crown) * taper;
  float endCap = min(x + 0.94 - h, 0.0);
  float edge = max(length(vec2(endCap, y)) - r, x - 0.935);
  float eye = length(vec2(x - clamp(x, -0.94 + h + g, -0.706), y)) - 0.79 * g;
  float outline = max(edge, -eye);
  float metal = fillw(outline, g);
  float v = y / max(r, 0.001);
  float dx = x - p_travel - 0.44 * y;
  float band = abs(dx) / p_span;
  if (p_pass < 0.5) {
    // The narrow sky stripe rolls over into a dark return on the underside.
    float sky = smoothstep(-0.28, 0.13, v) * (1.0 - smoothstep(0.57, 0.97, v));
    float rim = 1.0 - smoothstep(0.0, 0.17, abs(v + 0.72));
    float bevel = 1.0 - smoothstep(0.0, g * 0.53, abs(eye));
    float grain = 0.5 + 0.5 * sin(10.0 * x + p_phase + v * 0.6);
    vec3 steel = mix(c1 * mix(1.0, 0.42, p_silver), c0, 0.07 + 0.69 * sky + 0.18 * grain);
    steel = mix(steel, c2, max(rim, bevel) * 0.86);
    steel = mix(steel, c2, 0.7 * (1.0 - smoothstep(0.06, 0.28, abs(v - 0.34))));
    float luma = steel.r * 0.29 + steel.g * 0.59 + steel.b * 0.12;
    steel = mix(steel, vec3(luma), p_silver);
    return vec4(inked(steel, 3.8 * outline), metal);
  }
  if (p_pass < 1.5) {
    float echo = abs(dx + 1.13 * p_span) / (0.32 * p_span);
    float shoulder = clamp(abs(v - 0.19), 0.0, 1.0);
    float shine = min(band, echo) + 0.64 * shoulder * shoulder;
    float cut = (shine - 1.0) * p_span;
    float cover = fillw(max(outline, cut), g);
    float stripe = 1.0 - smoothstep(0.04, 0.74, shine);
    vec3 color = mix(c0, c1, stripe);
    color = mix(color, c2, stripe * (0.62 + 0.38 * smoothstep(-0.4, 0.25, v)));
    return vec4(color, cover);
  }
  vec2 q = uv - vec2(p_travel, 0.28 * g);
  q = mat2(0.976, 0.218, -0.218, 0.976) * q;
  float a = max(p_ray, 0.001);
  vec2 f = abs(q) / a;
  float rays = (sqrt(f.x * 0.77) + sqrt(f.y)) - 1.0;
  float star = fillw(rays * a, a * 0.17);
  float pool = halo(length(q), a * 0.52);
  vec3 tint = mix(c0, c1, star);
  tint = mix(tint, c2, 1.0 - smoothstep(0.08, 0.41, length(f)));
  return vec4(tint, max(star, EDGE * pool * 0.77) * smoothstep(0.001, 0.018, p_ray));
}`,
});
