import { defineShape } from '../core/define.ts';

export const yamPull = defineShape({
  name: 'yam-pull',
  about: 'A spoonful and a folded mound joined by a drawn-out waist with a moving wet reflection.',
  params: { pass: 0, lift: 0.7, offset: 0.3, curl: 0.08, thickness: 0.09, folds: 3, fullness: 1, gloss: 1, shine: 0.5 },
  glsl: `float yamOval(vec2 q, vec2 r) {
  return (length(q / r) - 1.0) * min(r.x, r.y);
}
float yamJoin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - 0.25 * h * h * k;
}
vec4 shape(vec2 uv) {
  vec2 tip = vec2(p_offset - 0.09, -0.16 + p_lift);
  vec2 q = uv - tip;
  if (p_pass < 0.5) {
    vec2 spoon = vec2(q.x + 0.18*q.y, q.y - 0.18*q.x);
    float cup = yamOval(spoon - vec2(0.0, 0.067), vec2(0.284, 0.126));
    vec2 h = spoon - vec2(0.19, 0.059);
    h.y -= h.x*0.22;
    float t = clamp(h.x / 0.365, 0.0, 1.0);
    float handle = length(h - vec2(0.365*t, 0.0)) - mix(0.029, 0.052, t*t);
    float d = yamJoin(cup, handle, 0.06);
    float inset = yamOval(spoon - vec2(-0.019, 0.077), vec2(0.222, 0.065));
    vec3 metal = mix(c0, c1, fillw(inset, 0.1));
    metal = mix(metal, c2, 0.85*fillw(abs(h.y - 0.012) - 0.01, 0.06)*smoothstep(0.03, 0.12, h.x));
    return vec4(inked(metal, 2.4*d), fillw(d, 0.23));
  }
  float lip = uv.y + 0.456 - 0.114*uv.x*uv.x;
  if (p_pass > 2.5) {
    float shell = max(yamOval(uv + vec2(0.0, 0.302), vec2(0.741, 0.522)), lip);
    float rim = length(vec2(max(abs(uv.x)-0.723, 0.0), lip)) - 0.044;
    float foot = length(vec2(max(abs(uv.x)-0.294, 0.0), uv.y+0.813)) - 0.038;
    float d = min(min(shell, rim), foot);
    vec3 glaze = mix(c0, c1, smoothstep(-0.6, 0.52, uv.x) * 0.84);
    glaze = mix(glaze, c1, 0.76*fillw(min(lip+0.264, abs(lip+0.086)-0.018), 0.12));
    glaze = mix(glaze, c2, 0.83*fillw(min(abs(lip+0.147)-0.012, rim+0.019), 0.1));
    return vec4(inked(glaze, 1.75*d), fillw(d, 0.4));
  }
  // Cross sections flare into the heap below and into the spoonful above.
  float s = clamp((uv.y + 0.31) / (0.15 + p_lift), 0.0, 1.0);
  float bow = -p_curl * sin(3.14159*s);
  float axis = -0.09 + p_offset*s*s + bow;
  float x = uv.x - axis;
  float waist = p_thickness + 0.075*(1.0-p_lift);
  float radius = waist + 0.35*pow(1.0-s, 3.0) + 0.079*pow(s, 6.0);
  float cord = max(abs(x)-radius, max(-0.36-uv.y, q.y));
  float scoop = yamOval(vec2(q.x, q.y - 0.19*q.x), vec2(0.209, 0.114));
  vec2 m = vec2(uv.x/p_fullness, uv.y+0.435);
  float ripple = m.y + 0.42*m.x*m.x - 0.035*sin(7.0*m.x + p_curl*20.0);
  float wave = cos(ripple*p_folds*16.0 - p_lift*2.5);
  float mound = yamOval(m, vec2(0.629, 0.324 - 0.046*p_lift)) - 0.016*wave;
  mound = yamJoin(mound, yamOval(m-vec2(0.369, 0.081), vec2(0.214, 0.163)), 0.06);
  mound = yamJoin(mound, yamOval(m-vec2(-0.43, 0.054), vec2(0.234, 0.151)), 0.06);
  float d = max(-lip, yamJoin(mound, yamJoin(cord, scoop, 0.09), 0.15));
  float strand = smoothstep(-0.09, 0.062, mound - cord);
  float side = x / radius;
  if (p_pass < 1.5) {
    float shade = mix(0.37 + 0.34*m.x - 0.24*wave, smoothstep(-0.3, 0.83, side), strand);
    shade = mix(shade, 0.34 - 3.1*(q.y-0.19*q.x), smoothstep(0.03, 0.11, cord-scoop));
    vec3 mash = mix(c0, c1, clamp(shade, 0.0, 1.0));
    float lightBand = mix(0.17+0.13*wave, 0.47*(1.0-smoothstep(0.1, 0.75, abs(side+0.38))), strand);
    mash = mix(mash, c2, lightBand + 0.11);
    return vec4(inked(mash, 1.85*d), fillw(d, 0.25));
  }
  float track = abs(x + radius*(0.43 - 0.18*p_shine));
  float taper = (s - 0.35 - 0.33*p_shine) / 0.265;
  float streak = max(track - p_gloss*0.028*(1.0 - taper*taper), abs(taper)-1.0);
  float flash = yamOval(vec2(q.x+0.064, q.y-0.036-q.x*0.19), vec2(0.073, 0.02)*p_gloss);
  float dab = yamOval(vec2(m.x+0.452, m.y-0.142-0.42*(m.x+0.452)), vec2(0.072, 0.027)*p_gloss);
  float gleam = min(dab, min(streak, flash));
  vec3 wet = mix(c0, c1, 0.24 + 0.18*abs(2.0*p_shine-1.0));
  return vec4(wet, fillw(max(gleam, d+0.018), 0.075));
}`,
});
