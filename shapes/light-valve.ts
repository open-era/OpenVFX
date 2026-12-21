// A heart valve seen end on: a round wall round a dark opening and two thin leaflets hinged on the wall that swing shut
// across it on every beat. Where their edges meet a shimmer of light runs along the seam, then they slide open again.
//
// Every animated term reads U (layer time 0..1) in whole beats per layer period and never T or SEED (which change at each
// wrap of a looping layer), so a loop shows no jump at the seam.
import { defineShape } from '../core/define.ts';

export const lightValve = defineShape({
  name: 'light-valve',
  about:
    'A valve: c0 the two leaflets, c1 the shimmer and the glow in the opening, c2 the wall and the dark opening round it. ' +
    'radius is the opening as a share of the quad half-size; leave room outside it for the glow.',
  params: {
    /** Radius of the opening, as a share of the quad's half-size. */
    radius: 0.7,
    /** Thickness of the wall, in quad half-size. */
    wall: 0.1,
    /** Beats per layer period. Rounded. */
    beats: 1,
    /** How far the leaflets swing, 0 (they hang shut) to 1 (flat against the wall). */
    swing: 1,
    /** Half-thickness of a leaflet, in quad half-size. */
    leaf: 0.045,
    /** Strength of the shimmer where the edges meet, 0 for none. */
    shimmer: 1,
    /** How dark the opening is, 0 clear to 1 darkest. */
    depth: 0.75,
    /** Share of the beat the valve is shut for. */
    hold: 1,
    /** Draw the recessed opening (0), hinged leaflets and glint (1), or front wall (2). */
    layer: 0,
  },
  glsl: `
float valveSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float R = p_radius;
  float r = length(uv);
  float ph = fract(U * floor(p_beats + 0.5));
  // Shut quickly, held, then slid open more slowly; open again well before the next beat.
  float hold = clamp(p_hold, 0.3, 1.6);
  float shut = smoothstep(0.02, 0.22, ph) * (1.0 - smoothstep(0.22 + 0.16 * hold, 0.42 + 0.3 * hold, ph));
  float a = (1.0 - shut) * 1.25 * p_swing;

  float dWall = abs(r - R) - p_wall * 0.5;
  float dHole = r - R;
  // The opening: a dark pool, darkest at its middle, with the wall's edge lit.
  vec3 hole = mix(c2, c1, 0.85 * (1.0 - smoothstep(0.0, R * 1.1, r))) * mix(0.75, 0.28, p_depth);

  // Two leaflets hinged on the wall at the left and right, clipped to the opening.
  float L = R * 1.04;
  vec2 hl = vec2(-R, 0.0);
  vec2 hr = vec2(R, 0.0);
  vec2 tl = hl + L * vec2(cos(a), sin(a));
  vec2 tr = hr + L * vec2(-cos(a), sin(a));
  float tl_t = clamp(dot(uv - hl, tl - hl) / dot(tl - hl, tl - hl), 0.0, 1.0);
  float tr_t = clamp(dot(uv - hr, tr - hr) / dot(tr - hr, tr - hr), 0.0, 1.0);
  float wl = p_leaf * mix(1.3, 0.6, tl_t);
  float wr = p_leaf * mix(1.3, 0.6, tr_t);
  float dL = valveSeg(uv, hl, tl) - wl;
  float dR = valveSeg(uv, hr, tr) - wr;
  float dLeaf = max(min(dL, dR), dHole + 0.005);

  float body = fill(dHole);
  if (p_layer < 0.5) return vec4(inked(hole, dHole), body);
  float wallA = fill(dWall);
  if (p_layer > 1.5) {
    float bloom = EDGE * 0.5 * halo(max(dWall, 0.0), p_wall * 2.0 + 0.04) * (1.0 - smoothstep(0.88, 1.0, r));
    return vec4(inked(c2, dHole), max(wallA, max(0.0, bloom - body)));
  }
  float leaves = fillw(dLeaf, 0.12);

  // The shimmer: a bright line along the seam where the edges meet, brightest while shut, with a glint running along it.
  float seam = smoothstep(0.72, 0.98, shut) * p_shimmer;
  float glintX = (fract(ph * 2.0) * 2.0 - 1.0) * R * 0.8;
  float along = 1.0 - smoothstep(R * 0.5, R * 0.95, abs(uv.x));
  float sd = abs(uv.y) - p_leaf * 0.6;
  float line = fillw(sd, 0.12) * along;
  float glint = EDGE * halo(length(uv - vec2(glintX, 0.0)), R * 0.35);
  float shine = seam * max(line, glint);
  float glow = seam * EDGE * 0.7 * halo(abs(uv.y), R * 0.3) * (1.0 - smoothstep(R * 0.8, R * 1.0, abs(uv.x)));

  vec3 col = mix(c0, c1, 0.25);
  col = mix(col, mix(c1, c0, 0.35), clamp(shine, 0.0, 1.0));
  float opacity = max(leaves, max(shine, glow * 0.85)) * body;
  vec3 rgb = mix(col, c1, clamp(glow, 0.0, 1.0) * body * 0.6);
  return vec4(inked(rgb, dHole), opacity * (1.0 - wallA));
}`,
});
