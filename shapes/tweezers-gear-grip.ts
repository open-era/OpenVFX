import { defineShape } from '../core/define.ts';

export const watchTweezers = defineShape({
  name: 'watch-tweezers',
  about: 'Two bowed steel leaves with a fused, rounded heel and polished gripping flats.',
  params: { gap: 0.4, gauge: 0.18, shine: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  float t = uv.y * 0.55 + 0.49;
  float x = abs(uv.x);
  float shoulder = smoothstep(0.01, 0.25, t);
  float pinch = smoothstep(0.05, 0.87, t);
  float w = p_gauge * (0.53 + 0.47 * shoulder);
  float inner = mix(p_gap + 0.014 * shoulder, -0.012, pinch);
  float outer = inner + w;
  float heel = length(vec2(x, max(t - 0.91, 0.0) * 2.7)) - (p_gauge - 0.012);
  float blade = max(max(inner - x, x - outer), max((-0.032 - t) * 2.7, (t - 0.88) * 2.7));
  float d = min(blade, max(heel, (0.84 - t) * 2.7));
  float f = (x - inner) / w;
  float band = t + uv.x * 0.17;
  float gleam = 1.0 - smoothstep(0.015, 0.105, abs(band - p_shine));
  float facet = smoothstep(0.16, 0.21, f) - smoothstep(0.72, 0.8, f);
  vec3 metal = mix(c1, c0, 0.18 + 0.74 * facet);
  metal = mix(metal, c2, 0.74 * (1.0 - smoothstep(0.08, 0.17, abs(f - 0.76))));
  float grip = smoothstep(0.41, 0.44, t) * (1.0 - smoothstep(0.63, 0.66, t));
  float knurl = smoothstep(0.16, 0.62, cos(180.0 * t + x * 4.0));
  metal = mix(metal, c1, 0.8 * grip * knurl * facet);
  metal = mix(metal, c2, gleam * 0.94 + (1.0 - gleam) * 0.33 * (1.0 - shoulder));
  return vec4(inked(metal, d * 3.8), fillw(d, 0.1));
}`,
});

export const watchPinion = defineShape({
  name: 'watch-pinion',
  about: 'A bored pinion with a chamfered rim, square shoulders and five open spokes.',
  params: { teeth: 10, turn: 0, shine: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float a = atan(uv.y, uv.x) - p_turn;
  float r = length(uv);
  float sector = abs(fract(a * p_teeth / 6.2831853 + 0.5) - 0.5) * 6.2831853 / p_teeth;
  float tooth = max(r * cos(sector) - 0.92, r * sin(sector) - 1.28 / p_teeth + 0.15 * (r - 0.77));
  float rim = max(min(tooth, r - 0.726), 0.48 - r);
  float spokes = max(abs(sin(a * 2.5)) * r * 0.4 - 0.081, r - 0.61);
  float d = max(0.15 - r, min(min(rim, spokes), r - 0.31));
  float reflect = 1.0 - smoothstep(0.02, 0.23, abs(uv.x - 0.55 * uv.y - p_shine));
  vec3 brass = mix(c1, c0, 0.6 + 0.38 * cos(a * 2.0 + 1.2));
  brass = mix(brass, c2, max(0.87 * reflect, 0.7 * (1.0 - smoothstep(0.015, 0.056, abs(d)))));
  return vec4(inked(brass, d * 1.7), fillw(d, 0.21));
}`,
});

export const jawGlint = defineShape({
  name: 'jaw-glint',
  about: 'A sharp four-ray reflection with a pinpoint centre.',
  params: { waist: 0.24 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float d = min(q.x, q.y) - max(0.54 * PIXEL, 0.024) - p_waist * pow(max(0.0, 1.0 - max(q.x, q.y)), 3.0);
  float r = length(q);
  float a = max(fillw(max(d, r - 0.94), 0.09), EDGE * halo(r, 0.46));
  return vec4(mix(c1, c0, smoothstep(0.06, 0.54, r)), a);
}`,
});
