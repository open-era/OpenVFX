import { defineShape } from '../core/define.ts';

// A cast arm and open hand silhouette: a shadow thrown by a low light, stretching from the shoulder to the fingertips.
export const armShadow = defineShape({
  name: 'mirrored-arm-shadow',
  about: 'The silhouette of a raised arm ending in an open hand, stretching longer as the light sinks.',
  params: {
    rootx: 0, rooty: 0, angle: 0.6, reach: 1.5, thick: 0.16, spread: 1, sway: 0.15, soft: 0.5,
    bend: 0.16, time: 0, clip: 0, shade: 0.75,
  },
  glsl: `float armSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}

vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.0, 1.0 / max(ASPECT, 0.05));
  float tt = p_time;
  float thick = max(p_thick, 0.02);
  float reach = max(p_reach, thick * 3.0);
  float wav = p_sway * (0.55 * sin(tt * 1.7 + 0.35) + 0.30 * sin(tt * 3.0 + 1.15) + 0.15 * sin(tt * 4.6 + 2.2));
  float a0 = p_angle;
  vec2 sh = vec2(p_rootx, p_rooty);
  float armLen = max(reach - thick * 3.9, thick * 1.6);
  vec2 el = sh + vec2(cos(a0 + 0.10 * wav), sin(a0 + 0.10 * wav)) * (armLen * 0.56);
  float a2 = a0 + p_bend + 0.42 * wav;
  vec2 wr = el + vec2(cos(a2), sin(a2)) * (armLen * 0.44);
  float a3 = a2 + 0.70 * wav;
  vec2 hd = vec2(cos(a3), sin(a3));
  vec2 palm = wr + hd * (thick * 0.72);
  float d = armSeg(q, sh, el, thick, thick * 0.86);
  d = min(d, armSeg(q, el, wr, thick * 0.84, thick * 0.62));
  d = min(d, length(q - palm) - thick * 1.0);
  for (int i = 0; i < 5; i++) {
    float j = float(i);
    float ang;
    float len;
    float rad;
    vec2 base;
    if (i == 4) {
      ang = a3 - 1.05 * p_spread;
      len = thick * 1.75;
      rad = thick * 0.42;
      base = palm + hd * thick * 0.30 + vec2(cos(ang), sin(ang)) * thick * 0.42;
    } else {
      ang = a3 + (-0.54 + 0.36 * j) * p_spread;
      len = thick * (2.45 + 0.34 * cos((j - 1.45) * 1.05));
      rad = thick * 0.36;
      base = palm + hd * thick * 0.45 + vec2(cos(ang), sin(ang)) * thick * 0.24;
    }
    d = min(d, armSeg(q, base, base + vec2(cos(ang), sin(ang)) * len, rad, rad * 0.58));
  }
  float soft = p_soft;
  d -= soft * 0.28;
  if (p_clip > 0.5) d = max(d, length(uv) - 0.86);
  float blur = 0.012 + soft * 0.085 + 0.022 * EDGE;
  float a = EDGE > 0.2 ? 1.0 - smoothstep(-blur, blur, d) : fillw(d, 0.26);
  if (p_clip > 0.5) a *= 1.0 - smoothstep(0.86, 0.93, length(uv));
  else a *= 1.0 - smoothstep(0.88, 0.99, max(abs(uv.x), abs(uv.y)));
  float along = clamp(dot(q - sh, vec2(cos(a0), sin(a0))) / max(reach, 0.1), 0.0, 1.0);
  vec3 tint = mix(c1, c0, smoothstep(0.08, 0.72, along));
  tint *= p_shade;
  return vec4(inked(tint, d), a);
}`,
});

// The oval face of a standing mirror: a tinted pane with a diagonal sheen that slides across the glass.
export const mirrorGlass = defineShape({
  name: 'mirrored-arm-glass',
  about: 'An oval mirror pane with a soft top-to-bottom tint and a light sheen sliding across it.',
  params: { slide: 0.5, sheen: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.86;
  float g = clamp(uv.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 tint = mix(c1, c0, smoothstep(0.04, 0.96, g));
  tint = mix(tint, c2, 0.26 * smoothstep(0.55, 0.86, r));
  float diag = (uv.x * 0.82 + uv.y * 0.57) - mix(-1.5, 1.5, p_slide);
  float band = exp(-diag * diag * 5.0) * 0.34;
  float thin = diag + 0.36;
  float glint = exp(-thin * thin * 26.0) * 0.62;
  float sweep = clamp((band + glint) * p_sheen, 0.0, 0.85);
  tint = mix(tint, c2, sweep);
  float blur = 0.016 + 0.022 * EDGE;
  float a = EDGE > 0.2 ? 1.0 - smoothstep(-blur, blur, d) : fillw(d, 0.22);
  a *= 1.0 - smoothstep(0.86, 0.94, r);
  return vec4(inked(tint, d), a);
}`,
});
