import { defineShape } from '../core/index.ts';

// The lower edge catches the light through the soup; the upper edge reflects it.
export const brothDrop = defineShape({
  name: 'broth-drop',
  about: 'A wobbling bead of broth with a submerged crescent and flecks of cut herbs.',
  params: { wobble: 0, bend: 0, herbs: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.x += p_bend * (q.y * q.y - 0.13);
  q *= vec2(1.0 + p_wobble + 0.14 * q.y, 1.0 - p_wobble);
  float d = length(q) - 0.76;
  float cap = length((q - vec2(-0.29, 0.37)) * vec2(1.0, 1.4)) - 0.156;
  float bead = length(q - vec2(-0.025, 0.51)) - 0.06;
  float reflected = abs(length(q - vec2(-0.03, 0.04)) - 0.62) - 0.034;
  float spec = min(min(cap, bead), max(reflected, max(q.y + 0.26, 0.07 - q.x)));
  float inside = length((q - vec2(0.0, 0.12)) * vec2(0.97, 1.06)) - 0.66;
  vec3 soup = mix(c1, c0, fillw(inside, 0.6));
  float lens = max(length(q) - 0.68, 0.37 - length(q + vec2(0.04, 0.01)));
  lens = max(lens, 0.31 - q.x + 0.78 * q.y);
  soup = mix(soup, c2, fillw(lens, 0.38));
  vec2 leaf = rot2(0.54 + p_bend) * (q - vec2(0.26, 0.12));
  float onion = abs(length(leaf * vec2(0.76, 1.32)) - 0.122) - 0.044;
  vec2 bits = rot2(-0.36) * (q + vec2(0.24, 0.16));
  float herb = max(abs(bits.x) - 0.126, abs(bits.y) - 0.054);
  soup = mix(soup, c1, p_herbs * fillw(min(onion, herb), 0.12));
  soup = mix(soup, c2, fillw(spec, 0.14));
  return vec4(inked(soup, d), fill(d));
}`,
});

export const soupBowl = defineShape({
  name: 'soup-bowl',
  about: 'A footed ceramic bowl with an elliptical lip, painted stripe and rippling broth.',
  params: { ripple: 0, surfaceOnly: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.0, 0.18 * (1.0 - p_surfaceOnly));
  float wall = max(length(q * vec2(1.0, 1.45)) - 0.86, q.y);
  float foot = max(abs(q.x) - 0.37, abs(q.y + 0.59) - 0.067);
  float rim = length(q * vec2(1.0, 3.5)) - 0.89;
  float d = min(min(wall, foot), rim * 0.35);
  if (p_surfaceOnly > 0.5) {
    // The front of the rolled lip turns down over the glaze.
    float lip = length(vec2(q.x, (q.y + 0.057) * 3.02)) - 0.89;
    d = min(lip * 0.38, max(wall, abs(q.y + 0.37 - 0.32 * q.x * q.x) - 0.036));
  }
  vec3 ceramic = mix(c1, c2, fillw(length((q + vec2(0.18, -0.08)) * vec2(1.0, 1.39)) - 0.84, 0.45));
  float stripe = abs(q.y + 0.375 - 0.32 * q.x * q.x) - 0.036;
  ceramic = mix(ceramic, c0, fillw(stripe, 0.08));
  ceramic = mix(ceramic, c1, fillw(foot, 0.12));
  ceramic = mix(ceramic, c2, fillw(rim * 0.35, 0.15));
  vec2 surface = q * vec2(1.0, 4.35);
  float pool = length(surface) - 0.79;
  float ripple = abs(length(surface) - 0.48 - p_ripple) - 0.041;
  vec3 broth = mix(c0, c1, smoothstep(0.61, 0.8, length(surface)));
  broth = mix(broth, c2, fillw(max(ripple, surface.y), 0.12));
  vec2 chive = rot2(0.35) * (surface + vec2(0.36, -0.12));
  float cut = max(abs(chive.x) - 0.12, abs(chive.y) - 0.09);
  float ring = abs(length(surface - vec2(0.22, 0.18)) - 0.134) - 0.047;
  broth = mix(broth, c1, fillw(min(cut, ring), 0.1));
  return vec4(inked(mix(ceramic, broth, fillw(pool * 0.3, 0.08)), d), fillw(d, 0.28));
}`,
});

export const brothAura = defineShape({
  name: 'broth-aura',
  about: 'A soft luminous nimbus or a pair of short curved rays in flat styles.',
  params: { pulse: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  if (EDGE > 0.2) return vec4(c0, halo(r, 0.82 + p_pulse));
  float band = abs(r - 0.51 - 0.45 * p_pulse) - 0.036;
  return vec4(c0, fillw(max(band, 0.67 - abs(uv.x - uv.y)), 0.08));
}`,
});
