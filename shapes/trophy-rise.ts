import { defineShape } from '../core/define.ts';

export const prizeCup = defineShape({
  name: 'prize-cup',
  about: 'A polished two-handled cup with a rolled lip, stamped star and stepped foot.',
  params: { sweep: 0, polish: 1 },
  glsl: `float prizeBox(vec2 q, vec2 b, float r) {
  vec2 d = abs(q) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = uv.y;
  // The bowl rounds into a short throat. A pair of slanted loops sits behind it.
  float bowl = max(length(vec2(x, min(y - 0.35, 0.0))) - (0.49 + 0.10*y), y - 0.64);
  float lip = prizeBox(uv - vec2(0.0, 0.66), vec2(0.605, 0.075), 0.055);
  vec2 h = vec2(x - 0.535 - 0.35*(y - 0.28), (y - 0.28)*0.84);
  float loopD = abs(length(h) - 0.258) - 0.057;
  float stem = max(x - 0.083 - 1.95*pow(abs(y + 0.34), 2.0), abs(y + 0.34) - 0.25);
  float collar = prizeBox(uv + vec2(0.0, 0.20), vec2(0.18, 0.052), 0.045);
  float foot = prizeBox(uv + vec2(0.0, 0.57), vec2(0.29, 0.062), 0.045);
  float plinth = prizeBox(uv + vec2(0.0, 0.70), vec2(0.39, 0.10), 0.032);
  float sole = prizeBox(uv + vec2(0.0, 0.81), vec2(0.445, 0.046), 0.026);
  float body = min(min(bowl, lip), min(min(stem, collar), min(foot, min(plinth, sole))));
  float d = min(body, loopD);
  float nx = uv.x / max(0.26, 0.48 + y*0.12);
  float side = 0.98 - 0.66*smoothstep(0.54, 1.0, abs(nx));
  float shine = 1.0 - smoothstep(0.045, 0.19, abs(nx + 0.51 + 0.17*y));
  float sweep = 1.0 - smoothstep(0.045, 0.30, abs(nx - p_sweep - y*0.55));
  float mirror = smoothstep(0.08, 0.14, nx) * (1.0 - smoothstep(0.31, 0.47, nx));
  vec3 gold = c0 * side * (1.0 - 0.44*mirror);
  gold = mix(gold, c1, clamp((0.78*shine + 0.94*sweep)*p_polish, 0.0, 1.0));
  if (body > loopD) gold = mix(c0*0.48, c0, smoothstep(-0.22, 0.08, h.y));
  if (min(min(lip, collar), min(foot, sole)) < 0.0) {
    float band = y - 0.66;
    if (y < 0.0) band = y < -0.69 ? y+0.81 : (y < -0.4 ? y+0.57 : y+0.20);
    gold = mix(c0*0.52, c0, smoothstep(-0.04, 0.0, band));
    gold = mix(gold, c1, 0.76*smoothstep(0.005, 0.046, band));
  }
  if (plinth < 0.0 && sole > 0.0 && foot > 0.0) {
    gold = mix(c2*0.40, c0, fillw(prizeBox(uv + vec2(0.0, 0.70), vec2(0.20, 0.045), 0.015), 0.06));
  }
  // Fold one sector of a five-point star onto the rest, with a bright bevel.
  vec2 q = uv - vec2(0.0, 0.295);
  float a = abs(mod(atan(q.x, q.y + 0.00001) + 0.62832, 1.25664) - 0.62832);
  float star = dot(vec2(sin(a), cos(a))*length(q) - vec2(0.0, 0.232), vec2(0.907, 0.421));
  gold = mix(gold, c1, fillw(star - 0.014, 0.105));
  gold = mix(gold, c2*0.55, fillw(star, 0.09));
  return vec4(inked(gold, d*1.55), fillw(d, 0.16));
}`,
});

export const prizeShaft = defineShape({
  name: 'prize-shaft',
  about: 'A column of light flaring upwards from a small pool, with bright fluted edges.',
  params: { phase: 0, flare: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  float t = uv.y*0.5 + 0.5;
  float span = 0.83 - (1.0-t)*p_flare;
  float x = uv.x / span;
  float side = abs(x);
  float flute = abs(side - 0.78 - 0.065*sin(p_phase + 3.0*x));
  float top = 0.76 + 0.16*(1.0-side) + 0.05*cos(18.0*x + p_phase);
  float d = max((side-1.0)*span, max(t-top, 0.012-t)*2.0);
  vec3 col = mix(c0, c1, smoothstep(0.0, 0.83, t));
  col = mix(col, c2, 0.63*(1.0-smoothstep(0.02, 0.075, flute)));
  if (EDGE < 0.2) {
    float ray = max(side - 0.45, t - 0.95);
    ray = min(ray, max(abs(side - 0.57) - 0.066, t - 0.86));
    ray = min(ray, max(flute - 0.048, t - 0.74));
    return vec4(col, fillw(max(0.012-t, ray*span), 0.15));
  }
  float power = 0.26 + 0.38*(1.0-side) + 0.42*halo(flute, 0.079);
  return vec4(col, fillw(d, 0.25)*max(power, 0.0)*(1.0-smoothstep(0.38, top, t)));
}`,
});
