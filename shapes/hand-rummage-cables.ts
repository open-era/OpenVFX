import { defineShape } from '../core/define.ts';

// A hand seen from the back, wrist at the top and spread fingers pointing down, so a shape layer can
// slide it into a tangle of cables. `spread` fans the fingers and opens the thumb; `bend` curls the
// finger tips and tucks the thumb, which a rummaging hand does as it probes between the cables.
export const handReach = defineShape({
  name: 'hand-rummage',
  about: 'A cuffed hand reaching down with four fanned fingers and an open thumb, drawn in the three layer roles.',
  params: { spread: 0.5, bend: 0.25 },
  glsl: `float hBone(vec2 q, vec2 a, vec2 b, float ra, float rb) {
  vec2 v = b - a;
  float t = clamp(dot(q - a, v) / max(dot(v, v), 1e-5), 0.0, 1.0);
  return length(q - a - v * t) - mix(ra, rb, t);
}
float hBox(vec2 q, vec2 c, vec2 h, float r) {
  vec2 d = abs(q - c) - h + r;
  return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float fan = p_spread * 0.34;
  float curl = p_bend * 0.70;
  float sleeve = hBox(q, vec2(0.0, 0.76), vec2(0.25, 0.15), 0.09);
  float cuff = hBox(q, vec2(0.0, 0.60), vec2(0.285, 0.075), 0.04);
  float palm = hBox(q, vec2(0.0, 0.31), vec2(0.315, 0.24), 0.13);
  float fingers = 40.0;
  float nails = 40.0;
  float knuckles = 40.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float off = fi - 1.5;
    vec2 base = vec2(off * 0.185, 0.17);
    float ang = off * fan;
    float len = 0.86 + 0.14 * cos(off * 1.25);
    vec2 dir1 = vec2(sin(ang), -cos(ang));
    vec2 mid = base + dir1 * (len * 0.52);
    float ang2 = ang + curl * (0.62 + 0.14 * abs(off)) + ang * 0.30;
    vec2 dir2 = vec2(sin(ang2), -cos(ang2));
    vec2 tip = mid + dir2 * (len * 0.48);
    float rad = 0.078 - 0.006 * abs(off);
    fingers = min(fingers, hBone(q, base, mid, rad, rad * 0.93));
    fingers = min(fingers, hBone(q, mid, tip, rad * 0.93, rad * 0.80));
    nails = min(nails, hBone(q, tip - dir2 * 0.024, tip - dir2 * 0.082, rad * 0.48, rad * 0.40));
    knuckles = min(knuckles, hBone(q, mid - vec2(rad * 0.62, 0.0), mid + vec2(rad * 0.62, 0.0), 0.012, 0.012));
  }
  vec2 tBase = vec2(0.25, 0.34);
  vec2 tMid = vec2(0.50 + 0.04 * p_spread, 0.16 - 0.03 * p_spread - 0.12 * p_bend);
  vec2 tTip = vec2(0.64 + 0.10 * p_spread, -0.10 - 0.05 * p_spread - 0.26 * p_bend);
  float thumb = min(hBone(q, tBase, tMid, 0.114, 0.098), hBone(q, tMid, tTip, 0.098, 0.076));
  vec2 td = normalize(tTip - tMid + vec2(0.0, -1e-4));
  float nailT = hBone(q, tTip - td * 0.024, tTip - td * 0.080, 0.044, 0.036);
  float d = min(min(sleeve, cuff), min(palm, min(fingers, thumb)));
  vec3 col = mix(c1, c0, smoothstep(-0.68, 0.34, q.y - 0.12 * q.x));
  col = mix(col, c1, 0.46 * smoothstep(0.34, 0.84, q.y));
  col = mix(col, c1, fillw(cuff, 0.16) * 0.55);
  col = mix(col, c2, fillw(hBone(q, vec2(-0.24, 0.605), vec2(0.24, 0.605), 0.018, 0.018), 0.05) * 0.60);
  col = mix(col, c2, fillw(knuckles, 0.05) * 0.60);
  col = mix(col, c2, fillw(nails, 0.06) * 0.85);
  col = mix(col, c2, fillw(nailT, 0.06) * 0.85);
  return vec4(inked(col, d), fillw(d, 0.18));
}`,
});
