import { defineShape } from '../core/define.ts';

/** A boiling star: a hot core, a mottled photosphere, a ragged corona and crossed diffraction spikes. */
export const twinStar = defineShape({
  name: 'twin-star',
  about: 'A bright star with a boiling photosphere, ragged corona and crossed diffraction spikes.',
  params: { phase: 0, rays: 0.8, glow: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 q = rot2(p_phase + 6.2831853 * U) * uv;
  vec2 axis = q / max(0.001, r);
  float n1 = fbm(q * 5.5 + 3.7);
  float n2 = vnoise(q * 13.0 + 9.1);
  float heat = 0.62 * n1 + 0.38 * n2;
  // Boiling limb of the photosphere.
  float d = r - (0.50 + (heat - 0.5) * 0.055);
  // Crossed diffraction spikes that shrink toward the tips.
  vec2 a = abs(q);
  float reach = 0.86 * p_rays + 0.12;
  float w = 0.03 + 0.10 * pow(max(0.0, 1.0 - r), 2.0);
  float spike = min(a.x, a.y) - w * p_rays;
  spike = max(spike, r - reach);
  // Fluted corona licking out from the limb.
  float flutes = vnoise(8.0 * vec2(cos(p_phase), sin(p_phase)) + 5.0 * axis + p_phase);
  float rim = d - p_rays * (0.025 + flutes * flutes * 0.15);
  float outline = min(rim, spike);
  // Surface shading: c0 is the hot heart, c1 the body, c2 the cooler limb.
  float body = smoothstep(0.04, 0.5, r + 0.3 * (heat - 0.5));
  vec3 surface = mix(c2, c1, body);
  surface = mix(surface, c0, (1.0 - smoothstep(0.05, 0.36, r + 0.2 * (n2 - 0.5))));
  vec3 light = mix(c1, c0, 0.8);
  vec3 rgb = mix(light, surface, fillw(d, 0.42));
  float veil = halo(max(d, 0.0), 0.3) * p_glow * 0.75 * (1.0 - smoothstep(0.75, 1.0, r));
  float alpha = max(fillw(outline, 0.26), EDGE * veil);
  return vec4(inked(rgb, outline * 2.2), alpha);
}`,
});
