import { defineShape } from '../core/define.ts';

export const busWindow = defineShape({
  name: 'bus-window-stripes',
  about: 'A coach window with a sliding vent, fixed strips of color-changing film and reflected light.',
  params: { layer: 0, ratio: 0.52, count: 3, coverage: 0.74, spread: 0.95, stagger: 0.29, phase: 0, drift: 0, glint: 0.095 },
  glsl: `float coachBox(vec2 q, vec2 halfSize, float r) {
  vec2 d = abs(q) - halfSize + r;
  return length(max(d, vec2(0.0))) + min(max(d.x,d.y),0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.0, p_ratio);
  float rim = coachBox(q, vec2(0.96, 0.94*p_ratio), 0.13);
  float pane = rim + 0.059;
  float vent = abs(uv.y - 0.59)*p_ratio;
  float slide = max(abs(uv.x - 0.19), (0.59 - uv.y)*p_ratio);
  if (p_layer < 0.5) {
    vec3 glass = mix(c0, c1, 0.32 + 0.25*uv.y) * (0.28 + 0.11*uv.y);
    float seatX = mod(uv.x + 0.2, 0.4) - 0.2;
    float seatTop = 0.085 + 0.49*p_spread;
    float seat = coachBox(vec2(seatX, q.y + (seatTop + 0.32)*p_ratio), vec2(0.143, 0.32*p_ratio), 0.068);
    glass = mix(glass, mix(c0,c1,0.25)*0.54, fillw(seat, 0.13));
    glass = mix(glass, c0*0.105, fillw(seat+0.018, 0.1));
    float rail = min(vent, slide);
    glass = mix(glass, c0*0.13, fillw(rail - 0.022, 0.05));
    glass = mix(glass, mix(c1,c2,0.45), fillw(abs(uv.y - 0.62)*p_ratio - 0.006, 0.02));
    float catchD = coachBox(q - vec2(0.19,0.68*p_ratio), vec2(0.057,0.021), 0.009);
    glass = mix(glass, c2, fillw(catchD, 0.04));
    vec3 trim = mix(c1,c2,0.32 + 0.19*uv.y);
    vec3 gasket = mix(c0*0.16, trim, fillw(abs(rim + 0.022) - 0.016, 0.025));
    vec3 body = mix(gasket, glass, fillw(pane, 0.12));
    return vec4(inked(body, 3.5*rim), fillw(rim, 0.15));
  }
  if (p_layer > 2.5) {
    vec3 trim = mix(c1,c2,0.32 + 0.19*uv.y);
    vec3 gasket = mix(c0*0.16, trim, fillw(abs(rim + 0.022) - 0.016, 0.025));
    float band = fillw(rim, 0.15) * (1.0 - fillw(pane, 0.12));
    return vec4(inked(gasket, 3.5*rim), band);
  }
  if (p_layer < 1.5) {
    float pitchY = p_spread / p_count;
    float row = (uv.y + 0.074) / pitchY + 0.5*p_count;
    float index = clamp(floor(row), 0.0, p_count - 1.0);
    float local = row - index - 0.5;
    float stripe = (abs(local) - 0.5*p_coverage) * pitchY * p_ratio;
    float edge = max(stripe, pane + 0.01);
    // Neighboring strips change hue at different points in the same closed cycle.
    float t = 3.0 * fract(p_phase + index*p_stagger + 0.055*uv.x);
    vec3 film = mix(c0,c1,smoothstep(0.12,0.9,t));
    film = mix(film,c2,smoothstep(1.12,1.9,t));
    film = mix(film,c0,smoothstep(2.12,2.9,t));
    float lip = smoothstep(0.24,0.48,local/p_coverage);
    return vec4(film * (0.93 + 0.14*local + 0.12*lip), fillw(edge, 0.09));
  }
  float x = uv.x - 0.22*uv.y - p_drift;
  float shine = max(1.15*PIXEL, p_glint * (EDGE > 0.2 ? 1.0 : 0.67));
  float gleam = abs(x+0.54)-shine*0.5;
  if (shine*0.28 >= PIXEL) {
    gleam = min(gleam, abs(x+0.54-shine*1.1)-shine*0.14);
  }
  gleam = min(gleam, abs(x-0.57)-max(shine*0.28,0.51*PIXEL));
  float mask = max(max(pane+0.008, 0.025-min(vent,slide)), gleam);
  vec3 sky = mix(c1,c0,0.56+0.36*uv.y);
  return vec4(sky, fillw(mask,0.06) * (EDGE > 0.2 ? 0.36 : 1.0));
}`,
});
