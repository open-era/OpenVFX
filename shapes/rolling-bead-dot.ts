import { defineShape } from '../core/index.ts';

/**
 * A luminous round bead of light. c0 is the face (primary), c1 the bright light dot and hot heart (core), c2 the
 * shaded rim and the collar around the dot (secondary). `turn` rotates the face so the light dot orbits as the bead
 * rolls; the glass highlight stays put. Shrink the quad to close it, so it needs no alpha fade in the flat themes.
 */
export const rollingBeadDot = defineShape({
  name: 'rolling-bead-dot',
  about: 'A glowing round bead with a bright light dot orbiting its face on a dark collar, a shaded rim and a fixed highlight.',
  params: { radius: 0.8, turn: 0, dot: 0.55, dotSize: 0.19, shine: 0.42, bloom: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float live = step(1.6 * px, p_radius);

  // The turning face: a bright dot orbits the centre as the bead rolls. The glass highlight does not turn.
  vec2 q = rot2(p_turn) * uv;
  float dd = length(q - vec2(p_dot, 0.0)) - p_dotSize;
  vec2 hi = rot2(-0.62) * (uv - vec2(-0.36, 0.45));
  float dh = length(hi * vec2(0.62, 1.35)) - p_shine * 0.2;

  // Body: shaded secondary rim (c2), primary face (c0), and a small gentle hot heart (c1).
  vec3 body = mix(c2, c0, 1.0 - smoothstep(p_radius * 0.35, p_radius, r));
  body = mix(body, c1, (1.0 - smoothstep(0.0, p_radius * 0.28, r)) * 0.3);

  // The rolling light dot: a dark secondary collar around a core-white centre so the dot reads on the face.
  body = mix(body, c2, fillw(dd - 0.058, 0.26) * 0.95);
  body = mix(body, c1, fillw(dd, 0.17));

  // A thin lit crescent on the lower right rounds the bead.
  float crescent = max(r - p_radius * 0.92, p_radius * 0.66 - r);
  float lower = 1.0 - smoothstep(-0.85, -0.15, uv.x + uv.y);
  body = mix(body, c1, fillw(crescent, 0.18) * lower * 0.25);

  // Fixed glass highlight sliver at the upper left.
  body = mix(body, c1, fillw(dh, 0.1) * 0.8);

  float cov = fill(d) * live;
  float glowA = EDGE * p_bloom * 0.45 * halo(max(d, 0.0), 0.24) * live;
  float a = max(cov, glowA);
  vec3 rgb = mix(mix(c0, c2, 0.42), inked(body, d), clamp(cov / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});
