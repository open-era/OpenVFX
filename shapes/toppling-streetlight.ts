import { defineShape } from '../core/define.ts';

// The bottom edge stays parallel to the road even as the fixture swings sideways.
export const streetlightCone = defineShape({
  name: 'streetlight-cone',
  about: 'A fan of light between a swinging lamp and its footprint.',
  params: { offset: 0, spread: 0.7, aperture: 0.1 },
  glsl: `vec4 shape(vec2 coord) {
  vec2 uv = coord * 1.2;
  float t = clamp(0.5 - 0.5 * uv.y, 0.0, 1.0);
  float w = mix(p_aperture, p_spread, t);
  float x = (uv.x + uv.y * p_offset) / max(w, 0.001);
  float d = max((abs(x) - 0.94) * w, abs(uv.y) - 1.0);
  float beam = fillw(d, 0.22);
  float centre = 1.0 - smoothstep(0.0, 1.0, abs(x));
  vec3 col = mix(c1, c0, centre * 0.8 + 0.15);
  col = mix(col, c2, (1.0 - t) * (1.0 - t) * centre);
  float shafts = 0.85 + 0.15 * cos(15.0 * x + 2.0 * PLAY);
  float a = (0.14 + 0.52 * centre) * (1.0 - 0.55 * t) * shafts;
  if (EDGE < 0.2) {
    a = max(fillw(abs(x) - 0.58, 0.1), stroke(abs(x) - 0.87, 0.075));
    col = mix(c0, c2, 0.24 + 0.65 * (1.0 - t));
  }
  return vec4(col, beam * a);
}`,
});

export const streetlightPool = defineShape({
  name: 'streetlight-pool',
  about: 'A sliding ellipse of light broken by stationary paving joints and chips.',
  params: { travel: 0, radius: 1, depth: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 road = uv * vec2(p_radius, p_depth) + vec2(p_travel, 0.0);
  float row = floor(road.y / 0.17 + 0.42);
  vec2 tile = vec2(road.x / 0.68 + row * 0.5 + PLAY, road.y / 0.17 + 0.42);
  vec2 joint = abs(fract(tile) - 0.5) * 2.0;
  float seam = max(smoothstep(0.88, 0.98, joint.x), smoothstep(0.75, 0.92, joint.y));
  float grain = hash21(floor(road * vec2(21.0, 73.0)) + PLAY);
  float r = length(uv) + 0.04 * grain;
  float d = r - 0.92;
  float a = fillw(d, 0.4) * (1.0 - 0.78 * seam);
  vec3 col = mix(c2, c0, smoothstep(0.07, 0.74, r));
  col = mix(col, c1, smoothstep(0.65, 0.95, r));
  if (EDGE > 0.2) a *= 1.0 - smoothstep(0.36, 1.0, r);
  else a = fill(d) * (1.0 - step(0.54, seam));
  return vec4(col * (0.83 + 0.17 * grain), a);
}`,
});
