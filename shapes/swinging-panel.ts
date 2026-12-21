import { defineShape } from '../core/define.ts';

// Floor coordinates are relative to the hinge. A point (t, h) on the upright leaf
// casts to t * axis + h * (slant, -1). Invert that map to keep vents in register.
export const panelCast = defineShape({
  name: 'swinging-panel-cast',
  about: 'A hinged leaf seen from overhead with a raking pool of light and its projected vent slots.',
  params: { pass: 0, angle: 1, reach: 1, slant: 0.25, slots: 3, gauge: 0.055, tone: 0.24, latch: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.38 + vec2(0.53, 0.0);
  vec2 axis = vec2(cos(p_angle), sin(p_angle));
  float across = q.x + q.y * p_slant;
  float run = axis.x + axis.y * p_slant;
  float t = across / run;
  float h = (axis.y * t - q.y) / p_reach;
  float side = abs(t - 0.53) - 0.53;
  float end = abs(h - 0.5) - 0.5;
  float aperture = max(abs(across - 0.53) - 0.53, abs(q.y + 0.5 * p_reach) - 0.5 * p_reach);
  if (p_pass < 0.5) {
    float fan = clamp(-q.y / p_reach, 0.0, 1.0);
    float sun = fillw(0.82 - fan * 0.12 - across, 0.22);
    float rim = fillw(across - 0.085, 0.12);
    vec3 pool = mix(c0, c1, fan * 0.82);
    pool = mix(pool, c2, max(rim, sun * (0.95 - 0.23 * fan)));
    float seal = 1.0 - smoothstep(0.0, 0.26, p_angle);
    float lit = aperture + 0.065 * seal;
    return vec4(inked(pool, lit * 2.0), fillw(lit, 0.35));
  }
  if (p_pass < 1.5) {
    float shade = max(side * run, end * p_reach);
    vec2 knob = vec2(t - 1.15, h - p_latch);
    float stem = max(abs(t - 1.087) - 0.07, abs(knob.y) - 0.038);
    shade = min(shade, min(stem, length(knob) - 0.067) * run);
    float row = clamp(floor((h - 0.62) / 0.064), 0.0, p_slots - 1.0);
    float slit = abs(h - (0.652 + 0.064 * row));
    float vents = max(abs(t - 0.53) - 0.345, slit - 0.021);
    float fringe = fillw(-shade - 0.048, 0.065);
    vec3 umbra = mix(c0, c1, clamp(h, 0.0, 1.0)) * p_tone;
    umbra = mix(umbra, c1, fringe * 0.62);
    umbra = mix(umbra, c2, fillw(vents, 0.07));
    return vec4(inked(umbra, shade * 2.2), fillw(shade, 0.28 + 0.44 * clamp(h, 0.0, 1.0)));
  }
  vec2 local = vec2(dot(q, axis), dot(q, vec2(-axis.y, axis.x)));
  float cap = abs(local.x - 0.53) - 0.53;
  float slab = max(cap, abs(local.y) - p_gauge);
  float pin = length(q) - p_gauge * 1.72;
  float lip = max(abs(local.x - 1.015) - 0.048, abs(local.y) - p_gauge * 1.28);
  float d = min(pin, min(slab, lip));
  vec3 metal = mix(c0, c1, smoothstep(-0.8, 0.8, local.y / p_gauge));
  metal = mix(metal, c2, fillw(min(lip, pin), 0.08));
  metal = mix(metal, c0, fillw(length(q) - p_gauge * 0.83, 0.08));
  return vec4(inked(metal, d * 2.6), fillw(d, 0.12));
}`,
});
