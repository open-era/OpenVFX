import { defineShape } from '../core/define.ts';

// False-colour heat footprint on the floor beneath the thermal sphere, with isotherm rings drifting outward.
export const thermalPool = defineShape({
  name: 'thermal-pool',
  about: 'A false-colour heat pool with a wobbling rim and drifting isotherm rings.',
  params: { phase: 0, radius: 0.82, bands: 3, ripple: 0.6, ringSpeed: 3 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float t = T;
  float rad = max(p_radius, 0.02);
  // The rim and the isotherms wobble as heat shimmers over them.
  float wob = 0.06 * sin(a * 3.0 + t * 2.0 + p_phase) + 0.038 * sin(a * 5.0 - t * 3.0 + 1.7 * p_phase);
  float rr = r * (1.0 + wob * smoothstep(0.08, 0.72, r));
  float dOuter = rr - rad;
  float dMid = rr - rad * 0.64;
  float dCore = rr - rad * 0.33;
  float mid = fillw(dMid, 0.3);
  float core = fillw(dCore, 0.25);
  // Isotherm ripples pushing outward from the hot centre.
  float ph = rr / rad * p_bands * 2.0 - t * p_ringSpeed + p_phase;
  float ring = abs(fract(ph) - 0.5) - 0.085;
  float ripples = fillw(max(ring * 0.32, (rr - rad * 0.9) * 0.5), 0.06) * smoothstep(0.04, 0.22, rr);
  if (EDGE < 0.2) {
    // Flat themes: stepped false-colour bands with crisp contour rings and an ink rim.
    vec3 rgb = mix(c0, c1, mid);
    rgb = mix(rgb, c2, core);
    rgb = mix(rgb, c2, ripples * 0.9 * p_ripple);
    return vec4(inked(rgb, dOuter), fillw(dOuter, 0.45));
  }
  // Soft themes: a glowing pool fading outward with bright contour ripples.
  float heat = clamp(1.0 - rr / rad, 0.0, 1.0);
  vec3 rgb = mix(c0, c1, smoothstep(0.05, 0.75, heat));
  rgb = mix(rgb, c2, clamp(core * 0.8 + ripples * p_ripple, 0.0, 1.0));
  float alpha = fillw(dOuter, 0.55) * (0.28 + 0.72 * heat * (1.5 - 0.5 * heat));
  return vec4(rgb, clamp(alpha, 0.0, 1.0));
}`,
});

// Shimmering halo around the sphere: pulsing glow with two wavy heat rings about the limb.
export const thermalAura = defineShape({
  name: 'thermal-aura',
  about: 'A pulsing halo with wavy heat rings around a spherical limb.',
  params: { phase: 0, limb: 0.581, breathe: 1, reach: 0.98 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float t = T;
  float limb = p_limb;
  float wob = 0.04 * sin(a * 3.0 + t * 2.0 + p_phase) + 0.028 * sin(a * 5.0 - t * 2.6 + 2.0 * p_phase);
  float r1 = limb + 0.08 + 0.42 * wob;
  float r2 = limb + 0.175 + 0.62 * wob * sin(t * 1.6 + p_phase);
  float ring1 = abs(r - r1) - 0.034;
  float ring2 = abs(r - r2) - 0.024;
  float rings = clamp(fillw(ring1, 0.04) + 0.5 * fillw(ring2, 0.04), 0.0, 1.0);
  if (EDGE < 0.2) {
    // Flat themes: a solid halo plate behind the globe with a bright isotherm line and an ink rim.
    float outer = limb + 0.145 + 0.34 * wob;
    float dPlate = r - outer;
    float dRing = abs(r - (outer - 0.05)) - 0.03;
    vec3 rgb = mix(c0, c1, fillw(r - (limb + 0.03), 0.2));
    rgb = mix(rgb, c2, fillw(dRing, 0.06));
    return vec4(inked(rgb, max(dPlate, (limb - 0.004) - r)), fillw(dPlate, 0.4) * fillw((limb - 0.004) - r, 0.3));
  }
  // Soft themes: a limb-hugging glow fading out, cut by shimmering heat rings.
  float reachFade = 1.0 - smoothstep(max(p_reach - 0.24, limb + 0.06), p_reach, r);
  float d = max(0.0, r - limb);
  float haloA = exp(-d * 3.0);
  float limbGlow = exp(-d * 7.0);
  vec3 rgb = mix(c1, c0, smoothstep(limb, 0.95, r));
  rgb = mix(rgb, c2, clamp(rings * 0.7 + limbGlow * 0.28, 0.0, 1.0));
  float alpha = (haloA * 0.44 + limbGlow * 0.26 + rings * 0.44) * reachFade * p_breathe;
  return vec4(rgb, clamp(alpha, 0.0, 1.0));
}`,
});
