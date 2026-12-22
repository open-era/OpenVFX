import { defineShape } from '../core/define.ts';

/** All three cuts share the same sloping end planes so their corners meet as the slit opens. */
export const closingBand = defineShape({
  name: 'closing-band',
  about: 'A hard shadow with sheared ends, two narrow bevels and opposed slivers of reflected light.',
  params: { cut: 0.1, rim: 0.14, travel: 0, lightLength: 0.4, tone: 1, pass: 0, padding: 1, shade: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float y = abs(uv.y) * p_padding;
  float x = uv.x - p_cut * uv.y * p_padding;
  float end = 0.94 - abs(p_cut);
  float side = (abs(x) - end) * ASPECT * p_padding;
  float edge = max(side, y - 0.9);
  float rim = max(p_rim, min(0.32, 1.2 * PIXEL));
  float lip = 0.9 - rim;
  if (p_pass < 0.5) {
    float facet = smoothstep(0.26, 0.88, y) * 0.55 + 0.15 * (x + 1.0);
    float reflected = smoothstep(0.18, 0.9, y) * (1.0 - p_tone) * 0.24;
    vec3 body = mix(c0, c1, facet) * (p_tone + reflected) * p_shade;
    return vec4(inked(body, edge), fillw(edge, 0.12));
  }
  if (p_pass < 1.5) {
    float bevel = max(edge, min(lip - y, -side - 0.48 * rim));
    float ridge = smoothstep(lip, 0.9, y);
    vec3 face = mix(c0, c1, ridge * 0.82);
    return vec4(face * p_tone * p_shade, fillw(bevel, rim));
  }
  // The upper streak runs one way, the lower one the other; each tapers to a point.
  float along = (uv.y > 0.0 ? x : -x) / end;
  float delta = abs(along - p_travel) / max(p_lightLength, 0.001);
  float streak = abs(y - (0.9 - 0.38 * rim)) - rim * 0.39 * (1.0 - delta);
  float d = max(edge, streak);
  return vec4(mix(c0, c1, smoothstep(0.06, 0.95, delta)) * p_shade, fillw(d, 0.06));
}`,
});
