import { defineShape } from '../core/define.ts';

/** Cloak folds wrapped round a draped body, turning in space as a raised hoop lifts the braided hem. */
export const sweepingCloakDepth = defineShape({
  name: 'sweeping-cloak-depth',
  about: 'A draped cloak panel with pleats wrapped round its volume, a turned hem and warm bounce over a lifting hoop.',
  params: { folds: 5, billow: 0, lift: 0.2, pass: 0, braid: 0.09, turn: 0, wrap: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float h = clamp((0.81 - uv.y) / 1.5, 0.0, 1.0);
  float middle = 0.22 * (1.0 - h) + p_billow * h * h - 0.07 * sin(3.14 * h);
  float shoulder = 0.13 * smoothstep(0.02, 0.18, h) * (1.0 - smoothstep(0.18, 0.56, h));
  float span = 0.17 + shoulder + 0.64 * pow(h, 0.88);
  float x = (uv.x - middle) / span;
  // Cloth wrapped round a rounded volume: the far edges recede and darken, and the pleats turn in depth.
  float xn = clamp(x, -1.0, 1.0);
  float wrap = sqrt(max(0.06, 1.0 - p_wrap * xn * xn));
  float wave = (x + 1.0 + p_turn * (0.35 + 0.9 * h)) * 3.141593 * p_folds + 0.75 * sin(h * 4.0 + p_billow * 8.0);
  float pleat = 0.5 + 0.5 * cos(wave);
  float valley = 0.5 - 0.5 * cos(wave);
  float gap = (uv.x - p_pass) * 2.6;
  float bottom = -0.72 + 0.1 * x + 0.12 * pleat + p_lift * exp(-gap * gap);
  float border = uv.y - bottom;
  float d = max(max(abs(uv.x - middle) - span, -border), uv.y - 0.8 + 0.05 * x * x);
  float face = 0.5 + 0.5 * cos(wave - 0.85);
  float fold = smoothstep(0.09, 1.0, face) * (0.66 + 0.23 * sin(x * 4.0 + h));
  vec3 cloth = mix(c0 * 0.42, c1 * 0.88, 0.12 + 0.83 * fold);
  cloth *= (0.76 + 0.24 * h) * (0.74 + 0.26 * wrap);
  // Turning in space: the side facing the light widens and brightens, the other recedes.
  cloth *= clamp(1.0 + 0.34 * p_turn * xn, 0.72, 1.3);
  cloth += c1 * 0.16 * pow(face, 3.5) * wrap;
  cloth *= 1.0 - 0.2 * valley * h;
  // Thickness of the turned hem: a soft shadow above the braid, with warm bounce where the hoop lifts it.
  float hemShadow = exp(-max(border, 0.0) * 22.0);
  cloth *= 1.0 - 0.3 * hemShadow * (0.55 + 0.45 * valley);
  float bounce = exp(-gap * gap * 1.1) * smoothstep(0.0, 0.16, border) * (1.0 - smoothstep(0.16, 0.5, border));
  cloth += c2 * 0.2 * bounce * step(0.001, p_lift);
  float collar = uv.y - 0.53 - 0.18 * x * x;
  cloth = mix(cloth, c0 * (0.43 + 0.4 * face) * (0.78 + 0.22 * wrap), smoothstep(-0.01, 0.01, collar));
  float clasp = length((uv - vec2(0.153, 0.54)) * vec2(1.12, 1.0)) - 0.068;
  cloth = mix(cloth, c2, fillw(min(clasp, abs(collar) - 0.016), 0.08));
  float seam = abs(border - p_braid) - p_braid * 0.35;
  float stitch = abs(border - 1.78 * p_braid) - 0.012;
  cloth = mix(cloth, c2 * (0.6 + 0.4 * face), fillw(min(seam, stitch), 0.08));
  return vec4(inked(cloth, d), fillw(d, 0.32));
}`,
});
