import { defineShape } from '../core/define.ts';

// A thick drop with a slightly flattened foot, pulled to one side at the crown.
export const amberCast = defineShape({
  name: 'amber-cast',
  about: 'A translucent resin pebble with a rolled edge and internal flow lines.',
  params: { breadth: 0.8, rim: 0.1, heat: 0.5, skew: 0, natural: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2((uv.x - p_skew * uv.y * uv.y) / (p_breadth * (1.0 - 0.16 * uv.y)), uv.y);
  float r = length(q) + 0.032 * sin(q.y * 5.0 + q.x * 2.0) * q.x - 0.055 * q.x * q.x * q.y;
  float d = max(r - 0.86, -q.y - 0.81 + 0.29 * q.x * q.x);
  float lip = smoothstep(-p_rim * 1.55, -0.01, d);
  float key = clamp(0.48 - q.x * 0.46 + q.y * 0.38, 0.0, 1.0);
  float pool = smoothstep(0.16, 0.74, -q.y + 0.26 * q.x);
  float fold = sin(19.0 * (r + 0.13 * q.y + 0.08 * sin(4.0 * q.x + q.y)));
  vec3 shade = mix(c1, c0 * c0 * c0, p_natural);
  vec3 bright = mix(c2, c0 * 1.45, p_natural);
  float tint = 0.29 + 0.36 * key + 0.17 * fold * r + 0.23 * p_heat;
  vec3 body = mix(shade * mix(0.91, 0.52, p_natural), c0, tint);
  body = mix(body, c0, pool * 0.66);
  body = mix(body, shade * mix(0.86, 0.32, p_natural), lip * (0.95 - 0.39 * key));
  float caustic = stroke(d + p_rim * (1.0 + 0.38 * q.x), 0.028 + 0.06 * pool);
  body = mix(body, bright, caustic * (0.18 + 0.77 * pool));
  body = mix(body, c0, stroke(d + 0.022, 0.037) * 0.94);
  float opacity = EDGE > 0.2 ? 0.55 + 0.4 * max(lip, pool) + 0.05 * p_heat : 1.0;
  return vec4(inked(body, d * 1.8), fillw(d, 0.25) * opacity);
}`,
});

export const amberPulse = defineShape({
  name: 'amber-pulse',
  about: 'An expanding pool of light following the almond shape of the seed coat.',
  params: { wave: 0, bloom: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(vec2((uv.x + 0.08 * uv.y) / (0.79 - 0.15 * uv.y), uv.y));
  float d = r - 0.53 - 0.23 * p_wave;
  float band = stroke(d, 0.046 + 0.09 * p_bloom);
  vec3 light = mix(c0, c1, smoothstep(0.18, 0.8, r));
  light = mix(light, c2, band * 0.45);
  float power = EDGE > 0.2 ? max(halo(r, 0.98), 0.46 * halo(abs(d), 0.14)) : fillw(d, 0.24);
  return vec4(light, power * (EDGE > 0.2 ? 0.52 + 0.47 * p_bloom : 1.0));
}`,
});

export const amberKernel = defineShape({
  name: 'amber-kernel',
  about: 'Tapered seed with a dark coat, curved hilum and a bright germ between the lobes.',
  params: { heat: 0.5, plump: 0.56 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float x = uv.x - 0.17 * y * y + 0.055;
  float w = p_plump * (1.0 - 0.42 * y - 0.14 * y * y);
  float d = (length(vec2(x / w, y)) - 0.85) * w;
  float seam = x - 0.105 + 0.21 * y + 0.09 * cos(4.6 * y);
  float glint = max(0.0, 1.0 - length(vec2((x + 0.19) * 3.0, (y - 0.13) * 1.35)));
  float grooves = sin(36.0 * (x + 0.19 * y - 0.18 * y * y));
  vec3 coat = mix(c0, c1, 0.28 + 0.19 * y) * (0.27 + 0.47 * glint + 0.07 * grooves + 0.13 * p_heat);
  coat *= 0.52 + 0.48 * smoothstep(0.0, 0.075, abs(seam));
  float seamLight = stroke(seam - 0.043, 0.034) * (1.0 - smoothstep(0.38, 0.72, abs(y)));
  coat = mix(coat, c1, seamLight * 0.84);
  float germ = length(vec2(seam * 2.65, y + 0.15)) - 0.21 - 0.14 * p_heat;
  coat = mix(coat, c1, halo(max(0.0, germ), 0.29) * (0.38 + 0.55 * p_heat));
  coat = mix(coat, sqrt(max(c2, vec3(0.0))) * (1.26 + 0.72 * p_heat), fillw(germ, 0.14));
  coat = mix(coat, c0 * 0.16, smoothstep(-0.065, -0.015, d));
  return vec4(inked(coat, d), fillw(d, 0.16));
}`,
});

export const amberPolish = defineShape({
  name: 'amber-polish',
  about: 'A broken window reflection and pinprick air pockets caught under the resin surface.',
  params: { breadth: 0.8, count: 5, angle: 0, shine: 1, skew: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2((uv.x - p_skew * uv.y * uv.y) / (p_breadth * (1.0 - 0.16 * uv.y)), uv.y);
  float arc = length(q + vec2(0.02, -0.02)) - 0.675;
  float h = q.x + q.y;
  float slash = max(abs(arc) - 0.057 * p_shine, abs(h - 0.08) * 0.34 - 0.125);
  float shine = fillw(slash, 0.06) * step(0.0, q.y - q.x);
  shine = max(shine, fillw(length(q - vec2(-0.64, 0.115)) - 0.044 * p_shine, 0.04));
  float bubbles = 0.0;
  float fleck = 0.0;
  for (int i = 0; i < 8; i++) {
    float k = float(i);
    float a = p_angle + k * 2.4;
    float b = 0.56 + 0.14 * fract(0.41 * k + PLAY);
    vec2 at = vec2(cos(a), sin(a)) * b;
    vec2 diff = (q - at) * vec2(p_breadth, 1.0);
    float radius = 0.021 + 0.039 * fract(k * 0.63 + PLAY);
    float enable = step(k + 0.5, p_count);
    bubbles = max(bubbles, enable * stroke(length(diff) - radius, 0.014));
    fleck = max(fleck, enable * fillw(length(diff + vec2(0.42, -0.54) * radius) - radius * 0.57, 0.03));
  }
  return vec4(mix(c0, sqrt(max(c1, vec3(0.0))) * 1.52, max(fleck, shine)), max(max(shine, fleck), bubbles));
}`,
});
