import { defineShape } from '../core/define.ts';

/** A warm backlight halo with an uneven rim and soft back-shining rays; a solid lit disc with rays in flat themes. */
export const dustBacklight = defineShape({
  name: 'dust-backlight',
  about: 'A warm radial backlight halo with uneven rim and soft rays, drawn as a solid rayed disc in flat themes.',
  params: { radius: 0.9, power: 1.8, rays: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float wob = 0.9 + 0.1 * sin(ang * 3.0 + PLAY * 6.2831853);
  float edgeR = max(p_radius * wob, 0.001);
  float rays = 0.5 + 0.5 * sin(ang * 9.0 + PLAY * 6.2831853 + sin(ang * 4.0 - PLAY * 3.0));
  if (EDGE < 0.2) {
    // Flat themes: solid paint only, with hard rays around a bright core disc.
    float discD = r - edgeR * 0.62;
    float reach = edgeR * mix(0.6, 0.94, rays * p_rays + 0.15 * (1.0 - p_rays));
    float rayD = max(r - reach, edgeR * 0.16 - r);
    float d = min(discD, rayD);
    vec3 discCol = mix(c1, c0, clamp(1.0 - r / (edgeR * 0.62), 0.0, 1.0));
    vec3 col = mix(c2, discCol, step(r, edgeR * 0.62));
    return vec4(col, fill(d));
  }
  float x = clamp(1.0 - r / edgeR, 0.0, 1.0);
  float body = pow(x, p_power);
  float band = smoothstep(0.12, 0.45, r) * (1.0 - smoothstep(0.5, edgeR, r));
  float ray = p_rays * rays * band * x;
  float a = clamp(body + 0.3 * ray, 0.0, 1.0);
  vec3 col = mix(c1, c0, clamp(body * 1.25 + 0.24 * ray, 0.0, 1.0));
  col = mix(col, c2, 0.85 * smoothstep(0.2, 0.85, r / edgeR));
  return vec4(col, a);
}`,
});
