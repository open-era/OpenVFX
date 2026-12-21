import { defineShape } from '../core/define.ts';

// A glowing flight feather: a curved rachis with asymmetric vanes, slanted barb grooves and a bright spine and rim.
// Geometry is inset in the quad so the soft halo around the body is never clipped by the quad edge.
// c0 is the hot highlight, c1 the body and c2 the shaded outer vane.
export const liftingFeather = defineShape({
  name: 'lifting-feather',
  about: 'A curved luminous flight feather with a bright quill, barb grooves and a rim-lit broad vane.',
  params: { bend: 0.2, breadth: 0.6, barbs: 12 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.28;
  float y = q.y;
  float t = clamp((y + 0.98) / 1.96, 0.0, 1.0);
  // The spine bows like a drawn bow: base and tip sweep toward -x.
  float spine = p_bend * (0.75 - 1.35 * y * y);
  float dx = q.x - spine;
  float ax = abs(dx);
  float side = step(0.0, dx);
  // The vane starts above a bare quill and narrows to a point at the tip.
  float tv = clamp((y + 0.42) / 1.36, 0.0, 1.0);
  float prof = sqrt(max(0.0, 4.0 * tv * (1.0 - tv))) * (0.72 + 0.42 * tv);
  float span = p_breadth * prof * mix(1.0, 0.7, side);
  // Slanted barb grooves and a notched outer edge between them.
  float lane = tv * p_barbs - ax * (1.1 + 1.4 * tv) + side * 0.43;
  float groove = abs(fract(lane) - 0.5);
  float notch = smoothstep(0.58, 0.95, 1.0 - groove) * smoothstep(0.5, 0.98, ax / max(span, 0.001));
  float edge = span * (1.0 - 0.42 * notch);
  float vaneD = max(ax - edge, max(-0.42 - y, y - 0.95));
  // The quill runs the full length and is thicker toward the base.
  float quillW = 0.05 + 0.03 * (1.0 - t) * (1.0 - t);
  float shaftD = max(ax - quillW, max(-0.97 - y, y - 0.95));
  float bodyD = min(vaneD, shaftD);
  // Colour the vane across its own width: shaded outer rim, body, then the glowing spine and rim light.
  float rib = 1.0 - clamp(ax / max(edge, 0.001), 0.0, 1.0);
  float bar = smoothstep(0.12, 0.55, groove);
  vec3 vane = mix(c2, c1, smoothstep(0.32, 0.92, rib));
  vane = mix(vane, c0, 0.85 * smoothstep(0.72, 0.99, rib));
  vane *= 0.74 + 0.26 * bar;
  vane = mix(vane, c0, 0.5 * (1.0 - side) * smoothstep(0.8, 1.0, 1.0 - rib));
  vec3 shaft = mix(c1, c0, 0.72);
  vec3 body = mix(vane, shaft, fillw(shaftD, 0.05));
  float inside = fillw(bodyD, 0.13);
  float glowA = EDGE * 0.55 * halo(max(bodyD, 0.0), 0.24);
  vec3 col = mix(c0, inked(body, bodyD), inside);
  return vec4(col, max(inside, glowA));
}`,
});

// A tiny four-ray twinkle for the feather tip, with a diamond heart and a soft haze.
export const featherGlint = defineShape({
  name: 'feather-glint',
  about: 'A small four-ray twinkle with a diamond heart and a soft halo.',
  params: { waist: 0.22, haze: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float r = length(q);
  vec2 a = abs(q);
  float reach = max(a.x, a.y);
  float ray = min(a.x, a.y) - p_waist * pow(max(0.0, 1.0 - reach / 0.92), 2.0);
  ray = max(ray, reach - 0.92);
  float heart = (a.x + a.y) * 0.75 - 0.2;
  float d = min(ray, heart);
  float inside = fillw(d, 0.18);
  float glowA = EDGE * p_haze * halo(r, 0.92);
  vec3 col = mix(c0, c1, smoothstep(0.06, 0.45, reach));
  col = mix(col, c2, smoothstep(0.45, 0.85, reach));
  col = mix(c0, col, fillw(heart, 0.14));
  vec3 rgb = mix(c0, inked(col, d), inside);
  return vec4(rgb, clamp(max(inside, glowA), 0.0, 1.0));
}`,
});
