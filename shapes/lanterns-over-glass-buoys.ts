import { defineShape } from '../core/define.ts';

export const harbourLine = defineShape({
  name: 'harbour-line',
  about: 'A sagging line and up to four pendant cords ending at the lantern bails.',
  params: { span: 2, spacing: 1.56, count: 3, lamp: 0.83, a: 0, b: 0, c: 0, d: 0, la: 1, lb: 1, lc: 1, ld: 1, width: 0.035 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 point = uv * vec2(p_span + 0.18, 1.05) - vec2(0.0, 0.45);
    float sag = point.x / p_span;
    float rope = max(abs(point.y - 0.39*sag*sag) - p_width, abs(point.x) - p_span);
    float cords = 10.0;
    for (int i=0; i<4; i++) {
      float index = float(i);
      float x = (index - 0.5*(p_count-1.0)) * p_spacing;
      float theta = i == 0 ? p_a : (i == 1 ? p_b : (i == 2 ? p_c : p_d));
      float len = i == 0 ? p_la : (i == 1 ? p_lb : (i == 2 ? p_lc : p_ld));
      vec2 delta = point - vec2(x, 0.39*x*x/(p_span*p_span));
      vec2 axis = vec2(sin(theta), -cos(theta));
      float t = clamp(dot(delta, axis), 0.0, len - 0.86*p_lamp);
      float cord = length(delta - t*axis) - 0.85*p_width;
      if (index < p_count) cords = min(cords, cord);
    }
    vec3 col = mix(c0, c1, 0.5 + 0.48 * cos(3.5*point.x + 4.0*point.y));
    return vec4(col, fillw(min(rope,cords), 0.04));
  }`,
});

export const harbourLamp = defineShape({
  name: 'harbour-lamp',
  about: 'A ribbed lantern with a curved bail, flared hood and metal foot.',
  params: { wick: 0.5, radiance: 0.65 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(abs(uv.x), uv.y);
    float bell = length(vec2(q.x, q.y * 0.82)) - 0.506;
    float glass = max(bell, abs(q.y) - 0.495);
    float hood = max(abs(q.y - 0.565) - 0.109, q.x - 0.392 + 1.05 * (q.y - 0.565));
    float rim = max(abs(q.y - 0.467) - 0.045, q.x - 0.526);
    float foot = max(abs(q.y + 0.535) - 0.077, q.x - 0.395);
    float bail = abs(length(vec2(q.x,q.y - 0.685)) - 0.185) - 0.039;
    float cap = min(min(hood, rim), min(foot, bail));
    float d = min(glass, cap);
    float wick = length(vec2(uv.x * 1.12, (q.y + 0.08) * 0.82));
    vec3 paper = mix(c0, c2, (0.68 + 0.32 * p_wick) * (1.0 - smoothstep(0.065, 0.435, wick)));
    float rib = abs(fract((q.y + 0.035 * (1.0 - q.x*q.x*4.0)) * 5.5 + 0.5) - 0.5);
    paper = mix(paper, c1, 0.34 * (1.0 - smoothstep(0.025, 0.12, rib)));
    paper = mix(paper, c1, 0.85 * fillw(abs(bell + 0.056) - 0.029, 0.055));
    vec3 metal = mix(c1 * 0.46, c1, smoothstep(-0.28, 0.32, -uv.x));
    metal = mix(metal, c2, 0.78 * fillw(max(abs(q.y - 0.499) - 0.014, q.x - 0.38), 0.05));
    float lit = fillw(d, 0.16);
    float aura = p_radiance * (0.7 + 0.3*p_wick) * halo(max(0.0, bell), 0.39);
    return vec4(mix(c0, inked(mix(paper, metal, fillw(cap, 0.11)), d), lit), max(lit, aura));
  }`,
});

export const fishingGlass = defineShape({
  name: 'fishing-glass',
  about: 'A fishing float with a knotted loop and diamond cord net over curved glass.',
  params: { glint: 0 },
  glsl: `vec4 shape(vec2 coord) {
    vec2 uv = coord * 1.25;
    vec2 q = uv / 0.76;
    float r = length(q);
    float globe = max(r - 1.0, -q.y - 0.72);
    float tie = abs(length(vec2(uv.x, uv.y - 0.81)) - 0.117) - 0.043;
    float knot = max(abs(uv.x) - 0.15, abs(uv.y - 0.722) - 0.067);
    float d = min(globe * 0.76, min(tie, knot));
    float z = sqrt(max(0.0, 1.0 - r*r));
    vec3 body = mix(c1 * 0.44, c0, 0.26 + 0.7 * smoothstep(-0.48, 0.98, q.y + 0.38*z));
    body = mix(body, c0, 0.87 * fillw(abs(r - 0.88) - 0.06, 0.09));
    float crescent = abs(length(q - vec2(-0.09,0.16)) - 0.77);
    body = mix(body, c2, 0.68 * fillw(max(crescent - 0.056, q.y + 0.38), 0.09));
    vec2 warp = vec2(q.x * (1.33 - 0.42*z), q.y - 0.22*z);
    float net = min(abs(abs(warp.x) + warp.y - 0.46), abs(abs(warp.x) - warp.y - 0.46));
    float braid = min(net - 0.089, abs(abs(warp.x) + warp.y - 1.32) - 0.079);
    float rope = min(braid, min(tie, knot));
    body = mix(body, c1 * 0.24, fillw(rope, 0.09));
    vec2 spot = q - vec2(-0.32 + p_glint,0.465);
    float shine = min(length(vec2(spot.x + 0.55*spot.y, spot.y*1.45)) - 0.266, length(spot - vec2(0.375,0.14)) - 0.107);
    body = mix(body, c2, fillw(shine,0.12));
    return vec4(inked(body,d), fillw(d, 0.15));
  }`,
});

export const tideMirror = defineShape({
  name: 'tide-mirror',
  about: 'Broken concentric wakes and a lantern reflected in short wavelets.',
  params: { phase: 0, drift: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float r = length(uv);
    float front = 0.808 + 0.065 * sin(p_phase);
    float wake = max(abs(r - front) - 0.028, abs(uv.x + 0.18 * sin(5.0*uv.y + p_phase)) - 0.78);
    float echo = max(abs(r - 0.55) - 0.041, abs(uv.y - 0.08) - 0.38);
    float band = 5.0 * uv.y + 0.2 * sin(5.0*uv.x + p_phase);
    float trough = floor(band + 0.5);
    float dx = uv.x - p_drift - 0.09 * sin(trough * 4.0 + p_phase);
    float bar = max(abs(band - trough) / 5.0 - 0.052, abs(dx) - 0.36 + 0.23 * abs(uv.y));
    bar = max(bar, abs(uv.y + 0.24) - 0.68);
    vec3 colour = mix(c1, c0, fillw(echo, 0.08));
    colour = mix(colour, mix(c0,c2,0.5 + 0.5*sin(trough + p_phase)), fillw(bar, 0.07));
    return vec4(colour, fillw(min(bar, min(wake, echo)), 0.065));
  }`,
});
