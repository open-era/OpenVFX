// Ship engine side view: a compact engine pod with a swept fin and a flared exhaust bell, its throat and collar
// brightening with ignition heat. c0 is the lit metal, c1 the shaded metal, c2 the hot throat, lip and collar.
import { defineShape } from '../core/define.ts';

export const engineNacelle = defineShape({
  name: 'engine-nacelle',
  about: 'Side view of a spaceship engine pod and flared bell nozzle with a glowing exhaust mouth and dorsal fin; c0 lit metal, c1 shade, c2 heat.',
  params: {
    /** 0..1: how hot the throat, lip and collar burn; 0 leaves cold metal. */
    heat: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  float heat = clamp(p_heat, 0.0, 1.0);

  // Rounded nacelle pod, running left behind the bell (x -0.95..-0.09, y +-0.20).
  vec2 q = abs(p - vec2(-0.52, 0.0)) - vec2(0.29, 0.06);
  float body = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.14;

  // Swept dorsal fin on top of the pod.
  float fin = max(max(0.16 - p.y, p.y - 0.48),
    max(-0.82 + 0.5 * (p.y - 0.16) - p.x, p.x + 0.30 + 1.125 * (p.y - 0.16)));

  // Flared bell nozzle opening toward +x (x -0.16..0.70).
  float t = clamp((p.x + 0.16) / 0.86, 0.0, 1.0);
  float hh = mix(0.22, 0.48, pow(t, 1.45));
  float bell = max(max(-(p.x + 0.16), p.x - 0.70), abs(p.y) - hh);

  // Exhaust mouth: a glowing oval set into the lip of the bell, with a hotter core inside it.
  vec2 mo = (p - vec2(0.64, 0.0)) / vec2(0.105, 0.335);
  float mouthD = (length(mo) - 1.0) * 0.24;
  vec2 mi = (p - vec2(0.66, 0.0)) / vec2(0.055, 0.21);
  float coreD = (length(mi) - 1.0) * 0.18;

  float d = min(min(body, fin), min(bell, mouthD));

  // Lit metal above, shaded metal below.
  vec3 metal = mix(c1, c0, smoothstep(-0.26, 0.30, p.y + 0.05 * (p.x + 0.3)));

  // Shallow panel seams across the pod.
  float seams = (1.0 - smoothstep(0.0, 0.028, abs(abs(p.x + 0.62) - 0.02))) + (1.0 - smoothstep(0.0, 0.024, abs(p.x + 0.34)));
  metal = mix(metal, c1, 0.38 * clamp(seams, 0.0, 1.0));

  // Hot collar where the bell meets the pod.
  float collar = (1.0 - smoothstep(0.0, 0.075, abs(p.x + 0.15))) * step(abs(p.y), 0.30);
  vec3 col = mix(metal, c2, 0.62 * collar * heat);

  // Throat: dark warm shade when cold, c2 when hot, with a c0 highlight at its centre.
  float mouthMask = (1.0 - smoothstep(-0.055, 0.025, mouthD));
  float coreMask = (1.0 - smoothstep(-0.06, 0.02, coreD));
  vec3 throat = mix(mix(c1, c2, heat), c0, 0.45 * coreMask);
  col = mix(col, throat, mouthMask);

  // The bell lip picks up a little heat glow.
  float lip = smoothstep(0.52, 0.68, p.x) * (1.0 - mouthMask);
  col = mix(col, c2, 0.30 * lip * heat);

  return vec4(inked(col, d), fill(d));
}`,
});
