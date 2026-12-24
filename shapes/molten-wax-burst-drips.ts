import { defineShape } from '../core/define.ts';

/**
 * A pool of molten wax splatted on the floor: an irregular lobed body with a few satellite blobs, a hot glowing
 * centre, marbled swirls and a wet gloss highlight. Drawn on a ground quad.
 */
export const waxPool = defineShape({
  name: 'molten-wax-pool',
  about: 'An irregular pool of molten wax with small satellite blobs, a hot centre and a wet gloss highlight.',
  params: { radius: 0.66, wobble: 0.55, rim: 0.18, gloss: 1, heat: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float a0 = PLAY * 6.2831853;
  float r = length(uv);
  float th = atan(uv.y, uv.x);
  float R = p_radius * (1.0 + p_wobble * (0.15 * sin(3.0 * th + a0)
    + 0.085 * sin(5.0 * th - 1.7 * a0 + 1.1) + 0.06 * sin(2.0 * th + 2.3 * a0)));
  float d = r - R;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float ga = a0 * (1.1 + 0.37 * fi) + fi * 2.094 + 0.8;
    float h1 = hash21(vec2(fi + 2.0, a0 * 7.0 + 0.3));
    float h2 = hash21(vec2(fi + 6.0, a0 * 4.0 + 1.7));
    float gd = p_radius * (0.84 + 0.3 * h1 * p_wobble);
    float gr = p_radius * (0.1 + 0.15 * h2 * (0.35 + 0.65 * p_wobble));
    float dd = length(uv - vec2(cos(ga), sin(ga)) * gd) - gr;
    d = min(d, dd);
  }
  float depthIn = clamp(-d / max(0.02, p_radius * 0.6), 0.0, 1.0);
  // Cooler darker outline shading to the main wax colour, with a hot core while it is fresh.
  vec3 body = mix(c1, c0, smoothstep(0.0, 0.7, depthIn));
  float hot = exp(-r * r / max(0.015, p_radius * p_radius * 0.3)) * clamp(p_heat, 0.0, 1.0);
  body = mix(body, c2, clamp(hot * 0.7, 0.0, 1.0));
  // Marbled swirls in the molten surface.
  float swirl = smoothstep(0.4, 1.0, sin(6.0 * th - 4.0 * r / max(0.05, p_radius) + a0 * 2.0));
  body = mix(body, c1, 0.45 * swirl * smoothstep(0.1, 0.5, depthIn));
  // A wet rim band just inside the outline.
  float band = smoothstep(-p_rim * 0.55, -p_rim * 0.15, d) * (1.0 - smoothstep(-0.035, 0.0, d));
  body = mix(body, mix(c0, c2, 0.5), clamp(band * 0.6 * p_gloss, 0.0, 1.0));
  // A crescent specular highlight on the upper left of the main pool.
  vec2 hp = (uv - vec2(-0.34, 0.36) * p_radius) / (vec2(0.3, 0.105) * max(0.05, p_radius));
  float gl = (1.0 - smoothstep(0.35, 1.0, length(hp))) * smoothstep(0.02, 0.08, -d);
  body = mix(body, c2, clamp(gl * 0.85 * p_gloss, 0.0, 1.0));
  return vec4(inked(body, d), fill(d));
}`,
});
