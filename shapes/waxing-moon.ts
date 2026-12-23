import { defineShape } from '../core/define.ts';

/**
 * A moon disc that waxes from a crescent to full: a shadow disc slides off the face as `fill` goes 0 to 1.
 * c0 is the lit rim, c1 the bright lit centre and c2 the unlit limb rim and soft maria.
 */
export const waxingMoon = defineShape({
  name: 'waxing-moon',
  about: 'A moon disc whose lit part grows as a shadow disc slides off it, with an unlit limb rim and soft maria.',
  params: { radius: 0.78, fill: 1, shade: 0.22, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float R = max(p_radius, 1e-3);
  float r = length(uv);
  float dMoon = r - R;
  // The shadow disc starts on the moon and slides left as fill reaches 1, uncovering the face from the right.
  vec2 sc = vec2(-2.0 * clamp(p_fill, 0.0, 1.0) * R, 0.0);
  float dShadow = length(uv - sc) - R;
  float dLit = max(dMoon, -dShadow);
  // Unlit limb rim: still in shadow and within shade * R of the moon's outer edge.
  float w = p_shade * R;
  float dRim = max(max(dMoon, dShadow), -(dMoon + w));
  float aLit = fill(dLit);
  float aRim = fill(dRim);
  // Soft maria on the face; the terminator uncovers them as the moon fills.
  float maria = (1.0 - smoothstep(0.05, 0.30, length(uv - vec2(0.18, 0.22) * R)))
    + (1.0 - smoothstep(0.05, 0.24, length(uv - vec2(-0.20, 0.10) * R)))
    + (1.0 - smoothstep(0.04, 0.20, length(uv - vec2(0.06, -0.26) * R)));
  maria = clamp(maria, 0.0, 1.0);
  vec3 litCol = mix(c0, c1, clamp(1.0 - r / R, 0.0, 1.0));
  litCol = mix(litCol, c2, 0.34 * maria);
  vec3 rimCol = mix(c2, c0, 0.12);
  vec3 body = inked(mix(rimCol, litCol, aLit), dMoon);
  float a = max(aLit, aRim);
  float soft = step(0.2, EDGE);
  float glow = soft * p_bloom * 0.55 * halo(max(dMoon, 0.0), 0.20) * smoothstep(0.0, 0.12, p_fill);
  vec3 glowCol = mix(c0, c1, 0.55);
  vec3 rgb = mix(glowCol, body, clamp(a, 0.0, 1.0));
  float alpha = clamp(max(a, glow), 0.0, 1.0);
  return vec4(rgb, alpha);
}`,
});

/**
 * A corona of tapered rays around the moon that reach out and retract as `reach` changes.
 * c0 is the ray tip, c1 the base near the moon.
 */
export const lunarCorona = defineShape({
  name: 'lunar-corona',
  about: 'Tapered rays around a moon: a reveal corona that reaches outward and retracts as its reach changes.',
  params: { radius: 0.34, reach: 0.5, rays: 10, sharp: 1.5, spin: 0, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x) / 6.2831853 + 0.5 + p_spin;
  float cell = fract(ang * max(p_rays, 1.0));
  float tri = 1.0 - abs(cell * 2.0 - 1.0);
  float reach = max(p_reach, 0.0);
  float tip = p_radius + reach * pow(tri, max(p_sharp, 0.2));
  float d = max(r - tip, p_radius - r);
  float a = fill(d);
  float t = clamp((r - p_radius) / max(reach, 1e-3), 0.0, 1.0);
  vec3 col = mix(c1, c0, t);
  float soft = step(0.2, EDGE);
  float glow = soft * p_bloom * 0.5 * halo(max(r - p_radius, 0.0), max(reach, 0.05) * 0.9)
    * smoothstep(0.0, 0.08, reach);
  vec3 glowCol = mix(c0, c1, 0.5);
  vec3 rgb = mix(glowCol, col, clamp(a, 0.0, 1.0));
  float alpha = clamp(max(a, glow), 0.0, 1.0);
  return vec4(rgb, alpha);
}`,
});
