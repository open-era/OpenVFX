import { defineShape } from '../core/define.ts';

// A pair of recessed panels and a closed shackle, all fixed to the same leaf.
export const lockedDoor = defineShape({
  name: 'mist-locked-door',
  about: 'A shut panelled door with a keyhole on a padlocked hasp.',
  params: { latch: 1, reveal: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float outer = max(q.x - 0.94, q.y - 0.96);
  float jamb = max(q.x - 0.81, uv.y - 0.88);
  float bevel = max(abs(q.x - 0.386) - 0.28, abs(uv.y + 0.025) - 0.73);
  vec3 wood = mix(c0, c1, 0.31 + 0.18 * (1.0 - uv.y));
  wood = mix(wood, c0, fillw(bevel, 0.18));
  wood = mix(wood, c2, stroke(bevel + 0.05, 0.042) * 0.76);
  wood = mix(wood, mix(c0, c2, 0.42), fillw(-jamb, 0.1));
  wood = mix(wood, c1, stroke(jamb - 0.054, 0.026) * 0.7);
  wood = mix(wood, c0, stroke(jamb, 0.038));
  vec2 lock = (uv - vec2(0.59, -0.03)) * vec2(0.72, 0.99) / p_latch;
  float hasp = max(abs(lock.x - 0.09) - 0.22, abs(lock.y - 0.07) - 0.04);
  float bow = max(-lock.y, abs(length(vec2(lock.x, max(0.0, lock.y - 0.05))) - 0.085) - 0.024);
  float body = max(abs(lock.x) - 0.14, abs(lock.y + 0.091) - 0.113);
  float key = min(length(lock + vec2(0.0, 0.068)) - 0.041, max(abs(lock.x) - 0.019, abs(lock.y + 0.127) - 0.039));
  wood = mix(wood, c1, fillw(hasp, 0.1));
  wood = mix(wood, c2, fillw(min(body, bow), 0.12));
  wood = mix(wood, c0, fillw(key, 0.06));
  float rim = uv.y + 0.47 * (vnoise(uv * 5.5 + PLAY) - 0.5) + 1.26 - 2.52 * p_reveal;
  return vec4(inked(wood, outer * 1.5), fillw(max(outer, rim), 0.17));
}`,
});

// Advect the texture towards the viewer while its two flanks roll outwards.
export const floorMist = defineShape({
  name: 'threshold-floor-mist',
  about: 'A low bank with scalloped edges and streaks of vapour folding through it.',
  params: { phase: 0, flow: 0, curl: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(2.6, 1.15) + vec2(p_phase, p_flow);
  float eddy = vnoise(q + vec2(0.74, 1.6));
  q.y += (eddy - 0.5) * p_curl * 1.7;
  q.x += sin(q.y * 2.1 + p_phase) * 0.28 * p_curl;
  float folds = fbm(q);
  float fine = vnoise(q * 2.7 + vec2(1.2, p_flow * 0.7));
  float grain = folds * 0.73 + fine * 0.27;
  float d = length(uv * vec2(0.95, 1.05)) - 0.72 - (grain - 0.5) * 0.37 * p_curl;
  float ridge = smoothstep(0.4, 0.68, grain - uv.y * 0.09);
  vec3 tint = mix(c0, c1, ridge);
  tint = mix(tint, c2, smoothstep(0.58, 0.76, grain + eddy * 0.08));
  float a = fillw(d, 0.85);
  if (EDGE > 0.2) a *= smoothstep(0.0, 0.46, -d) * (0.35 + 0.65 * ridge);
  return vec4(inked(tint, d * 1.8), a);
}`,
});
