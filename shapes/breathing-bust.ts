import { defineShape } from '../core/define.ts';

/** A faceless bust, anchored at the waist so only the rib cage and shoulders lift. */
export const breathingBust = defineShape({
  name: 'breathing-bust',
  about: 'A rounded head and robed shoulders with a gently expanding chest.',
  params: { inhale: 0, breadth: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float lift = smoothstep(-0.70, 0.30, uv.y);
  float y = uv.y - 0.061 * p_inhale * lift;
  float x = abs(uv.x) / (p_breadth * (1.0 + 0.24 * p_inhale * lift));
  float head = length(vec2(uv.x * (1.20 + 0.14 * (1.0 - smoothstep(0.35, 0.55, y))), y - 0.566)) - 0.226;
  float neck = max(x - 0.108 - 0.05 * (1.0 - smoothstep(0.25, 0.37, y)), abs(y - 0.336) - 0.128);
  float shoulder = 0.33 - 0.41 * x - 0.115 * smoothstep(0.34, 0.49, x);
  float side = 0.492 - 0.045 * smoothstep(0.0, 0.72, -y) - 0.042 * smoothstep(0.0, 0.18, y);
  vec2 q = vec2(x - side, max(y - shoulder, -0.748 + 0.55 * x * x - y));
  float robe = length(max(q + 0.069, 0.0)) + min(max(q.x, q.y) + 0.069, 0.0) - 0.069;
  float sleeve = abs(x - 0.292 - 0.024 * y) - 0.006 - 0.022 * smoothstep(0.1, 0.7, -y);
  float gap = max(sleeve, y + 0.145);
  float d = min(head, min(neck, max(robe, -gap)));
  float rim = 1.0 - smoothstep(0.0, 0.085, -d);
  float fold = abs(x - (0.309 - 0.052 * y + 0.033 * sin(y * 5.0)));
  float collar = abs(y - 0.118 - 0.39 * x);
  float seam = min(fold + max(y + 0.012, 0.0), collar + max(x - 0.21, 0.0));
  float trim = 1.0 - smoothstep(0.005, 0.024, seam);
  float light = 0.09 + 0.19 * lift + 0.10 * uv.x + 0.42 * rim + 0.32 * trim;
  vec3 cloth = mix(c0, c1, clamp(light, 0.0, 1.0));
  return vec4(inked(mix(cloth, c2, 0.28 * rim * lift), d), fillw(d, 0.44));
}`,
});
