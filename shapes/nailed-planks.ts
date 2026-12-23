import { defineShape } from '../core/define.ts';

/** A sawn wooden plank running along x: wandering growth lines, a knot, a lit top edge and ringed end grain. */
export const plankBoard = defineShape({
  name: 'plank-board',
  about: 'A long sawn wooden board with growth lines, a knot, a lit upper edge and ringed cut ends.',
  params: { grain: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  // Work in half-thickness units so grain, outline and end grain stay even on long and short boards.
  float hx = 0.90 * ASPECT;
  float hy = 0.80;
  vec2 pt = vec2(uv.x * ASPECT, uv.y);
  float rad = 0.13;
  vec2 q = abs(pt) - vec2(hx - rad, hy - rad);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rad;

  float ph = PLAY * 6.2831853;
  // Growth lines wander along the board and bend around a knot.
  float sway = 0.085 * sin(pt.x * 0.55 + ph) + 0.038 * sin(pt.x * 1.35 + 1.1 + ph * 1.7);
  float knotX = mix(-0.52, 0.52, fract(PLAY * 5.71 + 0.23)) * hx;
  float knotY = mix(-0.30, 0.30, fract(PLAY * 3.37 + 0.11));
  vec2 kd = vec2((pt.x - knotX) * 0.5, pt.y - knotY);
  float kr = length(kd);
  float bend = 0.17 * p_grain * (pt.y - knotY) / (0.07 + kr * kr);
  float lines = pt.y + sway + bend;
  float groove = 0.5 + 0.5 * sin(lines * 10.5 + 0.8 * sin(pt.x * 0.9 + ph));
  float fine = 0.5 + 0.5 * sin(lines * 25.0 + 0.5 * sin(pt.x * 2.1 + ph * 1.4));
  float knot = 1.0 - smoothstep(0.05, 0.21, kr);
  float ring = 1.0 - smoothstep(0.022, 0.08, abs(kr - 0.25));

  // Planed face: lit along the upper edge, shaded below, with a chamfer line above the dark rim.
  float lit = smoothstep(-0.9, 0.9, uv.y);
  float top = smoothstep(0.16, 0.66, uv.y);
  float under = 1.0 - smoothstep(-0.76, -0.22, uv.y);
  float chamfer = 1.0 - smoothstep(-0.88, -0.70, uv.y);
  float shade = clamp(0.20 + 0.54 * lit + 0.20 * fine - 0.22 * groove, 0.0, 1.0);
  vec3 wood = mix(c1, c0, 0.18 + 0.82 * shade);
  wood = mix(wood, c1 * 0.60, (1.0 - groove) * 0.44 * p_grain);
  wood = mix(wood, c1 * 0.46, max(knot * 0.82, ring * 0.60) * p_grain);
  wood = mix(wood, c2, top * (0.40 + 0.24 * fine));
  wood = mix(wood, c1 * 0.74, under * 0.52);
  wood = mix(wood, mix(c2, c0, 0.55), chamfer * 0.32);

  // Ringed saw cuts on the two square ends.
  float cap = (1.0 - smoothstep(0.05, 0.15, hx - abs(pt.x)));
  vec2 ec = vec2((abs(pt.x) - (hx - 0.11)) * 0.75, pt.y - knotY * 0.3);
  float er = length(ec);
  float ering = 0.5 + 0.5 * sin(er * 23.0 + 1.1 * sin(er * 6.5 + ph));
  vec3 cut = mix(c1, mix(c0, c2, 0.35 + 0.4 * ering), 0.32 + 0.36 * lit);
  wood = mix(wood, cut, cap * 0.86);

  return vec4(inked(wood, d * 1.05), fillw(d, 0.26));
}`,
});

/** A steel nail standing on +y: a flat upset head at the top, a tapered point below, and a bury cut that hides it as it drives in. */
export const steelNail = defineShape({
  name: 'steel-nail',
  about: 'A bright steel nail with a domed upset head, a split highlight down the shank and a point that sinks away as it drives in.',
  params: { gauge: 0.18, bury: 0, gleam: 0.25 },
  glsl: `vec4 shape(vec2 uv) {
  float w = max(p_gauge, min(0.26, PIXEL * 0.62));
  // Shank: a tapered point below (-0.94) up to just under the head (+0.70).
  float point = clamp((uv.y + 0.94) / 0.36, 0.0, 1.0);
  float shaft = max(abs(uv.x) - w * point, max(-0.94 - uv.y, uv.y - 0.70));
  // Rounded upset head centred at y = 0.76.
  vec2 hb = abs(uv - vec2(0.0, 0.76)) - vec2(w * 3.05, 0.078);
  float head = length(max(hb, 0.0)) + min(max(hb.x, hb.y), 0.0) - 0.048;
  float d = min(shaft, head);
  // The buried part is clipped off below a cut that rises to just under the head.
  float cut = mix(-0.96, 0.62, clamp(p_bury, 0.0, 1.0));
  d = max(d, cut - uv.y);

  float side = uv.x / max(w, 1e-4);
  vec3 metal = mix(c1, c0, 0.14 + 0.86 * (1.0 - smoothstep(0.04, 0.42, side)));
  float sheen = 1.0 - smoothstep(0.09, 0.38, abs(side + 0.34 - p_gleam * 0.25));
  metal = mix(metal, c2, sheen * 0.9);
  metal = mix(metal, c1 * 0.86, 0.45 * smoothstep(0.46, 0.66, uv.y) * (1.0 - smoothstep(0.68, 0.74, uv.y)));

  // Domed cap: dark rim, bright crown, a small hard catchlight.
  float isHead = step(head, shaft);
  vec3 cap = mix(c1, c2, 0.36 + 0.64 * smoothstep(0.70, 0.83, uv.y));
  float crown = (1.0 - smoothstep(0.025, 0.095, abs(uv.x + w * 0.55))) * smoothstep(0.715, 0.78, uv.y);
  cap = mix(cap, c2, crown * 0.85);
  vec3 body = mix(metal, cap, isHead);
  return vec4(inked(body, d * 1.35), fillw(d, 0.17));
}`,
});
