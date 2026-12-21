import { defineShape } from '../core/define.ts';

/** A plan-view nutshell hull: pointed bow, lit gunwale, hollow interior with a seat and a foam wake behind. */
export const shellHull = defineShape({
  name: 'shell-hull',
  about: 'A little boat hull seen from above, with a hollow interior, a seat and a foam wake spreading behind the stern.',
  params: { wake: 0.8, beam: 0.36, rim: 0.1, bow: 0.62, stern: 0.46 },
  glsl: `vec4 shape(vec2 uv) {
  float lx = uv.x - 0.2;
  float y = uv.y;
  // Plan outline: pointed bow toward +x, fuller stern toward -x.
  float ax = lx >= 0.0 ? lx / p_bow : -lx / p_stern;
  float t = clamp(ax, 0.0, 1.0);
  float pw = lx >= 0.0 ? 2.25 : 1.65;
  float halfW = p_beam * pow(max(0.0, 1.0 - pow(t, pw)), 0.66);
  float d = abs(y) - halfW;
  float inner = d + p_rim;
  float inside = fillw(d, 0.28);
  float hollow = fillw(inner, 0.22);
  float wall = inside * (1.0 - hollow);
  // Hollow interior: shaded planks, a seat thwart, a foredeck and a stern keel seam.
  float across = clamp(abs(y) / max(halfW, 0.001), 0.0, 1.0);
  vec3 paint = mix(c1, c0, 0.06 + 0.18 * across);
  float seat = fillw(abs(lx + 0.02) - 0.06, 0.22) * hollow;
  float deck = fillw(lx - 0.3, 0.22) * hollow;
  paint = mix(paint, c2, 0.8 * seat);
  paint = mix(paint, c0, 0.62 * deck);
  paint = mix(paint, c2, 0.75 * stroke(y, 0.017) * (1.0 - smoothstep(-0.08, 0.26, lx)) * hollow);
  vec3 wallCol = mix(c0, c2, 0.4 * smoothstep(-p_rim, 0.0, d));
  paint = mix(paint, wallCol, wall);
  // V wake: two diverging foam lines trailing behind the stern, fading with distance and p_wake.
  float x0 = 0.2 - p_stern;
  float behind = max(x0 - uv.x, 0.0);
  float span = min(0.72, 0.4 + 0.34 * clamp(p_wake, 0.0, 1.3));
  float f = clamp(behind / span, 0.0, 1.0);
  float line = abs(abs(y) - (0.05 + 0.42 * behind));
  float lw = mix(0.115, 0.06, f) * (0.55 + 0.45 * clamp(p_wake, 0.0, 1.3));
  float dash = 0.62 + 0.38 * sin(behind * 17.0 - SEED * 9.0);
  float gain = clamp(p_wake, 0.0, 1.0);
  float wA = fillw(line - lw, 0.2) * smoothstep(0.0, 0.14, behind) * (1.0 - smoothstep(0.55, 0.97, f)) * gain * dash;
  float churn = fillw(length(vec2((uv.x - x0) * 1.25, y * 1.2)) - 0.16, 0.25) * gain * 0.85;
  vec3 foam = mix(c0, c2, 0.55);
  vec3 body = inked(paint, d * 1.4);
  vec3 rgb = mix(foam, body, inside);
  return vec4(rgb, max(inside, max(wA, churn * (1.0 - inside))));
}`,
});

/** Two concentric water crests spreading from the split, broken into softly wobbling arcs. */
export const splitRipple = defineShape({
  name: 'split-ripple',
  about: 'Two concentric water crests spreading from a split, echoing outward with a slight wobble.',
  params: { radius: 0.7, width: 0.1, echo: 0.64 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 0.0001);
  float wob = 0.016 * sin(ang * 5.0 + SEED * 6.0) + 0.01 * sin(ang * 9.0 - SEED * 3.0);
  float d1 = abs(r - p_radius + wob) - p_width * 0.5;
  float d2 = abs(r - p_radius * p_echo + wob * 0.6) - p_width * 0.34;
  float a1 = fillw(d1, 0.22);
  float a2 = fillw(d2, 0.16) * 0.7;
  vec3 col = mix(c1, c0, clamp(a1, 0.0, 1.0));
  return vec4(col, max(a1, a2));
}`,
});

/** Fallback cap for hosts that do not draw solid meshes: a rounded nutshell with a split seam. */
export const nutCap = defineShape({
  name: 'nut-cap',
  about: 'A rounded nutshell cap with a glowing split seam, for hosts that do not draw solid meshes.',
  params: { seam: 1, open: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / vec2(0.62, 0.78);
  float d = (length(q) - 1.0) * 0.62;
  d = max(d, -(uv.y + 0.44));
  float split = abs(uv.x + 0.05 * sin(uv.y * 7.0)) - 0.028 - 0.05 * p_open;
  float seamA = fillw(split, 0.2) * clamp(p_seam, 0.0, 1.0);
  vec3 body = mix(c1, c0, smoothstep(-0.55, 0.75, uv.y));
  body = mix(body, c2, 0.35 * smoothstep(0.3, 0.85, uv.y));
  body = mix(body, c2, 0.85 * seamA);
  return vec4(inked(body, d * 1.5), fillw(d, 0.25));
}`,
});
