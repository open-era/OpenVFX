import { defineShape } from '../core/index.ts';

// A thick twisted fibre rope bowing across the quad. The quad's half-width is the visible span of the
// rope; its centreline meets the ends at uv.y = +sag and dips to -sag at the middle. The twisted plies
// run diagonally across the line, with a fuzzy fringe of stray fibres along both edges.
export const twistedRope = defineShape({
  name: 'twisted-rope',
  about: 'A thick twisted fibre rope bowing gently across the frame, with a fuzzy rim.',
  params: { sag: 0.4, thick: 0.25, turns: 16, ripple: 0.02, phase: 0, ends: 0.9 },
  glsl: `vec4 shape(vec2 uv) {
  float xx = clamp(uv.x, -p_ends, p_ends);
  float yc = p_sag * (2.0 * xx * xx - 1.0)
           + p_ripple * sin(6.2831853 * (U + p_phase) + 1.7 * xx) * (1.0 - xx * xx);
  float dy = uv.y - yc;
  float side = dy < 0.0 ? -1.0 : 1.0;
  float fuzz = (vnoise(vec2(xx * 46.0, side * 4.0 + p_phase * 17.0)) - 0.40) * 0.20;
  float bump = 0.045 * cos(6.2831853 * p_turns * (xx + 1.0));
  float r = max(0.001, p_thick * (1.0 + fuzz + bump));
  float dx = max(abs(uv.x) - p_ends, 0.0);
  float d = length(vec2(dx, dy)) - r;
  float h = clamp(dy / r, -1.0, 1.0);
  float whorl = p_turns * (xx * 0.5 + 0.5) + h * 0.72;
  float groove = 0.5 + 0.5 * cos(6.2831853 * whorl);
  float strand = smoothstep(0.2, 0.72, groove);
  float top = clamp(0.5 + 0.5 * h, 0.0, 1.0);
  float grain = vnoise(vec2(xx * 74.0 + p_phase * 9.0, h * 3.0 + p_phase * 21.0));
  vec3 col = mix(c1, c0, strand);
  col = mix(col, c2, 0.62 * smoothstep(0.55, 0.86, groove) * smoothstep(0.25, 0.9, top));
  col = mix(col, c1, 0.42 * (1.0 - top) * (1.0 - 0.5 * strand));
  col = mix(col, c1, 0.18 * smoothstep(0.6, 0.95, grain));
  return vec4(inked(col, d), fill(d));
}`,
});

// The wool clump, gathered up to a cinched neck at the top of the quad. Its silhouette is a ruffled,
// crimped teardrop; the fleece is shaded as curls radiating from the gather, lit from above.
export const woolTuft = defineShape({
  name: 'wool-tuft',
  about: 'A fluffy crimped wool fleece gathered to a cinched neck at the top.',
  params: { sway: 0, phase: 0, curl: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float bend = p_sway * sin(6.2831853 * (U + p_phase) + 2.1 * q.y);
  q.x -= bend * (0.18 + 0.22 * (1.0 - q.y));
  vec2 centre = vec2(q.x, q.y + 0.12);
  float ang = atan(centre.x, centre.y);
  float rad = length(vec2(centre.x / 0.78, centre.y / 0.78));
  float scallop = 0.07 * sin(ang * 9.0 + 1.1 * sin(ang * 3.0 + PLAY * 6.0))
                + 0.04 * sin(ang * 17.0 + 2.3 + PLAY * 4.0)
                + 0.03 * (vnoise(vec2(ang * 6.0 + PLAY * 9.0, 3.7)) - 0.5);
  float clump = (rad - (0.87 + scallop)) * 0.72;
  float neckHalf = 0.15 + 0.34 * (1.0 - smoothstep(0.40, 0.94, q.y));
  float neck = max(abs(q.x) - neckHalf, max(q.y - 0.94, 0.36 - q.y));
  float d = min(clump, neck);
  float curlA = sin(ang * 13.0 + 4.2 * rad + 1.6 * sin(ang * 5.0 + PLAY * 4.0) + p_curl * 2.0);
  float curlB = sin(ang * 23.0 + 7.0 * rad - 2.2 * sin(ang * 3.0 + PLAY * 3.0));
  float fibre = 0.55 * curlA + 0.45 * curlB;
  float grain = fbm(vec2(q.x * 5.0 + 0.3 * curlA, q.y * 4.5 + PLAY * 3.0));
  float lit = clamp(0.44 + 0.42 * q.y + 0.30 * (grain - 0.5) + 0.16 * fibre, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.14, 0.64, lit));
  col = mix(col, c2, 0.62 * smoothstep(0.62, 0.96, lit));
  col = mix(col, c1, 0.26 * smoothstep(0.55, 0.92, 0.5 + 0.5 * curlA) * (0.5 + 0.5 * rad));
  col = mix(col, c1, 0.48 * smoothstep(0.58, 0.88, q.y));
  col = mix(col, c1, 0.22 * smoothstep(0.3, 1.0, rad) * (0.5 - 0.5 * sin(ang * 3.0 + 0.6)));
  return vec4(inked(col, d), fill(d));
}`,
});

// Twine turns criss-crossing over the gathered neck and the rope above it, with a knot lump on the
// leading side and a crease where each turn sinks into the bundle.
export const ropeLashing = defineShape({
  name: 'rope-lashing',
  about: 'Criss-cross twine turns wrapping a cinched neck onto a rope, with a knot lump.',
  params: { wraps: 4, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float ripple = 0.045 * cos(6.2831853 * p_wraps * (q.y * 0.5 + 0.5));
  float halfW = 0.60 + 0.10 * smoothstep(0.0, 0.85, q.y) - 0.08 * (1.0 - smoothstep(-0.9, -0.1, q.y)) + ripple;
  vec2 e = abs(q) - vec2(halfW, 0.76);
  float d = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - 0.12;
  vec2 kp = q - vec2(0.24, 0.05 + 0.05 * sin(6.2831853 * (U + p_phase)));
  float knot = length(kp * vec2(0.92, 0.86)) - 0.27;
  d = min(d, knot);
  float turn = sin(6.2831853 * (p_wraps * (q.y * 0.5 + 0.5) + 0.20 * q.x));
  float crossB = sin(6.2831853 * (p_wraps * (q.y * 0.5 + 0.5) - 0.20 * q.x));
  float weave = max(turn, crossB * 0.85);
  float ridge = smoothstep(-0.55, 0.45, weave);
  float grain = vnoise(vec2(q.x * 24.0 + q.y * 11.0, q.y * 20.0 + PLAY * 7.0));
  vec3 col = mix(c1, c0, 0.18 + 0.78 * ridge);
  col = mix(col, c2, 0.62 * smoothstep(0.62, 0.95, ridge + 0.2 * step(knot, 0.0)));
  col = mix(col, c1, 0.30 * smoothstep(0.6, 0.95, abs(q.y)));
  col = mix(col, c1, 0.16 * smoothstep(0.62, 0.95, grain));
  return vec4(inked(col, d), fill(d));
}`,
});
