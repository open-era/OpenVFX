// The breaching shark of beam.sharks-and-rays: a shark in side view, nose up, with jaws that open, drawn only above the
// waterline so it rises out of the water and dives back into it.
import { defineShape } from '../core/define.ts';

/**
 * A shark, nose toward +y, in a square quad. Its body is c0, its underside c1 and its teeth and eye c2; the mouth is a
 * V cut out of the snout that `open` (the half-angle, in radians) widens, with a row of teeth along its edges.
 *
 * It is hidden below the water: `py` is the quad centre's height over the waterline in half-quad units and `rot` the
 * turn the layer gives the quad (anticlockwise, as the layer's `rot`), so the shape can tell which of its points are
 * above the surface (the waterline is the line y = 0 of the effect). A point under it is not drawn, so the shark is cut
 * at the surface as it comes up and as it goes back down.
 */
export const breachShark = defineShape({
  name: 'breach-shark',
  about: 'A shark in side view, nose up, with an opening V mouth and teeth, cut off below the waterline. c0 body, c1 underside, c2 teeth and eye.',
  params: { open: 0.3, py: 3, rot: 0 },
  glsl: `float triD(vec2 p, vec2 a, vec2 b, vec2 c) {
  vec2 e0 = b - a;
  vec2 e1 = c - b;
  vec2 e2 = a - c;
  vec2 v0 = p - a;
  vec2 v1 = p - b;
  vec2 v2 = p - c;
  vec2 q0 = v0 - e0 * clamp(dot(v0, e0) / dot(e0, e0), 0.0, 1.0);
  vec2 q1 = v1 - e1 * clamp(dot(v1, e1) / dot(e1, e1), 0.0, 1.0);
  vec2 q2 = v2 - e2 * clamp(dot(v2, e2) / dot(e2, e2), 0.0, 1.0);
  float s = sign(e0.x * e2.y - e0.y * e2.x);
  vec2 d = min(min(vec2(dot(q0, q0), s * (v0.x * e0.y - v0.y * e0.x)),
                   vec2(dot(q1, q1), s * (v1.x * e1.y - v1.y * e1.x))),
               vec2(dot(q2, q2), s * (v2.x * e2.y - v2.y * e2.x)));
  return -sqrt(d.x) * sign(d.y);
}
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  // Height of this point over the waterline, in half-quad units: the quad is turned by p_rot about its centre.
  float up = p_py + sin(p_rot) * uv.x + cos(p_rot) * uv.y;
  float dry = fillw(-up, 0.05);
  // Body: an ellipse, a slim tail stalk, then the tail fin's two lobes, the back fin and the side fin.
  vec2 e = p - vec2(0.0, 0.04);
  vec2 rad = vec2(0.26, 0.74);
  float k0 = length(e / rad);
  float k1 = length(e / (rad * rad));
  float body = k0 * (k0 - 1.0) / max(k1, 1e-4);
  vec2 sa = vec2(0.0, -0.5);
  vec2 sb = vec2(0.0, -0.8);
  vec2 sp = p - sa;
  vec2 sv = sb - sa;
  float stalk = length(sp - sv * clamp(dot(sp, sv) / dot(sv, sv), 0.0, 1.0)) - mix(0.12, 0.045, clamp(-sp.y / 0.3, 0.0, 1.0));
  float d = smin(body, stalk, 0.1);
  d = min(d, triD(p, vec2(-0.02, -0.72), vec2(0.36, -1.0), vec2(0.04, -0.9)));
  d = min(d, triD(p, vec2(-0.02, -0.78), vec2(-0.22, -0.98), vec2(0.0, -0.88)));
  float back = triD(p, vec2(0.18, 0.22), vec2(0.54, -0.2), vec2(0.2, -0.16));
  float side = triD(p, vec2(-0.18, 0.2), vec2(-0.5, -0.12), vec2(-0.16, -0.02));
  d = min(d, min(back, side));
  // The mouth: a V cut out of the snout, its point at (0, 0.28).
  float tw = tan(max(p_open, 0.02));
  float mouth = max((abs(p.x) - (p.y - 0.28) * tw) * cos(max(p_open, 0.02)), 0.28 - p.y);
  float cut = max(d, -mouth);
  // Teeth: stripes just inside the cut.
  float band = step(0.0, mouth) * step(mouth, 0.07);
  float teeth = band * step(0.5, fract(length(p - vec2(0.0, 0.28)) * 12.0)) * step(cut, 0.0) * step(0.001, p_open);
  float eye = step(length(p - vec2(0.12, 0.17)), 0.04);
  float belly = (1.0 - smoothstep(-0.2, -0.04, p.x)) * step(p.y, 0.3);
  vec3 col = mix(c0, c1, belly * 0.85);
  col = mix(col, c2, max(teeth, eye * step(cut, 0.0)));
  return vec4(inked(col, cut), fill(cut) * dry);
}`,
});
