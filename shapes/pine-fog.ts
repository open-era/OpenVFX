import { defineShape } from '../core/define.ts';

// One half of a low mist bank. `mirror` turns it so the parting lip faces the centre;
// `open` pulls that lip back with a rolling wave while the body billows and thins.
export const fogBank = defineShape({
  name: 'fog-bank',
  about: 'A billowing bank of ground mist with an inner lip that rolls back as it parts.',
  params: { mirror: 1, open: 0, phase: 0, flow: 0, billow: 0.8, veil: 1, density: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_mirror, uv.y - 0.02);
  float ph = p_phase * 6.283185;
  vec2 np = vec2(q.x * 1.7 + p_flow * 0.75 + ph * 0.37, q.y * 2.3 + ph * 0.21);
  float n1 = fbm(np);
  float n2 = fbm(np * 2.1 + vec2(4.3 - p_flow * 0.55, ph * 0.53));
  float bill = n1 * 0.62 + n2 * 0.38 - 0.5;
  vec2 s = abs(vec2(q.x - 0.02, q.y) / vec2(0.80, 0.64));
  float rad = pow(pow(s.x, 3.0) + pow(s.y, 3.0), 0.33333);
  float ang = atan(q.y, q.x - 0.02);
  float l1 = fbm(vec2(cos(ang), sin(ang)) * 1.55 + vec2(ph * 2.7, p_flow * 0.35 + ph * 1.3));
  float l2 = fbm(vec2(cos(ang), sin(ang)) * 3.4 + vec2(ph * 5.1 - p_flow * 0.4, ph * 2.9));
  float dev = (l1 - 0.5) * (0.62 + 0.55 * p_billow) + (l2 - 0.5) * (0.30 + 0.32 * p_billow);
  float lobes = clamp(0.90 + dev, 0.55, 1.04);
  float rim = rad - lobes;
  rim = max(rim, -0.66 - q.y);
  float edge = 1.12 - p_open * 0.50;
  float lipWave = sin(q.y * 5.2 + ph + p_flow * 1.7 + bill * 3.0) * (0.03 + 0.10 * p_billow);
  float inner = (q.x - edge) + lipWave * (0.30 + 0.70 * p_open);
  float d = max(rim, inner);
  float haze = smoothstep(0.20, 0.82, 0.55 + bill * 1.25 + 0.16 * (n2 - 0.5));
  float dAmt = clamp(p_density, 0.35, 1.5);
  float dissolve = (1.0 - p_veil * dAmt) * 0.95 - haze * 0.68;
  float fog = max(d, dissolve);
  float lip = (1.0 - smoothstep(0.0, 0.16, abs(q.x - edge + lipWave * 0.5))) * p_open;
  vec3 tint = mix(c1, c2, smoothstep(0.22, 0.86, haze) * 0.9);
  tint = mix(tint, c0, (1.0 - smoothstep(-0.5, 0.12, q.y)) * 0.55);
  tint = mix(tint, c0, (1.0 - smoothstep(0.15, 0.45, haze)) * 0.55);
  tint = mix(tint, c2, lip * 0.65);
  float dens = (0.26 + 0.64 * haze) * clamp(0.55 + 0.45 * dAmt, 0.55, 1.15);
  float coverage = fillw(fog, 0.34);
  if (EDGE > 0.2) coverage *= dens * p_veil * 1.15;
  return vec4(inked(tint, fog * 2.4), clamp(coverage, 0.0, 1.0));
}`,
});

// A twig with a fan of long pine needles, used where the bough's solid mesh is not drawn.
export const pineSprig = defineShape({
  name: 'pine-sprig',
  about: 'A short twig carrying a fan of long pine needles.',
  params: { spread: 1.08, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 base = vec2(-0.80, -0.42);
  vec2 root = vec2(-0.06, -0.16);
  vec2 ba = root - base;
  vec2 pa = uv - base;
  float ht = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  float d = length(pa - ba * ht) - (0.135 - 0.085 * ht);
  for (int i = 0; i < 7; i++) {
    float k = float(i) / 6.0;
    float ang = mix(-p_spread, p_spread, k) + 0.12 * sin(p_phase * 6.283185 + float(i) * 2.37);
    float len = 0.88 - 0.26 * abs(k - 0.5) * 2.0 + 0.05 * sin(p_phase * 4.1 + float(i) * 1.7);
    vec2 tip = root + len * vec2(cos(ang), sin(ang) + 0.10);
    vec2 nb = tip - root;
    vec2 np = uv - root;
    float hn = clamp(dot(np, nb) / dot(nb, nb), 0.0, 1.0);
    float dn = length(np - nb * hn) - (0.10 * (1.0 - 0.72 * hn));
    d = min(d, dn);
  }
  float shade = smoothstep(0.0, 0.6, uv.y + 0.3 * uv.x + 0.25);
  vec3 tint = mix(c2, c1, shade);
  tint = mix(tint, c0, (1.0 - smoothstep(0.0, 0.24, abs(uv.y + 0.3 * uv.x + 0.05))) * 0.4);
  return vec4(inked(tint, d), fillw(d, 0.14));
}`,
});
