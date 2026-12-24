import { defineShape } from '../core/define.ts';

export const umbrellaDrop = defineShape({
  name: 'umbrella-drop',
  about: 'A hanging rain bead with a tapered neck, a shaded belly, a small glint and a reflected bounce.',
  params: { pinch: 0.35 },
  glsl: `vec4 shape(vec2 uv) {
  float t = smoothstep(-0.45, 0.95, uv.y);
  float taper = 1.0 - p_pinch * 0.84 * t;
  vec2 q = vec2(uv.x / max(taper, 0.08), uv.y + 0.16 * p_pinch);
  float d = length(q) - 0.74;
  float belly = smoothstep(0.1, 0.88, length(uv - vec2(-0.14, 0.1)) + 0.14 * uv.y);
  vec3 col = mix(c0, c1, 0.18 + 0.62 * belly);
  float glint = fillw(length((uv - vec2(-0.24, 0.22)) * vec2(1.25, 0.9)) - 0.15, 0.2);
  float bounce = fillw(length((uv - vec2(0.16, -0.34)) * vec2(1.1, 0.75)) - 0.11, 0.16);
  col = mix(col, c2, clamp(max(glint, 0.55 * bounce), 0.0, 1.0));
  return vec4(inked(col, d), fillw(d, 0.4));
}`,
});

export const puddleRipple = defineShape({
  name: 'puddle-ripple',
  about: 'An expanding ripple on wet ground: a lit leading crest, a trailing echo and a short impact glint.',
  params: { radius: 0.4, width: 0.12, echo: 0.5, glint: 0.6 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float px = PIXEL * 1.05;
  float w = max(p_width * 0.5, px);
  float d1 = abs(r - p_radius) - w;
  float ew = max(p_width * 0.22, px * 0.55);
  float d2 = abs(r - p_radius * 0.6) - ew;
  float e1 = fill(d1);
  float e2 = p_echo * fill(d2);
  float g = p_glint > 0.001 ? fillw(abs(r - p_glint * 0.16) - p_glint * 0.045, 0.2) : 0.0;
  float dotC = p_glint > 0.001 ? fillw(r - p_glint * 0.06, 0.12) : 0.0;
  float lit = clamp(0.55 - 0.4 * uv.y, 0.0, 1.0);
  vec3 crest = mix(c0, c1, lit);
  vec3 echo = c0 * 0.82;
  float ink = max(1.0, 0.5 / max(p_width, 1e-4));
  vec3 col = inked(crest, d1 * ink);
  float a = max(max(max(e1, e2), g), dotC);
  vec3 mixed = (col * e1 + echo * e2 * (1.0 - e1) + c1 * g * (1.0 - e1) * (1.0 - e2) + c2 * dotC * (1.0 - e1) * (1.0 - g)) / max(a, 1e-4);
  float bloom = EDGE * 0.45 * halo(max(max(d1, d2), 0.0), max(w * 2.4, 0.05));
  mixed = mix(mixed, c1, clamp(bloom * 0.6, 0.0, 0.6));
  a = clamp(max(a, bloom), 0.0, 1.0);
  return vec4(mixed, a);
}`,
});

export const wetPuddle = defineShape({
  name: 'wet-puddle',
  about: 'A dark irregular pool of rainwater with a bright wet rim and a soft reflected sheen.',
  params: { radius: 0.9, wobble: 0.1, sheen: 0.55, phase: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  vec2 dir = vec2(cos(ang), sin(ang));
  float wob = 0.62 * (vnoise(dir * 1.6 + p_phase * 9.0) - 0.5) + 0.38 * (vnoise(dir * 3.4 - p_phase * 7.0 + 4.0) - 0.5);
  float edge = max(0.35, p_radius + p_wobble * wob);
  float d = r - edge;
  float deep = smoothstep(edge, edge - 0.34, r);
  float rim = fillw(abs(d + 0.05) - 0.04, 0.14);
  float sheen = p_sheen * smoothstep(0.58, 0.0, length((uv - vec2(-0.26, 0.2)) * vec2(0.72, 1.45)));
  sheen *= 0.55 + 0.45 * vnoise(uv * 3.2 + p_phase * 5.0);
  float arc = fillw(abs(length((uv - vec2(0.08, -0.12)) * vec2(1.12, 0.82)) - 0.5) - 0.065, 0.22) * 0.3;
  vec3 col = c0 * (0.58 + 0.42 * deep);
  col = mix(col, c1, 0.4 * rim);
  col = mix(col, c2, clamp(0.42 * sheen + arc, 0.0, 0.7));
  return vec4(inked(col, d), fillw(d, 0.32));
}`,
});
