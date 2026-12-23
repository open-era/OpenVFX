import { defineShape } from '../core/define.ts';

export const beamCone = defineShape({
  name: 'headlamp-beam-cone',
  about: 'A widening headlamp cone from its lens: hot core along the axis, soft dusty falloff at the rim.',
  params: { lens: 0.08, core: 0.34, dust: 0.6, power: 1, tilt: 0, lift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float a = clamp((uv.x + 1.0) * 0.5, 0.0, 1.0);
  float apex = smoothstep(0.03, 0.1, a);
  float cap = 1.0 - smoothstep(0.86, 0.97, a);
  float w = mix(p_lens, 1.0, a) * apex * cap;
  float ay = abs(uv.y);
  float wy = p_lift + a * (2.0 * SIZE.x) * sin(p_tilt) + uv.y * SIZE.y * cos(p_tilt);
  float d = max(ay - w, -wy / max(SIZE.y, 0.001));
  float q = clamp(ay / max(w, 0.001), 0.0, 1.0);
  float tip = 1.0 - smoothstep(0.9, 0.98, a);
  float n = fbm(vec2(a * 3.4 - T * 0.42, uv.y * 1.7 + SEED * 9.0));
  if (EDGE < 0.2) {
    vec3 paint = mix(c1, c0, 1.0 - step(0.64, q));
    paint = mix(paint, c2, 1.0 - step(p_core, q));
    return vec4(paint, fillw(d, 0.3) * step(0.02, a) * step(a, 0.98) * step(0.001, p_power));
  }
  float soft = 1.0 - smoothstep(-0.32 * (0.22 + EDGE), 0.0, d);
  float axis = pow(1.0 - q, 1.55);
  float dist = mix(1.0, 0.34, a);
  float dust = mix(1.0, 0.55 + 0.75 * n, p_dust);
  float alpha = soft * tip * dist * (0.2 + 0.8 * axis) * dust * p_power;
  vec3 rgb = mix(c1, c0, smoothstep(0.16, 0.82, axis));
  rgb = mix(rgb, c2, smoothstep(0.58, 1.0, axis) * (1.0 - 0.45 * a));
  return vec4(rgb, clamp(alpha, 0.0, 1.0));
}`,
});

export const headlampBody = defineShape({
  name: 'headlamp-body',
  about: 'A swiveling headlamp: rounded housing, mounting stub, bright bezel ring and a glowing lens.',
  params: { flare: 0.7 },
  glsl: `float cover(float d, float s) {
  return 1.0 - smoothstep(-0.07 * (0.3 + EDGE) * s, 0.0, d);
}
vec4 shape(vec2 uv) {
  vec2 p = uv * 1.35;
  vec2 q = p - vec2(-0.20, 0.0);
  vec2 qq = abs(q) - vec2(0.52, 0.62) + 0.22;
  float house = length(max(qq, vec2(0.0))) + min(max(qq.x, qq.y), 0.0) - 0.22;
  vec2 ab = abs(p - vec2(-0.26, -0.64)) - vec2(0.10, 0.12);
  float arm = length(max(ab, vec2(0.0))) + min(max(ab.x, ab.y), 0.0) - 0.05;
  float body = min(house, arm);
  vec2 lp = p - vec2(0.30, 0.0);
  float lr = length(lp / vec2(0.17, 0.50));
  float lens = (lr - 1.0) * 0.17;
  float br = length((lp + vec2(0.04, 0.0)) / vec2(0.225, 0.60));
  float bezel = abs(br - 1.0) * 0.23 - 0.030;
  float silhouette = min(body, min(lens, bezel));
  float seam = max(abs(q.x + 0.06) - 0.022, abs(q.y) - 0.36);
  vec3 shell = mix(c1, c0, smoothstep(-0.55, 0.75, p.y + 0.25 * p.x));
  shell = mix(shell, c1, 0.5 * (1.0 - step(0.001, seam)));
  vec3 bez = mix(c0, c2, 0.35);
  vec3 lcol = mix(c2, c0, smoothstep(0.18, 0.95, lr));
  lcol = mix(lcol, c0, smoothstep(0.72, 0.98, lr) * 0.55);
  if (EDGE < 0.2) {
    vec3 paint = shell;
    float al = fillw(bezel, 0.14);
    paint = mix(paint, bez, al);
    float ali = fillw(lens, 0.14);
    paint = mix(paint, lcol, ali);
    float a = max(fillw(body, 0.45), max(al, ali));
    return vec4(inked(paint, silhouette * 0.22), a);
  }
  float a = cover(body, 1.4);
  vec3 rgb = shell;
  float al = cover(bezel, 0.8);
  rgb = mix(rgb, bez, al);
  a = max(a, al);
  float ali = cover(lens, 0.8);
  rgb = mix(rgb, lcol, ali);
  a = max(a, ali);
  float edgeMask = 1.0 - smoothstep(0.55, 0.78, max(abs(uv.x), abs(uv.y)));
  float hg = p_flare * halo(max(lens, 0.0), 0.5) * edgeMask;
  vec3 glowC = mix(c0, c2, 0.4);
  rgb = mix(glowC, rgb, a);
  a = max(a, hg);
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});

export const beamPool = defineShape({
  name: 'headlamp-ground-pool',
  about: 'An elongated pool of headlamp light on the wet floor, with a hot centre and soft spill.',
  params: { power: 1, streak: 0.35 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float edge = r - 0.94;
  float core = 1.0 - smoothstep(0.0, 0.74, r);
  float bands = 0.82 + 0.18 * vnoise(vec2(uv.x * 6.0 + SEED * 8.0, uv.y * 2.2 + T * 0.5));
  if (EDGE < 0.2) {
    vec3 paint = mix(c1, c0, 1.0 - step(0.84, r));
    paint = mix(paint, c2, 1.0 - step(0.56, r));
    return vec4(paint, fillw(edge, 0.6) * step(0.001, p_power));
  }
  float soft = 1.0 - smoothstep(-0.24 * (0.2 + EDGE), 0.0, edge);
  vec3 rgb = mix(c1, c0, core);
  rgb = mix(rgb, c2, smoothstep(0.42, 0.95, core));
  rgb = mix(rgb, c1, p_streak * (1.0 - bands) * 0.4);
  float alpha = soft * (0.24 + 0.76 * core) * bands * p_power;
  return vec4(rgb, clamp(alpha, 0.0, 1.0));
}`,
});

export const sprayMist = defineShape({
  name: 'spray-mist-bank',
  about: 'A billowing bank of lit water spray, brighter on the side the headlamp points at.',
  params: { light: 0.6, billow: 0.5, density: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(0.95, 1.0);
  float n = fbm(q * 2.0 + vec2(SEED * 19.0, -T * 0.14));
  float w = vnoise(rot2(0.7) * (q * 3.6) + vec2(-T * 0.22, SEED * 11.0));
  float h = 0.72 - dot(q, q) * 1.05 + (n - 0.47) * 0.72 * (0.6 + 0.4 * p_billow) + (w - 0.5) * 0.16;
  float d = -h;
  float n2 = fbm(q * 4.4 + vec2(SEED * 5.0, T * 0.12));
  vec2 l = vec2(cos(p_light), sin(p_light));
  float lit = clamp(0.58 + 0.30 * dot(uv, l) + 0.24 * (h - 0.42), 0.0, 1.0);
  if (EDGE < 0.2) {
    vec3 paint = mix(c1, c0, step(0.58, lit));
    paint = mix(paint, c2, step(0.46, 1.0 - lit));
    return vec4(inked(paint, d * 1.2), fillw(d, 0.9) * step(0.01, p_density));
  }
  float cov = fillw(d, 0.85);
  float wisp = 0.62 + 0.38 * smoothstep(0.24, 0.7, n2);
  vec3 rgb = mix(c1, c0, smoothstep(0.3, 0.78, lit));
  rgb = mix(rgb, c2, (1.0 - smoothstep(0.05, 0.24, lit)) * 0.2);
  float alpha = cov * wisp * clamp(0.9 * p_density, 0.0, 0.95);
  return vec4(rgb, clamp(alpha, 0.0, 0.94));
}`,
});
