import { defineShape } from '../core/define.ts';

/** A foreshortened air tube. The clear centre of the tube and the open water inside the loop are distinct. */
export const airTorus = defineShape({
  name: 'dolphin-air-torus',
  about: 'A corrugated air vortex with rolling reflections and a rim that pinches into beads.',
  params: { depth: 0.42, width: 0.11, phase: 0, turn: 0, ripple: 0.03, split: 0, shine: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y * (p_depth + 0.21) / p_depth);
  float a = atan(q.y, q.x + 0.00001);
  float roll = p_turn + p_phase;
  float swell = sin(3.0*a + roll) + 0.42*sin(7.0*a - roll*0.7);
  float crest = 0.76 + p_ripple*swell;
  // Convert radial distance to distance across the projected tube, not across a squashed disc.
  float side = sin(a);
  float gradient = length(vec2(cos(a), side/p_depth));
  float across = (length(q) - crest) / gradient;
  float cells = sin(13.0*a + p_phase + 0.7*swell) + 0.48*cos(23.0*a - roll);
  float neck = 1.55 - 0.52*cells + 0.21*sin(3.0*a + p_phase);
  float thick = p_width * (1.0 - 0.19*side + 0.08*cells - p_split*neck);
  float d = abs(across) - thick;
  float t = clamp(across / max(0.0001, thick), -1.0, 1.0);
  float curl = sin(3.0*a + roll + 2.4*t + 0.8*sin(5.0*a - roll));
  float stripe = t + 0.24*curl + 0.34*side;
  float refl = smoothstep(0.34, 0.85, abs(t));
  float light = smoothstep(-0.55, 0.6, stripe);
  vec3 body = mix(c1, c0, light);
  body = mix(body, c2, 0.9*refl);
  float alpha = fillw(d, 0.12) * smoothstep(0.0, 0.012, thick);
  if (p_shine > 0.5) {
    float line = abs(stripe - 0.34) - 0.25 - 0.11*sin(5.0*a - roll);
    float glint = max(line, -0.09 - cos(6.0*a + p_phase + 1.2*curl));
    return vec4(c0, alpha * fillw(glint*max(thick, 0.001), 0.05));
  }
  float clarity = EDGE > 0.2 ? 0.42 + 0.54*refl + 0.16*light : 1.0;
  return vec4(inked(body, d*2.7), alpha*clarity);
}`,
});
