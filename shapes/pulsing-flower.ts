import { defineShape } from '../core/define.ts';

// A cup with a twisting central tongue and two shorter flames peeling off its shoulders.
export const firePetal = defineShape({
  name: 'fire-petal',
  about: 'One flame petal with a forked rim and a rising vein of heat.',
  params: { phase: 0, heat: 0.5, curl: 0.2, burn: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.32, 1.12) / max(0.035, p_burn);
  float t = (q.y + 0.94) / 1.88;
  float h = clamp(t, 0.0, 1.0);
  float wave = p_phase - h * 10.0;
  float x = q.x - p_curl * h * (sin(wave) + 0.4 * sin(1.5 * wave + 0.8));
  float w = sqrt(max(0.0, h * (1.0 - h))) * (1.24 + 0.68 * h);
  float pinch = smoothstep(0.52, 0.97, h);
  float width = w * (1.0 - 0.92 * pinch) + 0.065 * sin(wave * 2.0 + x * 4.0) * h * (1.0 - pinch);
  float edge = max(abs(x) - width, abs(q.y) - 0.937);
  float side = abs(x + 0.065 * sin(wave)) - (0.36 + 0.4 * h);
  float fork = max(abs(side) - 0.172 + 0.53 * (h - 0.46), abs(h - 0.51) - 0.21 - 0.045 * sin(wave + x));
  float d = min(edge, fork);
  float vein = abs(x + 0.11 * sin(wave + h)) + 0.72 * h - 0.51 - p_heat * 0.2;
  float hot = 1.0 - smoothstep(-0.07, 0.075, vein);
  float rim = smoothstep(-0.27, -0.035, d + 0.09 * h - p_heat * 0.085);
  vec3 col = mix(mix(c1, c0, hot), c2, rim);
  float a = max(fillw(d, 0.62), EDGE * 0.48 * halo(max(0.0, d), 0.16));
  float falloff = 1.0 - smoothstep(0.74, 0.96, max(abs(uv.x), abs(uv.y)));
  return vec4(inked(col, d), a * falloff * smoothstep(0.0, 0.22, p_burn));
}`,
});
