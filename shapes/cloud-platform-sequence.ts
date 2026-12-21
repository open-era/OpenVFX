import { defineShape } from '../core/define.ts';

// Cloud platform body: a flat-topped cumulus shelf with a puffy under-belly and two small crests.
// `lit` warms the body and rim from dim cloud into a glowing platform; `flash` is the bright pop at ignition.
export const cloudPlatform = defineShape({
  name: 'cloud-platform',
  about: 'A flat-topped cumulus platform with a puffy belly whose core and rim warm as it lights up.',
  params: { lit: 0, flash: 0, puff: 1, salt: 0, aura: 0 },
  glsl: `float roundBox(vec2 pt, vec2 halfSize, float r) {
  vec2 b = abs(pt) - halfSize + r;
  return length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - r;
}
float sjoin(float a, float b, float k) {
  float o = max(k - abs(a - b), 0.0);
  return min(a, b) - o * o * 0.25 / k;
}
float cloudForm(vec2 q) {
  float s = p_salt;
  float jx = 0.05 * (hash21(vec2(s, 1.37)) - 0.5);
  float jy = 0.05 * (hash21(vec2(s, 4.91)) - 0.5);
  float pf = p_puff;
  float d = roundBox(q - vec2(0.0, 0.165), vec2(0.60, 0.15), 0.12);
  d = sjoin(d, length(q - vec2(-0.60 + jx, 0.10 + jy)) - 0.225, 0.07);
  d = sjoin(d, length(q - vec2(0.60 - jx, 0.085 - jy)) - 0.215, 0.07);
  d = sjoin(d, length(q - vec2(-0.36 + jx, -0.04)) - 0.26, 0.07);
  d = sjoin(d, length(q - vec2(0.03 - jy, -0.09)) - 0.32, 0.07);
  d = sjoin(d, length(q - vec2(0.38 + jy, -0.03)) - 0.255, 0.07);
  d = sjoin(d, length(q - vec2(-0.10, -0.235)) - 0.18, 0.07);
  d = sjoin(d, length(q - vec2(0.24, -0.21)) - 0.17, 0.07);
  d = sjoin(d, length(q - vec2(-0.50 + jx, 0.25)) - 0.14 * pf, 0.08);
  d = sjoin(d, length(q - vec2(0.48 - jx, 0.26)) - 0.13 * pf, 0.08);
  return d;
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y * 0.74);
  float d = cloudForm(q);
  float lit = clamp(p_lit, 0.0, 1.0);
  float flash = clamp(p_flash, 0.0, 1.0);
  if (p_aura > 0.5) {
    vec3 haloPaint = mix(c0, c1, clamp(0.12 + 0.58 * flash + 0.18 * lit + 0.22 * smoothstep(-0.30, 0.30, q.y), 0.0, 1.0));
    return vec4(inked(haloPaint, d * 1.7), fillw(d, 0.44));
  }
  float up = smoothstep(-0.34, 0.30, q.y);
  vec2 cc = (q - vec2(0.0, 0.15)) * vec2(1.1, 2.4);
  float core = exp(-dot(cc, cc) * 2.3);
  float edgeIn = smoothstep(-0.12, 0.0, d);
  float topRim = edgeIn * smoothstep(0.06, 0.30, q.y);
  float belly = edgeIn * (1.0 - smoothstep(0.06, 0.32, q.y));
  vec3 paint = mix(c1, c0, 0.16 + 0.64 * up);
  paint = mix(paint, c1, belly * 0.55);
  paint *= mix(0.62, 1.04, lit);
  float warm = clamp(lit * (0.42 * up + 0.72 * topRim + 0.60 * core), 0.0, 1.0);
  paint = mix(paint, c2, warm * 0.78);
  float pop = clamp(flash * (0.55 * topRim + 0.48 * core + 0.20 * up), 0.0, 1.0);
  paint = mix(paint, c2, pop * 0.80);
  paint *= 1.0 + 0.28 * flash + 0.12 * lit;
  return vec4(inked(paint, d * 1.7), fillw(d, 0.44));
}`,
});

// Soft halo around a lit platform. In flat themes it becomes a crisp ring band instead of a see-through glow.
export const cloudHalo = defineShape({
  name: 'cloud-halo',
  about: 'An elliptical pool of light around a cloud platform, soft in smooth themes and a crisp ring in flat ones.',
  params: { hot: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.0, 1.15);
  float e = length(q);
  float h = clamp(p_hot, 0.0, 1.0);
  vec3 tone = mix(c1, c0, smoothstep(0.0, 0.82, e));
  tone = mix(tone, c1, h * (1.0 - smoothstep(0.0, 0.42, e)));
  if (EDGE < 0.2) {
    return vec4(tone, fill(e - 0.68));
  }
  float a = pow(max(0.0, 1.0 - e), 2.1);
  return vec4(tone, a);
}`,
});
