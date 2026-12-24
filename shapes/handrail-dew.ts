import { defineShape } from '../core/define.ts';

/** A polished round handrail bar on two collared posts with flared feet and a wet sheen. */
export const dewRail = defineShape({
  name: 'handrail-dew-rail',
  about: 'Polished round handrail bar on two collared posts with flared feet and a bright wet sheen.',
  params: { span: 1.45, height: 1.05, gauge: 0.085, postX: 0.98, halfW: 1.55, halfH: 1.1, scale: 0.68, flat: 0 },
  glsl: `float band(float x, float w) { float q = x / w; return exp(-q * q); }
vec4 shape(vec2 uv) {
  float g = p_gauge;
  float wx = uv.x * p_halfW;
  float wy = p_height + uv.y * p_halfH;
  float rp = g * 0.66;
  float ax = abs(wx) - p_postX;
  // The bar is a horizontal capsule; the posts carry a collar under the rail and a flared foot.
  float dRail = length(vec2(max(abs(wx) - (p_span - g), 0.0), wy - p_height)) - g;
  float dShaft = length(vec2(ax, wy - clamp(wy, 0.0, p_height + g * 0.4))) - rp;
  float collarY = p_height - g * 1.0;
  float dCollar = length(vec2(ax, max(abs(wy - collarY) - g * 0.19, 0.0))) - rp * 1.48;
  float footH = g * 0.55;
  float ft = clamp(wy / footH, 0.0, 1.0);
  float fw = mix(g * 1.62, rp * 1.32, ft);
  float dFoot = max(abs(ax) - fw, abs(wy - footH * 0.5) - footH * 0.5);
  float dPost = min(dShaft, min(dCollar, dFoot));
  float d = min(dRail, dPost);
  // Polished metal: key light high, a thin wet streak and a soft bounce low on the bar.
  float t = clamp((wy - p_height) / g, -1.0, 1.0);
  float tone = 0.0;
  float shine = 0.0;
  if (dRail <= dPost) {
    tone = 0.2 + 0.36 * smoothstep(-0.6, 0.28, t) + 0.28 * smoothstep(0.28, 1.0, t) + 0.045 * sin(wx * 7.3 + t * 2.4);
    shine = band(t - 0.34, 0.24) * 0.6 + band(t - 0.63, 0.11) * 0.4 + band(t + 0.66, 0.22) * 0.5;
  } else if (dFoot < min(dShaft, dCollar)) {
    tone = 0.28 + 0.36 * smoothstep(0.0, footH, wy);
    shine = 0.3 * (1.0 - ft);
  } else {
    float ps = clamp(ax / rp, -1.0, 1.0);
    tone = 0.2 + 0.4 * (1.0 - smoothstep(-0.5, 0.9, ps));
    shine = band(ps + 0.34, 0.42) * 0.62 + (dCollar < dShaft ? 0.16 : 0.0);
  }
  if (p_flat > 0.5) {
    tone = floor(clamp(tone, 0.0, 0.999) * 4.0) / 3.0;
    shine = floor(clamp(shine, 0.0, 0.999) * 3.0) / 2.0;
  }
  vec3 metal = mix(c1, c0, clamp(tone, 0.0, 1.0));
  metal = mix(metal, c2, clamp(shine, 0.0, 0.9));
  float du = d / p_scale;
  return vec4(inked(metal, du), fillw(du, 0.32));
}`,
});
