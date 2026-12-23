// A slim paintbrush that sweeps along its path, for the grass that sprouts and leans after it. Drawn upright in its
// quad (long handle up, ferrule across the middle, bristle fan pointing down) so the effect can turn it along travel.
import { defineShape } from '../core/define.ts';

/**
 * A paintbrush seen from the side: a long tapered wooden handle, a slim banded metal ferrule and a fan of bristles
 * dipped in paint at the tip. c0 is the brush body and bristles, c1 the paint on the bristles and the ferrule, c2 the
 * handle and bristle grooves.
 */
export const grassBrush = defineShape({
  name: 'grass-brush',
  about: 'A slim paintbrush in side view: wooden handle, banded metal ferrule and a fan of bristles dipped in paint at the tip. c0 body and bristles, c1 paint and ferrule, c2 handle and grooves.',
  params: {},
  glsl: `vec4 over(vec4 base, vec4 top) {
  float a = top.a + base.a * (1.0 - top.a);
  vec3 rgb = a > 0.0001 ? (top.rgb * top.a + base.rgb * base.a * (1.0 - top.a)) / a : vec3(0.0);
  return vec4(rgb, a);
}
vec4 shape(vec2 uv) {
  // Map the quad onto the brush's own tall, slim box (x +-0.21, y -0.93..1.03).
  vec2 q = vec2(uv.x * 0.52, uv.y * 0.98 + 0.05);
  vec4 acc = vec4(0.0);

  // Long tapered handle leaning a little forward, rounded at the top.
  float h = clamp((q.y - 0.30) / 0.70, 0.0, 1.0);
  float hx = 0.06 * h;
  float hr = mix(0.058, 0.036, h);
  float dh = abs(q.x - hx) * 0.996 - hr;
  dh = min(dh, length(q - vec2(0.06, 1.0)) - 0.036);
  dh = max(dh, 0.29 - q.y);
  float streak = (1.0 - smoothstep(0.0, 0.024, abs(q.x - hx + 0.018 * (1.0 - 0.5 * h))));
  vec3 hcol = mix(c2, c0, 0.4 * streak);
  acc = over(acc, vec4(inked(hcol, dh), fill(dh)));

  // Slim ferrule with two grooves and a highlight down one side.
  vec2 fq = abs(q - vec2(-0.005, 0.17)) - vec2(0.11, 0.08);
  float df = length(max(fq, 0.0)) + min(max(fq.x, fq.y), 0.0) - 0.035;
  float band = max((1.0 - smoothstep(0.0, 0.02, abs(q.y - 0.105))), (1.0 - smoothstep(0.0, 0.02, abs(q.y - 0.235))));
  vec3 fcol = mix(c1, c2, 0.55 * band);
  fcol = mix(fcol, c0, 0.42 * (1.0 - smoothstep(0.0, 0.028, abs(q.x + 0.085))) * (1.0 - band));
  acc = over(acc, vec4(inked(fcol, df), fill(df)));

  // Bristles: a fan narrowing to a point, dipped in paint near the tip, with a few darker grooves.
  float t = clamp((0.08 - q.y) / 1.0, 0.0, 1.0);
  float w = mix(0.148, 0.010, pow(t, 0.68));
  float cx = 0.04 * t * t;
  float dw = (0.010 - 0.148) * 0.68 * pow(max(t, 1e-4), -0.32);
  float sl = sqrt(1.0 + dw * dw);
  float db = abs(q.x - cx) / sl - w;
  db = max(db, max(q.y - 0.10, -0.92 - q.y));
  float xs = (q.x - cx) / max(w, 1e-3);
  float groove = max((1.0 - smoothstep(0.0, 0.13, abs(xs - 0.42))), max((1.0 - smoothstep(0.0, 0.13, abs(xs + 0.42))), (1.0 - smoothstep(0.0, 0.11, abs(xs)))));
  groove *= smoothstep(0.06, 0.35, t) * (1.0 - smoothstep(0.7, 0.95, t));
  vec3 bcol = mix(c0, c1, smoothstep(0.42, 0.9, t));
  bcol = mix(bcol, c2, 0.45 * groove);
  acc = over(acc, vec4(inked(bcol, db), fill(db)));

  return acc;
}`,
});
