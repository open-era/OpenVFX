import { defineShape } from '../core/define.ts';

/** A frost feather: crystal quill, serrated icy vane and a tip that curls over as p_curl rises. */
export const icyFeather = defineShape({
  name: 'icy-feather',
  about: 'A frost feather with a pale quill and serrated ice vane; its tip curls over and splits along the barbs.',
  params: { curl: 0.42, bow: 0.14, jag: 0.6, salt: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.22;
  float along = (q.x + 0.94) / 1.88;
  float t = clamp(along, 0.0, 1.0);
  // Centerline: a small bow plus a tip that curls upward into a hook.
  float spine = p_bow * sin(3.14159265 * t) + p_curl * (0.72 * t * t + 0.38 * pow(t, 4.0));
  float y = q.y - spine;
  float v = clamp((t - 0.07) / 0.92, 0.0, 1.0);
  float span = pow(max(0.0, 4.0 * v * (1.0 - v)), 0.5) * (0.30 + 0.16 * v);
  span *= mix(1.0, 0.82, step(y, 0.0));
  // Serrated ice edge: a fine sawtooth along the vane.
  float tooth = abs(fract(t * 12.0 + p_salt * 4.0) - 0.5) * 2.0;
  float w = span * (1.0 - p_jag * 0.16 * tooth);
  // Shallow slanted splits notch the outer edge like frozen barbs.
  float across = clamp(abs(y) / max(w, 1e-3), 0.0, 1.5);
  float barb = abs(fract(t * 9.0 - abs(y) * 1.5 + p_salt * 3.0) - 0.5) * 2.0;
  float cut = (1.0 - smoothstep(0.06, 0.16, barb)) * smoothstep(0.52, 0.9, across) * p_jag;
  w *= (1.0 - 0.55 * cut);
  float vane = max(abs(y) - w, max(0.035 - along, along - 0.998) * 2.0);
  float quill = max(abs(y) - (0.052 - 0.028 * t), max(0.025 - along, along - 0.999) * 2.0);
  float d = min(vane, quill);
  // Faceted ice face: body c0 into shaded c1, ridge glints and rime in c2.
  float ridge = 0.5 + 0.5 * cos(t * 52.0 + abs(y) * 22.0);
  float barbs = 0.5 + 0.5 * cos(t * 40.0 - abs(y) * 18.0 + 2.0);
  float shade = smoothstep(0.1, 1.2, across);
  vec3 face = mix(c0, c1, 0.28 + 0.48 * shade + 0.2 * smoothstep(0.45, 1.0, t));
  face = mix(face, c2, 0.2 + 0.36 * ridge * smoothstep(0.25, 0.95, across));
  face = mix(face, c1, 0.16 * barbs * shade);
  face = mix(face, c2, 0.85 * fillw(quill, 0.2));
  face = mix(face, c2, 0.36 * smoothstep(0.88, 1.04, across));
  return vec4(inked(face, d * 1.5), fillw(d, 0.4));
}`,
});
