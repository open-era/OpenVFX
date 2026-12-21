import { defineShape } from '../core/define.ts';

/** A forged hook drawn for flat hosts: a ring snare around the catch point, a short shank above it and a barbed point. */
export const hookProp = defineShape({
  name: 'vine-hoist-hook',
  about: 'A glowing forged hook drawn upright: a ring snare at the catch point, a short shank above it and a barbed point.',
  params: {},
  glsl: `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  float loopD = abs(length(uv) - 0.34) - 0.030;
  float shankD = segDist(uv, vec2(0.0, 0.30), vec2(0.0, 0.60)) - 0.068;
  float barD = segDist(uv, vec2(-0.250, 0.229), vec2(-0.450, 0.453)) - mix(0.014, 0.066, clamp((uv.x + 0.450) / 0.200, 0.0, 1.0));
  float d = min(min(loopD, shankD), barD);
  float shine = 1.0 - smoothstep(0.012, 0.055, abs(d + 0.052));
  vec3 metal = mix(c1, c0, 0.55 + 0.40 * cos(9.0 * uv.y + 4.0 * uv.x));
  return vec4(inked(mix(metal, c2, shine * 0.35), d), fillw(d, 0.45));
}`,
});

/** A halo ring and a four-point glint around the glowing hook. */
export const hookAura = defineShape({
  name: 'vine-hoist-hook-aura',
  about: 'A corona of short rays and a four-point glint that surround a glowing hook.',
  params: { star: 0.70, ring: 0.80, rays: 10 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float cell = abs(fract(ang / 6.2831853 * p_rays) - 0.5) * (6.2831853 / p_rays) * r;
  float rayD = max(max(p_ring - r, r - (p_ring + 0.16)), cell - 0.046);
  vec2 g = vec2(abs(uv.x), abs(uv.y));
  float starD = (sqrt(g.x) + sqrt(g.y) - 0.95 * p_star) * 0.34;
  float d = min(rayD, starD);
  vec3 rgb = mix(c0, c1, fillw(starD, 0.5));
  rgb = mix(rgb, c2, fillw(r - 0.16 * p_star, 0.25));
  float inkD = min(rayD * 1.15, starD);
  return vec4(inked(rgb, inkD), fillw(d, 0.5));
}`,
});

/** A wilted, drooping leaf with a bent blade, a pale midrib and a torn notch. */
export const wiltedLeaf = defineShape({
  name: 'vine-hoist-wilted-leaf',
  about: 'A wilted drooping leaf with a bent blade, side veins, a pale midrib and a torn notch.',
  params: { droop: 1, notch: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float top = 0.86;
  float s = clamp((top - q.y) / 1.72, 0.0, 1.0);
  float cx = p_droop * (0.26 * s * s + 0.05 * sin(s * 5.2));
  float w = 0.46 * pow(max(sin(3.14159265 * pow(s, 0.66)), 0.0), 0.62);
  float off = q.x - cx;
  float d = abs(off) - w;
  float bite = length((q - vec2(cx + 0.36, top - 0.56)) * vec2(1.0, 1.3)) - 0.12 * p_notch;
  d = max(d, -bite);
  float rib = abs(off) - 0.026 * (1.0 - 0.55 * s);
  float f = fract(s * 4.2 + abs(off) * 2.6);
  float vein = min(f, 1.0 - f) * 0.20 - 0.012;
  float shade = smoothstep(-0.18, 0.20, off);
  vec3 rgb = mix(c1, c0, shade);
  rgb = mix(rgb, c2, fillw(min(rib, vein), 0.32) * 0.85);
  return vec4(inked(rgb, d), fillw(d, 0.72));
}`,
});
