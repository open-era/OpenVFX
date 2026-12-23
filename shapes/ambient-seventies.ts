// Shapes for ambient.seventies: a pine wall panel that a varnish sweep turns from dull to glossy, and the bright band of
// the sweep itself. Both work in the same rectangular quad, so they stack. Distances are measured in effect units
// (the quad's SIZE), so boards, knots and grain keep their real size however the panel is stretched.
//
// `front` is where the sweep has reached, in quad x (-1 left edge, 1 right edge); the sweep line leans by `slant`.
import { defineShape } from '../core/define.ts';

export const woodPanel = defineShape({
  name: 'wood-panel',
  about:
    'A wall of upright pine boards that a sweep turns from dull to glossy: c0 the varnished wood, c1 the dark of seams, ' +
    'knots and grain, c2 the shine. front is how far the sweep has crossed (quad x), soft how wide its edge is, ' +
    'grain how deep the ridges rise, boards how many boards, density grain lines per unit, knots the share of boards with a knot.',
  params: { front: -1.5, soft: 0.12, slant: 0.3, grain: 1, boards: 5, density: 5, knots: 0.7 },
  glsl: `float woodHash(float a, float b) { return hash21(vec2(a, b)); }
vec4 shape(vec2 uv) {
  vec2 S = SIZE;
  vec2 q = uv * S;
  // The panel: a box with small rounded corners, in units.
  vec2 e = abs(q) - S * 0.94 + 0.05;
  float d = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - 0.05;
  float n = max(1.0, floor(p_boards + 0.5));
  float bw = 2.0 / n;
  float bi = clamp(floor((uv.x + 1.0) / bw), 0.0, n - 1.0);
  float bx0 = -1.0 + bi * bw;
  float lx = (uv.x - bx0) / bw;
  // Where the sweep has reached, at this pixel: 1 behind it (glossy), 0 ahead (dull).
  float g = 1.0 - smoothstep(-p_soft, p_soft, uv.x - (p_front + p_slant * uv.y));
  // A knot in some boards: where it sits, and when the sweep reaches it (a little after the gloss, one by one).
  float kh = woodHash(bi, 1.0 + PLAY * 5.0);
  float has = step(kh, p_knots);
  vec2 kc = vec2(bx0 + bw * (0.3 + 0.4 * woodHash(bi, 2.0 + PLAY * 3.0)), (woodHash(bi, 3.0 + PLAY * 7.0) * 2.0 - 1.0) * 0.6);
  float kReach = 1.0 - smoothstep(-p_soft, p_soft, kc.x - (p_front + p_slant * kc.y) + 0.1 + 0.25 * woodHash(bi, 4.0));
  vec2 dk = (uv - kc) * S;
  float kr = length(dk * vec2(1.0, 0.55)) / (0.16 + 0.05 * woodHash(bi, 5.0));
  float knot = has * (1.0 - smoothstep(0.9, 1.0, kr));
  float bump = has * exp(-kr * kr * 0.35);
  // Grain lines along the board, bent round the knot.
  float wob = vnoise(vec2(q.x * 0.8 + bi * 5.0, q.y * 0.3)) * 3.0;
  float t = q.x * p_density + wob + bi * 2.7 + sign(dk.x + 1e-4) * 2.2 * bump;
  float ridge = sin(t * 6.2831853);
  float fine = vnoise(vec2(q.x * 30.0 + bi, q.y * 1.5)) - 0.5;
  // Dull pine: pale, grey, almost flat. Varnished: the warm colour with ridges that catch the light.
  vec3 body = c0;
  float grey = (body.r + body.g + body.b) / 3.0;
  vec3 dull = mix(vec3(grey), body, 0.3);
  dull = dull * 0.65 + 0.35;
  vec3 dullCol = dull * (0.97 + 0.03 * ridge) * (1.0 + 0.05 * fine);
  float rel = p_grain;
  vec3 glossCol = body * (0.88 + 0.14 * ridge * rel + 0.08 * fine);
  glossCol = mix(glossCol, c1, clamp(0.16 * (1.0 - ridge) * rel, 0.0, 0.5));
  glossCol = mix(glossCol, c2, clamp(0.5 * smoothstep(0.2, 1.0, ridge) * rel, 0.0, 0.7));
  vec3 col = mix(dullCol, glossCol, g);
  // Knots rise out of the flat wood: dark rings, a lit edge, once the sweep has reached them.
  float ring = 0.5 + 0.5 * sin(kr * 15.0);
  vec3 knotCol = mix(c1, c2, 0.15 + 0.6 * ring);
  float kShow = knot * kReach * clamp(p_grain, 0.0, 1.0);
  col = mix(col, knotCol, kShow);
  col = mix(col, c2, kReach * has * smoothstep(0.78, 0.95, kr) * (1.0 - smoothstep(0.95, 1.1, kr)) * 0.5 * p_grain);
  // Seams between the boards, deeper once varnished.
  float edgeSeam = (1.0 - smoothstep(0.0, 0.03, min(lx, 1.0 - lx) * bw * 0.5 * S.x));
  col = mix(col, c1 * 0.8, edgeSeam * mix(0.35, 0.7, g));
  return vec4(inked(col, d), fillw(d, 0.05));
}`,
});

/** The bright edge of the sweep: a leaning stripe of light with a soft trail behind it. */
export const varnishBand = defineShape({
  name: 'varnish-band',
  about:
    'The line of fresh varnish: c0 its hot centre, c1 the glow behind it. front is where the sweep is (quad x), slant how much it leans, ' +
    'width the band, trail how far the glow follows it. Drawn only inside the panel box.',
  params: { front: -1.5, slant: 0.3, width: 0.05, trail: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 S = SIZE;
  vec2 q = uv * S;
  vec2 e = abs(q) - S * 0.94 + 0.05;
  float box = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - 0.05;
  float x = uv.x - (p_front + p_slant * uv.y);
  float w = max(p_width, PIXEL * 1.2);
  float core = fillw(abs(x) - w * 0.5, 0.05);
  // The trail: glow behind the line (left of it), strongest at the line, in soft themes only.
  float tr = EDGE > 0.2 ? smoothstep(-p_trail, 0.0, x) * (1.0 - smoothstep(0.0, 0.02, x)) * 0.45 : 0.0;
  float a = max(core, tr) * fillw(box, 0.05);
  return vec4(mix(c1, c0, core), a);
}`,
});
