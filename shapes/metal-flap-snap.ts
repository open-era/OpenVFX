import { defineShape } from '../core/define.ts';

// The two leaves share a hinge line on each side. In the oblique view the
// raised ends sit higher and nearer the camera than their pinned roots.
export const flapPair = defineShape({
  name: 'metal-flap-pair',
  about: 'Opposed chamfered plates with folded hems and a travelling specular facet.',
  params: { padding: 1, reach: 1, lift: 0, bevel: 0.1, shine: 0.5, impact: 0 },
  glsl: `vec4 shape(vec2 uv) {
  uv *= p_padding;
  float x = abs(uv.x);
  float run = (0.79 - x) / (0.792 * p_reach);
  float y = (uv.y - run * p_lift * 0.34) / (1.0 + 0.18 * run * p_lift);
  float across = abs(y);
  float edge = max(max(-run, run - 1.0) * p_reach * 1.9, across - 0.53);
  float cut = (run - 1.0) * 1.65 + across - 0.36;
  float d = max(edge, cut * 0.72);
  float brush = 0.5 + 0.5 * sin(92.0 * y + 3.0 * PLAY);
  float spec = abs(run + 0.24 * y + 0.1 * uv.x - p_shine);
  vec3 steel = mix(c1, c0, 0.48 + 0.27 * y + 0.045 * brush);
  steel *= 0.78 + 0.22 * p_reach;
  steel = mix(steel, c2, 0.62 * (1.0 - smoothstep(0.035, 0.17, spec)));
  float fold = abs(y + 0.04) - 0.18;
  float rib = max(max(0.22 - run, run - 0.81), fold + max(run - 0.69, 0.0));
  steel = mix(steel, c1 * 0.42, fillw(rib, 0.12));
  steel = mix(steel, c0, fillw(rib + 0.048, 0.12));
  float stripe = abs(run - 0.88 + 0.11 * abs(y)) - 0.031;
  steel = mix(steel, c2, fillw(stripe, 0.05));
  float bolt = length(vec2((run - 0.195) * 2.15, across - 0.305));
  steel = mix(steel, c1 * 0.25, fillw(bolt - 0.076, 0.08));
  steel = mix(steel, c2, fillw(bolt - 0.042, 0.06));
  vec3 bevel = mix(c1 * 0.32, c2, smoothstep(-0.28, 0.32, y));
  steel = mix(steel, bevel, smoothstep(-p_bevel, -p_bevel + 0.024, d));
  steel = mix(steel, c2, p_impact * smoothstep(0.46, 1.0, run));
  return vec4(inked(steel, d * 2.2), fillw(d, 0.24));
}`,
});

export const flapHinges = defineShape({
  name: 'metal-flap-hinges',
  about: 'Split hinge barrels with polished cylindrical faces, collars and end caps.',
  params: { padding: 1, gauge: 0.092, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  uv *= p_padding;
  float x = (abs(uv.x) - 0.79) / p_gauge;
  float y = abs(uv.y);
  float collar = 1.0 - smoothstep(0.06, 0.075, abs(y - 0.39));
  float d = max((abs(x) - 0.77 - 0.21 * collar) * 0.42, y - 0.6);
  float band = abs(x + 0.33 - p_turn * 0.4);
  vec3 metal = mix(c1 * 0.38, c0, 1.0 - smoothstep(0.0, 0.94, band));
  metal = mix(metal, c2, 1.0 - smoothstep(0.05, 0.24, band));
  metal = mix(metal, c0, 0.6 * collar);
  metal *= 1.0 - 0.72 * fillw(abs(y - 0.24) - 0.032, 0.06);
  return vec4(inked(metal, d * 2.0), fillw(d, 0.17));
}`,
});
