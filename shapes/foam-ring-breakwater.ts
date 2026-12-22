import { defineShape } from '../core/index.ts';

export const foamRing = defineShape({
  name: 'foam-ring',
  about: 'A ragged ring of sea foam with lacy holes, spreading outward over a surface.',
  params: { radius: 0.85, width: 0.16, froth: 0.6, lace: 0, trail: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  vec2 wob = vec2(PLAY * 7.3, PLAY * 3.1);
  float billow = fbm(uv * 4.2 + wob);
  float grain = fbm(uv * 13.0 - wob.yx * 1.7);
  float swell = vnoise(vec2(ang * 2.6 + PLAY * 4.0, 1.7));
  float rr = r + (swell - 0.5) * p_froth * 0.09;
  float w = p_width * (0.72 + 0.56 * vnoise(vec2(ang * 3.4 - PLAY * 2.0, 0.4)));
  float d = abs(rr - p_radius) - w * 0.5;
  float cut = d + p_froth * (billow - 0.5) * w * 1.15;
  float d2 = abs(rr - p_radius * 0.62) - w * 0.115;
  float cut2 = d2 + p_froth * (grain - 0.5) * w * 0.9;
  float th = mix(-0.3, 1.5, p_lace);
  float holes = smoothstep(th - 0.09, th + 0.09, grain * 0.56 + billow * 0.54 + 0.14 * (1.0 - abs(d) / max(w, 0.001)));
  float a = max(fill(cut), fill(cut2) * p_trail * 0.8) * holes;
  float bubble = smoothstep(0.36, 0.72, billow + 0.22 * (1.0 - abs(d) / max(w, 0.001)));
  float crest = smoothstep(0.0, w * 0.55, rr - p_radius) * fill(cut);
  vec3 col = mix(c0, c1, clamp(bubble * 0.82 + 0.14 * grain, 0.0, 1.0));
  col = mix(col, c2, crest * 0.5);
  return vec4(inked(col, cut * 1.35), a);
}`,
});
