import { defineShape } from '../core/define.ts';

export const sawSteel = defineShape({
  name: 'saw-steel',
  about: 'A swept point with a narrow spine and a row of asymmetric ground teeth.',
  params: { teeth: 8, bite: 0.125, breadth: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y / p_breadth;
  float lane = clamp((x + 0.42) / 1.10, 0.0, 1.0);
  float f = fract(lane * p_teeth);
  float tooth = max(0.0, min(f * 4.0, (1.0 - f) / 0.75));
  float back = 0.188 + 0.026 * x - max(x - 0.72, 0.0) * 0.31;
  float edge = -0.142 - p_bite * tooth;
  float tip = -0.142 + 0.98 * (x - 0.68);
  float d = max(max(-0.54 - x, y - back), max(edge - y, (tip - y) * 0.72));
  float bevel = max(-0.093 - 0.24 * p_bite * tooth, tip + 0.071);
  float polish = smoothstep(-0.6, 0.64, x + y * 0.65);
  vec3 body = mix(c0, c1, 0.1 + 0.22 * polish) * (0.48 + 0.19 * polish);
  float plane = smoothstep(0.004, 0.018, y + 0.04 * x - 0.07);
  body = mix(body, c0 * 0.87, plane);
  float facet = smoothstep(0.0, 0.015, bevel - y);
  body = mix(body, mix(c1, c2, 0.19 + 0.58 * tooth), facet);
  body = mix(body, c2, smoothstep(back - 0.05, back - 0.036, y));
  body = mix(body, c1, 0.6 * stroke(y - back + 0.067, 0.009));
  return vec4(inked(body, d * 2.8), fillw(d, 0.11));
}`,
});

export const sawGrip = defineShape({
  name: 'saw-grip',
  about: 'Bound grip, capped pommel and swept quillons holding a diamond stud.',
  params: { breadth: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y / p_breadth;
  float h = abs(y);
  float grip = max(abs(x + 0.745) - 0.195, h - 0.067);
  float cap = max(max(abs(x + 0.915) - 0.048, h - 0.098), abs(x + 0.915) + h - 0.118);
  float bar = max(abs(x + 0.533 - 0.85 * y * h) - (0.063 - 0.09 * h), h - 0.32);
  float boss = abs(x + 0.533) + 0.78 * h;
  float d = min(min(grip, cap), min(bar, boss - 0.12));
  float wrap = abs(fract((x - 0.36 * y) * 16.0) - 0.5);
  vec3 rgb = mix(c0, c1, 0.48 * smoothstep(0.22, 0.33, wrap));
  if (min(cap, bar) < 0.0 || boss < 0.12) {
    rgb = mix(c1, c2, 0.68 * smoothstep(-0.018, 0.014, y - 0.23 * (x + 0.53)));
    if (boss < 0.092) rgb = c0;
    if (boss < 0.055) rgb = mix(c2, c1, step(0.0, y));
  }
  return vec4(inked(rgb, 2.5 * d), fillw(d, 0.09));
}`,
});

export const sawInlay = defineShape({
  name: 'saw-inlay',
  about: 'Twin wavy cuts in the flat of the blade and a crest of light that runs through both.',
  params: { breadth: 1, bends: 4, curl: 0.048, phase: 0, beat: 0, weight: 0.02, crest: 0.25, flare: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float s = (uv.x + 0.416) / 1.192;
  float cap = max(-s, s - 1.0);
  float end = smoothstep(0.0, 0.09, s) * smoothstep(0.0, 0.16, 1.0 - s);
  float wave = 6.2831853 * (p_bends * s - p_phase);
  float spine = 0.02 + 0.046 * smoothstep(0.84, 1.0, s);
  float y = uv.y / p_breadth - spine - p_curl * end * sin(wave);
  float gap = (0.045 + 0.008 * cos(wave)) * end;
  float track = abs(abs(y) - gap);
  float t = abs(fract(p_beat - s * 0.72 + 0.5) - 0.5);
  float pulse = 1.0 - smoothstep(0.0, p_crest, t);
  float face = 1.0 - smoothstep(0.112, 0.148, abs(uv.y / p_breadth - 0.015));
  float w = p_weight * (0.74 + 0.55 * pulse) * (0.32 + 0.68 * end);
  float d = max(cap, track - max(w, 0.48 * PIXEL));
  if (p_flare > 0.5) {
    float spark = max(track - 0.62 * w, (t - p_crest * 0.48) * 0.31);
    float hot = max(cap, spark);
    vec3 light = mix(c0, c1, pulse * pulse);
    return vec4(light, max(fillw(hot, 0.037), EDGE * face * pulse * 0.54 * halo(max(0.0, d), 0.048)));
  }
  vec3 tint = mix(c0, c1, 0.61 + 0.37 * pulse);
  return vec4(mix(c2 * 0.35, tint, fillw(d, 0.035)), fillw(d - 0.011 * end, 0.044));
}`,
});
