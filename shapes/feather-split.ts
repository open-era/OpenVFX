import { defineShape } from '../core/index.ts';

export const featherHalf = defineShape({
  name: 'feather-half',
  about: 'One half of a feather vane joined to a central shaft, with leaning barbs and notched edges.',
  params: { side: 1, breadth: 0.72, barbs: 11, notch: 0.62 },
  glsl: `vec4 shape(vec2 uv) {
  // Local +x points out from the shaft; side mirrors the half so two layers make one feather.
  float x = uv.x * p_side;
  float vaneBase = -0.46;
  float vaneTip = 0.9;
  float t = clamp((uv.y - vaneBase) / (vaneTip - vaneBase), 0.0, 1.0);
  float span = p_breadth * pow(max(0.0, 4.0 * t * (1.0 - t)), 0.55) * (1.0 - 0.18 * t);
  // Barbs lean toward the tip as they leave the shaft, and a notch opens at each barb boundary.
  float lane = (t - x * 0.42) * p_barbs;
  float saw = abs(fract(lane) - 0.5) * 2.0;
  float laneId = mod(floor(lane), 31.0);
  float depth = 0.16 + 0.28 * hash21(vec2(laneId + PLAY * 11.0, 4.7));
  float notch = smoothstep(0.7, 1.0, saw);
  float spanCut = span * (1.0 - p_notch * notch * depth * mix(1.0, 0.55, t));
  float dVane = max(x - spanCut, max(-x - 0.01, max(vaneBase - uv.y, uv.y - vaneTip)));
  float sw = max(0.022 - 0.012 * uv.y, min(PIXEL * 0.58, 0.05));
  float dShaft = max(abs(x) - sw, max(-0.95 - uv.y, uv.y - 0.96));
  float d = min(dVane, dShaft);
  float edgeT = smoothstep(0.25, 0.85, x / max(span, 0.001));
  vec3 vaneCol = mix(mix(c1, c0, 0.55 + 0.45 * edgeT), c2, 0.58 * edgeT);
  vaneCol = mix(vaneCol, c2, 0.16 * (1.0 - smoothstep(0.0, 0.38, saw)));
  vec3 shaftCol = mix(c1, c2, 0.6);
  vec3 paint = mix(inked(vaneCol, dVane * 1.7), shaftCol, fillw(dShaft, 0.05));
  return vec4(paint, fillw(d, 0.18));
}`,
});

export const splitRift = defineShape({
  name: 'split-rift',
  about: 'A jagged blade of light that runs along a seam, hot at its core and forking into teeth.',
  params: { reach: 0.86, waist: 0.1, teeth: 7, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float ay = abs(uv.y);
  float inside = max(0.0, 1.0 - ay / max(p_reach, 0.001));
  float lane = uv.y * p_teeth + PLAY * 3.0;
  float jag = abs(fract(lane) - 0.5) * 2.0;
  float width = p_waist * pow(inside, 0.8) * (0.55 + 0.45 * jag);
  float d = max(abs(uv.x) - width, ay - p_reach);
  float core = 1.0 - smoothstep(0.0, max(width, 0.001) * 1.25, abs(uv.x));
  vec3 paint = mix(c0, c1, core);
  paint = mix(paint, c2, 0.22 * (1.0 - jag) * inside);
  float a = max(fillw(d, 0.12), EDGE * 0.55 * p_bloom * halo(max(d, 0.0), 0.24) * (0.35 + 0.65 * inside));
  float border = 1.0 - smoothstep(0.88, 0.99, max(abs(uv.x), abs(uv.y)));
  return vec4(paint, a * border);
}`,
});
