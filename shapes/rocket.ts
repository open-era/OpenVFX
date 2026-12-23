import { defineShape } from '../core/define.ts';

/** A small rocket fuselage with an ogive nosecone and swept tail fins, pointing along +x. */
export const rocketBody = defineShape({
  name: 'rocket-body',
  about: 'A tapered rocket body with swept tail fins pointing along +x; c0 is the fuselage, c1 its highlight, c2 nose and fins.',
  params: { fin: 0.44 },
  glsl: `vec4 shape(vec2 uv) {
  float ay = abs(uv.y);
  float nx = clamp((uv.x - 0.08) / 0.62, 0.0, 1.0);
  float rad = 0.22 * (1.0 - nx * nx * 0.9);
  float dx = max(-0.42 - uv.x, uv.x - 0.70);
  float dBody = max(dx, ay - rad);
  float ft = clamp((-0.14 - uv.x) / 0.36, 0.0, 1.0);
  float finH = mix(0.18, p_fin, ft);
  float dFin = max(max(-0.50 - uv.x, uv.x + 0.14), ay - finH);
  float d = min(dBody, dFin);
  float isAccent = max(step(0.28, uv.x), step(dFin, dBody - 0.002));
  float spec = smoothstep(-0.04, 0.16, uv.y) * smoothstep(-0.38, 0.45, uv.x);
  vec3 col = mix(c0, c2, isAccent);
  col = mix(col, c1, spec * 0.65);
  float a = max(fill(d), EDGE * 0.35 * halo(max(d, 0.0), 0.12));
  return vec4(inked(col, d), a);
}`,
});

/** A flickering exhaust flame tongue streaming along -x from a rocket nozzle. */
export const rocketFlame = defineShape({
  name: 'rocket-flame',
  about: 'A flickering rocket exhaust flame pointing along -x; c1 is the hot nozzle core, c0 mid flame, c2 the tip.',
  params: { flicker: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float pulse = 1.0 + 0.14 * p_flicker * sin(T * 52.0 + SEED * 6.28318);
  float len = 0.94 * pulse;
  float s = clamp((0.46 - uv.x) / max(len, 0.1), 0.0, 1.0);
  float sway = 0.05 * p_flicker * s * sin(T * 42.0 - s * 5.0 + SEED * 6.28318);
  float ay = abs(uv.y - sway);
  float halfW = 0.34 * sin(pow(s, 0.56) * 3.1415926);
  float dx = max(uv.x - 0.46, (0.46 - len) - uv.x);
  float d = max(dx, ay - halfW);
  float coreMask = (1.0 - smoothstep(0.06, 0.62, s)) * (1.0 - smoothstep(0.0, 0.22, ay));
  vec3 col = mix(mix(c2, c0, (1.0 - smoothstep(0.26, 0.95, s))), c1, coreMask);
  float a = max(fill(d), EDGE * 0.6 * halo(max(d, 0.0), 0.16));
  return vec4(inked(col, d), a);
}`,
});
