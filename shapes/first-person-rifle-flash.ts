import { defineShape } from '../core/define.ts';

export const boreFlare = defineShape({
  name: 'bore-flare',
  about: 'End-on jets of burning gas with torn tips around a compressed axial flame.',
  params: { ports: 5, throat: 0.3, flare: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001);
  float n = vnoise(uv * 7.0 + vec2(PLAY * 13.0, -U * 2.7));
  float rag = vnoise(uv * 19.0 + vec2(3.0 * U, SEED * 7.0));
  float t = (a - p_phase + 0.19 * (n - 0.5) + 0.09 * r) * p_ports;
  float jet = pow(max(0.0, 0.5 + 0.5 * cos(t)), 3.2);
  float split = pow(max(0.0, 0.5 + 0.5 * cos(t + 1.32)), 5.0);
  float reach = 0.43 + 0.10 * sin(3.0 * a + PLAY * 6.0) + 0.10 * (n - 0.5);
  float lip = p_throat + p_flare * reach * (jet + 0.46 * split);
  float depth = lip - r + 0.11 * (n - 0.5) + 0.074 * (rag - 0.5);
  float hot = depth / max(lip, 0.08);
  vec3 col = mix(c2, c1, smoothstep(0.04, 0.30, hot));
  col = mix(col, c0, smoothstep(0.32, 0.60, hot + 0.24 * (rag - 0.5)));
  float d = -depth * 0.68;
  return vec4(inked(col, d), max(fillw(d, 0.44), EDGE * 0.36 * halo(max(d, 0.0), 0.10)));
}`,
});

export const sightHood = defineShape({
  name: 'sight-hood',
  about: 'The backlit shoulders, post and diverging top rails of a rifle seen from the stock.',
  params: { drop: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y + p_drop);
  float hood = max(abs(length(q - vec2(0.0, -0.045)) - 0.41) - 0.055, q.y - 0.22 - q.x * 0.2);
  float post = max(q.x - 0.036 + 0.047 * q.y, abs(q.y + 0.19) - 0.24);
  float foot = max(q.x - 0.24, abs(q.y + 0.40) - 0.086);
  float edge = 0.23 - 0.34 * (q.y + 0.43);
  float rail = max(q.x - edge, q.y + 0.43);
  float d = max(min(min(hood, post), min(foot, rail)), -uv.y - 0.97);
  float rim = 1.0 - smoothstep(0.014, 0.044, abs(d));
  float groove = 1.0 - smoothstep(0.008, 0.025, abs(q.x - 0.64 * edge));
  vec3 steel = mix(c2, c1, 0.20 + 0.46 * groove * step(q.y, -0.49));
  steel = mix(steel, c0, rim * clamp(0.83 + q.y, 0.0, 1.0));
  return vec4(inked(steel, d * 2.4), fillw(d, 0.18));
}`,
});
