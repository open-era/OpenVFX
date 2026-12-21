import { defineShape } from '../core/define.ts';

// An intact glass wind-chime tube: straight sides, a rounded lip and hollow mouth at the bottom, and a crisp
// highlight that slides across the glass as the tube swings through the light. The quad carries a little padding
// (padX, padY) so the soft edge and ink outline never reach its border.
export const windChimeTube = defineShape({
  name: 'wind-chime-tube',
  about: 'An intact hollow glass tube with a rounded lip and a sliding highlight as it catches light.',
  params: { shine: 0, flash: 0.5, padX: 1.24, padY: 1.12 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 local = uv * vec2(p_padX, p_padY);
  float x = local.x;
  float y = local.y;
  float ax = abs(x);
  float bottom = -0.962 + 0.046 * sqrt(max(0.0, 1.0 - x * x));
  float top = 0.966 - 0.028 * sqrt(max(0.0, 1.0 - x * x));
  float d = max(ax - 0.928, max(bottom - y, y - top));
  float lipD = abs(length(vec2(x / 0.928, (y + 0.752) / 0.138)) - 1.0);
  float mouth = abs(length(vec2(x / 0.89, (y + 0.802) / 0.108)) - 1.0);
  float band = 1.0 - smoothstep(0.025, 0.115, abs(x - p_shine * 0.60));
  float side = 1.0 - smoothstep(0.018, 0.075, abs(x + 0.70));
  float follow = 1.0 - smoothstep(0.09, 0.32, abs(x - p_shine * 0.55 - 0.33));
  float caught = 0.55 + 0.45 * p_flash;
  float gleam = clamp(band * caught + follow * 0.24 * p_flash, 0.0, 1.0);
  float lipGlow = 1.0 - smoothstep(0.02, 0.07, lipD);
  float hollow = 1.0 - smoothstep(0.04, 0.13, mouth);
  float across = smoothstep(0.0, 0.88, ax);
  vec3 body = mix(c0, c1, 0.16 + 0.74 * across);
  body = mix(body, c1, smoothstep(0.34, 1.0, ax) * 0.35);
  body = mix(body, c2, gleam * 0.92);
  body = mix(body, c2, max(lipD * 0.34, side * 0.30));
  body = mix(body, c1, smoothstep(0.93, 1.0, y) * 0.45);
  body = mix(body, c1, hollow * 0.62);
  float glintMask = max(max(gleam, side * 0.75), max(lipGlow, hollow * 0.8));
  float glass = EDGE > 0.2 ? 0.46 + 0.54 * glintMask : 1.0;
  return vec4(inked(body, d * 1.55), fillw(d, 0.15) * glass);
}`,
});
